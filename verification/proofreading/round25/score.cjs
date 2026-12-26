// 第25回。前回の問題を使った改善の確認と、未使用の問題による測定を分ける。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { change } = require('../round20/changes.cjs');
const { hash, parse, load, pack, readPairs, history, report, summarize, checkPublic, restoreInitial, run } = require('../independent.cjs');
const previous = path.join(__dirname, '../round24');

function comparePrevious(rows, measured) {
  assert.equal(measured.length, rows.length);
  return rows.map((row, i) => {
    const { id, after } = measured[i];
    assert.equal(id, row.id, row.id);
    assert.equal(after.control, after.controlHits.length, id);
    return { ...row, before: row.after, after };
  });
}

function publicRegression(prior, measured) {
  assert.equal(measured.length, prior.length);
  return prior.map((row, i) => {
    const { id, source, location, length, sha256, status, reason } = row;
    assert.equal(id, measured[i].id);
    return { id, source, location, length, sha256,
      before: { ...row.after, status, reason }, after: measured[i].after };
  });
}

// 用語の一部だけが違う場合にも、出題側の用語全体が過去の文に現れたかを調べる。
function splitTerms({ family, good, bad, id }) {
  const [right, wrong] = family.slice('用語の取り違え・'.length).split('→');
  assert(family.startsWith('用語の取り違え・') && right && wrong && good.includes(right) && bad.includes(wrong), id);
  return [right, wrong];
}

function termCoverage(rows, prior) {
  const seen = new Set(prior.map(change));
  const subset = rows.filter(r => r.kind === '用語の取り違え' && !seen.has(change(r)));
  const previous = prior.flatMap(r => [r.bad, r.good]).join('\n').normalize('NFKC').toLowerCase();
  const known = new Map();
  const appears = term => {
    if (!known.has(term)) known.set(term, previous.includes(term.normalize('NFKC').toLowerCase()));
    return known.get(term);
  };
  const count = [[], [], []];
  for (const row of subset) count[splitTerms(row).filter(appears).length].push(row);
  const [neither, one, both] = count.map(summarize);
  return { neither, one, both };
}

function runRound(args) {
  const historyBefore24 = history();
  const old = readPairs(previous, require('../round24/manifest.json'));
  assert.equal(old.length, 30000);
  assert.equal(historyBefore24.length, 15860);
  const rounds = [10, 12, 18, 20, 22, 24];
  const previousPairs = historyBefore24.concat(old);
  run(args, __dirname, previousPairs, rounds, (manifest, rows) => {
    const measured = gunzipSync(fs.readFileSync(path.join(__dirname, 'development.jsonl.gz'))).toString('utf8');
    assert.equal(hash(measured), manifest.development);
    const gov = load(path.join(__dirname, 'development-public.jsonl'));
    assert.equal(hash(pack(gov)), manifest.developmentPublic);
    const records = publicRegression(load(path.join(previous, 'public.jsonl')), gov);
    // 旧試験の「未出」は第24回当時の履歴で判定する。
    const final = parse(measured);
    const initial = restoreInitial(final, manifest.initialDevelopment);
    const development = { pairs: report(comparePrevious(old, final), historyBefore24),
      initial: report(comparePrevious(old, initial), historyBefore24),
      public: checkPublic(records, require('../round24/sources.json')) };
    return { development, termCoverage: termCoverage(rows, previousPairs) };
  });
}

if (require.main === module) runRound(process.argv.slice(2));
module.exports = { comparePrevious, publicRegression, termCoverage };
