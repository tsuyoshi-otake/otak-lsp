// 各分割は同じ言語サーバー計測を使う。完了順と無関係に元の順序で結合する。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { records } = require('./score.cjs');

async function run(root, workers) {
  assert(Number.isInteger(workers) && workers >= 1 && workers <= 10);
  const parts = path.join(root, 'parts');
  fs.mkdirSync(parts);
  const jobs = [];
  const batches = new Map();
  for (const source of ['laws', 'stress']) {
    const items = [];
    batches.set(source, items);
    let lines = [];
    for await (const row of records(path.join(root, source + '.jsonl'))) {
      lines.push(JSON.stringify(row));
      if (lines.length < 10000) continue;
      const index = items.length;
      const base = path.join(parts, source + '-' + index);
      const job = { source, index, input: base + '.jsonl', output: base + '-out.jsonl' };
      fs.writeFileSync(job.input, lines.join('\n') + '\n', { flag: 'wx' });
      items.push(job);
      lines = [];
    }
    assert.equal(lines.length, 0);
    assert.equal(items.length, 30);
  }
  // 長文と技術表記に計測時間が偏るため、同じ種類が最後に集中しないようにする。
  const stress = batches.get('stress');
  const priority = [...stress.slice(20), ...stress.slice(0, 20)];
  for (const [i, law] of batches.get('laws').entries()) jobs.push(law, priority[i]);
  let next = 0, failure;
  async function worker() {
    while (!failure && next < jobs.length) {
      const job = jobs[next++];
      try {
        const child = spawn(process.execPath, [path.join(__dirname, '../measure.cjs'), job.input, job.output], {
          windowsHide: true, timeout: 1800000, stdio: ['ignore', 'ignore', 'inherit']
        });
        const [code, signal] = await once(child, 'exit');
        if (code !== 0) throw new Error(job.input + ' の計測失敗 ' + (signal ?? code));
        console.log(new Date().toISOString(), job.source, job.index);
      } catch (error) {
        failure ??= error;
      }
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  if (failure) throw failure;
  for (const [name, jobs] of batches) {
    const output = fs.openSync(path.join(root, name + '-out.jsonl'), 'wx');
    try {
      for (const job of jobs) fs.writeFileSync(output, fs.readFileSync(job.output));
    } finally {
      fs.closeSync(output);
    }
  }
  // 成功したときだけ、今回作成した分割ファイルを片付ける。
  for (const job of jobs) {
    fs.unlinkSync(job.input);
    fs.unlinkSync(job.output);
  }
  fs.rmdirSync(parts);
}

run(process.argv[2], Number(process.argv[3] ?? 4)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
