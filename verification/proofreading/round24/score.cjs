// 第24回の固定入力と旧形式の公文書判定を引き続き再集計する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { change } = require('../round20/changes.cjs');
const { hash, parse, history, summarize, run, checkPublic, pairEvidence, publicEvidence, validateInputs } = require('../independent.cjs');

// 過去の問題は調整に使用しているため、独立試験に混ぜない。重複するIDは出典ごとに扱う。
function development(prior, expected) {
  const saved = gunzipSync(fs.readFileSync(path.join(__dirname, 'development.jsonl.gz'))).toString('utf8');
  assert.equal(hash(saved), expected);
  const rows = parse(saved);
  const previous = rows.slice(0, 3000), fresh = rows.slice(3000);
  const known = new Set(prior.map(change));
  assert.equal(fresh.length, 160);
  const measure = group => {
    const { n, before, after, gained, lost, added, removed } = summarize(group);
    return { n, before, after, gained, lost, added, removed };
  };
  return {
    previous: measure(previous), fresh: measure(fresh),
    typos: measure(fresh.filter(r => r.category === '誤字脱字')),
    technical: measure(fresh.filter(r => r.category === '技術文書' && !known.has(change(r)))),
  };
}

if (require.main === module) {
  const prior = history();
  assert.equal(prior.length, 15860);
  run(process.argv.slice(2), __dirname, prior, undefined, manifest => ({
    development: development(history(false), manifest.development)
  }));
}
module.exports = { checkPublic, pairEvidence, publicEvidence, summarize, validateInputs };
