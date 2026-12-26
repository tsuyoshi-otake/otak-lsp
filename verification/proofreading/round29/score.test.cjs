const test = require('node:test');
const assert = require('node:assert/strict');
const { hash, pack } = require('../independent.cjs');
const { changes, restore, outcomes } = require('./score.cjs');
const { sample, stats } = require('./timing.cjs');
const { inspect } = require('./prediction.cjs');

const none = { hits: [], control: 0, controlHits: [] };
const hit = { a: 0, b: 2, suggestions: ['電流', '電荷'], fixes: [] };
const proposal = { hits: [hit], control: 1, controlHits: [hit] };
const rows = [{ id: 'A', after: none }, { id: 'B', after: proposal }];

test('計時対象を分野内で交互に採り、技術の取り違えと誤記を分ける', () => {
  const data = ['取り違え', '誤記', '誤記', '取り違え', '誤記']
    .map((kind, i) => ({ id: i, category: '技術文書', kind }));
  assert.deepEqual(sample(data).map(r => r.id), [0, 1, 4]);
  const values = [6, 8, 4, 2];
  assert.deepEqual(stats(values), { n: 4, median: 4, p95: 8, mean: 5 });
  assert.deepEqual(values, [6, 8, 4, 2]);
  assert.throws(() => stats([-1]));
});

test('同じ指摘は保存し直さず、候補順や対照文の変化は区別する', () => {
  const current = [none, { ...proposal, hits: [{ ...hit, suggestions: ['電荷', '電流'] }] }];
  const delta = changes(rows, current);
  assert.deepEqual(delta, [{ id: 'B', after: current[1] }]);
  assert.deepEqual(restore(rows, delta, hash(pack(current))), current);
  assert.equal(changes(rows, [none, { ...proposal, controlHits: [], control: 0 }]).length, 1);
});

test('同じ語が二度ある文では、置換して全文が一致した位置だけを数える', () => {
  const pair = { kind: '用語の取り違え', family: '用語の取り違え・電流→電圧',
    bad: '電圧と電圧。', good: '電圧と電流。' };
  const predictor = {
    locateTechnicalSubject: () => ({ name: '電圧', start: 0, end: 2 }),
    inferTechnicalTerm: (text, loadModels) => text === '電圧と電圧' && loadModels()?.usage === 1
      ? { start: 3, end: 5, replacement: '電流' } : undefined
  };
  assert.deepEqual(inspect([pair], predictor, { usage: 1, corpus: 2 }, null), {
    n: 1, located: 0, elsewhere: 1, correct: 1, wrong: 0, control: 0,
    constructed: 0, usageOnly: 1, corpusOnly: 0, eitherIndex: 0
  });
});

test('差分の欠落、重複、別の入力への適用と対照件数の不整合を拒否する', () => {
  const delta = [{ id: 'A', after: proposal }];
  const digest = hash(pack([proposal, proposal]));
  assert.throws(() => restore(rows, [], digest));
  assert.throws(() => restore(rows, delta.concat(delta), digest));
  assert.throws(() => restore(rows, delta.concat({ id: 'C', after: none }), digest));
  const broken = { ...proposal, control: 0 };
  assert.throws(() => restore(rows, [{ id: 'A', after: broken }], hash(pack([broken, proposal]))));
});

test('正解の増減と対照文への指摘の増減を、相殺せず別々に数える', () => {
  const stats = outcomes();
  const pair = { bad: '電圧を測る', good: '電流を測る', category: '技術文書', kind: '用語の取り違え' };
  stats.add({ ...pair, before: none, after: proposal });
  stats.add({ ...pair, before: proposal, after: none });
  stats.add({ ...pair, before: none, after: none });
  assert.deepEqual(stats.totals.全体, { gained: 1, lost: 1, added: 1, removed: 1 });
  assert.deepEqual(stats.totals.用語の取り違え, stats.totals.全体);
});
