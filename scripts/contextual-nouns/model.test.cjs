// node --test --test-timeout=90000 scripts/contextual-nouns/model.test.cjs
// 変換元の ONNX を直接実行し、分割実行と整数内積を含む本体の出力を全要素比較する。
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { compileFunction } = require('node:vm');
const { buildSync } = require('esbuild');
const ort = require('onnxruntime-web/wasm');
const root = join(__dirname, '../..');

function loadImplementation() {
  const built = buildSync({
    entryPoints: [join(root, 'server/src/contextualNouns/model.ts')],
    format: 'cjs', platform: 'node', bundle: true, write: false,
    external: ['onnxruntime-web/wasm'],
  });
  const local = { exports: {} };
  compileFunction(built.outputFiles[0].text, ['module', 'exports', 'require', '__dirname'])(
    local, local.exports, require, join(root, 'server/out')
  );
  return local.exports.NounModel;
}

test('名詞モデルの全得点は元の ONNX と一致する', { timeout: 90000 }, async () => {
  ort.env.wasm.numThreads = 1;
  const Model = loadImplementation();
  for (const name of ['detector', 'mlm']) {
    const mlm = name === 'mlm';
    const source = readFileSync(join(root, 'resources/contextual-nouns', name + '.onnx'));
    const reference = await ort.InferenceSession.create(source, { executionProviders: ['wasm'] });
    const cases = [];
    try {
      for (const n of [1, 8, 65, 66, 128]) {
        const ids = Array.from({ length: n }, (_, i) => i === 0 ? 1 : i === n - 1 ? 2 : (4711 * (i + 1) + 574) % 102400);
        const positions = n < 65 ? [n >> 1] : [n - 2, 1];
        if (mlm) for (const pos of positions) ids[pos] = 5;
        const feeds = { input_ids: new ort.Tensor('int32', Int32Array.from(ids), [1, n]) };
        if (mlm) feeds.mask_positions = new ort.Tensor('int32', Int32Array.from(positions), [positions.length]);
        const { logits } = await reference.run(feeds);
        cases.push({ ids, positions, expected: logits.data });
      }
    } finally {
      await reference.release();
    }
    const implementation = await Model.load(name);
    for (const { ids, positions, expected } of cases) {
      const actual = mlm ? await implementation.predict(ids, positions) : await implementation.detect(ids);
      assert.equal(actual.length, expected.length);
      for (let i = 0; i < expected.length; i++) {
        assert.equal(actual[i], expected[i], name + ' 長さ' + ids.length + ' 出力位置' + i);
      }
      if (mlm) {
        const forms = [0, 501, 102399, 501].map(id => positions.map((_, p) => (id + p) % 102400));
        const compact = await implementation.predict(ids, positions, forms);
        assert.deepEqual(compact, Float32Array.from(positions.flatMap((_, p) =>
          forms.map(form => expected[p * 102400 + form[p]]))));
      }
    }
  }
});
