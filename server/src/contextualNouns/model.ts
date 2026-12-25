import { join } from 'node:path';
import type { InferenceSession } from 'onnxruntime-web';
import * as ort from 'onnxruntime-web/wasm';
import { NounDotProduct } from './dotProduct';
import { HIDDEN, ModelWeights, VOCABULARY } from './modelWeights';

export class NounModel {
  private readonly weights: ModelWeights;
  private readonly projection?: NounDotProduct;
  private readonly bias?: Float32Array;
  private parts: InferenceSession[] = [];

  private constructor(name: 'detector' | 'mlm') {
    const root = join(__dirname, '../../resources/contextual-nouns');
    if (name === 'mlm') {
      this.projection = new NounDotProduct();
      this.bias = new Float32Array(VOCABULARY);
      this.weights = new ModelWeights(root, name, { weights: this.projection.weights, bias: this.bias });
    } else {
      this.weights = new ModelWeights(root, name);
    }
  }

  static async load(name: 'detector' | 'mlm') {
    const model = new NounModel(name);
    model.parts = await model.weights.sessions(bytes => ort.InferenceSession.create(bytes, {
      executionProviders: ['wasm'], logSeverityLevel: 3
    }));
    // 検出器はワーカーごとに1個。強制停止時には親が指定した trackUnmanagedFds が閉じる。
    if (name === 'detector') process.once('exit', () => model.weights.close());
    return model;
  }

  private async run(ids: number[], positions?: number[]) {
    const input = new ort.Tensor('int32', Int32Array.from(ids), [1, ids.length]);
    const x = this.weights.embed(ids);
    let feeds: InferenceSession.FeedsType = {
      input_ids: input, inputs_embeds: new ort.Tensor('float32', x, [1, ids.length, HIDDEN])
    };
    for (let i = 0; i < this.parts.length - 1; i++) {
      const { hidden } = await this.parts[i].run(feeds);
      feeds = { input_ids: input, hidden_in: hidden };
    }
    const last = this.parts[this.parts.length - 1];
    if (!positions) return last.run(feeds);
    const masks = new ort.Tensor('int32', Int32Array.from(positions), [positions.length]);
    return last.run({ ...feeds, mask_positions: masks });
  }

  async detect(ids: number[]) {
    const { logits } = await this.run(ids);
    if (!(logits.data instanceof Float32Array)) throw new Error('検出出力が不正です');
    return logits.data;
  }

  async predict(ids: number[], positions: number[], forms?: number[][]) {
    const { values, scale, zero } = await this.run(ids, positions);
    const vectors = values.data;
    const factor = scale.data[0];
    const offset = zero.data[0];
    if (!(vectors instanceof Uint8Array) || vectors.length !== HIDDEN * positions.length ||
        typeof factor !== 'number' || typeof offset !== 'number' || !this.bias || !this.projection) {
      throw new Error('名詞候補の出力が不正です');
    }
    const width = forms?.length ?? VOCABULARY;
    const logits = new Float32Array(positions.length * width);
    for (let p = 0; p < positions.length; p++) {
      const input = vectors.subarray(p * HIDDEN, (p + 1) * HIDDEN);
      // 表記の長さがすべて等しいときは正規化が不要なので、指定行だけを計算する。
      const sums = forms ? undefined : this.projection.compute(input, offset);
      // 係数の積と内積への乗算を、元の ONNX の各演算と同じ単精度で丸める。
      for (let i = 0; i < width; i++) {
        const id = forms ? forms[i][p] : i;
        let sum = 0;
        if (sums) {
          sum = sums[i];
        } else {
          if (!Number.isInteger(id) || id < 0 || id >= VOCABULARY) throw new Error('候補の語彙 ID が範囲外です');
          const start = id * HIDDEN;
          for (let k = 0; k < HIDDEN; k++) sum += this.projection.weights[start + k] * (input[k] - offset);
        }
        logits[p * width + i] = Math.fround(sum * Math.fround(factor * this.weights.scales[id])) + this.bias[id];
      }
    }
    return logits;
  }
}
