// node score_scale.cjs 作業フォルダー 人工例の計測JSONL 法令の計測JSONL [--verify]
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { summarize } = require('../score.cjs');

const digest = value => createHash('sha256').update(value).digest('hex');
const load = file => fs.readFileSync(file, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line));

function lookup(file, count) {
  const results = load(file);
  const byId = new Map(results.map(r => [r.key, r]));
  assert.equal(results.length, count);
  assert.equal(byId.size, count);
  const hash = createHash('sha256');
  function hits(key, text, preset) {
    const result = byId.get(key);
    assert(result, key);
    assert.equal(result.text, text, key);
    assert.equal(result.preset, preset, key);
    hash.update(JSON.stringify([key, result.hits]) + '\n');
    return result.hits;
  }
  return { hits, hash };
}

function totals(pairs, laws) {
  const [position, correct, control] = summarize(pairs, 'otak');
  // 指摘全体を誤検出とはしない。旧仮名の促音を誤って補う事例を別に数える。
  const obsoleteKana = laws.filter(r => r.hits.some(h => h.code === 'kana-usage' &&
    /^あつ[たて]$/u.test(r.text.slice(h.a, h.b + 1)) && h.suggestions.includes('あつめ'))).length;
  return {
    pairs: { count: pairs.length, position, correct, control },
    laws: { count: laws.length, flagged: laws.filter(r => r.hits.length).length,
      diagnostics: laws.reduce((n, r) => n + r.hits.length, 0), obsoleteKana }
  };
}

function score(folder, pairsFile, lawsFile, option) {
  assert(option === undefined || option === '--verify');
  const pairs = load(path.join(folder, 'stress.jsonl'));
  const laws = load(path.join(folder, 'laws.jsonl'));
  for (const list of [pairs, laws]) {
    assert.equal(list.length, 30000);
    assert.equal(new Set(list.map(r => r.id)).size, list.length);
  }
  assert.equal(new Set([...pairs.flatMap(r => [r.bad, r.good]), ...laws.map(r => r.text)]).size, 90000);
  const inputs = { pairs: digest(JSON.stringify(pairs)), laws: digest(JSON.stringify(laws)) };
  const groups = new Map();
  const getPair = lookup(pairsFile, 60000);
  for (const row of pairs) {
    if (!groups.has(row.category)) groups.set(row.category, new Map());
    const families = groups.get(row.category);
    if (!families.has(row.family)) families.set(row.family, families.size + 1);
    // 語・慣用句・製品名を単位に分ける。法令の加工例は原文を単位にする。
    row.held = (row.id.startsWith('P000') ? Number(row.id.slice(-5)) : families.get(row.family)) % 5 === 0;
    const preset = row.id.startsWith('P') ? 'official-notice' : row.id.startsWith('T') ? 'technical' : 'general';
    row.otak = { hits: getPair.hits(row.id + 'b', row.bad, preset),
      control: getPair.hits(row.id + 'g', row.good, preset).length };
  }
  const getLaw = lookup(lawsFile, 30000);
  for (const [i, row] of laws.entries()) {
    assert.equal(digest(row.text), row.sha256, row.id);
    // 当初留保した6,000文のうち100文は追加調整に使用し、残る5,900文を別集計する。
    row.held = i % 5 === 4 && i % 300 !== 4;
    row.hits = getLaw.hits(row.id, row.text, 'official-notice');
  }
  const split = held => totals(pairs.filter(r => r.held === held), laws.filter(r => r.held === held));
  const held = split(true);
  assert.equal(held.pairs.count, 6000);
  assert.equal(held.laws.count, 5900);
  const categories = {};
  for (const category of groups.keys()) {
    const part = pairs.filter(r => r.category === category);
    categories[category] = { all: totals(part, []).pairs, held: totals(part.filter(r => r.held), []).pairs };
  }
  const diagnostics = { pairs: getPair.hash.digest('hex'), laws: getLaw.hash.digest('hex') };
  const result = { inputs, diagnostics, all: totals(pairs, laws), development: split(false), held, categories };
  if (option === '--verify') {
    const reference = require('./scale.json').latest;
    assert.deepEqual(inputs, reference.inputs, '入力が変わっています。法令の版と抽出条件を確認してください。');
    const reviews = load(path.join(__dirname, 'law-review.jsonl'));
    assert.equal(reviews.length, 100);
    for (const [i, review] of reviews.entries()) {
      const law = laws[i * 300 + 9];
      assert.equal(review.id, law.id);
      assert.equal(review.sha256, law.sha256);
      assert.equal(review.current.hash, digest(JSON.stringify(law.hits)), law.id + ' は要再判定');
    }
    assert.deepEqual(result, reference);
  }
  return result;
}

if (require.main === module) console.log(JSON.stringify(score(...process.argv.slice(2)), null, 2));
