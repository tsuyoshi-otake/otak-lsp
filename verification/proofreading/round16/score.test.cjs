// node --test --test-timeout=120000 verification/proofreading/round16/score.test.cjs
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const { normalized, technical } = require('./build_pairs.cjs');
const { digest, load } = require('../scale_records.cjs');
const { reviewSummary } = require('./score.cjs');
const { cases } = require('./context.cjs');
const previous = require('../round15/results.json').current;
const results = require('./results.json');
const sources = require('./sources.json');

function total(rows) {
  const sum = {};
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      assert(Number.isInteger(value) && value >= 0);
      sum[key] = (sum[key] ?? 0) + value;
    }
  }
  return sum;
}

test('前回の名詞と慣用句を除外し、正規化後も一般文と慣用句の40万文が互いに異なる', () => {
  const seen = new Set();
  for (const name of ['idiom_pairs', 'general_pairs']) {
    const rows = require('./' + name + '.cjs')();
    const hash = createHash('sha256');
    assert.equal(rows.length, 100000);
    const families = new Map();
    for (const row of rows) {
      hash.update(JSON.stringify(row) + '\n');
      const family = (row.category ?? '慣用句') + '/' + row.family;
      families.set(family, (families.get(family) ?? 0) + 1);
      seen.add(normalized(row.bad));
      seen.add(normalized(row.good));
      if (name === 'idiom_pairs') assert(!Object.hasOwn(previous.pairs.idioms, row.family));
      if (row.category === '名詞の誤変換') assert(!Object.hasOwn(previous.pairs.nouns, row.family));
    }
    assert.equal(hash.digest('hex'), sources.generated[name]);
    assert.equal(families.size, 100);
    for (const count of families.values()) assert.equal(count, 1000);
  }
  assert.equal(seen.size, 400000);
});

test('一文字違いの技術名があっても問題文や対照文を使い回さない', () => {
  const seen = new Set();
  const base = ['Next.js', 'Nuxt.js', ...Array.from({ length: 198 }, (_, i) => 'Example' + i)];
  for (const row of technical(base.map(family => ({ category: '技術表記', family })))) {
    seen.add(normalized(row.bad));
    seen.add(normalized(row.good));
  }
  assert.equal(seen.size, 100000);
});

test('30万組と原文30万文の入力を固定し、各分野と各語彙の集計を突き合わせる', () => {
  assert.equal(Object.keys(sources.lawArchives).length, 50);
  assert.equal(Object.keys(sources.meetings).length, 18);
  for (const key of ['pairs', 'laws']) {
    assert.equal(sources.previous[key], previous[key].inputs);
    assert.equal(results.baseline[key].inputs, results.current[key].inputs);
    assert.equal(results.initial[key].inputs, results.current[key].inputs);
    assert.notEqual(results.current[key].inputs, previous[key].inputs);
  }
  const { missing, unmentioned } = sources.dictionary;
  assert.equal(new Set(missing).size, 35);
  assert.equal(new Set(unmentioned).size, 34);
  for (const name of unmentioned) assert(missing.includes(name));
  assert.equal(new Set(sources.dictionary.noNominalAnchor).size, 26);
  for (const name of sources.dictionary.noNominalAnchor) assert(unmentioned.includes(name));
  for (const version of ['baseline', 'initial', 'current']) {
    const { pairs, laws, missingKinds, ...other } = results[version];
    for (const group of [pairs, laws]) {
      assert.equal(group.totals.count, 300000);
      assert.deepEqual(total(Object.values(group.categories)), group.totals);
    }
    assert.deepEqual(total(Object.values(pairs.kinds)), pairs.totals);
    assert.deepEqual(total(Object.values(pairs.nouns)), pairs.categories['名詞の誤変換']);
    assert.deepEqual(total(Object.values(pairs.idioms)), pairs.categories['慣用句']);
    assert.deepEqual(total(missing.map(k => pairs.idioms[k])), other.missing);
    assert.deepEqual(total(unmentioned.map(k => pairs.idioms[k])), other.unmentioned);
    assert.deepEqual(total(Object.values(missingKinds)), other.missing);
    assert.equal(Object.keys(missingKinds).length, 5);
    for (const row of Object.values(missingKinds)) assert.equal(row.count, 7000);
    assert.equal(laws.categories['法令'].count, 200000);
    assert.equal(laws.categories['国会会議録'].count, 100000);
    assert.equal(other.sources['法令'] + other.sources['国会会議録'], laws.lawCount);
    assert.equal(Object.values(laws.codes).reduce((sum, n) => sum + n, 0), laws.totals.diagnostics);
    const dev = results.development[version];
    assert.deepEqual(total(Object.values(dev.kinds)), dev.totals);
    assert.equal(dev.totals.count, 4000);
  }
});

test('目視標本は法令200文と国会会議録100文。誤指摘が複数あっても1文と数える', () => {
  const rows = load(join(__dirname, 'public-review.jsonl'));
  assert.equal(rows.length, 300);
  assert.equal(new Set(rows.map(row => row.sha256)).size, 300);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.id, 'R000_H' + String(500 + 1000 * i).padStart(6, '0'));
    assert.equal(row.category, i < 200 ? '法令' : '国会会議録');
    for (const item of [row.current, row.initial, row.baseline]) {
      assert.match(item.hash, /^[0-9a-f]{64}$/u);
      if (!item.codes.length) assert.equal(item.hash, digest('[]'));
      for (const reason of item.reason) assert(reason.trim());
    }
  }
  for (const version of ['baseline', 'initial', 'current']) {
    const summary = reviewSummary(rows, version);
    assert.deepEqual(summary, results[version].reviewed);
    const { incorrect, reasons, ...sample } = summary['合計'];
    assert.deepEqual(sample, results[version].laws.sample);
    assert(incorrect <= reasons && incorrect <= sample.flagged);
    assert.throws(() => reviewSummary([{ [version]: { codes: [], reason: ['根拠なし'] } }], version));
  }
});

test('名詞と未登録の慣用句では同一の末尾の文に先行する用例だけを変える', () => {
  const all = cases();
  const rows = all.filter(r => r.kind !== '名詞');
  assert.equal(rows.length, 350);
  const groups = new Set();
  for (let i = 0; i < rows.length; i += 2) {
    const [one, three] = rows.slice(i, i + 2);
    groups.add(one.family + '/' + one.kind);
    assert.equal(three.family, one.family);
    assert.equal(three.kind, one.kind);
    const prefix = three.good.slice(0, -one.good.length);
    assert.equal(prefix.split('。').length, 3);
    assert.equal(three.bad, prefix + one.bad);
    assert.equal(three.good, prefix + one.good);
  }
  assert.equal(groups.size, 175);
  const nouns = all.filter(r => r.kind === '名詞');
  assert.equal(nouns.length, 200);
  for (let i = 0; i < nouns.length; i += 4) {
    const [one, two, three, other] = nouns.slice(i, i + 4);
    for (const row of [two, three, other]) {
      assert.equal(row.family, one.family);
      assert.equal(row.bad.slice(0, -one.bad.length) + one.good, row.good);
    }
    assert.notEqual(three.good, other.good);
  }
  for (const result of Object.values(results.context)) {
    assert.equal(digest(JSON.stringify(all)), result.inputs);
    assert.equal(Object.keys(result.detail).length, 14);
    for (const [key, item] of Object.entries(result.detail)) assert.equal(item.count, key.endsWith('/名詞') ? 50 : 35);
  }
});
