const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const { checkPublic, report, inputs, history, readPairs, load, hash, pack, restoreInitial } = require('../independent.cjs');
const { comparePrevious, publicRegression, termCoverage } = require('./score.cjs');

test('訂正の差分が未出でも、用語そのものが過去の文に含まれた場合を分ける', () => {
  const hits = { hits: [], control: 0, controlHits: [] };
  const pair = { id: 'T', family: '用語の取り違え・角速度→角加速度', kind: '用語の取り違え',
    bad: '角加速度の単位', good: '角速度の単位', before: hits, after: hits };
  const previous = { bad: '角速度の説明をよむ。', good: '角速度の説明を読む。' };
  assert.equal(termCoverage([pair], []).neither.n, 1);
  assert.equal(termCoverage([pair], [previous]).one.n, 1);
  assert.equal(termCoverage([pair], [previous, { bad: '角加速度と', good: '角加速度を' }]).both.n, 1);
  assert.equal(termCoverage([pair], [pair]).both.n, 0);
  assert.throws(() => termCoverage([{ ...pair, family: '不正' }], []));
});

test('旧問題での後退を直した後も、初回の結果を最終結果と取り違えない', () => {
  const a = { hits: [], control: 0, controlHits: [] };
  const b = { hits: [], control: 1, controlHits: [{ code: 'sample' }] };
  const current = [{ id: 'A', after: a, initial: b }, { id: 'B', after: a }];
  const original = [{ id: 'A', after: b }, { id: 'B', after: a }];
  const digest = hash(pack(original));
  assert.deepEqual(restoreInitial(current, digest), original);
  assert.equal(current[0].after, a);
  assert.throws(() => restoreInitial(current.slice(1), digest));
  assert.throws(() => restoreInitial([{ ...current[0], initial: a }, current[1]], digest));
});

test('新旧の判定を別々に集計し、版間で変わった指摘に前回の判定を流用しない', () => {
  const rows = load(path.join(__dirname, 'public.jsonl'));
  const sources = require('./sources.json');
  const rounds = [10, 12, 18, 20, 22, 24];
  const summary = checkPublic(rows, sources, rounds);
  for (const [i, group] of summary.entries()) {
    for (const v of ['before', 'after']) {
      assert.equal(Object.values(group[v]).reduce((n, value) => n + value), i === 2 ? 300 : 150);
    }
  }
  const example = rows.find(r => r.before.status !== r.after.status);
  assert(example);
  assert.notEqual(example.before.diagnosticHash, example.after.diagnosticHash);
  const wrong = rows.find(r => r.after.status === '誤');
  wrong.after.reason = [];
  assert.throws(() => checkPublic(rows, sources, rounds));
});

test('回帰試験は直前の修正版と照合し、過去の問題を今回の集計に混ぜない', () => {
  const base = [{ id: 'X', before: {}, after: { hits: [], control: 1 } }];
  const result = { id: 'X', after: { hits: [], control: 0, controlHits: [] } };
  assert.deepEqual(comparePrevious(base, [result])[0].before, base[0].after);
  assert.throws(() => comparePrevious(base, []));
  assert.throws(() => comparePrevious(base, [{ ...result, id: 'Y' }]));
  assert.throws(() => publicRegression(base, [{ ...result, id: 'Y' }]));
});

test('訂正内容の履歴には第24回も含め、型数と組数を区別する', () => {
  const previous = readPairs(path.join(__dirname, '../round24'), require('../round24/manifest.json'));
  const prior = history();
  const sample = previous.slice(0, 300);
  const old = report(sample, prior);
  const current = report(sample, prior.concat(inputs(previous)));
  assert(old['全体・未出'].n > 0);
  assert.equal(current['全体・未出'].n, 0);
  assert.equal(old['全体'].n, 300);
  assert(old['全体'].families < old['全体'].n);
});
