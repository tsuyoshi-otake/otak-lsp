import { BracketQuoteMismatchRule } from './bracketQuoteMismatchRule';
import { MatawaWakushikuwaRule } from './matawaWakushikuwaRule';
import { NumeralStyleMixRule } from './numeralStyleMixRule';
import { legislativeQuotes, maskSharedClosingBrackets } from './legislativeQuotes';
import { DEFAULT_ADVANCED_RULES_CONFIG, Sentence } from '../../../../shared/src/advancedTypes';

describe('条文の部分引用と階層番号', () => {
  const rule = new BracketQuoteMismatchRule();

  it.each(['と改める', 'に改正した', 'に置き換える', 'と読み替える'])(
    '改正文の二つの引用内だけを除外する %s', verb => {
      const text = '📝「緑若しくは赤」を「緑」に変更し、「春若しくは秋」を「春」' + verb + '。山若しくは谷。';
      const hits = new MatawaWakushikuwaRule().check([], {
        documentText: text, config: DEFAULT_ADVANCED_RULES_CONFIG,
        sentences: [new Sentence({ text, start: 0, end: text.length, tokens: [] })]
      });
      expect(hits.map(hit => hit.range.start.character)).toEqual([text.lastIndexOf('若しくは')]);
    });

  it('二語を比べただけの引用は改正文にしない', () => {
    expect(Array.from(legislativeQuotes('「入口若しくは出口」を「通路」と比較する。'))).toEqual([]);
  });

  it('読替前後に共通する閉じ括弧だけを除き、後続の位置は原文のままにする', () => {
    const text = '第八号中「特例）」とあるのは、「特例）（当分の間に限る。）」とする。📘）';
    expect(maskSharedClosingBrackets(text)).toHaveLength(text.length);
    expect(rule.validateBrackets(text)).toMatchObject([{ bracket: '）', index: text.length - 1 }]);
  });

  it('注記の末尾と後続の句を共に引用した場合、引用の長さが異なっても共通の閉じ括弧だけを除く', () => {
    const text = '📄「本部（支所を含む。）に限る。）に通知する。この場合の様式は」とあるのは、' +
      '「支部に限る。）に通知する」とする。別記（原本）を添える）。';
    expect(maskSharedClosingBrackets(text)).toBe(text.replace(/。）に通知/gu, '。 に通知'));
    expect(rule.validateBrackets(text)).toMatchObject([{ bracket: '）', index: text.lastIndexOf('）') }]);
  });

  it.each([
    '「国内に限る。）に通知する」とあるのは「支部に通知する」とする。',
    '「第一号を除く。）に届ける」とあるのは「第二号を除く。）に提出する」とする。',
    '「国内に限る。）に送る」と「国外に限る。）に送る」を比べる。',
    '「（イ）に従う」とあるのは「ロ）に従う」とする。',
    '「甲。）　」とあるのは「乙。）　」とする。',
    '「別記に限る。）を添える。\r\n様式は」とあるのは「本人に限る。）を添える」とする。',
  ])('片側だけの誤り、異なる後続句、読替以外は原文のまま検査する %s', text => {
    expect(maskSharedClosingBrackets(text)).toBe(text);
    expect(rule.validateBrackets(text)).not.toHaveLength(0);
  });

  it('読替前の定義引用も含め、独立した前後の引用には広げない', () => {
    const pair = '「本人（以下「甲」という。）若しくは代理人」とあるのを「申請者」';
    const text = '「前書き」' + pair + 'と読み替える。「備考」';
    expect(Array.from(legislativeQuotes(text), m => [m.index, m[0]])).toEqual([['「前書き」'.length, pair]]);
  });

  it('一つの引用に複数の定義があっても、引用の外の「若しくは」だけに候補を出す', () => {
    const text = '📄「提出先」とあるのは「支店若しくは営業所（以下「支所」という。別名は「出先」とする。）' +
      '若しくは出張所」と、「提出日」とあるのは「月曜若しくは水曜」とする。窓口若しくは郵送とする。';
    let start = 0;
    const sentences = text.split(/(?<=。)/u).map(part => {
      const sentence = new Sentence({ text: part, start, end: start + part.length, tokens: [] });
      start += part.length;
      return sentence;
    });
    const found = new MatawaWakushikuwaRule().check([], {
      documentText: text, sentences, config: DEFAULT_ADVANCED_RULES_CONFIG,
    });
    expect(found.map(diagnostic => diagnostic.range.start.character)).toEqual([text.lastIndexOf('若しくは')]);
  });

  it.each([
    '「原文）」とあるのは「改正文」とする。',
    '「原文」とあるのは「改正文）」とする。',
    '「（原文）」とあるのは「（原文））」とする。',
    '「通常の引用）」を参照する。',
  ])('独立した括弧の誤りを検出する %s', text => {
    expect(rule.validateBrackets(text).length).toBeGreaterThan(0);
  });

  it('異なる階層の参照番号を本文の数字の混在と区別する', () => {
    const rule = new NumeralStyleMixRule();
    const text = '３　２の一、三及び十二に掲げる額が、４の十から十五までの合計を10円上回る。';
    expect(rule.findNumerals(text).arabic).toEqual([{ value: '10', index: text.indexOf('10') }]);
  });
});
