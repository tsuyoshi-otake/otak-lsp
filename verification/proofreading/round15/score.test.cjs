// node --test --test-timeout=90000 verification/proofreading/round15/score.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { build } = require('./context.cjs');
const { join } = require('node:path');
const { normalized, technical } = require('./build_pairs.cjs');
const { load } = require('../scale_records.cjs');
const { validate } = require('./score.cjs');
const results = require('./results.json');

test('未登録の慣用句の補助試験は同じ末尾に別の場面の正用を二つ加える', () => {
  const rows = require('./idiom_context.cjs').build(results.dictionary.missing);
  assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'), results.idiomContext.inputs);
  const groups = new Set();
  for (let i = 0; i < rows.length; i += 2) {
    const [single, repeated] = rows.slice(i, i + 2);
    assert.deepEqual([single.condition, repeated.condition], ['単独', '二例']);
    assert.equal(single.kind, repeated.kind);
    assert.equal(single.family, repeated.family);
    groups.add(single.family + '/' + single.kind);
    const prefix = repeated.good.slice(0, -single.good.length);
    assert.equal(prefix.split('。').length, 3);
    assert.equal(repeated.good, prefix + single.good);
    assert.equal(repeated.bad, prefix + single.bad);
  }
  assert.equal(groups.size, results.dictionary.missing.length * 5);
  for (const item of Object.values(results.idiomContext.detail)) assert.equal(item.count, results.dictionary.missing.length);
});

test('複合名詞の補助試験は最後の文を固定して用例だけを変える', () => {
  const rows = build();
  assert.equal(rows.length, 150);
  assert.equal(results.context.baseline.inputs, results.context.current.inputs);
  assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'), results.context.current.inputs);
  for (let i = 0; i < rows.length; i += 3) {
    const group = rows.slice(i, i + 3);
    assert.equal(new Set(group.map(row => row.kind)).size, 3);
    for (const side of ['good', 'bad']) assert.equal(new Set(group.map(row => row[side].split('。').at(-2))).size, 1);
  }
});

test('生成した慣用句・一般文の40万文は表記を正規化しても重ならない', () => {
  const seen = new Set();
  const families = new Map();
  const idioms = new Set();
  for (const [index, factory] of [require('./idiom_pairs.cjs'), require('./general_pairs.cjs')].entries()) {
    const rows = factory();
    assert.equal(rows.length, 100000);
    const hash = createHash('sha256');
    for (const row of rows) {
      hash.update(JSON.stringify(row) + '\n');
      seen.add(normalized(row.good));
      seen.add(normalized(row.bad));
      const key = (row.category ?? '慣用句') + '/' + row.family;
      families.set(key, (families.get(key) ?? 0) + 1);
      if (!index) idioms.add(row.family);
    }
    assert.equal(hash.digest('hex'), results.generated[index]);
  }
  assert.equal(seen.size, 400000);
  assert.equal(families.size, 200);
  assert.equal(idioms.size, 100);
  for (const count of families.values()) assert.equal(count, 1000);
  for (const key of Object.keys(require('../round14/results.json').current.idiomFamilies)) assert(!idioms.has(key));
});

test('複数の技術名が同じ誤綴りになる場合も重複させない', () => {
  const base = Array.from({ length: 100 }, (_, n) => ({ category: '技術表記', family: 'Example' + n }));
  const seen = new Set();
  for (const row of technical(base)) {
    seen.add(normalized(row.bad));
    seen.add(normalized(row.good));
  }
  assert.equal(seen.size, 100000);
});

test('順序、入力、設定が異なる測定値を受け入れない', () => {
  const row = { key: 'G_H000001b', text: '本文', preset: 'general', hits: [] };
  const check = value => validate(value, row.key, row.text, row.preset, createHash('sha256'));
  assert.deepEqual(check(row), []);
  for (const change of [{ key: 'G_H000001g' }, { text: '対照文' }, { preset: 'technical' }, { hits: null }]) {
    assert.throws(() => check({ ...row, ...change }));
  }
  assert.throws(() => check(undefined));
});

test('30万組と法令30万文の集計を分野、誤りの種類、語彙別に照合する', () => {
  const { baseline, current, initial, preGuard, dictionary } = results;
  for (const name of ['pairs', 'laws']) assert.equal(baseline[name].inputs, current[name].inputs);
  for (const name of ['pairs', 'laws']) assert.equal(baseline[name].inputs, initial[name].inputs);
  for (const name of ['pairs', 'laws']) assert.equal(baseline[name].inputs, preGuard[name].inputs);
  assert.equal(new Set(initial.dictionary.missing).size, 67);
  assert.equal(new Set(dictionary.missing).size, dictionary.missing.length);
  assert.equal(initial.dictionary.missing.reduce((n, key) => n + initial.pairs.idioms[key].correct, 0), initial.dictionary.correct);
  for (const [name, { pairs, laws }] of Object.entries({ baseline, current, initial, preGuard })) {
    assert.equal(pairs.totals.count, 300000);
    assert.equal(laws.totals.count, 300000);
    assert.equal(Object.keys(pairs.nouns).length, 50);
    assert.equal(Object.keys(pairs.idioms).length, 100);
    for (const [part, total] of [[pairs.categories, pairs.totals], [pairs.kinds, pairs.totals],
      [pairs.idioms, pairs.categories['慣用句']], [pairs.nouns, pairs.categories['名詞の誤変換']],
      [laws.categories, laws.totals]]) {
      for (const [key, n] of Object.entries(total)) {
        assert.equal(Object.values(part).reduce((sum, item) => sum + item[key], 0), n);
      }
    }
    assert.equal(Object.values(laws.codes).reduce((n, i) => n + i, 0), laws.totals.diagnostics);
    if (name in dictionary.correct) {
      assert.equal(dictionary.missing.reduce((n, key) => n + pairs.idioms[key].correct, 0), dictionary.correct[name]);
    }
    for (const item of Object.values(pairs.categories)) {
      assert(item.correct <= item.position && item.position <= item.count && item.control <= item.count);
    }
  }
});

test('判定記録が調整用と重ならず、評価用300文の診断数と誤検出数に一致する', () => {
  const sample = load(join(__dirname, 'law-review.jsonl'));
  const excluded = new Set(results.feedback);
  assert.equal(excluded.size, 300);
  assert.equal(sample.length, 300);
  for (const [i, row] of sample.entries()) {
    assert.equal(row.id, 'R000_H' + String(i * 1000 + 500).padStart(6, '0'));
    assert(!excluded.has(row.sha256));
    excluded.add(row.sha256);
  }
  for (const name of ['baseline', 'current', 'initial', 'preGuard']) {
    const assessed = sample.map(row => row[name]);
    const { flagged, diagnostics } = results[name].laws.sample;
    assert.equal(assessed.filter(row => row.codes.length > 0).length, flagged);
    assert.equal(assessed.reduce((sum, row) => sum + row.codes.length, 0), diagnostics);
    assert.equal(assessed.filter(row => row.reason.length > 0).length, results.reviewed[name]);
    assert(assessed.every(row => row.codes.length > 0 || !row.reason.length));
  }
});
