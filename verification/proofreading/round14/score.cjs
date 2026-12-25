// node score.cjs 作業用フォルダー 人工例の計測JSONL 原文の計測JSONL [--verify|--verify-baseline]
const assert = require('node:assert/strict');
const path = require('node:path');
const { summarize } = require('../score.cjs');
const { digest, load, lookup } = require('../scale_records.cjs');

function group(rows, field) {
  const groups = new Map();
  for (const row of rows) {
    const key = row[field];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

function metrics(rows) {
  const [position, correct, control] = summarize(rows, 'otak');
  return { count: rows.length, position, correct, control };
}

function summarizeGroups(rows, field) {
  return Object.fromEntries([...group(rows, field)].map(([key, part]) => [key, metrics(part)]));
}

function legal(rows) {
  return {
    count: rows.length,
    flagged: rows.filter(r => r.hits.length).length,
    diagnostics: rows.reduce((n, r) => n + r.hits.length, 0)
  };
}

function score(root, pairPath, lawPath, verify) {
  assert([undefined, '--verify', '--verify-baseline'].includes(verify));
  const pairs = load(path.join(root, 'stress.jsonl'));
  const laws = load(path.join(root, 'laws.jsonl'));
  assert.equal(pairs.length, 30000);
  assert.equal(laws.length, 30000);
  assert.equal(new Set([...pairs.flatMap(r => [r.bad, r.good]), ...laws.map(r => r.text)]).size, 90000);
  assert.equal(new Set([...pairs, ...laws].map(r => r.id)).size, 60000);
  const inputs = { pairs: digest(JSON.stringify(pairs)), laws: digest(JSON.stringify(laws)) };
  const raw = lookup(pairPath, 60000);
  const originals = lookup(lawPath, 30000);
  for (const row of pairs) {
    const preset = row.category === '公文書への誤り挿入' ? 'official-notice' :
      row.category === '技術表記' ? 'technical' : 'general';
    row.otak = { hits: raw.hits(row.id + 'b', row.bad, preset),
      control: raw.hits(row.id + 'g', row.good, preset).length };
  }
  for (const row of laws) {
    assert.equal(row.sha256, digest(row.text), row.id);
    row.hits = originals.hits(row.id, row.text, 'official-notice');
  }
  const diagnostics = { pairs: raw.hash.digest('hex'), laws: originals.hash.digest('hex') };
  const idioms = pairs.filter(r => r.category === '慣用句');
  assert.equal(group(idioms, 'family').size, 100);
  for (const cases of group(idioms, 'family').values()) assert.equal(cases.length, 100);
  const categories = group(laws, 'category');
  assert.equal(categories.size, 10);
  for (const part of categories.values()) assert.equal(part.length, 3000);
  // 初回の目視確認（各100文の50番目）は調整に使用。最後は別の100番目を抽出する。
  const sample = laws.filter((_, i) => i % 100 === 99);
  const result = {
    inputs, diagnostics, pairs: metrics(pairs), categories: summarizeGroups(pairs, 'category'),
    idiomKinds: summarizeGroups(idioms, 'kind'), idiomFamilies: summarizeGroups(idioms, 'family'),
    laws: legal(laws), sample: legal(sample), firstSample: legal(laws.filter((_, i) => i % 100 === 49)),
    legalCategories: Object.fromEntries([...categories].map(([key, part]) => [key, legal(part)]))
  };
  if (verify) {
    const record = require('./results.json');
    const version = verify === '--verify-baseline' ? 'baseline' : 'current';
    const expected = record[version];
    assert.deepEqual(inputs, expected.inputs, '原文または人工例が変わっています');
    for (const [name, offset] of [['law-feedback', 49], ['law-review', 99]]) {
      const reviewed = load(path.join(__dirname, name + '.jsonl'));
      assert.equal(sample.length, reviewed.length);
      for (const [i, row] of reviewed.entries()) {
        const law = laws[i * 100 + offset];
        assert.equal(row.id, law.id);
        assert.equal(row.sha256, law.sha256);
        assert.equal(row[version].hash, digest(JSON.stringify(law.hits)), law.id + ' は要再判定');
      }
    }
    assert.deepEqual(result, expected);
  }
  return result;
}

if (require.main === module) console.log(JSON.stringify(score(...process.argv.slice(2)), null, 2));
