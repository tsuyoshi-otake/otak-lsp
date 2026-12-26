// 第26回。新規30万組の最終版、同じ入力を両版で測った層別標本、前回の回帰を区別する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { flags } = require('../score.cjs');
const { change } = require('../round20/changes.cjs');
const { hash, pack, parse, load, history, inputs, report, validateInputs, readPairs, checkPublic,
  pairEvidence, publicEvidence } = require('../independent.cjs');
const { comparePrevious } = require('../round25/score.cjs');
const rounds = [10, 12, 18, 20, 22, 24, 25];
const file = name => path.join(__dirname, name);
const sizes = new Map([
  ['誤字脱字', 50000], ['同音異義語', 50000], ['慣用句', 50000], ['文法・敬語', 50000],
  ['用語の取り違え', 30000], ['専門用語の誤記', 20000], ['告示・通知', 40000], ['解説・広報', 10000]
]);
const categoryLabels = new Set([...sizes.keys()].filter(k => k !== '用語の取り違え' && k !== '専門用語の誤記'));
categoryLabels.add('技術文書');

function earlier(n) {
  const directory = file('../round' + n);
  return readPairs(directory, require(path.join(directory, 'manifest.json')));
}

// 振り分けは診断に依存しない。各層のIDをハッシュ順に並べた先頭1割を両版で測る。
function checkAllocation(rows, seed = 'r26') {
  const groups = new Map([...sizes.keys()].map(k => [k, []]));
  for (const [i, row] of rows.entries()) {
    const key = row.category === '技術文書' ? row.kind : row.category;
    assert(groups.has(key), row.id);
    groups.get(key).push({ order: hash(seed + row.id), part: Math.floor(i / 6000), paired: row.paired });
  }
  for (const [name, group] of groups) {
    assert.equal(group.length, sizes.get(name), name);
    group.sort((a, b) => a.order < b.order ? -1 : a.order > b.order ? 1 : 0);
    group.forEach(({ part, paired }, j) => {
      assert.equal(part, j % 50, name);
      assert.equal(paired, j < group.length / 10, name);
    });
  }
}

// 意味判定と綴りの訂正は同じ公開コードを使う。保存した第26回の文言で
// 意味判定の出力だけに絞る。エンジン全体を無効化した場合の差とは異なる。
function countSemantic(count, row) {
  const semantic = h => h.code === 'term-notation' && h.message?.startsWith('前後の説明には「');
  const { hits, controlHits } = row.after;
  if (controlHits?.some(semantic)) count.control++;
  const selected = hits.filter(semantic);
  if (!selected.length) return;
  count.suggested++;
  const matches = subset => flags({ ...row, otak: { ...row.after, hits: subset } }, 'otak').correct;
  if (matches(selected)) {
    count.correct++;
    if (!matches(hits.filter(h => !semantic(h)))) count.only++;
  }
}

function counters(prior) {
  const seen = new Set(prior.map(change));
  const previous = prior.flatMap(p => [p.bad, p.good]).join('\n').normalize('NFKC').toLowerCase();
  const known = new Map();
  function occurs(term) {
    if (!known.has(term)) known.set(term, previous.includes(term.normalize('NFKC').toLowerCase()));
    return known.get(term);
  }
  const groups = new Map();
  const families = new Map();
  function add(row) {
    const diff = change(row);
    // 公用文の誤りの種類に「同音異義語」があっても、一般文の同名の分野には加えない。
    const labels = ['全体', row.category];
    if (row.kind !== row.category) labels.push(categoryLabels.has(row.kind) ? '内訳・' + row.kind : row.kind);
    const f = flags({ ...row, otak: row.after }, 'otak');
    if (!seen.has(diff)) {
      labels.push(...labels.map(label => label + '・未出'));
      if (row.kind === '用語の取り違え') {
        const match = /^用語の取り違え・(.+?)→(.+)$/u.exec(row.family);
        assert(match && row.good.includes(match[1]) && row.bad.includes(match[2]), row.id);
        labels.push('用語既出数' + (Number(occurs(match[1])) + Number(occurs(match[2]))));
      }
    }
    for (const label of new Set(labels)) {
      let g = groups.get(label);
      if (!g) {
        g = { n: 0, position: 0, correct: 0, control: 0, clean: 0, types: new Map(), changes: new Set() };
        groups.set(label, g);
      }
      if (label === '全体' || label === '用語の取り違え' || label === '用語の取り違え・未出') {
        g.semantic ??= { suggested: 0, correct: 0, only: 0, control: 0 };
        countSemantic(g.semantic, row);
      }
      g.n++;
      if (f.correct) g.correct++;
      if (f.position) g.position++;
      if (f.control) g.control++;
      if (f.correct && !f.control) g.clean++;
      const count = g.types.get(row.family) ?? { n: 0, correct: 0 };
      count.n++;
      if (f.correct) count.correct++;
      g.types.set(row.family, count);
      g.changes.add(diff);
    }
    const previousKind = families.get(row.family);
    if (previousKind) assert.equal(previousKind, row.category, row.id);
    families.set(row.family, row.category);
  }
  function result() {
    const counts = {};
    for (const [name, { types, changes, ...stats }] of groups) {
      const values = [...types.values()];
      counts[name] = { ...stats, changes: changes.size, families: types.size,
        smallest: Math.min(...values.map(v => v.n)), largest: Math.max(...values.map(v => v.n)),
        fullFamilies: values.filter(v => v.correct === v.n).length,
        missedFamilies: values.filter(v => !v.correct).length };
    }
    return counts;
  }
  return { add, result };
}

function uncompress(name, digest) {
  const data = gunzipSync(fs.readFileSync(file(name))).toString('utf8');
  assert.equal(hash(data), digest, name);
  return parse(data);
}

function publicResults(manifest, measured) {
  const sources = require('./sources.json');
  assert.equal(hash(JSON.stringify(sources)), manifest.sources);
  const records = load(file('public.jsonl'));
  assert.equal(hash(pack(records)), manifest.public);
  if (measured) {
    const docs = load(measured);
    assert.equal(docs.length, records.length);
    for (const [i, r] of records.entries()) {
      const { diagnosticHash, codes } = r.after;
      assert.deepEqual(publicEvidence(r, docs[i]), { diagnosticHash, codes }, r.id);
    }
  }
  return checkPublic(records, sources, rounds);
}

function develop(manifest, old, prior) {
  const measured = uncompress('development.jsonl.gz', manifest.development);
  const gov = load(file('development-public.jsonl'));
  assert.equal(hash(pack(gov)), manifest.developmentPublic);
  const source = load(file('../round25/public.jsonl'));
  assert.equal(source.length, gov.length);
  const records = source.map((r, i) => {
    assert.equal(r.id, gov[i].id);
    return { ...r, before: r.after, after: gov[i].after };
  });
  const rows = comparePrevious(old, measured);
  const semantic = { suggested: 0, correct: 0, only: 0, control: 0 };
  for (const row of rows) if (row.kind === '用語の取り違え') countSemantic(semantic, row);
  return { pairs: report(rows, prior), semantic,
    public: checkPublic(records, require('../round25/sources.json'), rounds.slice(0, -1)) };
}

// 保存された診断は1区画ずつ解放し、重複照合用の入力・層別標本だけを保持する。
function main(args) {
  const [option, directory, publicFile] = args;
  const verify = option === '--verify';
  assert(!args.length || option === '--input' && args.length === 2 || verify && args.length === 3,
    '引数なし、--input 入力ディレクトリ、または --verify 測定記録.json 公文書.jsonl');
  const manifest = require('./manifest.json');
  if (option === '--input') fs.mkdirSync(directory, { recursive: true });
  const batch = verify ? JSON.parse(fs.readFileSync(directory, 'utf8')) : undefined;
  assert.equal(manifest.parts.length, 50);
  if (verify) assert.equal(batch.results.length, manifest.parts.length);
  const previous = history().concat(inputs(earlier(24)));
  const old = earlier(25);
  const prior = previous.concat(inputs(old));
  assert.equal(prior.length, 75860);
  const data = [], sample = [];
  const counts = counters(prior);
  for (const [i, part] of manifest.parts.entries()) {
    const name = 'part-' + String(i).padStart(3, '0') + '.jsonl';
    const rows = uncompress(name + '.gz', part.measured);
    assert.equal(rows.length, 6000);
    const input = inputs(rows);
    const raw = pack(input);
    assert.equal(hash(raw), part.source);
    if (option === '--input') fs.writeFileSync(path.join(directory, name), raw, { flag: 'wx' });
    if (verify) {
      const measured = batch.results[i];
      assert.equal(measured.name, name);
      assert.equal(measured.source, part.source);
      assert.match(measured.file, /^part-\d+-[a-f0-9]{64}\.jsonl$/);
      const bytes = fs.readFileSync(path.join(path.dirname(directory), measured.file));
      assert.equal(hash(bytes), measured.hash);
      pairEvidence(input, parse(bytes.toString('utf8'))).forEach((d, j) => assert.deepEqual(d, rows[j].after, input[j].id));
    }
    rows.forEach((r, j) => {
      data.push({ ...input[j], paired: !!r.before });
      if (r.before) sample.push(r);
      for (const d of [r.before, r.after]) if (d) assert.equal(d.control, d.controlHits.length, r.id);
      counts.add(r);
    });
  }
  validateInputs(data, prior);
  checkAllocation(data);
  const gov = publicResults(manifest, publicFile);
  if (verify) console.log('600,300文書の入力・設定・公開診断が一致しました。');
  if (option) return;
  console.log(JSON.stringify({ pairs: counts.result(), sample: report(sample, prior), public: gov,
    development: develop(manifest, old, previous) }, null, 2));
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { counters, checkAllocation };
