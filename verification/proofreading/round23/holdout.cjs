// 各段階の実装を固定した後に開いた追加問題。第22回の比較には合算しない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { change } = require('../round20/changes.cjs');
const { summarize } = require('../score.cjs');

const read = name => fs.readFileSync(path.join(__dirname, name + '.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const inputGroups = [
  ['技術文書', 'technical', 'T', 0], ['誤字脱字', 'general', 'G', 0],
  ['告示・通知', 'official-notice', 'P', 0], ['解説・広報', 'public-relations', 'P', 400]
];

function score(stage = 'first') {
  assert(['first', 'retest', 'fresh'].includes(stage));
  const fresh = stage === 'fresh';
  const versions = ['before', stage === 'retest' ? 'final' : 'after'];
  const history = ['10/pairs', '12/pairs', '18/pairs', '19/holdout', '19/sealed', '20/pairs', '21/holdout', '22/pairs']
    .flatMap(name => read('../round' + name)).concat(require('../round17/holdout.cjs'));
  if (fresh) history.push(...read('holdout'));
  const texts = new Set(history.flatMap(r => [normalize(r.bad), normalize(r.good)]));
  if (fresh) for (const r of read('controls')) texts.add(normalize(r.text));
  const seen = new Set(history.map(change));
  const rows = read(fresh ? 'fresh' : 'holdout');
  const controls = read(fresh ? 'fresh-controls' : 'controls');
  assert.equal(rows.length, 160);
  assert.equal(controls.length, 40);
  assert.equal(new Set([...rows, ...controls].map(r => r.id)).size, 200);
  for (const text of [...rows.flatMap(r => [r.bad, r.good]), ...controls.map(r => r.text)]) {
    const key = normalize(text);
    assert(key && !texts.has(key), '正規化した文が重複しています');
    texts.add(key);
  }
  const count = list => [list.length, ...versions.map(key => summarize(list.map(r =>
    ({ bad: r.bad, good: r.good, otak: r[key] })), 'otak'))];
  const result = {};
  for (const [name, preset, prefix, offset] of inputGroups) {
    const list = rows.filter(r => r.id[0] === prefix && +r.id.slice(1) > offset && +r.id.slice(1) <= offset + 40);
    assert.equal(list.length, 40);
    for (const row of list) {
      assert.equal(row.category, name, row.id);
      for (const run of versions.map(key => row[key])) {
        assert.equal(run.preset, preset, row.id);
        assert(Number.isInteger(run.control) && run.control >= 0);
      }
    }
    result[name] = count(list);
    result[name + '（同じ訂正なし）'] = count(list.filter(r => !seen.has(change(r))));
  }
  for (const r of controls) {
    assert.match(r.id, /^R\d{4}$/);
    assert.equal(r.preset, +r.id.slice(1) <= 150 ? 'official-notice' : 'public-relations');
  }
  result['全体'] = count(rows);
  result['過去に同じ訂正なし'] = count(rows.filter(r => !seen.has(change(r))));
  result['別作の公用文への指摘'] = [controls.length, ...versions.map(key =>
    controls.filter(r => r[key].length > 0).length)];
  return result;
}

if (require.main === module) {
  console.log('件数・公開版・開発版（位置、候補、対照）');
  console.log('最初の160組を初めて測ったとき', score());
  console.log('同じ160組で追加調整した後', score('retest'));
  console.log('追加調整後の別の160組', score('fresh'));
}
module.exports = { score };
