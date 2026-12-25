// 第16回の比較に使った見出し集合を固定し、後から追加した語で分母を変えない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { dictionary } = require('../round16/sources.json');
const { records } = require('../round15/score.cjs');

function holdout() {
  return require('./holdout.cjs').map((row, i) => ({ id: 'U' + String(i + 1).padStart(4, '0'), ...row }));
}

async function* selected(root, group) {
  if (group === 'hold') {
    yield* holdout();
    return;
  }
  assert(['masked', 'audit'].includes(group));
  const omitted = new Set(dictionary.missing);
  const source = group === 'masked' ? 'stress.jsonl' : 'laws.jsonl';
  let n = 0;
  for await (const row of records(path.join(root, source))) {
    if (group === 'masked' ? row.category === '慣用句' && omitted.has(row.family) : /(?:500|731|311)$/.test(row.id)) {
      yield row;
      n++;
    }
  }
  assert.equal(n, group === 'masked' ? 35000 : 900);
}

async function write(root, group, output) {
  const fd = fs.openSync(output, 'wx');
  try {
    for await (const row of selected(root, group)) fs.writeSync(fd, JSON.stringify(row) + '\n');
  } finally {
    fs.closeSync(fd);
  }
}

if (require.main === module) write(...process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
module.exports = { holdout, selected };
