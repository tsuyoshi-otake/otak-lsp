const { execFile } = require('node:child_process');
const { copyFile, mkdir } = require('node:fs/promises');
const { dirname, join } = require('node:path');
const { promisify } = require('node:util');

async function buildPackedDictionary() {
  // 品詞表の生成と読み込みには同じ版の kuromoji-optimized と付属辞書を使う。
  const packer = require.resolve('kuromoji-optimized/src/dict/builder/packFeatures.js');
  const input = join(dirname(require.resolve('kuromoji-optimized/package.json')), 'dict');
  const output = join(__dirname, '../../server/out/ipadic');
  await mkdir(output, { recursive: true });
  const unchanged = [
    'base', 'check', 'tid', 'tid_map', 'cc', 'unk', 'unk_pos', 'unk_map',
    'unk_char', 'unk_compat', 'unk_invoke',
  ];
  await Promise.all(unchanged.map(name => {
    const file = name + '.dat.gz';
    return copyFile(join(input, file), join(output, file));
  }));
  // 展開・変換・全語の復元照合に使うメモリーを watch 中も残さない。
  await promisify(execFile)(process.execPath, [
    packer,
    join(input, 'tid_pos.dat.gz'),
    join(output, 'tid_pos.compact.dat.gz'),
  ], { windowsHide: true, timeout: 60_000 });
}

module.exports = { buildPackedDictionary };
