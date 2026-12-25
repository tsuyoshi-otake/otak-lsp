// 固定モデルの ID 15〜270 は UTF-8 の各バイト。制御用 ID は語彙に含めない。
const FIRST_BYTE_ID = 15;
export const FIRST_PIECE_ID = FIRST_BYTE_ID + 256;
const PIECE_COUNT = 102397 - FIRST_PIECE_ID;
const MAX_PIECE_LENGTH = 8;

interface Piece {
  id: number;
  start: number;
  end: number;
}

// scripts/contextual-nouns/readings.cjs が生成した得点列と索引をそのまま参照する。
// 区画の境界と行長は索引本体の先頭からの16ビット単位で格納されている。
class NounIndex {
  private readonly buckets: Uint32Array;
  protected readonly rows: Uint16Array;
  protected readonly dataStart: number;

  constructor(protected readonly data: Buffer, signature: string, scores: number) {
    const base = 8 + scores * 4;
    this.dataStart = base + 65537 * 4;
    if (data.length < this.dataStart || data.toString('ascii', 0, 4) !== signature ||
        data.readUInt32LE(4) !== scores || data.length % 2 !== 0) {
      throw new Error('名詞校正用の語彙数または索引形式が異なります。');
    }
    this.buckets = new Uint32Array(data.buffer, data.byteOffset + base, 65537);
    this.rows = new Uint16Array(data.buffer, data.byteOffset + this.dataStart, (data.length - this.dataStart) / 2);
    if (this.buckets[65536] !== this.rows.length) throw new Error('名詞校正用の索引長が異なります。');
  }

  protected find(hash: number, text: string, start: number, length: number): number {
    const limit = this.buckets[hash + 1];
    for (let i = this.buckets[hash]; i < limit; i += this.rows[i]) {
      const keyLength = this.rows[i + 1];
      if (limit > this.rows.length || !keyLength || this.rows[i] <= keyLength + 2 || i + this.rows[i] > limit) {
        throw new Error('名詞校正用の索引項目が不正です。');
      }
      if (keyLength !== length) continue;
      // ハッシュだけで一致とせず、UTF-16 の各単位を照合する。
      let j = 0;
      while (j < length && this.rows[i + 2 + j] === text.charCodeAt(start + j)) j++;
      if (j === length) return i;
    }
    return -1;
  }
}

/** 実際に照会された読みの候補だけを文字列に戻す。 */
export class NounReadings extends NounIndex {
  constructor(data: Buffer) {
    super(data, 'NOU1', 0);
  }

  get(reading: string): string[] | undefined {
    let hash = 0;
    for (let i = 0; i < reading.length; i++) hash = (hash * 31 + reading.charCodeAt(i)) & 0xffff;
    const row = this.find(hash, reading, 0, reading.length);
    if (row < 0) return;
    const start = this.dataStart + 2 * row;
    return this.data.toString('utf16le', start + 4 + 2 * reading.length, start + 2 * this.rows[row]).split('\0');
  }
}

/** 検出器とマスク言語モデルに共通の Unigram 分割。位置は原文の UTF-16 単位。 */
export class NounTokenizer extends NounIndex {
  private readonly scores: Float32Array;

  constructor(data: Buffer) {
    super(data, 'VOC1', FIRST_PIECE_ID + PIECE_COUNT);
    this.scores = new Float32Array(data.buffer, data.byteOffset + 8, FIRST_PIECE_ID + PIECE_COUNT);
  }

  encode(text: string): Piece[] {
    // Metaspace は半角空白のみ置換し、先頭への追加・単語ごとの事前分割は行わない。
    const input = text.replace(/ /g, '▁');
    const best = new Float64Array(input.length + 1).fill(-Infinity);
    const previous = new Uint32Array(input.length + 1);
    const ids = new Uint32Array(input.length + 1);
    best[0] = 0;
    let start = 0;
    for (const character of input) {
      const firstEnd = start + character.length;
      const limit = Math.min(input.length, start + MAX_PIECE_LENGTH);
      let hash = 0;
      for (let end = start + 1; end <= limit; end++) {
        hash = (hash * 31 + input.charCodeAt(end - 1)) & 0xffff;
        if (end < firstEnd) continue;
        const row = this.find(hash, input, start, end - start);
        if (row < 0 && end !== firstEnd) continue;
        const offset = row + 2 + end - start;
        const id = row < 0 ? 0 : this.rows[offset] + (this.rows[offset + 1] << 16);
        const score = best[start] + this.scores[id];
        if (!Number.isFinite(score)) throw new Error('名詞校正用の語彙の得点が不正です。');
        if (score > best[end]) {
          best[end] = score;
          previous[end] = start;
          ids[end] = id;
        }
      }
      start = firstEnd;
    }

    const result: Piece[] = [];
    let end = input.length;
    while (end > 0) {
      start = previous[end];
      if (ids[end] !== 0) {
        result.push({ id: ids[end], start, end });
      } else {
        // 連続した未知文字の全バイトに、元のひとかたまりの範囲を割り当てる。
        while (start > 0 && ids[start] === 0) {
          start = previous[start];
        }
        const bytes = Buffer.from(input.slice(start, end), 'utf8');
        for (let i = bytes.length - 1; i >= 0; i--) {
          result.push({ id: FIRST_BYTE_ID + bytes[i], start, end });
        }
      }
      end = start;
    }
    return result.reverse();
  }
}
