import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { FIRST_PIECE_ID, NounReadings, NounTokenizer } from './tokenizer';

const build: {
  vocabulary(source: unknown): Buffer;
  readings(rows: [string, string[]][]): Buffer;
} = require('../../../scripts/contextual-nouns/readings.cjs');
const source = readFileSync(join(__dirname, '../../../resources/contextual-nouns/vocab.json'), 'utf8');
const vocabulary = build.vocabulary(JSON.parse(source));
const tokenizer = new NounTokenizer(vocabulary);

function encode(text: string): number[][] {
  return tokenizer.encode(text).map(({ id, start, end }) => [id, start, end]);
}

describe('文脈による名詞校正のトークン化', () => {
  // transformers 5.5.4 の両モデルで特殊トークンを付けずに得た ID・範囲を UTF-16 に換算。
  it('文頭・文末トークンを追加せず、文全体で最も得点の高い分割を選ぶ', () => {
    expect(encode('')).toEqual([]);
    expect(encode('私は日本語の校正を依頼した。')).toEqual([
      [934, 0, 2], [45429, 2, 6], [51057, 6, 8], [25587, 8, 11], [455, 11, 13], [278, 13, 14]
    ]);
    // 「▁人気」も登録語だが、二つに分割した方が得点が高い。
    expect(encode(' 人気')).toEqual([[271, 0, 1], [1839, 1, 3]]);
    expect(encode('躊躇して林檎を食べる。')).toEqual([
      [32698, 0, 2], [472, 2, 4], [60371, 4, 6], [13964, 6, 10], [278, 10, 11]
    ]);
  });

  it('半角空白だけを置換し、半角カナ・全角英数字・結合濁点の原文位置を保つ', () => {
    expect(encode('A  B　C')).toEqual([[356, 0, 1], [271, 1, 2], [622, 2, 4], [332, 4, 5], [415, 5, 6]]);
    expect(encode('ﾊﾟｿｺﾝとＡＢＣ１２３')).toEqual([
      [9620, 0, 1], [4358, 1, 2], [31147, 2, 3], [94034, 3, 5], [317, 5, 6],
      [3511, 6, 7], [63809, 7, 9], [406, 9, 10], [450, 10, 11], [563, 11, 12]
    ]);
    expect(encode('か\u3099ー\r\n')).toEqual([[22105, 0, 2], [733, 2, 3], [28, 3, 5], [25, 3, 5]]);
  });

  it('連続する未知文字は同じ範囲のバイト列にし、直後の名詞をずらさない', () => {
    expect(encode('\t\n🙂𠮷公正')).toEqual([
      [24, 0, 2], [25, 0, 2], [35624, 2, 4],
      [255, 4, 6], [175, 4, 6], [189, 4, 6], [198, 4, 6], [56519, 6, 8]
    ]);
    expect(encode('\ud800審査')).toEqual([[254, 0, 1], [206, 0, 1], [204, 0, 1], [4473, 1, 3]]);
  });

  it('本文に制御用・バイト用トークンの表記があっても文字列として分割する', () => {
    const text = '<s></s><unk><pad><sep><mask><cls><|system|><|middle|><0x00>';
    const pieces = tokenizer.encode(text);
    expect(pieces.every(({ id }) => id >= FIRST_PIECE_ID && id < 102397)).toBe(true);
    expect(pieces.map(({ start, end }) => text.slice(start, end)).join('')).toBe(text);
  });

  it('原文を隙間なく覆い、サロゲートペアを分断しない', () => {
    fc.assert(fc.property(fc.fullUnicodeString(), text => {
      let cursor = 0;
      const boundaries = new Set([0]);
      for (const character of text) {
        cursor += character.length;
        boundaries.add(cursor);
      }
      let previous = { start: 0, end: 0 };
      for (const token of tokenizer.encode(text)) {
        if (token.start !== previous.start || token.end !== previous.end) {
          expect(token.start).toBe(previous.end);
          expect(token.end).toBeGreaterThan(token.start);
          expect(boundaries.has(token.end)).toBe(true);
        } else {
          expect(token.id).toBeLessThan(FIRST_PIECE_ID);
        }
        previous = token;
      }
      expect(previous.end).toBe(text.length);
    }), { numRuns: 30 });
  });

  it('破損した配布語彙では初期化を失敗させる', () => {
    expect(() => build.vocabulary({ pieces: [], scoresF32LE: '' })).toThrow('語彙数');
    expect(() => new NounTokenizer(Buffer.alloc(0))).toThrow('語彙数');
    expect(() => new NounTokenizer(vocabulary.subarray(0, -2))).toThrow('索引長');
    expect(() => new NounReadings(vocabulary)).toThrow('索引形式');
  });

  it('同じハッシュの異なる読みを区別し、候補の順序・補助漢字・未登録の読みを保持する', () => {
    // 「アホ」「ィゼ」は1字目の差が1、2字目の差が−31で同じ区画を使う。
    const readings = new NounReadings(build.readings([
      ['アホ', ['阿呆']], ['ィゼ', ['𠮷', '吉']], ['コウセイ', ['構成', '校正', '公正']]
    ]));
    expect(readings.get('アホ')).toEqual(['阿呆']);
    expect(readings.get('ィゼ')).toEqual(['𠮷', '吉']);
    expect(readings.get('コウセイ')).toEqual(['構成', '校正', '公正']);
    expect(readings.get('未登録')).toBeUndefined();
    expect(new NounReadings(build.readings([['アホ', ['阿呆']]])).get('ィゼ')).toBeUndefined();
  });
});
