// node score.cjs 大規模入力ディレクトリ 計測出力ディレクトリ [--verify]
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const { flags } = require('../score.cjs');
const { digest, load } = require('../scale_records.cjs');
const { records, validate } = require('../round15/score.cjs');
const { score, reviewSummary } = require('../round16/score.cjs');
const previous = require('../round16/results.json').current;
const { selected } = require('./cases.cjs');

function count(target, key, values) {
  const totals = target[key] ??= { count: 0, position: 0, correct: 0, control: 0 };
  totals.count++;
  for (const [name, value] of Object.entries(values)) totals[name] += Number(value);
}

function group(row) {
  if (row.category !== '慣用句') return row.category;
  return row.kind === '言い間違い' ? row.kind : '慣用句の表記';
}

async function scoreExamples(root, mode, output, missing) {
  assert(['hold', 'masked'].includes(mode));
  const raw = records(output);
  const inputs = createHash('sha256'), diagnostics = createHash('sha256');
  const groups = {}, kinds = {}, totals = {}, absent = new Set(missing);
  try {
    for await (const row of selected(root, mode)) {
      inputs.update(JSON.stringify(row) + '\n');
      const hits = validate((await raw.next()).value, row.id + 'b', row.bad, 'general', diagnostics);
      const good = validate((await raw.next()).value, row.id + 'g', row.good, 'general', diagnostics);
      const values = flags({ ...row, otak: { hits, control: good.length } }, 'otak');
      count(groups, group(row), values);
      count(kinds, row.kind, values);
      count(totals, '合計', values);
      if (row.category === '慣用句' && absent.has(row.family)) count(totals, '未登録', values);
    }
    assert((await raw.next()).done);
  } finally {
    await raw.return();
  }
  assert.equal(totals['合計'].count, mode === 'hold' ? 160 : 35000);
  return { inputs: inputs.digest('hex'), diagnostics: diagnostics.digest('hex'), groups, kinds, totals };
}

async function confirmReview(output, review) {
  const pending = new Map(review.map(row => [row.id, row]));
  assert.equal(pending.size, review.length);
  for await (const row of records(output)) {
    const item = pending.get(row.key);
    if (!item) continue;
    assert.equal(digest(row.text), item.sha256);
    assert.equal(digest(JSON.stringify(row.hits)), item.current.hash, row.key);
    assert.deepEqual(row.hits.map(hit => hit.code), item.current.codes);
    pending.delete(row.key);
  }
  assert.equal(pending.size, 0);
}

async function evaluate(root, directory, option) {
  assert([undefined, '--verify'].includes(option));
  const laws = join(directory, 'laws-out.jsonl');
  const result = await score(root, join(directory, 'stress-out.jsonl'), laws);
  for (const group of ['pairs', 'laws']) assert.equal(result[group].inputs, previous[group].inputs);
  const review = load(join(__dirname, 'public-review.jsonl'));
  await confirmReview(laws, review);
  const reviewed = {};
  for (const suffix of ['500', '731', '311']) {
    const rows = review.filter(row => row.id.endsWith(suffix));
    assert.equal(rows.length, 300);
    reviewed[suffix] = reviewSummary(rows, 'current');
  }
  assert.equal(reviewed['500']['合計'].diagnostics, result.laws.sample.diagnostics);
  const { missing } = require('./dictionary.json');
  const hold = await scoreExamples(root, 'hold', join(directory, 'hold-out.jsonl'), missing);
  const masked = await scoreExamples(root, 'masked', join(directory, 'masked-out.jsonl'),
    require('../round16/sources.json').dictionary.missing);
  const summary = { ...result, reviewed, hold, masked };
  if (option) assert.deepEqual(summary, require('./results.json').current);
  return summary;
}

if (require.main === module) evaluate(...process.argv.slice(2)).then(result => {
  console.log(JSON.stringify(result, null, 2));
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
module.exports = { scoreExamples, confirmReview, group };
