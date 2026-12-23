import * as kuromoji from 'kuromoji-optimized';
import * as path from 'node:path';
import * as fc from 'fast-check';
import { MeCabAnalyzer } from './analyzer';

describe('実辞書と形態素解析器の互換性', () => {
  it('未知語と特殊文字を含む原文をそのまま解析し、全属性とUTF-16範囲を保つ', async () => {
    const dicPath = path.join(path.dirname(require.resolve('kuromoji-optimized')), '..', 'dict');
    const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((resolve, reject) => {
      kuromoji.builder({ dicPath }).build((error, built) => error ? reject(error) : resolve(built));
    });
    const analyzer = new MeCabAnalyzer();
    const compare = async (text: string) => {
      // 辞書の word_position はコードポイント単位の1始まり。LSPの範囲はUTF-16の0始まり。
      const offsets = [0];
      for (const ch of text) offsets.push(offsets[offsets.length - 1] + ch.length);
      const expected = tokenizer.tokenize(text).map(t => {
        const start = offsets[t.word_position - 1];
        return {
          surface: t.surface_form,
          pos: t.pos || '*',
          posDetail1: t.pos_detail_1 || '*',
          posDetail2: t.pos_detail_2 || '*',
          posDetail3: t.pos_detail_3 || '*',
          conjugation: t.conjugated_type || '*',
          conjugationForm: t.conjugated_form || '*',
          baseForm: t.basic_form || '*',
          reading: t.reading || '*',
          pronunciation: t.pronunciation || '*',
          start,
          end: start + t.surface_form.length,
        };
      });
      const tokens = await analyzer.analyze(text);
      expect(tokens).toEqual(expected);
      expect(tokens.map(token => token.surface).join('')).toBe(text);
    };

    for (const text of [
      '私は\uE000\uE001 学校。猫', 'ABCabc 12345\nテスト', '前\uFFFD\uFFFD 後、次。',
      '😀🍣🍺東京、😀😀大阪', '危ない／\\、気を付けて。東京', '𠮷野家\r\n👩‍💻は走った。',
      '\uD83D前\u0000後\uDF63',
    ]) await compare(text);

    const fragment = fc.constantFrom(
      '私', 'は', '猫', ' ', '\n', '。', '、', 'a', 'Z', '1', '２', 'カ', 'ー', '\uE000',
      '\uFFFD', '\u0000', '😀', '𠮷', '\uD83D', '\uDF63'
    );
    // 空白だけの入力は解析器が省略するので、必ず本文を含める。
    await fc.assert(fc.asyncProperty(fc.array(fragment, { maxLength: 60 }), async fragments => {
      await compare('前' + fragments.join('') + '後');
    }), { numRuns: 200, seed: 20261027 });
  }, 30000);
});
