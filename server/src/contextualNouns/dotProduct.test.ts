import { NounDotProduct } from './dotProduct';

const rows = 102400;
const columns = 256;

describe('名詞の語彙行列と量子化したマスク位置の内積', () => {
  const product = new NounDotProduct();

  it('行優先で直接書き込んだ重みを使い、全語彙で通常の整数演算と一致する', () => {
    const { weights } = product;
    expect(weights.byteOffset).toBe(0);
    expect(weights.byteLength).toBe(rows * columns);
    // 行頭やレーン順のずれが分かるよう、行と列の両方で符号と大きさを変える。
    let seed = 31;
    for (let i = 0; i < weights.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      weights[i] = seed >>> 24;
    }
    const input = Uint8Array.from({ length: columns }, (_, i) => i * 37 + 211);
    const result = product.compute(input, 137);
    expect(result.length).toBe(rows);
    for (let row = 0; row < rows; row++) {
      let expected = 0;
      for (let column = 0; column < columns; column++) {
        expected += weights[row * columns + column] * (input[column] - 137);
      }
      if (result[row] !== expected) {
        throw new Error(`語彙行 ${row} の内積が一致しません。期待値 ${expected}、実測値 ${result[row]}`);
      }
    }
  });

  it('積や部分和を16ビットに飽和させず、次のマスクの内積で同じ出力を上書きする', () => {
    const { weights } = product;
    weights.fill(-128, 0, columns);
    weights.fill(127, weights.length - columns);
    const input = new Uint8Array(columns * 2).subarray(columns);
    const first = product.compute(input.fill(255), 0);
    expect(first[0]).toBe(-128 * 255 * columns);
    expect(first[rows - 1]).toBe(127 * 255 * columns);
    const second = product.compute(input.fill(0), 255);
    expect(first === second).toBe(true);
    expect(second[0]).toBe(128 * 255 * columns);
    expect(second[rows - 1]).toBe(-127 * 255 * columns);
    expect(product.compute(input.fill(255), 255).every(value => value === 0)).toBe(true);
  });

  it('入力の長さやゼロ点が不正なら計算せずに失敗する', () => {
    for (const length of [0, columns - 1, columns + 1]) {
      expect(() => product.compute(new Uint8Array(length), 0)).toThrow(RangeError);
    }
    const input = new Uint8Array(columns);
    for (const zeroPoint of [-1, 256, 1.5, NaN]) {
      expect(() => product.compute(input, zeroPoint)).toThrow(RangeError);
    }
  });
});
