const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { difference, overlaps, flags, quantiles, attachResults } = require('./score.cjs');

test('UTF-16位置の扱いを両製品でそろえ、差分の両端が同じ文字なら両方を認める', () => {
  assert.deepEqual(difference('😀はは。', '😀は。'), [2, 4]);
  for (const a of [2, 3]) {
    const hit = { a, b: a + 1 };
    const row = { bad: '😀はは。', good: '😀は。',
      otak: { hits: [{ ...hit, suggestions: [], fixes: [''] }], control: 0 },
      jr: { hits: [{ ...hit, match: '' }], control: 0 } };
    assert.deepEqual(flags(row, 'jr'), flags(row, 'otak'));
    assert.equal(flags(row, 'jr').correct, true);
  }
});

test('脱字の境界に触れた指摘と、離れた指摘を区別する', () => {
  const diff = difference('手洗う', '手を洗う');
  assert.deepEqual(diff, [1, 1]);
  assert.equal(overlaps(diff, { a: 0, b: 1 }), true);
  assert.equal(overlaps(diff, { a: 1, b: 2 }), true);
  assert.equal(overlaps(diff, { a: 2, b: 3 }), false);
});

test('関係の薄い指摘と、上位3件から外れた置換を候補一致に加えない', () => {
  const item = { bad: '入力する。', good: '出力する。',
    otak: { hits: [{ a: 0, b: 2, suggestions: ['語を確認', '入力', '出', '出力'], fixes: [] }], control: 2 } };
  assert.deepEqual(flags(item, 'otak'), { position: true, correct: false, control: true });
  item.otak.hits[0].suggestions = ['「出力」に変更する'];
  assert.equal(flags(item, 'otak').correct, true);
  item.jr = { hits: [{ a: 0, b: 2, match: '入力' }], control: 0 };
  assert.throws(() => flags(item, 'jr'));
});

test('分位点は昇順の順位を切り上げる', () => {
  assert.equal(quantiles([4, 1, 3, 2]), '2.00 / 4.00');
});

test('再測定した位置と候補だけを使い、入力差し替え、欠落、範囲の食い違いを拒む', () => {
  const row = { id: 'X', bad: '海藻を読む。', good: '回想を読む。', otak: { preset: 'general' },
    jr: { hits: [{ a: 0, b: 2, match: '回想' }] } };
  const sha256 = createHash('sha256').update(JSON.stringify([row.bad, row.good])).digest('hex');
  const result = { id: 'X', sha256, otak: { preset: 'general', hits: [], control: 0 },
    jr: { mode: 0, n: 1, v: 0, b: 0, control: 0, ranges: [[0, 0]], hits: [{ a: 0, b: 2 }] } };
  const [current] = attachResults([row], [result], false);
  assert.equal(flags(current, 'jr').correct, false);
  assert.throws(() => attachResults([{ ...row, good: '回想を読んだ。' }], [result], false));
  assert.throws(() => attachResults([row], [], false));
  result.jr.ranges = [[1, 2]];
  assert.throws(() => attachResults([row], [result], false));
  result.jr.ranges = [[0, 3]];
  assert.throws(() => attachResults([row], [result], false));
});

test('公文書の出典に対応しない設定と未判定の結果を拒む', () => {
  const row = { id: 'R', source: 31, sha256: 'x' };
  const result = { id: 'R', sha256: 'x',
    otak: { preset: 'public-relations', ms: 1, status: 'なし' },
    jr: { mode: 5, n: 0, b: 0, v: 0, ms: 2, status: 'なし' } };
  assert.equal(attachResults([row], [result], true)[0].source, 31);
  assert.throws(() => attachResults([{ ...row, source: 2 }], [result], true));
  result.otak.status = '';
  assert.throws(() => attachResults([row], [result], true));
});
