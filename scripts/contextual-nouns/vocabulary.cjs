// 両モデルの tokenizer.json から共通の Unigram 語彙だけを取り出す。
const { strict: assert } = require('node:assert');
const { createHash } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = process.argv[2];
if (!root) {
  throw new Error('detector/ と mlm/ があるディレクトリを指定してください。');
}

function load(name, sha256) {
  const source = readFileSync(join(root, name, 'tokenizer.json'));
  assert.equal(createHash('sha256').update(source).digest('hex'), sha256, name + ' の語彙の版が異なります');
  const tokenizer = JSON.parse(source.toString('utf8'));
  assert.equal(tokenizer.normalizer, null);
  assert.deepEqual(tokenizer.pre_tokenizer, {
    type: 'Metaspace', replacement: '▁', prepend_scheme: 'never', split: false
  });
  const { type, byte_fallback, unk_id, vocab } = tokenizer.model;
  assert.equal(type, 'Unigram');
  assert.equal(byte_fallback, true);
  assert.equal(unk_id, 0);
  assert.equal(vocab.length, 102400);
  return vocab;
}

const detector = load('detector', '6a0734cf21c802169defaffe719bc2ef12bb9d0be37e54b61ed27aa89394723d');
const mlm = load('mlm', '0a94ac9a0a02c067bdef25b72ae9f4ee33f48f552e55988d444f6d25eeb1d062');
// 0〜14 と末尾の3件は制御用、15〜270 は未知文字の UTF-8 バイト用。
const pieces = [];
const scores = Buffer.alloc((102397 - 271) * 4);
for (let id = 0; id < detector.length; id++) {
  const [piece, score] = detector[id];
  assert.equal(piece, mlm[id][0]);
  // JSON の小数末尾には差があるため、元の単精度で比較・保存する。
  assert.equal(Math.fround(score), Math.fround(mlm[id][1]));
  if (id >= 271 && id < 102397) {
    scores.writeFloatLE(score, 4 * pieces.length);
    pieces.push(piece);
  }
}
const target = join(__dirname, '../../resources/contextual-nouns');
mkdirSync(target, { recursive: true });
writeFileSync(join(target, 'vocab.json'), JSON.stringify({ pieces, scoresF32LE: scores.toString('base64') }) + '\n');
