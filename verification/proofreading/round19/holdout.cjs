// 第19回の追加試験。再測定した場合は measure.cjs の出力を第1引数に渡す。
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { summarize } = require('../score.cjs');

const load = file => readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));
const hashes = {
  holdout: 'ff430d14b45d1191f106feceb9c5a4ab7ccc520e3358fd1fdf8ae21b2c2a9026',
  sealed: '50c68389e413680ff92b4753c55bbdcd2c3f8b081fe9c7c87ee1f155d3d83860',
};

function score(name, file) {
  assert(Object.hasOwn(hashes, name), '追加試験は holdout または sealed を指定してください');
  const pairs = load(join(__dirname, name + '.jsonl'));
  const inputs = pairs.map(({ id, kind, bad, good }) => JSON.stringify({ id, kind, bad, good })).join('\n') + '\n';
  assert.equal(createHash('sha256').update(inputs).digest('hex'), hashes[name], '追加試験の入力が変わっています');
  assert.equal(new Set(pairs.map(r => r.id)).size, 160);
  for (const row of pairs) {
    assert.equal(row.preset, ({ 技術: 'technical', 公用文: 'official-notice' })[row.kind] ?? 'general');
    for (const key of ['release', 'otak']) assert(Number.isInteger(row[key].control) && row[key].control >= 0);
  }
  if (file) {
    const records = load(file);
    const results = new Map(records.map(r => [r.key, r]));
    assert.equal(records.length, 320);
    assert.equal(results.size, records.length);
    for (const r of pairs) {
      const bad = results.get(r.id + 'b'), good = results.get(r.id + 'g');
      assert.equal(bad.text, r.bad);
      assert.equal(good.text, r.good);
      assert.equal(bad.preset, r.preset);
      assert.equal(good.preset, r.preset);
      r.otak = { hits: bad.hits, control: good.hits.length };
    }
  }
  const groups = ['名詞', '重複', '技術', '公用文', '計'];
  return groups.map(name => {
    const list = name === '計' ? pairs : pairs.filter(r => r.kind === name);
    assert.equal(list.length, name === '計' ? 160 : 40);
    // 公開版も改善版も同じ言語サーバー用の候補抽出・単独修正の条件で採点する。
    const release = list.map(r => ({ ...r, otak: r.release }));
    return [name, list.length, summarize(release, 'otak'), summarize(list, 'otak')];
  });
}

if (require.main === module) {
  console.log('追加試験 / 組数 / v1.0.34（位置・候補・対照文） / 改善版（同順）');
  for (const group of score(process.argv[2], process.argv[3])) console.log(...group);
}
module.exports = { score };
