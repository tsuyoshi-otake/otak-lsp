// 独立試験の共通集計。言語サーバーが返した候補と、対照文に対する全指摘を版ごとに保存・照合する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const { flags } = require('./score.cjs');
const { change } = require('./round20/changes.cjs');

const hash = s => createHash('sha256').update(s).digest('hex');
const parse = text => text.trim().split('\n').map(JSON.parse);
const load = file => parse(fs.readFileSync(file, 'utf8'));
const pack = rows => rows.map(row => JSON.stringify(row)).join('\n') + '\n';
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const inputs = rows => rows.map(({ id, category, kind, family, bad, good }) => ({ id, category, kind, family, bad, good }));
const categories = ['誤字脱字', '同音異義語', '慣用句', '文法・敬語', '技術文書', '告示・通知', '解説・広報'];
const versions = ['before', 'after'];

function history(includeFresh = true) {
  const files = ['10/pairs', '12/pairs', '18/pairs', '19/holdout', '19/sealed',
    '20/pairs', '21/holdout', '22/pairs', '23/holdout'];
  if (includeFresh) files.push('23/fresh');
  return files.flatMap(n => load(path.join(__dirname, 'round' + n + '.jsonl')))
    .concat(require('./round17/holdout.cjs'));
}

function validateInputs(rows, prior) {
  const seen = new Set(prior.flatMap(({ bad, good }) => [normalize(bad), normalize(good)]));
  const ids = new Set();
  for (const { id, category, kind, family, bad, good } of rows) {
    assert(id && !ids.has(id) && categories.includes(category) && kind && family, id);
    ids.add(id);
    for (const text of [bad, good]) {
      const key = normalize(text);
      assert(key && !seen.has(key) && !/[\r\n]/u.test(text), id);
      seen.add(key);
    }
  }
}

function preset(category) {
  switch (category) {
    case '技術文書': return 'technical';
    case '告示・通知': return 'official-notice';
    case '解説・広報': return 'public-relations';
    default: return 'general';
  }
}

// 診断順や候補順も検査する。対照文に誤りを仮定せず、指摘が1件でもあれば数える。
function pairEvidence(rows, measured) {
  const byKey = new Map(measured.map(r => [r.key, r]));
  assert.equal(byKey.size, measured.length);
  assert.equal(measured.length, 2 * rows.length);
  return rows.map(r => {
    const [bad, good] = ['b', 'g'].map(suffix => {
      const doc = byKey.get(r.id + suffix);
      assert(doc && doc.text === (suffix === 'b' ? r.bad : r.good), r.id);
      assert.equal(doc.preset, preset(r.category), r.id);
      return doc.hits;
    });
    return { hits: bad, control: good.length, controlHits: good };
  });
}

function publicEvidence(row, doc) {
  assert.equal(doc.key, row.id);
  assert.equal(hash(doc.text), row.sha256, row.id);
  assert.equal(doc.preset, row.source <= 25 ? 'official-notice' : 'public-relations', row.id);
  return { codes: doc.hits.map(h => h.code), diagnosticHash: hash(JSON.stringify(doc.hits)) };
}

function summarize(rows) {
  const families = new Map();
  const gained = new Set(), lost = new Set();
  const result = { n: rows.length,
    changes: new Set(rows.map(change)).size, gained: 0, lost: 0, added: 0, removed: 0 };
  for (const version of versions) result[version] = { position: 0, correct: 0, control: 0, clean: 0 };
  for (const row of rows) {
    const [old, current] = versions.map(version => {
      const f = flags({ ...row, otak: row[version] }, 'otak');
      const counts = result[version];
      for (const key of ['position', 'correct', 'control']) counts[key] += Number(f[key]);
      if (f.correct && !f.control) counts.clean++;
      return f;
    });
    if (!old.correct && current.correct) {
      result.gained++;
      gained.add(row.family);
    }
    if (old.correct && !current.correct) {
      result.lost++;
      lost.add(row.family);
    }
    const family = families.get(row.family) ?? { correct: 0, n: 0 };
    family.correct += Number(current.correct);
    family.n++;
    families.set(row.family, family);
    if (!old.control && current.control) result.added++;
    if (old.control && !current.control) result.removed++;
  }
  return { ...result, families: families.size, gainedFamilies: gained.size, lostFamilies: lost.size,
    fullFamilies: [...families.values()].filter(f => f.correct === f.n).length,
    missedFamilies: [...families.values()].filter(f => !f.correct).length };
}

function report(rows, prior) {
  const seen = new Set(prior.map(change));
  const groups = new Map([['全体', rows], ...categories.map(c => [c, rows.filter(r => r.category === c)])]);
  for (const kind of ['用語の取り違え', '専門用語の誤記', '名詞の誤変換', '動詞の誤変換']) {
    groups.set(kind, rows.filter(r => r.kind === kind));
  }
  const result = {};
  for (const [label, part] of groups) {
    result[label] = summarize(part);
    result[label + '・未出'] = summarize(part.filter(r => !seen.has(change(r))));
  }
  return result;
}

function checkPublic(records, sources, previous = [10, 12, 18, 20, 22]) {
  const rounds = previous.map(n => path.join(__dirname, 'round' + n));
  const urls = new Set(rounds.flatMap(dir => require(path.join(dir, 'sources.json')).map(s => s.url)));
  const hashes = new Set(rounds.flatMap(dir => load(path.join(dir, 'public.jsonl')).map(r => r.sha256)));
  assert.equal(records.length, 300);
  assert.equal(sources.length, 50);
  for (const [i, s] of sources.entries()) {
    assert.equal(s.source, i + 1);
    assert(s.url && !urls.has(s.url));
    urls.add(s.url);
  }
  const results = [];
  for (const [i, r] of records.entries()) {
    assert.equal(r.id, 'R' + String(i + 1).padStart(4, '0'));
    assert.equal(r.source, Math.floor(i / 6) + 1);
    assert(/^[a-f0-9]{64}$/.test(r.sha256) && !hashes.has(r.sha256), r.id);
    hashes.add(r.sha256);
    if (r.status !== undefined || r.before.diagnosticHash === r.after.diagnosticHash) {
      // 旧形式の共通判定は全診断が一致した場合だけ使える。新版でも同じ出力は同じ判定にする。
      assert.deepEqual(r.before, r.after, r.id);
    }
    for (const version of versions) {
      const { status, reason } = r.status !== undefined ? r : r[version];
      assert(['なし', '参考', '保留', '誤'].includes(status), r.id);
      assert.equal(status === 'なし', !r[version].codes.length, r.id);
      assert(/^[a-f0-9]{64}$/.test(r[version].diagnosticHash), r.id);
      assert.equal(r[version].diagnosticHash === hash('[]'), status === 'なし', r.id);
      if (status === '誤' || status === '保留') assert(reason?.length, r.id);
    }
  }
  for (const part of [records.slice(0, 150), records.slice(150), records]) {
    const count = version => Object.fromEntries(['なし', '参考', '保留', '誤']
      .map(s => [s, part.filter(r => (r.status ?? r[version].status) === s).length]));
    results.push(part[0].status !== undefined ? count('after') : { before: count('before'), after: count('after') });
  }
  return results;
}

function readPairs(directory, manifest) {
  const rows = parse(gunzipSync(fs.readFileSync(path.join(directory, 'pairs.jsonl.gz'))).toString('utf8'));
  assert.equal(hash(pack(inputs(rows))), manifest.pairs);
  assert.equal(hash(pack(rows)), manifest.measured);
  return rows;
}

// 初回測定後に旧問題の回帰を修正した場合も、初回と最終版を別々に復元できるようにする。
function restoreInitial(rows, expected) {
  const initial = rows.map(({ initial, ...row }) => {
    if (initial !== undefined) {
      assert.equal(initial.control, initial.controlHits.length, row.id);
      row.after = initial;
    }
    return row;
  });
  assert.equal(hash(pack(initial)), expected);
  return initial;
}

function run(args, directory, prior, previous, roundDetails) {
  const manifest = require(path.join(directory, 'manifest.json'));
  const rows = readPairs(directory, manifest);
  const records = load(path.join(directory, 'public.jsonl'));
  const sources = require(path.join(directory, 'sources.json'));
  assert.equal(rows.length, 30000);
  assert.equal(hash(JSON.stringify(sources)), manifest.sources);
  assert.equal(hash(pack(records)), manifest.public);
  const passages = records.map(({ id, source, location, length, sha256 }) => ({ id, source, location, length, sha256 }));
  assert.equal(hash(pack(passages)), manifest.passages);
  for (const row of rows) {
    for (const version of versions) {
      assert.equal(row[version].control, row[version].controlHits.length, row.id);
    }
  }
  validateInputs(rows, prior);
  const publicCounts = checkPublic(records, sources, previous);
  if (args.length === 2 && args[0] === '--input') {
    fs.writeFileSync(args[1], pack(inputs(rows)), { flag: 'wx' });
    return;
  }
  if (args.length === 3 && args[0] === '--verify') {
    const measured = pairEvidence(rows, load(args[1]));
    measured.forEach((r, i) => assert.deepEqual(r, rows[i].after, rows[i].id));
    const gov = load(args[2]);
    assert.equal(gov.length, records.length);
    records.forEach((r, i) => assert.deepEqual(publicEvidence(r, gov[i]), { codes: r.after.codes, diagnosticHash: r.after.diagnosticHash }, r.id));
    console.log('60,300文書の本文・設定・診断が一致しました。');
    return;
  }
  assert.equal(args.length, 0, '引数なし、--input 出力.jsonl、または --verify 人工例.jsonl 公文書.jsonl');
  const details = roundDetails(manifest, rows);
  const initial = manifest.initialMeasured
    ? report(restoreInitial(rows, manifest.initialMeasured), prior) : undefined;
  console.log(JSON.stringify({ pairs: report(rows, prior), public: publicCounts, ...details, initial }, null, 2));
}

module.exports = { hash, history, inputs, load, pack, parse, checkPublic, pairEvidence, publicEvidence,
  readPairs, report, summarize, validateInputs, restoreInitial, run };
