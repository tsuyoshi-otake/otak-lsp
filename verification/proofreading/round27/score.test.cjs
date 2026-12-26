const { test } = require('node:test');
const assert = require('node:assert/strict');
const { terms } = require('./score.cjs');
const row = { id: 'T1', category: '技術文書', kind: '用語の取り違え',
  bad: '青空値を測る。', good: '星空値を測る。', family: '用語の取り違え・星空値→青空値' };
const hit = { a: 0, b: 3, code: 'term-notation', message: '文脈から「星空値」を候補に挙げました。', suggestions: ['星空値'], fixes: [] };
const measure = (hits, controls = []) => ({ ...row, after: { hits, control: controls.length, controlHits: controls } });
const names = new Map([['青空値', { lexicon: true }], ['星空値', { lexicon: false, usage: false, corpus: false }]]);

test('未出の訂正と未登録の正解語を別々に数え、競合する候補と対照側の指摘を区別する', () => {
  const counter = terms([], names);
  counter.add(measure([hit]));
  counter.add(measure([hit, { ...hit, code: 'typo' }], [hit]));
  counter.add(measure([{ ...hit, suggestions: ['夕空値'] }]));
  counter.add(measure([{ ...hit, message: '別の判定' }]));
  const result = counter.result();
  assert.deepEqual(result.全体, { n: 4, families: 1, matchedFamilies: 1, correct: 3,
    suggested: 3, positioned: 3, predicted: 2, only: 1, control: 1, inferredControl: 1 });
  assert.deepEqual(result.訂正未出, result.全体);
  assert.equal(result.両語が語義辞書外, undefined);
  assert.deepEqual(result.正解が語義辞書と両方の出力語にない, result.全体);
});

test('提案が誤用語以外の位置に出た場合は位置一致に含めない', () => {
  const counter = terms([], names);
  counter.add(measure([{ ...hit, a: 4, b: 6, suggestions: ['計る'] }]));
  const result = counter.result().全体;
  assert.equal(result.suggested, 1);
  assert.equal(result.positioned, 0);
  assert.equal(result.predicted, 0);
});

test('同じ最小差分を含む別文脈は未出としない。対応する語がない記録は拒否する', () => {
  const counter = terms([{ bad: '前の青空点', good: '前の星空点' }], names);
  counter.add(measure([hit]));
  assert.equal(counter.result().訂正未出, undefined);
  assert.equal(counter.result().正解が語義辞書外.correct, 1);
  assert.throws(() => terms([], new Map()).add(measure([hit])));
  assert.throws(() => counter.add({ ...measure([hit]), family: '用語の取り違え・別の語→青空値' }));
});

test('語義に収録されていなくても公開記事の出力語にある場合を区別する', () => {
  const lexicon = new Map(names);
  lexicon.set('星空値', { lexicon: false, usage: false, corpus: true });
  const sums = terms([], lexicon);
  sums.add(measure([hit]));
  const groups = sums.result();
  assert.equal(groups.正解が語義辞書外かつ公開記事由来の出力語にある.predicted, 1);
  assert.equal(groups.正解が正用例由来の出力語にある, undefined);
  assert.equal(groups.正解が語義辞書と両方の出力語にない, undefined);
});
