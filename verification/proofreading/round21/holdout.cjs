// 第21回の追加60組を既存の比較と同じ「1箇所の置換で全文が復元できる」条件で採点する。
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { change } = require('../round20/changes.cjs');
const { summarize } = require('../score.cjs');

function read(file) {
  return readFileSync(file, 'utf8').trimEnd().split('\n').map(JSON.parse);
}

function score(fresh = []) {
  assert(fresh.length === 0 || fresh.length === 2, '無効時、有効時の順に両方の結果を指定してください');
  const previous = ['round10/pairs', 'round12/pairs', 'round18/pairs', 'round19/holdout', 'round19/sealed', 'round20/pairs']
    .flatMap(name => read(path.join(__dirname, '..', name + '.jsonl'))).concat(require('../round17/holdout.cjs'));
  const pastTexts = new Set(previous.flatMap(r => [r.bad, r.good]));
  const pastChanges = new Set(previous.map(change));
  const rows = read(path.join(__dirname, 'holdout.jsonl'));
  const texts = rows.flatMap(r => [r.bad, r.good]);
  assert.equal(rows.length, 60);
  assert.equal(new Set(texts).size, 120);
  assert.equal(new Set(rows.map(r => r.id)).size, 60);
  assert(texts.every(text => !pastTexts.has(text)));
  const unseen = rows.filter(r => !pastChanges.has(change(r)));
  const results = {};
  for (const [index, mode] of ['disabled', 'enabled'].entries()) {
    if (fresh.length) {
      const input = read(fresh[index]);
      assert.equal(input.length, 120);
      const lookup = new Map(input.map(r => [r.key, r]));
      for (const row of rows) {
        const bad = lookup.get(row.id + 'b'), good = lookup.get(row.id + 'g');
        assert.equal(bad.text, row.bad);
        assert.equal(good.text, row.good);
        assert.equal(bad.preset, 'general');
        assert.equal(good.preset, 'general');
        row[mode] = { hits: bad.hits, control: good.hits.length };
      }
    }
    const count = list => summarize(list.map(row => ({ ...row, otak: row[mode] })), 'otak');
    results[mode] = { all: count(rows), unseen: count(unseen) };
  }
  return { unseen: unseen.length, ...results };
}

if (require.main === module) console.log('新規60組（位置・候補・対照文）', score(process.argv.slice(2)));
module.exports = { score };
