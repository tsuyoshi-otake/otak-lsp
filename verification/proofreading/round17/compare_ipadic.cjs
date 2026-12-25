// node compare_ipadic.cjs 第16回の入力フォルダー 更新前のkuromoji-optimizedフォルダー
// 旧版を作業用フォルダーへコピーした場合は NODE_PATH にプロジェクトの node_modules を指定する。
const assert = require('node:assert/strict');
const path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { records } = require('../round15/score.cjs');
const reference = require('../round16/results.json').current;

async function tokenizer(folder, version) {
  assert.equal(require(path.join(folder, 'package.json')).version, version);
  const builder = require(folder).builder({ dicPath: path.join(folder, 'dict') });
  return new Promise((resolve, reject) => builder.build((error, analyzer) => error ? reject(error) : resolve(analyzer)));
}

async function compare({ root, before, name, from, to }) {
  const [old, current] = await Promise.all([
    tokenizer(before, '1.1.0'),
    tokenizer(path.dirname(require.resolve('kuromoji-optimized/package.json')), '1.2.0')
  ]);
  const hash = createHash('sha256');
  let index = 0, checked = 0;
  for await (const row of records(path.join(root, name + '.jsonl'))) {
    hash.update(JSON.stringify(row) + '\n');
    const number = index++;
    if (number < from || number >= to) continue;
    for (const text of name === 'stress' ? [row.bad, row.good] : [row.text]) {
      // 表層、品詞・読み、位置、辞書IDを含め、トークンの全フィールドを比較する。
      const a = old.tokenize(text), b = current.tokenize(text);
      if (JSON.stringify(a) !== JSON.stringify(b)) assert.deepEqual(a, b, row.id);
      checked++;
    }
  }
  assert.equal(index, 300000);
  assert.equal(hash.digest('hex'), reference[name === 'stress' ? 'pairs' : 'laws'].inputs);
  assert.equal(checked, (to - from) * (name === 'stress' ? 2 : 1));
  return checked;
}

async function run(root, folder) {
  const before = path.resolve(folder);
  const work = [
    ['stress', 0, 150000], ['stress', 150000, 300000],
    ['laws', 0, 150000], ['laws', 150000, 300000],
  ];
  const workers = [];
  try {
    const counts = await Promise.all(work.map(([name, from, to]) => new Promise((resolve, reject) => {
      const worker = new Worker(__filename, { workerData: { root, before, name, from, to } });
      workers.push(worker);
      let checked;
      worker.once('message', count => { checked = count; });
      worker.once('error', reject);
      worker.once('exit', code => {
        if (code || !checked) reject(new Error(name + ' の比較中断 ' + code));
        else resolve(checked);
      });
    })));
    const total = counts.reduce((sum, value) => sum + value, 0);
    assert.equal(total, 900000);
    console.log('IPADIC 全項目一致', total);
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
  }
}

if (isMainThread) {
  run(...process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
} else {
  compare(workerData).then(count => parentPort.postMessage(count)).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
