// 保存済みの各型で最初に出会う1組だけを現行の言語サーバーに通す。
// 開発時の短い回帰試験用。未出の精度や全件での改善率を求める試験とは分ける。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { hash, inputs, load, pack, parse, pairEvidence, summarize } = require('./independent.cjs');
const { measure } = require('./measure.cjs');

function representatives(directory, category) {
  const { parts } = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
  assert(Array.isArray(parts) && parts.length, '分割保存された測定記録が必要です。');
  const first = new Map();
  for (const [i, part] of parts.entries()) {
    const archive = path.join(directory, 'part-' + String(i).padStart(3, '0') + '.jsonl.gz');
    const raw = gunzipSync(fs.readFileSync(archive)).toString('utf8');
    assert.equal(hash(raw), part.measured, archive);
    for (const row of parse(raw)) {
      if (category && row.category !== category && row.kind !== category) continue;
      if (!first.has(row.family)) first.set(row.family, row);
    }
  }
  assert(first.size, '指定の分類には対象例がありません。');
  return [...first.values()];
}

async function compare(rows, run = measure) {
  const root = path.join(os.homedir(), 'tmp');
  fs.mkdirSync(root, { recursive: true });
  const folder = fs.mkdtempSync(path.join(root, 'otak-representatives-'));
  const input = path.join(folder, 'input.jsonl'), output = path.join(folder, 'output.jsonl');
  try {
    fs.writeFileSync(input, pack(inputs(rows)), { flag: 'wx' });
    let done = false;
    for await (const step of run([input, output])) {
      assert(!done, '解析完了後に追加の結果を受け取りました。');
      done = step.last;
    }
    assert(done, '解析が完了しませんでした。');
    const evidence = pairEvidence(rows, load(output));
    return summarize(rows.map((row, i) => ({ ...row, before: row.after, after: evidence[i] })));
  } finally {
    fs.rmSync(output, { force: true });
    fs.rmSync(input, { force: true });
    fs.rmdirSync(folder);
  }
}

async function main([round, category, ...extra]) {
  assert(/^\d{2,3}$/u.test(round) && !extra.length, '回番号 [分野または誤りの種類] を指定してください。');
  const rows = representatives(path.join(__dirname, 'round' + round), category);
  console.log(JSON.stringify(await compare(rows), null, 2));
}

if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { representatives, compare };
