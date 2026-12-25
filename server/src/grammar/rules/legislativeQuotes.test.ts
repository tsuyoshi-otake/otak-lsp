import { BracketQuoteMismatchRule } from './bracketQuoteMismatchRule';
import { NumeralStyleMixRule } from './numeralStyleMixRule';
import { maskSharedClosingBrackets } from './legislativeQuotes';

describe('条文の部分引用と階層番号', () => {
  const rule = new BracketQuoteMismatchRule();

  it('読替前後に共通する閉じ括弧だけを除き、後続の位置は原文のままにする', () => {
    const text = '第八号中「特例）」とあるのは、「特例）（当分の間に限る。）」とする。📘）';
    expect(maskSharedClosingBrackets(text)).toHaveLength(text.length);
    expect(rule.validateBrackets(text)).toMatchObject([{ bracket: '）', index: text.length - 1 }]);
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
