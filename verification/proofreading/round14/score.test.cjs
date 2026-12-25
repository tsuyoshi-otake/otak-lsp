// node --test verification/proofreading/round14/score.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const { digest, load } = require('../scale_records.cjs');
const idiomPairs = require('./idiom_pairs.cjs');
const generalPairs = require('./general_pairs.cjs');
const results = require('./results.json');
const context = require('./context.cjs');

test('造語による補助試験は同じ語と誤りを用例の異なる3条件で試す', () => {
  const rows = context.build();
  assert.equal(rows.length, 1800);
  assert.equal(digest(JSON.stringify(rows)), results.context.inputs);
  for (let i = 0; i < rows.length; i += 3) {
    const group = rows.slice(i, i + 3);
    assert.equal(new Set(group.map(r => r.condition)).size, 3);
    for (const key of ['bad', 'good']) {
      assert.equal(new Set(group.map(r => r[key].split('。').at(-2))).size, 1);
    }
  }
});

test('独立に作った慣用句と一般文は各1万組で、問題文と対照文の全文が重ならない', () => {
  const idioms = idiomPairs(), general = generalPairs();
  assert.equal(idioms.length, 10000);
  assert.equal(general.length, 10000);
  assert.equal(new Set([...idioms, ...general].flatMap(r => [r.bad, r.good])).size, 40000);
  assert.equal(digest(JSON.stringify([idioms, general])), results.generated);
  const buckets = new Map();
  for (const { family, kind } of idioms) {
    const key = family + '/' + kind;
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  assert.equal(buckets.size, 500);
  for (const n of buckets.values()) assert.equal(n, 20);
});

test('同じ入力を用いた測定で、分野と慣用句の内訳が全体と一致する', () => {
  const { baseline, current } = results;
  assert.deepEqual(baseline.inputs, current.inputs);
  for (const run of [baseline, current]) {
    assert.equal(run.pairs.count, 30000);
    assert.equal(run.laws.count, 30000);
    assert.equal(run.categories['慣用句'].count, 10000);
    assert.equal(Object.keys(run.idiomFamilies).length, 100);
    for (const [part, total] of [[run.categories, run.pairs], [run.idiomFamilies, run.categories['慣用句']],
      [run.idiomKinds, run.categories['慣用句']], [run.legalCategories, run.laws]]) {
      for (const [key, n] of Object.entries(total)) {
        assert.equal(Object.values(part).reduce((sum, item) => sum + item[key], 0), n);
      }
    }
    for (const row of Object.values(run.categories)) {
      assert(row.correct <= row.position && row.position <= row.count && row.control <= row.count);
    }
  }
});

test('追加辞書の見出しと一致しない表現の集計は同じ21種類に限る', () => {
  const { dictionary, baseline, current } = results;
  const families = new Set(dictionary.unmatched);
  assert.equal(families.size, 21);
  for (const [name, run] of Object.entries({ baseline, current })) {
    const rows = [...families].map(key => run.idiomFamilies[key]);
    assert.equal(rows.reduce((n, row) => n + row.count, 0), 2100);
    assert.equal(rows.reduce((n, row) => n + row.correct, 0), dictionary.unlisted[name]);
  }
});

test('目視確認は各分野で30文ずつ、調整に使った箇所と最終標本を別にする', () => {
  const seen = new Set();
  for (const [name, offset, key] of [['law-feedback', 50, 'firstSample'], ['law-review', 100, 'sample']]) {
    const records = load(join(__dirname, name + '.jsonl'));
    assert.equal(records.length, 300);
    for (const [i, row] of records.entries()) {
      assert.equal(row.id, 'R000_F' + String(i * 100 + offset).padStart(5, '0'));
      assert(!seen.has(row.sha256));
      seen.add(row.sha256);
      assert(!results.extraFeedback.includes(row.id));
    }
    for (const version of ['baseline', 'current']) {
      const part = records.map(r => r[version]);
      assert.equal(part.filter(r => r.codes.length).length, results[version][key].flagged);
      assert.equal(part.reduce((n, r) => n + r.codes.length, 0), results[version][key].diagnostics);
      assert(part.every(r => r.codes.length || !r.reason.length));
      assert.equal(part.filter(r => r.reason.length).length, results.reviewedErrors[key][version]);
    }
  }
});
