// 第27回。未出の訂正、語義辞書にない語、予測重みにない名前を区別する。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { gunzipSync } = require('node:zlib');
const { flags } = require('../score.cjs');
const { hash, pack, parse, load, history, inputs, report, validateInputs, readPairs, checkPublic,
  pairEvidence, publicEvidence } = require('../independent.cjs');
const { change } = require('../round20/changes.cjs');
const { comparePrevious } = require('../round25/score.cjs');
const { checkAllocation, counters } = require('../round26/score.cjs');
const file = name => path.join(__dirname, name);

function unpack(pathname, digest) {
  const raw = gunzipSync(fs.readFileSync(pathname)).toString('utf8');
  assert.equal(hash(raw), digest, pathname);
  return parse(raw);
}

function priorInputs(round) {
  const prior = history();
  for (const n of [24, 25]) {
    const base = file('../round' + n);
    prior.push(...inputs(readPairs(base, require(path.join(base, 'manifest.json')))));
  }
  const previous = require('../round26/manifest.json');
  const examples = new Map();
  for (const [i, part] of previous.parts.entries()) {
    const name = '../round26/part-' + String(i).padStart(3, '0') + '.jsonl.gz';
    const rows = unpack(file(name), part.measured);
    const data = inputs(rows);
    assert.equal(hash(pack(data)), part.source);
    for (const row of rows) {
      if (!examples.has(row.family)) examples.set(row.family, row);
    }
    prior.push(...data);
  }
  assert.equal(prior.length, 375860);
  if (round === 28) {
    for (const [i, part] of require('./manifest.json').parts.entries()) {
      const name = 'part-' + String(i).padStart(3, '0') + '.jsonl.gz';
      const data = inputs(unpack(file(name), part.measured));
      assert.equal(hash(pack(data)), part.source);
      prior.push(...data);
    }
    assert.equal(prior.length, 675860);
  }
  return { prior, examples: [...examples.values()] };
}

function publicResults(manifest, measured, source, round) {
  const sources = require(source('sources.json'));
  assert.equal(hash(JSON.stringify(sources)), manifest.sources);
  const rows = load(source('public.jsonl'));
  assert.equal(hash(pack(rows)), manifest.public);
  if (measured) {
    const latest = load(measured);
    assert.equal(latest.length, rows.length);
    rows.forEach((r, i) => {
      const { codes, diagnosticHash } = r.after;
      assert.deepEqual(publicEvidence(r, latest[i]), { codes, diagnosticHash }, r.id);
    });
  }
  const rounds = [10, 12, 18, 20, 22, 24, 25, 26];
  if (round === 28) rounds.push(27);
  return checkPublic(rows, sources, rounds);
}

// term-notation は綴り・語義の照合にも使う。新しい提案とその正誤だけを別に集計する。
// 候補一致は提案の全文適用で確認し、単に語が含まれているだけでは正解にしない。
function terms(prior, catalog) {
  const seen = new Set(prior.map(change));
  const groups = new Map();
  const inferred = h => h.code === 'term-notation' && h.message?.startsWith('文脈から「');
  function add(row) {
    if (row.kind !== '用語の取り違え') return;
    const m = /^用語の取り違え・(.+?)→(.+)$/u.exec(row.family);
    assert(m && row.good.includes(m[1]) && row.bad.includes(m[2]), row.id);
    const target = catalog.get(m[1]), source = catalog.get(m[2]);
    assert(target && source, row.id);
    const labels = ['全体'];
    if (!seen.has(change(row))) labels.push('訂正未出');
    if (target.corpus) labels.push('正解が公開記事由来の出力語にある');
    if (target.usage) labels.push('正解が正用例由来の出力語にある');
    if (!target.lexicon) {
      labels.push('正解が語義辞書外');
      if (!source.lexicon) labels.push('両語が語義辞書外');
      if (target.corpus) labels.push('正解が語義辞書外かつ公開記事由来の出力語にある');
      if (!seen.has(change(row))) labels.push('訂正未出かつ正解が語義辞書外');
      if (!target.usage) {
        labels.push('正解が語義辞書と正用例の出力語にない');
        if (!target.corpus) labels.push('正解が語義辞書と両方の出力語にない');
      }
    }
    const { hits, controlHits } = row.after;
    const selected = hits.filter(inferred);
    const check = subset => flags({ ...row, otak: { ...row.after, hits: subset } }, 'otak');
    const predicted = check(selected);
    const matched = check(hits).correct;
    const exclusive = predicted.correct && !check(hits.filter(h => !inferred(h))).correct;
    const onControl = controlHits.some(inferred);
    for (const name of labels) {
      if (!groups.has(name)) groups.set(name, {
        n: 0, families: new Set(), matchedFamilies: new Set(), correct: 0,
        suggested: 0, positioned: 0, predicted: 0, only: 0, control: 0, inferredControl: 0
      });
      const g = groups.get(name);
      g.n++;
      g.families.add(row.family);
      if (matched) {
        g.correct++;
        g.matchedFamilies.add(row.family);
      }
      if (selected.length) g.suggested++;
      if (predicted.position) g.positioned++;
      if (predicted.correct) g.predicted++;
      if (exclusive) g.only++;
      if (controlHits.length) g.control++;
      if (onControl) g.inferredControl++;
    }
  }
  function result() {
    return Object.fromEntries([...groups].map(([key, g]) => [key, {
      ...g, families: g.families.size, matchedFamilies: g.matchedFamilies.size
    }]));
  }
  return { add, result };
}

function main(args, round = 27) {
  assert(round === 27 || round === 28);
  const source = name => path.join(__dirname, '..', 'round' + round, name);
  const [option, directory, publicFile] = args;
  const verify = option === '--verify';
  assert(!args.length || option === '--input' && args.length === 2 || verify && args.length === 3,
    '引数なし、--input 入力ディレクトリ、または --verify 測定記録.json 公文書.jsonl');
  const manifest = require(source('manifest.json'));
  if (option === '--input') fs.mkdirSync(directory, { recursive: true });
  const batch = verify ? JSON.parse(fs.readFileSync(directory, 'utf8')) : undefined;
  assert.equal(manifest.parts.length, 50);
  if (verify) assert.equal(batch.results.length, manifest.parts.length);
  const catalog = require(source('coverage.json'));
  assert.equal(hash(JSON.stringify(catalog)), manifest.coverage);
  const { prior, examples } = priorInputs(round);
  assert.equal(examples.length, 2709);
  const counts = !option && counters(prior);
  const detail = !option && terms(prior, new Map(Object.entries(catalog)));
  const development = comparePrevious(examples, unpack(source('development.jsonl.gz'), manifest.development));
  const data = [], sample = [];
  for (const [i, part] of manifest.parts.entries()) {
    const name = 'part-' + String(i).padStart(3, '0') + '.jsonl';
    const rows = unpack(source(name + '.gz'), part.measured);
    assert.equal(rows.length, 6000);
    const input = inputs(rows);
    const raw = pack(input);
    assert.equal(hash(raw), part.source);
    if (option === '--input') fs.writeFileSync(path.join(directory, name), raw, { flag: 'wx' });
    if (verify) {
      const record = batch.results[i];
      assert.equal(record.name, name);
      assert.equal(record.source, part.source);
      assert.match(record.file, /^part-\d+-[a-f0-9]{64}\.jsonl$/);
      const bytes = fs.readFileSync(path.join(path.dirname(directory), record.file));
      assert.equal(hash(bytes), record.hash);
      pairEvidence(input, parse(bytes.toString('utf8'))).forEach((d, j) => assert.deepEqual(d, rows[j].after, input[j].id));
    }
    rows.forEach((r, j) => {
      data.push({ ...input[j], paired: !!r.before });
      if (r.before) sample.push(r);
      for (const d of [r.before, r.after]) if (d) assert.equal(d.control, d.controlHits.length, r.id);
      if (!option) {
        counts.add(r);
        detail.add(r);
      }
    });
  }
  validateInputs(data, prior);
  checkAllocation(data, 'r' + round);
  const gov = publicResults(manifest, publicFile, source, round);
  if (verify) console.log('600,300文書の本文・設定・公開診断・候補順が一致しました。');
  if (!option) console.log(JSON.stringify({
    pairs: counts.result(), terms: detail.result(), sample: report(sample, prior), public: gov,
    development: report(development, prior.slice(0, 75860))
  }, null, 2));
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { terms, main, priorInputs, unpack };
