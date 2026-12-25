// npm run compile の後に node --test scripts/contextual-nouns/kuromoji.test.cjs
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { test } = require('node:test');
const { builder } = require('kuromoji-optimized');

const source = join(dirname(require.resolve('kuromoji-optimized/package.json')), 'dict');
const output = join(__dirname, '../../server/out/ipadic');

function tokenizer(dicPath) {
  return new Promise((resolve, reject) => {
    builder({ dicPath }).build((error, result) => error ? reject(error) : resolve(result));
  });
}

test('配布辞書では品詞表だけを置換し、ほかの辞書はバイト単位で保存する', () => {
  const files = directory => readdirSync(directory).filter(file => file.endsWith('.dat.gz')).sort();
  const names = files(source);
  assert.deepEqual(files(output), names.map(file =>
    file === 'tid_pos.dat.gz' ? 'tid_pos.compact.dat.gz' : file).sort());
  for (const name of names) {
    if (name === 'tid_pos.dat.gz') continue;
    assert.ok(readFileSync(join(output, name)).equals(readFileSync(join(source, name))), name);
  }
});

test('圧縮辞書と従来辞書で全語の属性と繰り返し解析の結果が一致する',
  { timeout: 60_000 }, async () => {
    const baseline = await tokenizer(source);
    const packed = await tokenizer(output);
    const actual = packed.token_info_dictionary;
    const expected = baseline.token_info_dictionary;
    assert.ok(!expected._packed, '比較元は従来形式を使う');
    // 1語の辞書エントリーは10バイト。全語を巡回してキャッシュの上限を越える。
    const bytes = expected.dictionary.size();
    assert.equal(actual.dictionary.size(), bytes);
    for (let id = 0; id < bytes; id += 10) {
      assert.equal(actual.getFeaturesArray(id).join(','), expected.getFeatures(id), `語 ID ${id}`);
    }
    assert.equal(actual.getFeaturesArray(0).join(','), expected.getFeatures(0));
    const texts = [
      '私は学校へ行った。原稿を校正する。', '東京では新しい通信方式を採用します。',
      '𠮷野家で食べた。😀\r\nA123と未知語\uE000', '\uD83D前\0後\uDF63',
    ];
    const reference = texts.map(text => baseline.tokenize(text));
    for (let pass = 0; pass < 2; pass++) {
      assert.deepEqual(texts.map(text => packed.tokenize(text)), reference);
    }
    // 通常の解析後も元の大きな品詞表を復元していないことを確認する。
    assert.ok(actual._packed.bytes.length < expected.pos_buffer.size());
  });
