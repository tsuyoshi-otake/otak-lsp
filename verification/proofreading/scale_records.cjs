// 1レコード1文書の測定値を入力に対応付け、診断だけを入力順に照合する。
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');

const digest = value => createHash('sha256').update(value).digest('hex');
const load = file => fs.readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));

function lookup(file, count) {
  const results = load(file);
  const byId = new Map(results.map(r => [r.key, r]));
  assert.equal(results.length, count);
  assert.equal(byId.size, count);
  const hash = createHash('sha256');
  function hits(key, text, preset) {
    const result = byId.get(key);
    assert(result, key);
    assert.equal(result.text, text, key);
    assert.equal(result.preset, preset, key);
    hash.update(JSON.stringify([key, result.hits]) + '\n');
    return result.hits;
  }
  return { hits, hash };
}

module.exports = { digest, load, lookup };
