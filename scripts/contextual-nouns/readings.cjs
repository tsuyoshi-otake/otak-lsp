// 配布版の辞書を一度だけ走査し、推論ワーカーでの IPADIC の二重展開を避ける。
const { join } = require('node:path');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');

// 先頭に種別・版、得点数、得点列、65536区画の境界を置く。
// 各区画は [行長, 見出し長, 見出し, 値] の列。長さ・境界はすべて16ビット単位。
function pack(signature, rows, scores = Buffer.alloc(0)) {
  const buckets = new Uint32Array(65537);
  for (const row of rows) {
    let hash = 0;
    for (let i = 0; i < row.key.length; i++) hash = (hash * 31 + row.key.charCodeAt(i)) & 0xffff;
    row.hash = hash;
    row.length = 2 + row.key.length + row.value.length / 2;
    if (row.length > 0xffff || !row.key.length) throw Error('名詞の索引項目の長さが不正です');
    buckets[hash + 1] += row.length;
  }
  for (let i = 1; i < buckets.length; i++) buckets[i] += buckets[i - 1];
  const base = 8 + scores.length;
  const data = base + buckets.byteLength;
  const result = Buffer.alloc(data + 2 * buckets[65536]);
  result.write(signature, 0, 'ascii');
  result.writeUInt32LE(scores.length / 4, 4);
  scores.copy(result, 8);
  for (let i = 0; i < buckets.length; i++) result.writeUInt32LE(buckets[i], base + 4 * i);
  for (const { key, value, hash, length } of rows) {
    const start = data + buckets[hash] * 2;
    result.writeUInt16LE(length, start);
    result.writeUInt16LE(key.length, start + 2);
    result.write(key, start + 4, 'utf16le');
    value.copy(result, start + 4 + 2 * key.length);
    buckets[hash] += length;
  }
  return result;
}

function vocabulary({ pieces, scoresF32LE }) {
  const source = Buffer.from(scoresF32LE, 'base64');
  if (!Array.isArray(pieces) || pieces.length !== 102397 - 271 || source.length !== pieces.length * 4) {
    throw Error('名詞校正用の語彙数または得点数が異なります。');
  }
  const scores = Buffer.alloc(102397 * 4);
  source.copy(scores, 271 * 4);
  let minimum = 0;
  const rows = pieces.map((key, i) => {
    const score = source.readFloatLE(i * 4);
    if (typeof key !== 'string' || !key.length || key.length > 8 || !Number.isFinite(score)) {
      throw Error('名詞校正用の語彙または得点が不正です。');
    }
    minimum = Math.min(minimum, score);
    const value = Buffer.alloc(4);
    value.writeUInt32LE(271 + i);
    return { key, value };
  });
  scores.writeFloatLE(minimum - 10, 0);
  return pack('VOC1', rows, scores);
}

function readings(rows) {
  return pack('NOU1', rows.map(([key, words]) => ({ key, value: Buffer.from(words.join('\0'), 'utf16le') })));
}

module.exports = async function buildReadings() {
  const { builder } = require('kuromoji-optimized');
  const dicPath = join(__dirname, '../../node_modules/kuromoji-optimized/dict');
  const tokenizer = await new Promise((resolve, reject) => {
    builder({ dicPath }).build((err, result) => err ? reject(err) : resolve(result));
  });
  const d = tokenizer.token_info_dictionary;
  const index = new Map();
  // kuromoji-optimized 1.2.0 の IPADIC は1語10バイト、単語コストは先頭から4バイト目。
  for (let i = 0; i < d.dictionary.size(); i += 10) {
    const [word, pos, detail, , , , , , reading] = d.getFeatures(i).split(',');
    if (pos !== '名詞' || detail === '固有名詞' || !reading || reading === '*' || !/^\p{Script=Han}+$/u.test(word)) continue;
    const words = index.get(reading) ?? new Map();
    const cost = d.dictionary.getShort(i + 4);
    if (!words.has(word) || words.get(word) > cost) words.set(word, cost);
    index.set(reading, words);
  }
  // 登録語が1つでも、入力が別表記なら候補になる。
  const rows = Array.from(index, ([reading, costs]) => [
    reading, Array.from(costs.keys()).sort((a, b) => costs.get(a) - costs.get(b))
  ]);
  if (!index.get('コウセイ')?.has('校正')) throw Error('IPADIC の読み索引を作成できません');
  const output = join(__dirname, '../../server/out');
  mkdirSync(output, { recursive: true });
  const source = JSON.parse(readFileSync(join(__dirname, '../../resources/contextual-nouns/vocab.json'), 'utf8'));
  writeFileSync(join(output, 'nounReadings.bin'), readings(rows));
  writeFileSync(join(output, 'nounVocabulary.bin'), vocabulary(source));
};

module.exports.vocabulary = vocabulary;
module.exports.readings = readings;
