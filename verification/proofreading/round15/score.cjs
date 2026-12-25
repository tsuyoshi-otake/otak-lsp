// node score.cjs 作業用フォルダー 人工例出力 原文出力 [--verify|--verify-baseline|--verify-initial|--verify-pre-guard]
// 90万文は計測時と同じ順序で少しずつ読み、入力全体をメモリーに保持しない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createInterface } = require('node:readline');
const { flags } = require('../score.cjs');
const { digest, load } = require('../scale_records.cjs');

async function* records(file) {
  const input = fs.createReadStream(file, { encoding: 'utf8' });
  const reader = createInterface({ input, crlfDelay: Infinity });
  // ファイル読み出し失敗を末尾扱いしない。
  let error;
  input.on('error', e => { error = e; reader.close(); });
  try {
    for await (const line of reader) yield JSON.parse(line);
    if (error) throw error;
  } finally {
    reader.close();
    input.destroy();
  }
}

function validate(row, key, text, preset, hash) {
  assert.equal(row?.key, key);
  assert.equal(row.text, text, key);
  assert.equal(row.preset, preset, key);
  assert(Array.isArray(row.hits));
  hash.update(JSON.stringify([key, row.hits]) + '\n');
  return row.hits;
}

function increment(stats, outcome) {
  stats.count = (stats.count ?? 0) + 1;
  for (const [key, n] of Object.entries(outcome)) stats[key] = (stats[key] ?? 0) + Number(n);
}

async function scan(root, file, paired, review, version, observe) {
  const raw = records(file);
  const checks = createHash('sha256'), inputs = createHash('sha256');
  const totals = {}, categories = {}, idioms = {}, nouns = {}, kinds = {}, sample = {}, codes = {};
  const lawIds = new Set();
  let chars = 0;
  try {
    for await (const row of records(path.join(root, paired ? 'stress.jsonl' : 'laws.jsonl'))) {
      const number = (totals.count ?? 0) + 1;
      const prefix = paired ? ({
        慣用句: 'I', 名詞の誤変換: 'G', 同訓異字: 'G', 誤字脱字: 'G', 技術表記: 'T', 公文書への誤り挿入: 'P000'
      })[row.category] : 'R000';
      assert(prefix);
      assert.equal(row.id, prefix + '_H' + String(number).padStart(6, '0'));
      inputs.update(JSON.stringify(row) + '\n');
      const preset = prefix === 'T' ? 'technical' : ['R000', 'P000'].includes(prefix) ? 'official-notice' : 'general';
      let outcome;
      if (paired) {
        const hits = validate((await raw.next()).value, row.id + 'b', row.bad, preset, checks);
        const control = validate((await raw.next()).value, row.id + 'g', row.good, preset, checks);
        outcome = flags({ ...row, otak: { hits, control: control.length } }, 'otak');
        if (prefix === 'I') increment(idioms[row.family] ??= {}, outcome);
        if (row.category === '名詞の誤変換') increment(nouns[row.family] ??= {}, outcome);
        increment(kinds[row.category + '/' + row.kind] ??= {}, outcome);
      } else {
        const hits = validate((await raw.next()).value, row.id, row.text, preset, checks);
        assert.equal(digest(row.text), row.sha256, row.id);
        for (const hit of hits) codes[hit.code] = (codes[hit.code] ?? 0) + 1;
        lawIds.add(row.law.split('_')[0]);
        chars += Array.from(row.text).length;
        outcome = { flagged: hits.length > 0, diagnostics: hits.length };
        if (number % 1000 === 500) {
          if (review) {
            const item = review[Math.floor(number / 1000)];
            assert.equal(item.id, row.id);
            assert.equal(item.sha256, row.sha256);
            assert.equal(item[version].hash, digest(JSON.stringify(hits)), row.id + ' は再判定が必要です');
          }
          increment(sample, outcome);
        }
      }
      observe?.(row, outcome);
      increment(totals, outcome);
      increment(categories[row.category] ??= {}, outcome);
    }
    assert.equal(totals.count, 300000);
    assert((await raw.next()).done, '計測出力が過剰です');
    const summary = { inputs: inputs.digest('hex'), diagnostics: checks.digest('hex'), totals, categories };
    if (paired) {
      assert.equal(Object.keys(nouns).length, 50);
      assert.equal(Object.keys(idioms).length, 100);
      for (const row of [...Object.values(idioms), ...Object.values(nouns)]) assert.equal(row.count, 1000);
      return { ...summary, idioms, nouns, kinds };
    }
    return { ...summary, sample, codes, lawCount: lawIds.size, chars };
  } finally {
    await raw.return();
  }
}

async function score(root, pairFile, lawFile, option) {
  const versions = new Map([
    [undefined, 'current'], ['--verify', 'current'], ['--verify-baseline', 'baseline'],
    ['--verify-initial', 'initial'], ['--verify-pre-guard', 'preGuard']
  ]);
  assert(versions.has(option));
  const version = versions.get(option);
  const review = option && load(path.join(__dirname, 'law-review.jsonl'));
  const result = {
    pairs: await scan(root, pairFile, true),
    laws: await scan(root, lawFile, false, review, version)
  };
  if (option) {
    const { pairs, laws } = require('./results.json')[version];
    assert.deepEqual(result, { pairs, laws });
  }
  return result;
}

if (require.main === module) {
  score(...process.argv.slice(2)).then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(e => { console.error(e); process.exitCode = 1; });
}

module.exports = { scan, records, validate };
