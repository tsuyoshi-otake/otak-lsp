// 出典ごとのHTML原本を 1.html ～ 50.html として保存したフォルダーを指定する。
// 公開ページが更新された場合、位置や文字列を推測で置き換えず、照合できなかったIDを示す。
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const sources = require('./round10/sources.json');
const [folder, output] = process.argv.slice(2);
if (!folder || !output) throw new Error('原本フォルダーと出力先のJSONファイルを指定してください。');
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
const records = fs.readFileSync(path.join(__dirname, 'round10/public.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const rows = [];
for (const s of sources) {
  const html = fs.readFileSync(path.join(folder, s.source + '.html'));
  if (hash(html) !== s.sha256) console.warn('原典のハッシュが変化', s.source);
  const lines = new TextDecoder(s.charset === 'cp932' ? 'shift_jis' : 'utf-8', { ignoreBOM: true })
    .decode(html).replace(/\r\n?/g, '\n').split('\n');
  for (const r of records.filter(r => r.source === s.source)) {
    const [, n, c] = /^HTML L(\d+):(\d+)$/.exec(r.location);
    const text = Array.from(lines[Number(n) - 1] ?? '').slice(Number(c) - 1).join('').slice(0, r.length);
    assert.equal(hash(text), r.sha256, r.id + ' の原文が一致しません。');
    rows.push({ id: r.id, text });
  }
}
assert.equal(rows.length, 300);
fs.writeFileSync(output, JSON.stringify(rows) + '\n', { flag: 'wx' });
