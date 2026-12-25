// node --test --test-timeout=120000 verification/proofreading/round17/score.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const { attachResults, summarize } = require('../score.cjs');
const { digest, load } = require('../scale_records.cjs');
const { reviewSummary } = require('../round16/score.cjs');
const { normalized } = require('../round16/build_pairs.cjs');
const { holdout } = require('./cases.cjs');
const { group } = require('./score.cjs');
const { current, initial, baseline } = require('./results.json');
const previous = require('../round16/results.json').current;
const read = (directory, file) => load(join(__dirname, '..', directory, file + '.jsonl'));

function totals(rows) {
  const sum = {};
  for (const row of Object.values(rows)) {
    for (const [k, n] of Object.entries(row)) {
      assert(Number.isInteger(n) && n >= 0);
      sum[k] = (sum[k] ?? 0) + n;
    }
  }
  return sum;
}

test('30万組と30万原文を前回と同じ順序で比較し、用途と誤り別の合計が一致する', () => {
  for (const version of [initial, current]) {
    assert.equal(version.pairs.inputs, previous.pairs.inputs);
    assert.equal(version.laws.inputs, previous.laws.inputs);
    assert.deepEqual(totals(version.pairs.categories), version.pairs.totals);
    assert.deepEqual(totals(version.pairs.kinds), version.pairs.totals);
    assert.deepEqual(totals(version.pairs.nouns), version.pairs.categories['名詞の誤変換']);
    assert.deepEqual(totals(version.pairs.idioms), version.pairs.categories['慣用句']);
    assert.deepEqual(totals(version.laws.categories), version.laws.totals);
    assert.deepEqual(totals(version.missingKinds), version.missing);
    assert.equal(version.missing.count, 35000);
  }
  assert.equal(current.masked.totals['合計'].count, 35000);
  assert.deepEqual(totals(current.masked.kinds), current.masked.totals['合計']);
  assert.deepEqual(current.masked.totals['未登録'], current.masked.totals['合計']);
});

test('追加160組は各区分40組で前回の一般文・慣用句と重ならない', () => {
  const rows = holdout();
  const inputs = digest(rows.map(r => JSON.stringify(r) + '\n').join(''));
  const texts = new Set(rows.flatMap(r => [normalized(r.bad), normalized(r.good)]));
  assert.equal(texts.size, 320);
  for (const generate of [require('../round16/general_pairs.cjs'), require('../round16/idiom_pairs.cjs')]) {
    for (const row of generate()) {
      assert(!texts.has(normalized(row.bad)) && !texts.has(normalized(row.good)), row.family);
    }
  }
  const groups = new Set(rows.map(group));
  assert.equal(groups.size, 4);
  for (const label of groups) assert.equal(rows.filter(row => group(row) === label).length, 40);
  const absent = new Set(require('./dictionary.json').missing);
  const n = rows.filter(row => row.category === '慣用句' && absent.has(row.family)).length;
  for (const { hold } of [baseline, initial, current]) {
    assert.equal(inputs, hold.inputs);
    assert.equal(hold.totals['未登録'].count, n);
    assert.deepEqual(totals(hold.groups), hold.totals['合計']);
    assert.deepEqual(totals(hold.kinds), hold.totals['合計']);
  }
});

test('原文標本は3群が独立し、初めの300文は第16回の根拠まで一致する', () => {
  const old = read('round16', 'public-review');
  const rows = read('round17', 'public-review');
  assert.equal(rows.length, 900);
  assert.equal(new Set(rows.map(row => row.sha256)).size, 900);
  assert.equal(new Set(rows.map(row => row.id)).size, 900);
  for (const key of ['500', '731', '311']) {
    const subset = rows.filter(row => row.id.endsWith(key));
    assert.equal(subset.length, 300);
    subset.forEach((row, i) => {
      assert.equal(row.id, 'R000_H' + String(i).padStart(3, '0') + key);
      if (key === '500') {
        assert.equal(row.sha256, old[i].sha256);
        assert.deepEqual(row.baseline, old[i].current);
      }
    });
    for (const [name, result] of [['baseline', baseline], ['current', current]]) {
      const report = reviewSummary(subset, name);
      assert.equal(report['法令'].count, 200);
      assert.equal(report['国会会議録'].count, 100);
      assert.deepEqual(report, result.reviewed[key]);
    }
  }
});

test('直接比較は第12回の3,000組と300か所に限定し、比較対象の診断は固定する', () => {
  const rows = attachResults(read('round12', 'pairs'), read('round17', 'pairs'), false, true);
  const real = attachResults(read('round12', 'public'), read('round17', 'public'), true, true);
  assert.equal(digest(JSON.stringify([...rows, ...real].map(r => r.jr))),
    'ab2c26437337c5dceb88cb5b3b80f16c037fc3803da5bbd905bcf267a0ca60f1');
  assert.deepEqual(summarize(rows, 'otak'), [2753, 2710, 85]);
  assert.deepEqual(summarize(rows, 'jr'), [1568, 917, 440]);
  assert.equal(real.filter(r => r.otak.status === '誤').length, 0);
  assert.equal(real.filter(r => r.jr.status === '誤').length, 27);
  assert.equal(real.filter(r => r.jr.status === '保留').length, 7);
});
