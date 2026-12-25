const ROWS = 102400;
const COLUMNS = 256;
const OUTPUT = ROWS * COLUMNS;
const INPUT = OUTPUT + ROWS * Int32Array.BYTES_PER_ELEMENT;
const PAGES = Math.ceil((INPUT + COLUMNS * Int16Array.BYTES_PER_ELEMENT) / 65536);

// Node 用の型定義には DOM の WebAssembly がないため、このモジュールの入出力のみ宣言する。
declare const WebAssembly: {
  Module: new (bytes: Uint8Array) => object;
  Instance: new (module: object) => {
    exports: { memory: { buffer: ArrayBuffer }; dot: () => void };
  };
};

// 非負の即値を LEB128 にする。i32.const では最上位バイトの符号ビットを空ける。
function leb(value: number, signed = false): number[] {
  if (value < (signed ? 64 : 128)) return [value];
  return [0x80 | (value & 0x7f), ...leb(value >>> 7, signed)];
}

function sized(bytes: number[]): number[] {
  return [...leb(bytes.length), ...bytes];
}

/** 固定の語彙行列専用。入力データを命令に埋め込まず、外部関数も呼び出さない。 */
function dotModule(): Uint8Array {
  const code = [
    2, 1, 0x7f, 1, 0x7b, // local 0 = 行先頭のバイト位置、local 1 = 4レーンの部分和
    0x03, 0x40,          // loop
    0x20, 0, 0x41, 6, 0x76 // i32.shr_u 行先頭 / 64 = 出力の相対バイト位置
  ];

  // 8列ごとの内積を二分木状に加算し、32回の加算が直列に依存するのを避ける。
  function emitSum(start: number, end: number): void {
    if (end - start === 8) {
      code.push(
        0x20, 0, 0xfd, 1, 3, ...leb(start),            // v128.load8x8_s 重みを符号拡張
        0x41, 0, 0xfd, 0, 4, ...leb(INPUT + start * 2), // v128.load ゼロ点を引いた入力
        0xfd, 0xba, 1                                   // i32x4.dot_i16x8_s
      );
      return;
    }
    const middle = (start + end) / 2;
    emitSum(start, middle);
    emitSum(middle, end);
    code.push(0xfd, 0xae, 1); // i32x4.add
  }
  emitSum(0, COLUMNS);
  code.push(0x22, 1, 0xfd, 0x1b, 0); // local.tee 1, i32x4.extract_lane 0
  for (let lane = 1; lane < 4; lane++) {
    code.push(0x20, 1, 0xfd, 0x1b, lane, 0x6a); // 残りのレーンを i32.add
  }
  code.push(
    0x36, 2, ...leb(OUTPUT),                           // i32.store
    0x20, 0, 0x41, ...leb(COLUMNS, true), 0x6a, 0x22, 0, // 行先頭 += 256
    0x41, ...leb(OUTPUT, true), 0x49, 0x0d, 0,         // i32.lt_u, br_if 行列末尾まで反復
    0x0b, 0x0b                                         // end loop, end function
  );
  return new Uint8Array([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    1, ...sized([1, 0x60, 0, 0]), // 型 () -> ()
    3, ...sized([1, 0]),          // 関数1個
    5, ...sized([1, 1, ...leb(PAGES), ...leb(PAGES)]), // 固定長メモリ
    7, ...sized([2, 6, ...Buffer.from('memory'), 2, 0, 3, ...Buffer.from('dot'), 0, 0]),
    10, ...sized([1, ...sized(code)])
  ]);
}

/** マスク位置ごとに同じ重みと作業領域を使う。重みは行優先の int8 として直接読み込む。 */
export class NounDotProduct {
  public readonly weights: Int8Array;
  private readonly input: Int16Array;
  private readonly output: Int32Array;
  private readonly dot: () => void;

  constructor() {
    const { memory, dot } = new WebAssembly.Instance(new WebAssembly.Module(dotModule())).exports;
    this.weights = new Int8Array(memory.buffer, 0, ROWS * COLUMNS);
    this.input = new Int16Array(memory.buffer, INPUT, COLUMNS);
    this.output = new Int32Array(memory.buffer, OUTPUT, ROWS);
    this.dot = dot;
  }

  /** 各行の Σ 重み × (入力 − ゼロ点)。返り値は次の compute で上書きされる。 */
  compute(input: Uint8Array, zeroPoint: number): Int32Array {
    if (input.length !== COLUMNS || !Number.isInteger(zeroPoint) || zeroPoint < 0 || zeroPoint > 255) {
      throw new RangeError('名詞の語彙射影の入力長またはゼロ点が不正です');
    }
    // 差は -255〜255。符号付き16ビットなら端の値も飽和せず、行和は32ビットに収まる。
    for (let i = 0; i < COLUMNS; i++) this.input[i] = input[i] - zeroPoint;
    this.dot();
    return this.output;
  }
}
