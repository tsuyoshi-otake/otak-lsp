// 対照文との最小差分が過去の比較問題にも現れたかを分けて集計する。
// 同じ差分でも語義や用法が同じとは限らない。辞書への登録有無は判定しない。
const fs = require('node:fs');
const path = require('node:path');

function change({ bad, good }) {
  const limit = Math.min(bad.length, good.length);
  let i = 0, j = 0;
  while (i < limit && bad[i] === good[i]) i++;
  while (i + j < limit && bad[bad.length - 1 - j] === good[good.length - 1 - j]) j++;
  return JSON.stringify([bad.slice(i, bad.length - j), good.slice(i, good.length - j)]);
}

function splitChanges(rows, summarize = require('../score.cjs').summarize, extraHistory = []) {
  const seen = new Set();
  const add = list => list.forEach(r => seen.add(change(r)));
  for (const name of ['round10/pairs', 'round12/pairs', 'round18/pairs', 'round19/holdout', 'round19/sealed']) {
    add(fs.readFileSync(path.join(__dirname, '..', name + '.jsonl'), 'utf8').trim().split('\n').map(JSON.parse));
  }
  add(require('../round17/holdout.cjs'));
  add(extraHistory);
  const groups = [
    ['名詞', rows.filter(r => r.category === '同音異義語' && r.kind.startsWith('名詞・'))],
    ['技術用語', rows.filter(r => r.kind === '用語の取り違え')],
    ['公用文', rows.filter(r => r.category === '告示・通知' || r.category === '解説・広報')],
    ['全体', rows],
  ];
  return groups.flatMap(([name, list]) => [false, true].map(known => {
    const part = list.filter(r => seen.has(change(r)) === known);
    return [name, known ? '既出' : '未出', part.length, new Set(part.map(change)).size,
      summarize(part, 'otak'), summarize(part, 'jr')];
  }));
}

if (require.main === module) {
  const rows = fs.readFileSync(path.join(__dirname, 'pairs.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  console.log('分類 / 過去の比較での差分 / 組数 / 差分の種類 / otak-lsp（位置・候補・対照文） / Just Right!7（同順）');
  for (const row of splitChanges(rows)) console.log(...row);
}

module.exports = { change, splitChanges };
