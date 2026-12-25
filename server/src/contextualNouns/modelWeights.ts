import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';

export const HIDDEN = 256;
export const VOCABULARY = 102400;
// 2 MiB で頻出語の衝突と辞書ファイルの読み取り回数を抑える。
const CACHE_ROWS = 8192;
interface Part {
  length: number;
  blocks: { offset: number; data: string }[];
  matrices: { offset: number; values: number; scales: number; rows: number; cols: number }[];
}
interface Layout {
  words: number;
  scales: number;
  bias?: number;
  parts: Part[];
}

// 位置は ONNX 内の raw_data の先頭からではなくファイルの先頭からのバイト数。
function read(fd: number, offset: number, data: Int8Array | Float32Array) {
  let done = 0;
  while (done < data.byteLength) {
    const size = readSync(fd, data, done, data.byteLength - done, offset + done);
    if (!size) throw new Error('名詞の重みが途中で終わりました');
    done += size;
  }
}

/** 線形層の定数を元の Cast・Mul・Reshape・Transpose と同じ順に展開する。 */
export async function loadParts<T>(fd: number, parts: Part[], create: (bytes: Buffer) => Promise<T>) {
  const result: T[] = [];
  const bytes = Buffer.allocUnsafe(Math.max(...parts.map(p => p.length)));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const maxSize = Math.max(...parts.flatMap(p => p.matrices.map(m => m.rows * m.cols)));
  const values = new Int8Array(maxSize);
  const scales = new Float32Array(maxSize / 32);
  for (const part of parts) {
    const model = bytes.subarray(0, part.length);
    for (const block of part.blocks) model.write(block.data, block.offset, 'base64');
    for (const { offset, rows, cols, values: w, scales: s } of part.matrices) {
      read(fd, w, values.subarray(0, rows * cols));
      read(fd, s, scales.subarray(0, rows * cols / 32));
      // プロトコルバッファの格納位置は4バイト境界に揃うとは限らない。
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const index = r * cols + c;
          view.setFloat32(offset + (c * rows + r) * 4, values[index] * scales[index >>> 5], true);
        }
      }
    }
    // セッション生成が完了した段のバッファだけを再使用する。
    result.push(await create(model));
  }
  return result;
}

/** 検出側は必要な単語だけ読む。比較側は全語の内積に使う領域を入力でも共有する。 */
export class ModelWeights {
  readonly scales = new Float32Array(VOCABULARY);
  readonly layout: Layout;
  private readonly path: string;
  private readonly words: Int8Array;
  private readonly cachedIds?: Int32Array;
  private wordFile?: number;

  constructor(root: string, name: 'detector' | 'mlm', projection?: { weights: Int8Array; bias: Float32Array }) {
    this.layout = JSON.parse(readFileSync(join(root, name + '.json'), 'utf8'));
    this.path = join(root, name + '.onnx');
    const fd = openSync(this.path, 'r');
    try {
      read(fd, this.layout.scales, this.scales);
      if (projection) {
        if (this.layout.bias === undefined) throw new Error('名詞候補のバイアスがありません');
        this.words = projection.weights;
        read(fd, this.layout.words, this.words);
        read(fd, this.layout.bias, projection.bias);
      } else {
        this.words = new Int8Array(CACHE_ROWS * HIDDEN);
        this.cachedIds = new Int32Array(CACHE_ROWS).fill(-1);
      }
    } finally {
      closeSync(fd);
    }
  }

  async sessions<T>(create: (bytes: Buffer) => Promise<T>) {
    const fd = openSync(this.path, 'r');
    try {
      return await loadParts(fd, this.layout.parts, create);
    } finally {
      closeSync(fd);
    }
  }

  embed(ids: readonly number[]) {
    const x = new Float32Array(ids.length * HIDDEN);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!Number.isInteger(id) || id < 0 || id >= VOCABULARY) throw new Error('語彙 ID が範囲外です');
      const slot = this.cachedIds ? id % CACHE_ROWS : id;
      const start = slot * HIDDEN;
      if (this.cachedIds && this.cachedIds[slot] !== id) {
        // ワーカーの生存中は同じファイルを位置指定で読み、文ごとの開閉を避ける。
        this.wordFile ??= openSync(this.path, 'r');
        this.cachedIds[slot] = -1;
        read(this.wordFile, this.layout.words + id * HIDDEN, this.words.subarray(start, start + HIDDEN));
        this.cachedIds[slot] = id;
      }
      const scale = this.scales[id];
      for (let k = 0; k < HIDDEN; k++) x[i * HIDDEN + k] = this.words[start + k] * scale;
    }
    return x;
  }

  close() {
    if (this.wordFile === undefined) return;
    closeSync(this.wordFile);
    this.wordFile = undefined;
  }
}
