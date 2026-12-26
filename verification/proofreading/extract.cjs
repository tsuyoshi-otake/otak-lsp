// 出典ごとのHTML原本を 1.html ～ 50.html として保存したフォルダーを指定する。
// 公開ページが更新された場合、位置や文字列を推測で置き換えず、照合できなかったIDを示す。
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const recheck = args[0] === '--round13' || args[0] === '--round19';
const round = args[0] === '--round31' ? 'round31'
  : args[0] === '--round28' ? 'round28'
  : args[0] === '--round27' ? 'round27'
  : args[0] === '--round26' ? 'round26'
  : args[0] === '--round25' ? 'round25'
  : args[0] === '--round24' ? 'round24'
  : args[0] === '--round22' ? 'round22'
  : args[0] === '--round20' ? 'round20'
  : args[0] === '--round18' || args[0] === '--round19' ? 'round18'
  : recheck || args[0] === '--round12' ? 'round12' : 'round10';
if (round !== 'round10') args.shift();
const sources = require('./' + round + '/sources.json');
const [folder, output] = args;
if (args.length !== 2 || folder.startsWith('--')) throw new Error('[--round12|--round13|--round18|--round19|--round20|--round22|--round24|--round25|--round26|--round27|--round28|--round31] 原本フォルダー 出力先JSONを指定してください。');
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
const records = fs.readFileSync(path.join(__dirname, round, 'public.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const rows = [];
for (const s of sources) {
  const html = fs.readFileSync(path.join(folder, s.source + '.html'));
  if (hash(html) !== s.sha256) console.warn('原典のハッシュが変化', s.source);
  const lines = new TextDecoder(s.charset === 'cp932' ? 'shift_jis' : 'utf-8', { ignoreBOM: true })
    .decode(html).replace(/\r\n?/g, '\n').split('\n');
  for (const r of records.filter(r => r.source === s.source)) {
    const [, n, c] = /^HTML L(\d+):(\d+)$/.exec(r.location);
    const extract = line => Array.from(line).slice(Number(c) - 1).join('').slice(0, r.length);
    let text = extract(lines[Number(n) - 1] ?? '');
    // ページの更新で行だけがずれた場合も、同じ出典・同じ列で原文の完全一致を要求する。
    if (recheck && hash(text) !== r.sha256) {
      const index = lines.findIndex(line => hash(extract(line)) === r.sha256);
      assert(index >= 0, r.id + ' の原文が一致しません。');
      text = extract(lines[index]);
      console.warn(r.id, '行の移動', n, '→', index + 1);
    }
    assert.equal(hash(text), r.sha256, r.id + ' の原文が一致しません。');
    rows.push({ id: r.id, text });
  }
}
assert.equal(rows.length, 300);
fs.writeFileSync(output, JSON.stringify(rows) + '\n', { flag: 'wx' });
