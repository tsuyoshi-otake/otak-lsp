// 過去の校正用例を語の予測に使う。正用ラベルと、その位置を伏せた対照文のみを出力する。
// 誤用から正用への対応や評価用の識別子を学習側には渡さない。
const { resolve } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { readPairs, hash, parse } = require('../../verification/proofreading/independent.cjs');
const base = resolve(__dirname, '../../verification/proofreading');
const examples = [];

function collect(rows) {
  for (const { family, kind, good } of rows) {
    if (kind !== '用語の取り違え') continue;
    const label = /^用語の取り違え・(.+?)→/u.exec(family)?.[1];
    if (label && good.split(label).length === 2) {
      examples.push(JSON.stringify([label, good.replace(label, ' ')]));
    }
  }
}

// 第28回は回帰測定に残す。対照文を予測語彙に取り込まない。
for (const n of [24, 25, 26, 27]) {
  const dir = resolve(base, 'round' + n);
  const manifest = JSON.parse(fs.readFileSync(resolve(dir, 'manifest.json'), 'utf8'));
  if (n < 26) {
    collect(readPairs(dir, manifest));
    continue;
  }
  for (const [i, part] of manifest.parts.entries()) {
    const name = 'part-' + String(i).padStart(3, '0') + '.jsonl.gz';
    const raw = zlib.gunzipSync(fs.readFileSync(resolve(dir, name))).toString('utf8');
    assert.equal(hash(raw), part.measured);
    collect(parse(raw));
  }
}
fs.writeFileSync(process.argv[2], examples.join('\n') + '\n', { flag: 'wx' });
