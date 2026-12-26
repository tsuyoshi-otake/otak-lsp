// 第28回の先頭区画から分野別に半数を選び、同じ順序で旧版と新版を測る。
// 保管するのは時間とメモリーの数値。公文書の本文や取得先のローカルパスは含めない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { inputs, load, pack, hash, pairEvidence, publicEvidence } = require('../independent.cjs');
const { unpack } = require('../round27/score.cjs');
const { restore } = require('./score.cjs');

function sample(rows) {
  const counts = new Map();
  return rows.filter(row => {
    const key = row.category === '技術文書' ? row.kind : row.category;
    const index = counts.get(key) ?? 0;
    counts.set(key, index + 1);
    return index % 2 === 0;
  });
}

function stats(ms) {
  assert(ms.length > 0 && ms.every(t => Number.isFinite(t) && t >= 0));
  const sorted = [...ms].sort((a, b) => a - b);
  const percentile = q => sorted[Math.ceil(sorted.length * q) - 1];
  return { n: ms.length, median: percentile(.5), p95: percentile(.95), mean: ms.reduce((a, b) => a + b) / ms.length };
}

function readTrial(before, after, log, rows, isPublic) {
  const memory = fs.readFileSync(log, 'utf8').trim().split('\n').filter(line => line.startsWith('{')).map(JSON.parse);
  assert.equal(memory.length, 2);
  const result = {};
  for (const label of ['before', 'after']) {
    const record = memory.find(r => r.label === label);
    const { peakMiB, idleMiB, cpuSeconds } = record;
    assert([peakMiB, idleMiB, cpuSeconds].every(n => Number.isFinite(n) && n > 0));
    const docs = load(label === 'before' ? before : after);
    assert.equal(docs.length, rows.length * (isPublic ? 1 : 2));
    if (isPublic) {
      rows.forEach((r, i) => {
        const { codes, diagnosticHash } = r[label];
        assert.deepEqual(publicEvidence(r, docs[i]), { codes, diagnosticHash }, r.id);
      });
    } else {
      const evidence = pairEvidence(rows, docs);
      rows.forEach((r, i) => {
        assert.equal(docs[2 * i].key, r.id + 'b');
        assert.equal(docs[2 * i + 1].key, r.id + 'g');
        assert.deepEqual(evidence[i], r[label], r.id);
      });
    }
    result[label] = { peakMiB, idleMiB, cpuSeconds, ms: docs.map(r => r.ms) };
  }
  return result;
}

function main(args) {
  const [mode, ...files] = args;
  const first = require('../round28/manifest.json').parts[0];
  const previous = unpack(path.join(__dirname, '../round28/part-000.jsonl.gz'), first.measured);
  const selection = inputs(sample(previous));
  assert.equal(selection.length, 3000);
  if (mode === '--input' && files.length === 1) {
    fs.writeFileSync(files[0], pack(selection), { flag: 'wx' });
    return;
  }
  const manifest = require('./manifest.json');
  const parallel = mode === '--parallel' || mode === '--record-parallel';
  const save = path.join(__dirname, parallel ? 'timing-parallel.json' : 'timing.json');
  if ((mode === '--record' || mode === '--record-parallel') && files.length === 6) {
    const part = manifest.parts[0];
    const delta = part.changed ? unpack(path.join(__dirname, 'part-000.jsonl.gz'), part.delta) : [];
    const latest = restore(previous, delta, part.measured);
    const rows = sample(previous.map((r, i) => ({ ...r, before: r.after, after: latest[i] })));
    const gov = load(path.join(__dirname, 'public.jsonl'));
    assert.equal(hash(pack(gov)), manifest.public);
    const data = { sample: hash(pack(selection)), public: manifest.public,
      pairs: readTrial(...files.slice(0, 3), rows, false), passages: readTrial(...files.slice(3), gov, true) };
    fs.writeFileSync(save, JSON.stringify(data) + '\n', { flag: 'wx' });
  } else assert(!args.length || mode === '--parallel' && !files.length,
    '引数なし、--parallel、--input 出力.jsonl、または --record / --record-parallel 旧人工 新人工 計測ログ 旧公文書 新公文書 計測ログ');
  const data = JSON.parse(fs.readFileSync(save, 'utf8'));
  assert.equal(data.sample, hash(pack(selection)));
  assert.equal(data.public, manifest.public);
  const summary = {};
  for (const key of ['pairs', 'passages']) {
    summary[key] = {};
    for (const label of ['before', 'after']) {
      const { ms, ...memory } = data[key][label];
      assert.equal(ms.length, key === 'pairs' ? 6000 : 300);
      summary[key][label] = { ...stats(ms), ...memory };
    }
  }
  console.log(JSON.stringify(summary, null, 2));
}
if (require.main === module) main(process.argv.slice(2));
module.exports = { sample, stats };
