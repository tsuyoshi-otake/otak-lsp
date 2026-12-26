import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

// TCX2 は語の位置、手掛かり、逆引きの位置、分野、量子化した重み、UTF-8 の出力片の順。
// 展開した全語を常駐させず、文脈に応じて必要な部分だけを読む。
export class TermContextWeights {
  private readonly offsets: Uint32Array;
  private readonly features: Uint32Array;
  private readonly starts: Uint32Array;
  private readonly tags: Uint32Array;
  private readonly postings: Uint32Array;
  private readonly base: number;

  constructor(private readonly bytes: Buffer) {
    if (bytes.toString('ascii', 0, 4) !== 'TCX2') throw new Error('用語予測の形式が異なります');
    const n = bytes.readUInt32LE(4), k = bytes.readUInt32LE(8), p = bytes.readUInt32LE(12);
    let cursor = 16;
    const read = (count: number) => {
      const start = cursor;
      cursor += count * 4;
      if (cursor > bytes.length) throw new Error('用語予測の重みが不足しています');
      return new Uint32Array(bytes.buffer, bytes.byteOffset + start, count);
    };
    this.offsets = read(n + 1);
    this.features = read(k);
    this.starts = read(k + 1);
    this.tags = read(3 * n);
    this.postings = read(p);
    this.base = cursor;
    if (this.offsets[n] + cursor !== bytes.length || this.starts[k] !== p || n >= 0x1000000) {
      throw new Error('用語予測の索引長が異なります');
    }
  }

  word(id: number): string {
    return this.bytes.toString('utf8', this.base + this.offsets[id], this.base + this.offsets[id + 1]);
  }

  lookup(term: string): number {
    let lo = 0, hi = this.offsets.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const value = this.word(mid);
      if (value === term) return mid;
      if (value < term) lo = mid + 1;
      else hi = mid;
    }
    return -1;
  }

  primary(id: number): boolean {
    return id >= 0 && (this.tags[id * 3] & 1) === 1;
  }

  related(a: number, b: number): boolean {
    if (a < 0 || b < 0) return false;
    if ((this.tags[a * 3] >>> 1) === (this.tags[b * 3] >>> 1)) return true;
    for (let i = 0; i < 4; i++) {
      const tag = (this.tags[3 * a + 1 + (i >> 1)] >>> ((i & 1) * 16)) & 65535;
      if (!tag) break;
      for (let j = 1; j <= 2; j++) {
        const pair = this.tags[3 * b + j];
        if ((pair & 65535) === tag || (pair >>> 16) === tag) return true;
      }
    }
    return false;
  }

  // 各特徴から出る辺は最大160本。上位8ビットが重み、残りが出力語の番号。
  votes(key: number): Uint32Array | undefined {
    let lo = 0, hi = this.features.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const feature = this.features[mid];
      if (feature === key) return this.postings.subarray(this.starts[mid], this.starts[mid + 1]);
      if (feature < key) lo = mid + 1;
      else hi = mid;
    }
    return;
  }
}

export interface TechnicalModels {
  corpus: TermContextWeights;
  usage: TermContextWeights;
}

let models: TechnicalModels | null | undefined;
export function termContextWeights(): TechnicalModels | null {
  if (models !== undefined) return models;
  const root = basename(__dirname) === 'dictionaries' ? '../../..' : '../..';
  const load = (file: string) => new TermContextWeights(readFileSync(join(__dirname, root, 'resources/technical-context', file)));
  try {
    models = { corpus: load('weights.bin'), usage: load('usage.bin') };
  } catch {
    // 資材を利用できないときも原稿の定義、語義、他の校正はそのまま使える。
    models = null;
  }
  return models;
}
