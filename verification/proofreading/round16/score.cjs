// node score.cjs 入力ディレクトリ 問題と対照文の出力 原文の出力 [--verify|--verify-baseline|--verify-initial]
const assert = require('node:assert/strict');
const path = require('node:path');
const { load } = require('../scale_records.cjs');
const { scan } = require('../round15/score.cjs');
const dictionary = require('./sources.json').dictionary;

function add(bucket, row) {
  for (const [key, n] of Object.entries(row)) bucket[key] = (bucket[key] ?? 0) + Number(n);
}

function reviewSummary(rows, version) {
  const totals = {};
  for (const row of rows) {
    const result = row[version];
    assert(Array.isArray(result.codes) && Array.isArray(result.reason));
    assert(!result.reason.length || result.codes.length);
    const counts = { count: 1, flagged: Number(result.codes.length > 0),
      incorrect: Number(result.reason.length > 0), reasons: result.reason.length, diagnostics: result.codes.length };
    for (const label of [row.category, '合計']) add(totals[label] ??= {}, counts);
  }
  return totals;
}

async function score(root, pairFile, publicFile, option) {
  assert([undefined, '--verify', '--verify-baseline', '--verify-initial'].includes(option));
  const version = !option || option === '--verify' ? 'current' : option.slice('--verify-'.length);
  const review = load(path.join(__dirname, 'public-review.jsonl'));
  const publicIds = new Map();
  const omitted = new Set(dictionary.missing);
  const absent = new Set(dictionary.unmentioned);
  const missing = {}, unmentioned = {}, missingKinds = {};
  const pairs = await scan(root, pairFile, true, undefined, version, (row, counts) => {
    if (row.category !== '慣用句' || !omitted.has(row.family)) return;
    const metrics = { count: 1, ...counts };
    add(missing, metrics);
    add(missingKinds[row.kind] ??= {}, metrics);
    if (absent.has(row.family)) add(unmentioned, metrics);
  });
  const laws = await scan(root, publicFile, false, option && review, version, row => {
    if (!publicIds.has(row.category)) publicIds.set(row.category, new Set());
    publicIds.get(row.category).add(row.law.split('_')[0]);
  });
  const sources = Object.fromEntries([...publicIds].map(([key, ids]) => [key, ids.size]));
  assert.equal(laws.categories['法令'].count, 200000);
  assert.equal(laws.categories['国会会議録'].count, 100000);
  assert.equal(missing.count, omitted.size * 1000);
  assert.equal(unmentioned.count, absent.size * 1000);
  const result = { pairs, laws, sources, missing, missingKinds, unmentioned };
  if (option) {
    const reviewed = reviewSummary(review, version);
    assert.equal(reviewed['合計'].diagnostics, laws.sample.diagnostics);
    assert.equal(reviewed['合計'].flagged, laws.sample.flagged);
    assert.deepEqual({ ...result, reviewed }, require('./results.json')[version]);
  }
  return result;
}

if (require.main === module) {
  score(...process.argv.slice(2)).then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => { console.error(error); process.exitCode = 1; });
}

module.exports = { reviewSummary, score };
