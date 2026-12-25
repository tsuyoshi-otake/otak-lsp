const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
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

test('同じ選択範囲に重なる追加見出しを照合し、別の位置や件数超過を拒む', () => {
  const row = { id: 'X', bad: '荷物を煎れた。', good: '荷物を入れた。', otak: { preset: 'general' } };
  const sha256 = createHash('sha256').update(JSON.stringify([row.bad, row.good])).digest('hex');
  const result = { id: 'X', sha256, otak: { preset: 'general', hits: [], control: 0 },
    jr: { mode: 0, n: 2, v: 0, b: 0, control: 0, ranges: [[3, 4]],
      hits: [{ a: 3, b: 4 }, { a: 3, b: 6, match: '入れた', additional: true }] } };
  const [measured] = attachResults([row], [result], false);
  assert.equal(flags(measured, 'jr').correct, true);
  result.jr.n = 1;
  assert.throws(() => attachResults([row], [result], false));
  result.jr.n = 2;
  result.jr.hits[1].a = 4;
  assert.throws(() => attachResults([row], [result], false));
});

test('第12回の全文、出典URL、抜粋ハッシュは改善に使った第10・11回と重複しない', () => {
  const read = file => readFileSync(path.join(__dirname, file), 'utf8').trim().split('\n').map(l => JSON.parse(l));
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const texts = r => [normalize(r.bad), normalize(r.good)];
  const oldTexts = new Set(read('round10/pairs.jsonl').flatMap(texts));
  const oldUrls = new Set(require('./round10/sources.json').map(s => s.url));
  const oldHashes = new Set(read('round10/public.jsonl').map(r => r.sha256));
  for (const r of read('round12/pairs.jsonl')) assert(!texts(r).some(t => oldTexts.has(t)), r.id);
  for (const s of require('./round12/sources.json')) assert(!oldUrls.has(s.url), s.url);
  for (const r of read('round12/public.jsonl')) assert(!oldHashes.has(r.sha256), r.id);
});

test('第12回の記録だけを集計し、存在しない回を初回扱いしない', () => {
  const score = arg => execFileSync(process.execPath, [require.resolve('./score.cjs'), arg],
    { encoding: 'utf8', timeout: 10000, windowsHide: true, stdio: 'pipe' });
  const output = score('--round12');
  assert.match(output, /全体 3000 \[ 905, 821, 108 \] \[ 1568, 917, 440 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 127 34 0/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 117 27 7/);
  assert.throws(() => score('--round99'), /指定した比較回はありません/);
});

test('比較対象を固定した回では同一原文の結果だけを結合し、比較対象の上書きを拒む', () => {
  const row = { id: 'R', source: 1, sha256: 'a', jr: { mode: 4, n: 0, b: 0, v: 0, ms: 2, status: 'なし' } };
  const result = { id: 'R', sha256: 'a', otak: { preset: 'official-notice', ms: 1, status: 'なし' } };
  assert.equal(attachResults([row], [result], true, true)[0].jr, row.jr);
  assert.throws(() => attachResults([row], [{ ...result, jr: row.jr }], true, true));
  assert.throws(() => attachResults([row], [{ ...result, sha256: 'b' }], true, true));
  assert.throws(() => attachResults([row], [result], true));
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round13'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.match(output, /全体 3000 \[ 2751, 2708, 85 \] \[ 1568, 917, 440 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 113 0 0/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 117 27 7/);
});

test('3万組と法令3万文の集計が分割と整合し、目視判定は追加調整に使った100文を含まない', () => {
  const { baseline, latest } = require('./round13/scale.json');
  assert.deepEqual(latest.inputs, baseline.inputs);
  const sample = readFileSync(path.join(__dirname, 'round13/law-review.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(new Set(sample.map(r => r.sha256)).size, 100);
  sample.forEach((r, i) => assert.equal(r.id, 'R000_' + String(10 + i * 300).padStart(5, '0')));
  for (const [record, name, errors] of [[baseline, 'baseline', 10], [latest, 'current', 3]]) {
    for (const type of ['pairs', 'laws']) {
      assert.equal(record.all[type].count, 30000);
      for (const [key, n] of Object.entries(record.all[type])) {
        assert.equal(record.development[type][key] + record.held[type][key], n);
      }
    }
    for (const part of ['all', 'held']) {
      for (const [key, n] of Object.entries(record[part].pairs)) {
        assert.equal(Object.values(record.categories).reduce((sum, r) => sum + r[part][key], 0), n);
      }
    }
    assert.equal(sample.filter(r => r[name].reason).length, errors);
  }
});
