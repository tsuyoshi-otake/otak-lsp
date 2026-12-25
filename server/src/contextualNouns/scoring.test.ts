import { scoreNouns } from './scoring';
import type { NounModels, NounSentence } from './types';

const VOCABULARY = 102400;
const sentence: NounSentence = {
  start: 20, text: '仕様を試す。', nouns: [{ a: 0, b: 2, reading: 'シヨウ' }]
};
const lexicon = new Map([['シヨウ', ['仕様', '使用']]]);
const words = new Map([['仕様', 501], ['使用', 502], ['試用', 503], ['私用', 504], ['施用', 505]]);

// 文中では文字単位、語単独では一部を1トークンにして、境界をまたぐ分割の違いを確認する。
const tokenizer = {
  encode(text: string) {
    const id = words.get(text);
    if (id !== undefined) {
      return [{ id, start: 0, end: text.length }];
    }
    let start = 0;
    return Array.from(text, char => {
      const token = { id: char.charCodeAt(0), start, end: start + char.length };
      start = token.end;
      return token;
    });
  }
};

function positive(ids: number[]): Float32Array {
  const logits = new Float32Array(ids.length * 9);
  for (let i = 0; i < ids.length; i++) {
    logits[i * 9 + 4] = 10;
  }
  return logits;
}

function prediction(_ids: number[], positions: number[], forms?: number[][]): Float32Array {
  if (forms) return Float32Array.from(positions.flatMap((_, p) => forms.map(form => form[p] === 502 ? 3 : 0)));
  const logits = new Float32Array(positions.length * VOCABULARY);
  logits[502] = 3;
  return logits;
}

function models(first: (ids: number[]) => Float32Array = positive) {
  return {
    detect: jest.fn(async (ids: number[]): Promise<Float32Array> => {
      const logits = new Float32Array(ids.length * 9);
      for (let i = 0; i < ids.length; i++) logits[i * 9] = 10;
      return logits;
    }).mockImplementationOnce(async ids => first(ids)),
    predict: jest.fn(async (ids: number[], positions: number[], forms?: number[][]) => prediction(ids, positions, forms))
  };
}

describe('同音名詞の文脈による候補採点', () => {
  it('辞書に別表記がないときと、文全体が128トークンを超えるときは推論しない', async () => {
    const model = models();
    const single = new Map([['シヨウ', ['仕様']]]);
    expect(await scoreNouns(sentence, tokenizer, single, model)).toEqual([]);
    const long = { ...sentence, text: '仕様' + 'あ'.repeat(125) };
    expect(await scoreNouns(long, tokenizer, lexicon, model)).toEqual([]);
    expect(model.detect).not.toHaveBeenCalled();
    expect(model.predict).not.toHaveBeenCalled();
  });

  it('128トークンの文も検出し、マスクを加えて上限を超える表記を予測しない', async () => {
    const input = { ...sentence, text: '仕様' + 'あ'.repeat(125) };
    const variants = new Map([['シヨウ', ['使用', '紙葉']]]);
    const encoder = {
      encode: (text: string) => text === input.text || text === input.text.replace('仕様', '使用')
        ? [...tokenizer.encode(text.slice(0, 2)), ...tokenizer.encode(text).slice(2)]
        : tokenizer.encode(text)
    };
    const model = models();
    expect(await scoreNouns(input, encoder, variants, model)).toEqual([
      { a: 20, b: 22, suggestions: ['使用'] }
    ]);
    expect(model.detect.mock.calls[0][0]).toHaveLength(128);
    expect(model.predict.mock.calls.map(([ids]) => ids.length)).toEqual([128]);
  });

  it.each(['仕様', '使用'])('「%s」がバイトに分割される場合は原語と候補を比較しない', async unknown => {
    const model = models();
    const encoder = {
      encode: (text: string) => text === unknown
        ? [255, 175, 189, 198].map(id => ({ id, start: 0, end: 2 }))
        : tokenizer.encode(text)
    };
    expect(await scoreNouns(sentence, encoder, lexicon, model)).toEqual([]);
    expect(model.predict).not.toHaveBeenCalled();
  });

  it('重なるトークンのいずれかでクラス4と5の合計が0.50以上なら文書内のUTF-16位置を返す', async () => {
    const input = {
      start: 20, text: '🐈仕様と仕様。',
      nouns: [{ a: 2, b: 4, reading: 'シヨウ' }, { a: 5, b: 7, reading: 'シヨウ' }]
    };
    const model = models(ids => {
      const logits = new Float32Array(ids.length * 9);
      // 1語目の両端に接する「🐈」「と」は陽性。2語目は「様」だけがちょうど0.50。
      logits[1 * 9 + 4] = logits[4 * 9 + 5] = 1000;
      logits.set([1000, 1000, 0, 0, 1000, 1000, 0, 0, 0], 6 * 9);
      return logits;
    });
    expect(await scoreNouns(input, tokenizer, lexicon, model)).toEqual([
      { a: 25, b: 27, suggestions: ['使用'] }
    ]);
    expect(model.detect).toHaveBeenCalledWith([1, ...tokenizer.encode(input.text).map(t => t.id), 2]);
    expect(model.predict).toHaveBeenCalledTimes(1);
    expect(model.predict).toHaveBeenCalledWith(
      [1, ...tokenizer.encode('🐈仕様と').map(t => t.id), 5, '。'.charCodeAt(0), 2], [5], [[501], [502]]);
  });

  it('平均対数確率の差が2.0以上の候補を重複なく得点順に最大3件示す', async () => {
    const model = models();
    const variants = new Map([['シヨウ', ['使用', '私用', '使用', '施用', '試用', '仕様']]]);
    model.predict.mockImplementation(async (_, __, forms) => {
      expect(forms).toEqual([[501], [502], [504], [505], [503]]);
      return Float32Array.of(1000, 1002, 1003, 1005, 1004);
    });
    expect(await scoreNouns(sentence, tokenizer, variants, model)).toEqual([
      { a: 20, b: 22, suggestions: ['施用', '試用', '私用'] }
    ]);
    expect(model.predict).toHaveBeenCalledTimes(1);
    model.detect.mockImplementationOnce(async ids => positive(ids));
    model.predict.mockResolvedValueOnce(Float32Array.of(0, 2));
    expect(await scoreNouns(sentence, tokenizer, lexicon, model)).toEqual([
      { a: 20, b: 22, suggestions: ['使用'] }
    ]);
    model.detect.mockImplementationOnce(async ids => positive(ids));
    model.predict.mockResolvedValueOnce(Float32Array.of(0, 1.999));
    expect(await scoreNouns(sentence, tokenizer, lexicon, model)).toEqual([]);
  });

  it('同じ長さの複数位置では原語と候補だけを位置ごとに比べる', async () => {
    const model = models();
    const variants = new Map([['シヨウ', ['使用', '紙葉']]]);
    const encoder = { encode: (text: string) => tokenizer.encode(text + '。').slice(0, -1) };
    model.predict.mockResolvedValueOnce(Float32Array.of(10, 11, 9, 6, 9, 10));
    expect(await scoreNouns(sentence, encoder, variants, model)).toEqual([
      { a: 20, b: 22, suggestions: ['使用'] }
    ]);
    expect(model.predict.mock.calls[0][2]).toEqual(['仕様', '使用', '紙葉'].map(
      word => Array.from(word, char => char.charCodeAt(0))
    ));
  });

  it('異なる長さの表記をマスク数ごとにまとめ、位置ごとに語彙全体で正規化して平均する', async () => {
    const model = models();
    const variants = new Map([['シヨウ', ['仕様', '使用', '紙葉', '枝葉', '紙葉']]]);
    model.predict.mockImplementation(async (ids, positions) => {
      if (positions.length === 1) {
        return prediction(ids, positions);
      }
      const logits = new Float32Array(2 * VOCABULARY);
      logits.fill(1000, 0, VOCABULARY);
      logits['紙'.charCodeAt(0)] = 1004;
      logits['枝'.charCodeAt(0)] = 1002;
      logits[VOCABULARY + '葉'.charCodeAt(0)] = 1;
      return logits;
    });
    expect(await scoreNouns(sentence, tokenizer, variants, model)).toEqual([
      { a: 20, b: 22, suggestions: ['使用', '紙葉'] }
    ]);
    expect(model.predict).toHaveBeenCalledTimes(2);
    expect(model.predict).toHaveBeenCalledWith(
      [1, 5, 5, ...tokenizer.encode('を試す。').map(t => t.id), 2], [1, 2]);
  });

  it('1文で検出は1回、予測と再判定は各8回までに抑え、確率の高い語を優先する', async () => {
    const input = {
      start: 0, text: '仕様'.repeat(10),
      nouns: Array.from({ length: 10 }, (_, i) => ({ a: i * 2, b: i * 2 + 2, reading: 'シヨウ' }))
    };
    const model = models(ids => {
      const logits = positive(ids);
      logits[20 * 9 + 4] = 20;
      return logits;
    });
    const result = await scoreNouns(input, tokenizer, lexicon, model);
    expect(result.map(r => r.a)).toEqual([0, 2, 4, 6, 8, 10, 12, 18]);
    expect(model.detect).toHaveBeenCalledTimes(9);
    expect(model.predict).toHaveBeenCalledTimes(8);
  });

  it('残りの予測回数では全候補を比較できない名詞は途中までの候補も返さない', async () => {
    const input = {
      start: 0, text: '仕様' + '資料'.repeat(4),
      nouns: Array.from({ length: 5 }, (_, i) => ({
        a: i * 2, b: i * 2 + 2, reading: i === 0 ? 'シヨウ' : 'シリョウ'
      }))
    };
    const variants = new Map([...lexicon, ['シリョウ', ['資料', '飼料']] as const]);
    const model = models();
    const encoder = {
      encode: (text: string) => text === '飼料' ? [{ id: 502, start: 0, end: 2 }] : tokenizer.encode(text)
    };
    const result = await scoreNouns(input, encoder, variants, model);
    expect(result.map(r => r.a)).toEqual([0, 2, 4, 6]);
    expect(model.predict).toHaveBeenCalledTimes(7);
  });

  it('置換後にも疑いが残る語や熟語の一文字だけの提案は出さない', async () => {
    const model = models();
    model.detect.mockImplementationOnce(async ids => positive(ids));
    expect(await scoreNouns(sentence, tokenizer, lexicon, model)).toEqual([]);
    expect(model.detect.mock.calls[1][0]).toEqual([1, ...tokenizer.encode('使用を試す。').map(t => t.id), 2]);
    const part = { ...sentence, text: '冬季', nouns: [{ a: 1, b: 2, reading: 'キ' }] };
    expect(await scoreNouns(part, tokenizer, new Map([['キ', ['季', '期']]]), model)).toEqual([]);
    expect(model.detect).toHaveBeenCalledTimes(2);
  });

  it.each(['detect', 'predict'] as const)('%s の推論例外・形状違い・非有限値を呼び出し元に伝える', async stage => {
    const model = models();
    model.detect.mockReset().mockImplementation(async ids => positive(ids));
    model[stage].mockRejectedValueOnce(new Error('推論失敗'));
    await expect(scoreNouns(sentence, tokenizer, lexicon, model)).rejects.toThrow('推論失敗');
    model[stage].mockResolvedValueOnce(new Float32Array(1));
    await expect(scoreNouns(sentence, tokenizer, lexicon, model)).rejects.toThrow();
    const invalid: NounModels = { ...model, [stage]: async (ids: number[], positions: number[], forms?: number[][]) =>
      (stage === 'detect' ? positive(ids) : prediction(ids, positions, forms)).fill(NaN) };
    await expect(scoreNouns(sentence, tokenizer, lexicon, invalid)).rejects.toThrow();
  });
});
