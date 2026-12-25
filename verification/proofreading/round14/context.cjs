// 正しい語形の出現回数と述語の一致だけを変え、未知語の修復に使った根拠を調べる。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { flags, summarize } = require('../score.cjs');
const { digest, lookup } = require('../scale_records.cjs');

function build() {
  const kana = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワ';
  const contexts = [
    ['港で*を探した。', '翌朝も*を探す。', '倉庫で*を探します。', '翌朝は*を運ぶ。'],
    ['最初に*を並べた。', '午後は*を並べる。', '明日は*を並べます。', '午後は*を数える。'],
    ['今朝は*に触れた。', '次は*に触れる。', '最後に*に触れます。', '次は*に戻る。'],
    ['先月は*で遊んだ。', '今夜も*で遊ぶ。', '週末は*で遊びます。', '今夜は*で眠る。'],
    ['昨年は*から届いた。', '今年も*から届く。', '来月は*から届きます。', '今年は*から送る。']
  ];
  const rows = [], terms = new Set();
  for (let i = 0; i < 200; i++) {
    const bytes = Buffer.from(digest('round14-context-' + i), 'hex');
    const word = [...new Set([...bytes].map(b => kana[b % kana.length]))].slice(0, 6 + i % 4).join('');
    assert(word.length >= 6 && !terms.has(word));
    terms.add(word);
    const at = bytes[0] % (word.length - 1);
    const [first, second, target, other] = contexts[i % contexts.length];
    const rest = word.slice(at + 1);
    for (const [kind, middle] of Object.entries({
      脱字: rest, 重複: word[at] + word.slice(at), 入れ替え: rest[0] + word[at] + rest.slice(1)
    })) {
      const wrong = word.slice(0, at) + middle;
      assert.notEqual(word, wrong);
      for (const [condition, prefix] of Object.entries({ 同じ述語で二例: first + second, 一例: first, 述語が異なる二例: first + other })) {
        const lead = prefix.replaceAll('*', word);
        rows.push({ id: 'X' + rows.length, condition, kind,
          bad: lead + target.replace('*', wrong), good: lead + target.replace('*', word) });
      }
    }
  }
  return rows;
}

function score(rows, results) {
  const raw = lookup(results, 2 * rows.length);
  const cases = {};
  for (const row of rows) {
    // 同じ語の反復による仮名の指摘が先に採用されることがある。文体の助言は集計しない。
    const relevant = h => h.code === 'idiom-usage' || h.code === 'kana-usage';
    const hits = raw.hits(row.id + 'b', row.bad, 'general').filter(relevant);
    const control = raw.hits(row.id + 'g', row.good, 'general').filter(relevant).length;
    const key = row.condition + '/' + row.kind;
    (cases[key] ??= []).push({ ...row, otak: { hits, control } });
  }
  const detail = Object.fromEntries(Object.entries(cases).map(([name, part]) => {
    const [position, correct, control] = summarize(part, 'otak');
    const byContext = part.filter(row => flags({ ...row, otak: {
      hits: row.otak.hits.filter(h => h.code === 'idiom-usage'), control: 0
    } }, 'otak').correct).length;
    return [name, { count: part.length, position, correct, control, byContext }];
  }));
  return { inputs: digest(JSON.stringify(rows)), diagnostics: raw.hash.digest('hex'), detail };
}

if (require.main === module) {
  const [root, output, option] = process.argv.slice(2);
  const rows = build();
  if (!output) {
    fs.writeFileSync(path.join(root, 'context.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
  } else {
    const result = score(rows, output);
    if (option === '--verify') assert.deepEqual(result, require('./results.json').context);
    console.log(JSON.stringify(result, null, 2));
  }
}

module.exports = { build };
