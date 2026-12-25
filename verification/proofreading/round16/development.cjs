// 第15回の原文を復元したディレクトリから、開発時に使った標本だけを再検査する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { records } = require('../round15/score.cjs');
const { flags } = require('../score.cjs');
const { load, digest } = require('../scale_records.cjs');

async function build(root) {
  const pairs = [], originals = [];
  let i = 0;
  for await (const row of records(join(root, 'stress.jsonl'))) {
    if (i >= 200000) break;
    if (i % 100 === 13 || i % 100 === 72) pairs.push(row);
    i++;
  }
  const sample = load(join(__dirname, '../round15/law-review.jsonl')).filter(row => row.current.reason.length);
  const ids = new Map(sample.map(row => [row.id, row.sha256]));
  for await (const row of records(join(root, 'laws.jsonl'))) {
    if (!ids.has(row.id)) continue;
    assert.equal(digest(row.text), ids.get(row.id));
    originals.push({ id: 'R000_dev' + originals.length, text: row.text });
  }
  assert.equal(pairs.length, 4000);
  assert.equal(originals.length, 33);
  return { pairs, originals };
}

function check(pairs, originals, raw) {
  const kinds = {}, totals = {};
  assert.equal(raw.length, 2 * pairs.length + originals.length);
  function hits(result, key, text, preset) {
    assert.equal(result.key, key);
    assert.equal(result.text, text);
    assert.equal(result.preset, preset);
    assert(Array.isArray(result.hits));
    return result.hits;
  }
  for (const [i, row] of pairs.entries()) {
    const wrong = hits(raw[i * 2], row.id + 'b', row.bad, 'general');
    const right = hits(raw[i * 2 + 1], row.id + 'g', row.good, 'general');
    const score = flags({ ...row, otak: { hits: wrong, control: right.length } }, 'otak');
    const key = row.category === '慣用句' ? '慣用句/' + row.kind : row.category;
    for (const bucket of [totals, kinds[key] ??= {}]) {
      bucket.count = (bucket.count ?? 0) + 1;
      for (const [k, value] of Object.entries(score)) bucket[k] = (bucket[k] ?? 0) + Number(value);
    }
  }
  const offset = 2 * pairs.length;
  for (const [i, row] of originals.entries()) hits(raw[offset + i], row.id, row.text, 'official-notice');
  const hash = part => digest(JSON.stringify(part.map(row => [row.key, row.hits])));
  return { totals, kinds, inputs: digest(JSON.stringify(pairs)), diagnostics: hash(raw.slice(0, offset)),
    publicDiagnostics: hash(raw.slice(offset)) };
}

async function main(root, file, option) {
  const { pairs, originals } = await build(root);
  if (!option) {
    fs.writeFileSync(file, pairs.concat(originals).map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
    return;
  }
  assert(['--verify', '--verify-initial', '--verify-baseline'].includes(option));
  const key = option === '--verify' ? 'current' : option.slice('--verify-'.length);
  const { publicIncorrect, ...expected } = require('./results.json').development[key];
  assert.deepEqual(check(pairs, originals, load(file)), expected);
  console.log('診断が保存結果と一致しました。前回の誤指摘が残ると判定した文数', publicIncorrect);
}

main(...process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
