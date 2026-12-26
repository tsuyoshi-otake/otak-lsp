const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { difference, overlaps, flags, quantiles, attachResults, compareRuns } = require('./score.cjs');

test('性能比較は時間だけを除き、位置や候補順の違い、欠落、重複を見逃さない', () => {
  const hit = { a: 1, b: 3, suggestions: ['家事', '加持'] };
  const row = { key: 'sample', text: 'お火事', ms: 2, preset: 'general', hits: [hit] };
  const other = { ...row, key: 'other', ms: 4 };
  const [, result] = compareRuns([row, other], [{ ...row, ms: 1 }, other]);
  assert.deepEqual(result, { documents: 2, meanMs: '2.50', medianAndP95Ms: '1.00 / 4.00' });
  for (const change of [{ a: 0 }, { suggestions: ['加持', '家事'] }]) {
    assert.throws(() => compareRuns([row], [{ ...row, hits: [{ ...hit, ...change }] }]));
  }
  assert.throws(() => compareRuns([row], []));
  assert.throws(() => compareRuns([row, row], [row, row]));
  assert.throws(() => compareRuns([], []));
});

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

test('新規測定の全文・出典・抜粋は過去の直接比較と重複しない', () => {
  const read = file => readFileSync(path.join(__dirname, file), 'utf8').trim().split('\n').map(l => JSON.parse(l));
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const texts = r => [normalize(r.bad), normalize(r.good)];
  const oldTexts = new Set(read('round10/pairs.jsonl').flatMap(texts));
  const oldUrls = new Set(require('./round10/sources.json').map(s => s.url));
  const oldHashes = new Set(read('round10/public.jsonl').map(r => r.sha256));
  for (const round of ['round12', 'round18', 'round20']) {
    if (round === 'round20') {
      for (const file of ['holdout', 'sealed']) {
        const rows = read('round19/' + file + '.jsonl');
        assert.equal(new Set(rows.flatMap(r => [r.bad, r.good])).size, 320);
        for (const row of rows) {
          const pair = texts(row);
          assert(!pair.some(t => oldTexts.has(t)), row.id);
          pair.forEach(t => oldTexts.add(t));
        }
      }
    }
    if (round === 'round18') {
      for (const row of require('./round17/holdout.cjs')) texts(row).forEach(t => oldTexts.add(t));
    }
    for (const r of read(round + '/pairs.jsonl')) {
      // 約物だけの誤りでは同じ組の正誤が正規化後に一致する。
      const pair = texts(r);
      assert(!pair.some(t => oldTexts.has(t)), r.id);
      pair.forEach(t => oldTexts.add(t));
    }
    for (const s of require('./' + round + '/sources.json')) {
      assert(!oldUrls.has(s.url), s.url);
      oldUrls.add(s.url);
    }
    for (const r of read(round + '/public.jsonl')) {
      assert(!oldHashes.has(r.sha256), r.id);
      oldHashes.add(r.sha256);
    }
  }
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

test('第18回は両製品の新規実測値を使い、表記ゆれだけの誤検出と保留も別々に数える', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round18'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.match(output, /全体 3000 \[ 1304, 1201, 99 \] \[ 1414, 749, 326 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 119 29 2/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 104 28 7/);
  const records = readFileSync(path.join(__dirname, 'round18/public.jsonl'), 'utf8')
    .trim().split('\n').map(line => JSON.parse(line));
  const { jr } = records.find(row => row.id === 'R0296');
  assert.deepEqual([jr.n, jr.v, jr.b, jr.status], [0, 1, 0, '誤']);
  for (const { otak, jr } of records) {
    for (const r of [otak, jr]) assert.equal(r.status === '保留', !!r.note);
  }
});

test('第19回の再比較では第18回の入力と比較対象を維持する', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round19'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.match(output, /第18回の実測値を使用/);
  assert.match(output, /全体 3000 \[ 2960, 2953, 47 \] \[ 1414, 749, 326 \]/);
  assert.match(output, /名詞の誤変換 348 \[ 347, 347, 1 \] \[ 157, 145, 27 \]/);
  assert.match(output, /語句の重複 60 \[ 58, 58, 0 \] \[ 12, 0, 9 \]/);
  assert.match(output, /用語の取り違え 100 \[ 100, 100, 8 \] \[ 2, 0, 13 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 99 0 0/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 104 28 7/);
});

test('独立に作成した追加試験は公開版と改善版を同じ言語サーバーの採点条件で比較する', () => {
  const { score } = require('./round19/holdout.cjs');
  assert.deepEqual(score('holdout').at(-1), ['計', 160, [25, 12, 3], [49, 41, 3]]);
  assert.deepEqual(score('sealed').at(-1), ['計', 160, [30, 10, 11], [52, 49, 11]]);
  assert.throws(() => score('round18'));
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

test('第20回は両製品の新規測定を使い、改善に使っていない試験の結果を再現する', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round20'],
    { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.match(output, /全体 3000 \[ 1351, 1196, 161 \] \[ 1335, 569, 379 \]/);
  assert.match(output, /名詞の誤変換 350 \[ 127, 117, 10 \] \[ 156, 147, 21 \]/);
  assert.match(output, /用語の取り違え 200 \[ 53, 47, 15 \] \[ 4, 0, 12 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 125 22 4/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 122 39 16/);
  const publicRows = readFileSync(path.join(__dirname, 'round20/public.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  for (const r of publicRows) {
    for (const product of [r.otak, r.jr]) assert.equal(product.status === '保留', Boolean(product.note), r.id);
  }
});

test('第23回は第22回の原文と比較対象を固定し、追加試験と混ぜない', () => {
  const read = (n, name) => readFileSync(path.join(__dirname, 'round' + n, name + '.jsonl'), 'utf8')
    .trimEnd().split('\n').map(JSON.parse);
  for (const name of ['pairs', 'public']) {
    const parent = read(22, name);
    const latest = read(23, name);
    assert(latest.every(r => !('jr' in r)));
    const joined = attachResults(parent, latest, name === 'public', true);
    assert.deepEqual(joined.map(r => r.jr), parent.map(r => r.jr));
    if (name === 'public') {
      const changed = joined.filter((r, i) => r.otak.diagnosticHash !== parent[i].otak.diagnosticHash);
      assert.equal(changed.length, 38);
      assert(changed.every(r => r.otak.status === 'なし' || r.otak.status === '参考'));
      assert.equal(joined.filter(r => r.otak.status === '参考').length, 125);
    }
  }
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round23'],
    { encoding: 'utf8', timeout: 15000, windowsHide: true });
  assert.match(output, /第22回の実測値を使用/);
  assert.match(output, /全体 3000 \[ 2942, 2941, 44 \] \[ 1072, 357, 294 \]/);
  assert.match(output, /誤字脱字 500 \[ 483, 483, 6 \] \[ 279, 0, 59 \]/);
  assert.match(output, /公用文 未出 290 53 \[ 283, 283, 5 \] \[ 138, 25, 35 \]/);
  assert.match(output, /技術用語 未出 40 8 \[ 40, 40, 0 \] \[ 0, 0, 2 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 125 0 0/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 129 36 18/);
});

test('第30回は第22回と同じ両側の文と原文ハッシュに配布版の測定だけを対応させる', () => {
  const read = name => readFileSync(path.join(__dirname, name + '.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const rows = attachResults(read('round22/pairs'), read('round30/pairs'), false, true);
  assert.equal(rows.length, 3000);
  for (const r of rows) assert.match(r.otak.diagnosticHash, /^[a-f0-9]{64}$/u, r.id);
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round30'],
    { encoding: 'utf8', timeout: 30000, windowsHide: true });
  assert.match(output, /第22回の実測値を使用/);
  assert.match(output, /全体 3000 \[ 2965, 2962, 43 \] \[ 1072, 357, 294 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 123 1 0/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 129 36 18/);
});

test('第23回の追加試験では調整した組と別の担当が作った組を区別する', () => {
  const { score } = require('./round23/holdout.cjs');
  const first = score();
  assert.deepEqual(first['全体'], [160, [57, 55, 7], [59, 57, 7]]);
  assert.deepEqual(first['技術文書（同じ訂正なし）'], [19, [0, 0, 2], [0, 0, 2]]);
  const retest = score('retest');
  assert.deepEqual(retest['全体'], [160, [57, 55, 7], [151, 151, 6]]);
  assert.deepEqual(retest['別作の公用文への指摘'], [40, 5, 3]);
  const fresh = score('fresh');
  assert.deepEqual(fresh['全体'], [160, [51, 44, 9], [59, 52, 9]]);
  assert.deepEqual(fresh['過去に同じ訂正なし'], [68, [13, 9, 5], [15, 11, 5]]);
  assert.deepEqual(fresh['技術文書（同じ訂正なし）'], [16, [1, 0, 1], [1, 0, 1]]);
  assert.deepEqual(fresh['別作の公用文への指摘'], [40, 0, 0]);
});

test('第31回は新しい正誤文・公文書に対する両製品の実測を照合する', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round31'],
    { encoding: 'utf8', timeout: 30000, windowsHide: true });
  assert(output.includes('全体 3000 [ 1395, 1318, 68 ] [ 1068, 422, 261 ]'));
  assert(output.includes('全体 未出 1050 [ 360, 334, 21 ] [ 343, 117, 82 ]'));
  assert(output.includes('技術用語の取り違え 未出 95 [ 8, 6, 2 ] [ 0, 0, 11 ]'));
  assert(output.includes('otak 公文書 300 指摘・誤・保留 109 18 10'));
  assert(output.includes('jr 公文書 300 指摘・誤・保留 122 28 24'));
  const { load } = require('./independent.cjs');
  const rows = load(path.join(__dirname, 'round31/pairs.jsonl'));
  const { change } = require('./round20/changes.cjs');
  const edits = new Set(rows.filter(r => r.novel).map(change));
  assert.equal(edits.size, 222);
  assert(rows.every(r => edits.has(change(r)) === r.novel));
});

test('第22回は両製品の実測を集計し、第20回と第21回の訂正も既出として扱う', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round22'],
    { encoding: 'utf8', timeout: 15000, windowsHide: true });
  assert.match(output, /全体 3000 \[ 1219, 1163, 81 \] \[ 1072, 357, 294 \]/);
  assert.match(output, /全体 未出 1328 260 \[ 354, 344, 36 \] \[ 511, 140, 130 \]/);
  assert.match(output, /技術用語 未出 40 8 \[ 0, 0, 0 \] \[ 0, 0, 2 \]/);
  assert.match(output, /otak 公文書 300 指摘・誤・保留 141 32 6/);
  assert.match(output, /jr 公文書 300 指摘・誤・保留 129 36 18/);
});

function checkFreshComparison(round, history, prior) {
  const read = (n, name) => readFileSync(path.join(__dirname, 'round' + n, name + '.jsonl'), 'utf8')
    .trimEnd().split('\n').map(JSON.parse);
  const sources = n => require('./round' + n + '/sources.json');
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const texts = new Set(prior.flatMap(r => [normalize(r.bad), normalize(r.good)]));
  for (const r of read(round, 'pairs')) {
    for (const s of [normalize(r.bad), normalize(r.good)]) {
      assert(s && !texts.has(s), r.id);
      texts.add(s);
    }
  }
  const oldSources = history.flatMap(sources);
  for (const s of sources(round)) {
    assert(!oldSources.some(p => p.url === s.url || p.sha256 === s.sha256), s.source);
  }
  const hashes = new Set(history.flatMap(n => read(n, 'public').map(r => r.sha256)));
  for (const [i, r] of read(round, 'public').entries()) {
    assert(!hashes.has(r.sha256), r.id);
    assert.equal(r.source, 1 + Math.floor(i / 6), r.id);
    assert.equal(r.id, 'R' + String(i + 1).padStart(4, '0'));
    for (const product of [r.otak, r.jr]) {
      assert.equal(product.status === '保留', Boolean(product.note), r.id);
      assert.equal(product.status === '誤', product.reason.length > 0, r.id);
    }
  }
}

test('第22回の正誤文・原典・抜粋は過去の直接比較と重複せず、公文書の判定には根拠がある', () => {
  const read = (n, name) => readFileSync(path.join(__dirname, 'round' + n, name + '.jsonl'), 'utf8')
    .trimEnd().split('\n').map(JSON.parse);
  const history = [10, 12, 18, 20];
  checkFreshComparison(22, history, [...history.flatMap(n => read(n, 'pairs')), ...require('./round17/holdout.cjs'),
    ...read(19, 'holdout'), ...read(19, 'sealed'), ...read(21, 'holdout')]);
});

test('第31回は追加試験の全文と第28回までの公文書も重複検査に含める', () => {
  checkFreshComparison(31, [10, 12, 18, 20, 22, 24, 25, 26, 27, 28], require('./independent.cjs').history());
});

test('未出の差分では共通の文字を二度消費せず、既出との合計が全件と一致する', () => {
  const { change, splitChanges } = require('./round20/changes.cjs');
  assert.equal(change({ bad: '駅でで会う', good: '駅で会う' }), JSON.stringify(['で', '']));
  assert.equal(change({ bad: '時に話す', good: '時時に話す' }), JSON.stringify(['', '時']));
  const rows = readFileSync(path.join(__dirname, 'round20/pairs.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const parts = splitChanges(rows);
  assert.deepEqual(parts.filter(r => r[1] === '未出').map(([name, , n, kinds, a, b]) => [name, n, kinds, a[1], b[1]]), [
    ['名詞', 155, 31, 18, 66], ['技術用語', 138, 69, 18, 0], ['公用文', 215, 43, 22, 0],
    ['全体', 1425, 347, 342, 184],
  ]);
  assert.equal(parts.filter(r => r[0] === '全体').reduce((n, r) => n + r[2], 0), rows.length);
});

test('第21回は第20回の入力と比較対象を固定し、名詞の追加試験を別に集計する', () => {
  const output = execFileSync(process.execPath, [require.resolve('./score.cjs'), '--round21'], { encoding: 'utf8' });
  assert(output.includes('全体 3000 [ 1532, 1375, 163 ] [ 1335, 569, 379 ]'));
  assert(output.includes('名詞 未出 155 31 [ 109, 103, 4 ] [ 70, 66, 7 ]'));
  const hashes = round => readFileSync(path.join(__dirname, round, 'public.jsonl'), 'utf8')
    .trim().split('\n').map(line => JSON.parse(line).otak.diagnosticHash);
  assert.deepEqual(hashes('round21'), hashes('round20'));
  assert.deepEqual(require('./round21/holdout.cjs').score(), {
    unseen: 29,
    disabled: { all: [11, 11, 1], unseen: [1, 1, 0] },
    enabled: { all: [46, 46, 1], unseen: [22, 22, 0] },
  });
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
