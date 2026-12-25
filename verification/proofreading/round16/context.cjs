// 正用が先行する原稿での挙動を単文の集計と分けて調べる。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { build, score } = require('../round15/idiom_context.cjs');
const { dictionary } = require('./sources.json');

function cases() {
  const out = build(dictionary.missing, require('./idiom_pairs.cjs')());
  const nouns = require('./general_pairs.cjs')().filter(r => r.category === '名詞の誤変換');
  // 名詞の末尾文は同じ。200組おきに場面が、2組おきに述語が変わる。
  for (let i = 0; i < nouns.length; i += 1000) {
    const { family, bad, good } = nouns[i];
    const first = nouns[i + 200].good;
    const conditions = { 単独: '', 一例: first, 二例: first + nouns[i + 400].good,
      述語違い: first + nouns[i + 402].good };
    for (const [condition, prefix] of Object.entries(conditions)) {
      out.push({ id: 'X' + out.length, family, condition, kind: '名詞', bad: prefix + bad, good: prefix + good });
    }
  }
  assert.equal(out.length, 550);
  return out;
}

if (require.main === module) {
  const [file, option] = process.argv.slice(2);
  const rows = cases();
  if (!option) {
    fs.writeFileSync(file, rows.map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
  } else {
    assert(['--score', '--verify', '--verify-initial', '--verify-baseline'].includes(option));
    const summary = score(rows, file);
    if (option !== '--score') {
      const key = option === '--verify' ? 'current' : option.slice('--verify-'.length);
      assert.deepEqual(summary, require('./results.json').context[key]);
    }
    console.log(JSON.stringify(summary));
  }
}
module.exports = { cases };
