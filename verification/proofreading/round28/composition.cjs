// 名称を組み立てる別試験。第28回の30万組には加えない。
const assert = require('node:assert/strict');
const path = require('node:path');
const { hash, load, pack, pairEvidence, summarize, validateInputs } = require('../independent.cjs');
const { flags } = require('../score.cjs');

function summarizeNames(rows) {
  return {
    ...summarize(rows),
    inLexicon: rows.filter(r => r.registered.lexicon).length,
    inOutputs: rows.filter(r => r.registered.corpus || r.registered.usage).length,
    matches: rows.filter(r => flags({ ...r, otak: r.after }, 'otak').correct).map(r => r.id)
  };
}

const rows = load(path.join(__dirname, 'composition.jsonl'));
assert.equal(rows.length, 48);
assert.equal(hash(pack(rows)), require('./manifest.json').composition);
validateInputs(rows, []);
for (const row of rows) assert(row.target && row.good.includes(row.target), row.id);
assert(process.argv.length <= 3, '引数なし、または再測定した診断のJSONLファイルを指定してください。');
if (process.argv[2]) {
  const actual = pairEvidence(rows, load(process.argv[2]));
  rows.forEach((row, i) => assert.deepEqual(actual[i], row.after, row.id));
}
const kinds = [...new Set(rows.map(r => r.kind))];
console.log(JSON.stringify({ 全体: summarizeNames(rows),
  ...Object.fromEntries(kinds.map(k => [k, summarizeNames(rows.filter(r => r.kind === k))])) }, null, 2));
