import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { closeSync, openSync, readSync } from 'node:fs';
import { HIDDEN, ModelWeights, VOCABULARY } from './modelWeights';

const root = join(__dirname, '../../../resources/contextual-nouns');

describe('名詞の重みを必要な範囲で復元する', () => {
  // Python 版の変換結果。検出器は1段のまま、比較モデルは5段を連結した順序。
  const hashes = {
    detector: '4b17984c0a1dcabf91d1305ee37c07ded8afa8b480fa51cb6d2869df4412ebb1',
    mlm: '2203c56c2448e953d9fe052d37a83dd750cfe3818cb2ae1d370bf384f6dc9d5a'
  };

  it.each(['detector', 'mlm'] as const)('%s の全行列と ONNX 構造が元の分割結果と一致する', async name => {
    const model = new ModelWeights(root, name);
    const hash = createHash('sha256');
    const segments = await model.sessions(async bytes => {
      hash.update(bytes);
      return bytes.length;
    });
    expect(segments).toHaveLength(name === 'mlm' ? 5 : 1);
    expect(hash.digest('hex')).toBe(hashes[name]);
    expect(Math.max(...segments)).toBeLessThan((name === 'mlm' ? 9 : 41) * 1024 * 1024);
  });

  it('同じキャッシュ枠を繰り返し使っても別の語のベクトルを返さない', () => {
    const model = new ModelWeights(root, 'detector');
    const ids = [0, 8192, 0, VOCABULARY - 1, 8192, 16384, 8192];
    const result = model.embed(ids);
    const fd = openSync(join(root, 'detector.onnx'), 'r');
    try {
      for (const [i, id] of ids.entries()) {
        const raw = new Int8Array(HIDDEN);
        expect(readSync(fd, raw, 0, HIDDEN, model.layout.words + id * HIDDEN)).toBe(HIDDEN);
        expect(result.subarray(i * HIDDEN, (i + 1) * HIDDEN)).toEqual(
          Float32Array.from(raw, value => value * model.scales[id])
        );
      }
    } finally {
      model.close();
      closeSync(fd);
    }
    model.close();
    try {
      expect(model.embed(ids)).toEqual(result);
    } finally {
      model.close();
    }
    expect(() => model.embed([-1])).toThrow();
    expect(() => model.embed([VOCABULARY])).toThrow();
  });

  it('段の読込失敗を伝え、別の要求で初めから読み直せる', async () => {
    const model = new ModelWeights(root, 'detector');
    await expect(model.sessions(async () => { throw new Error('資材不正'); })).rejects.toThrow('資材不正');
    expect(await model.sessions(async bytes => bytes.length)).toEqual(model.layout.parts.map(p => p.length));
  });
});
