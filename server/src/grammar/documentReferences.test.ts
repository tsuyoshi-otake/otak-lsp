import {
  enclosingReference, inBranchedReference, inCoissuedNumber, inCulturalName, inNumberedPrinciple,
  inReferencedTitle, overlapsDocumentNumber,
} from './documentReferences';

describe('引用・出典の境界', () => {
  it.each([
    ['📜『河岸の暮らし―古地図をたどる―』を刊行した。', '河岸の暮らし―古地図をたどる―'],
    ['🦉県が公表した「野生動物調査対象リスト」に掲載する。', '野生動物調査対象リスト'],
    ['📍「東町河川整備地区」内で調べる。', '東町河川整備地区'],
  ])('複数の形態素にまたがる名称を括弧の内側だけに限定する %s', (text, value) => {
    const start = text.indexOf(value);
    const end = start + value.length;
    expect(enclosingReference(text, start + 1, end - 2, 'title')).toEqual({ start, end, value });
    for (let i = start; i < end; i++) expect(inReferencedTitle(text, i, i + 1)).toBe(true);
    expect(inReferencedTitle(text, start - 1, end)).toBe(false);
    expect(inReferencedTitle(text, start, end + 1)).toBe(false);
    expect(inReferencedTitle(text, end + 1, text.length)).toBe(false);
  });

  it.each(['「調査対象地区』内', '「資料。調査対象地区」内', '『別紙\r\n調査対象地区』内', '「調査対象地区」と話した。'])(
    '閉じ括弧や文脈の根拠を必要とする %s', text => {
      const i = text.indexOf('調査');
      expect(inReferencedTitle(text, i, i + 2)).toBe(false);
    });

  it('枝番号を含む通達は引用内で切れた名詞列と数字にだけ適用する', () => {
    const text = '📃水道局通達8－14－6《設備》と10－13ページを参照する。';
    expect(inBranchedReference(text, 2, text.indexOf('－'))).toBe(true);
    expect(inBranchedReference(text, text.indexOf('14'), text.indexOf('14') + 2)).toBe(true);
    expect(inBranchedReference(text, 2, text.indexOf('と'))).toBe(false);
    expect(inBranchedReference(text, text.indexOf('10'), text.indexOf('10') + 2)).toBe(false);
  });

  it('発出元が異なる連名の番号は参照範囲を越えない', () => {
    const text = '衛総第４３号・教指第0205号連名通知を第５号に追記した。';
    for (const number of ['４３', '0205']) {
      const i = text.indexOf(number);
      expect(inCoissuedNumber(text, i, i + number.length)).toBe(true);
    }
    expect(inCoissuedNumber(text, text.indexOf('５'), text.indexOf('５') + 1)).toBe(false);
    expect(inCoissuedNumber(text.replace('教指', '衛総'), text.indexOf('４'), text.indexOf('４') + 2)).toBe(false);
  });
});

describe('発出記号と文書番号', () => {
  it.each([
    '📝令和六年五月七日付総務企第３５号を引用する。',
    '令和５年度環政審第三百号',
    '（農総企発０４１２第 9 号）',
    '日総発第十号とする。',
    '令和５年１月８日付け環保発第２号',
    '令和七年三月四日付け７県農林第18号',
  ])('発出記号の途中からでも判定し、後続の本文には及ばない %s', text => {
    const marker = text.indexOf('第');
    const end = text.indexOf('号') + 1;
    expect(overlapsDocumentNumber(text, marker - 2, marker)).toBe(true);
    expect(overlapsDocumentNumber(text, end, end + 1)).toBe(false);
  });

  it.each([
    '大正十一年農産指第十五号',
    '平成元年労働省・建設省令第６号',
    '令和九年県庁・教育委員会・公安委員会告示第四十号',
    '２０４１年県総企第 31 号',
  ])('発出年から番号の末尾までの範囲を判定する %s', citation => {
    const text = '🎫（' + citation + '）に従う。';
    const start = text.indexOf(citation);
    const end = start + citation.length;
    expect(overlapsDocumentNumber(text, 0, start)).toBe(false);
    for (let i = start; i < end; i++) expect(overlapsDocumentNumber(text, i, i + 1)).toBe(true);
    expect(overlapsDocumentNumber(text, end, text.length)).toBe(false);
  });

  it.each(['規約第三号に定める。', '令和６年１月８日第２号', '委員会で発表した第３号', '計画第１章',
    '令和七年第十三号', '九年間にわたる事業第５号', '平成三年二月一日第十号'])(
    '通常の章や条項を保護しない %s', text => {
      expect(overlapsDocumentNumber(text, 0, text.length)).toBe(false);
    });
});

describe('名称の一部を照合する', () => {
  it.each(['湖西市三大民謡', '日吉神社剣舞', '村の「朝日太鼓」', '『高原踊り』'])(
    '氏名・地名の辞書にない名称でも範囲外の説明に影響しない %s', title => {
      const text = '🏮' + title + 'の演目を紹介します。';
      const start = text.indexOf(title) + Math.max(title.indexOf('「') + 1, title.indexOf('『') + 1);
      const end = text.indexOf('の演目') - (/[」』]$/u.test(title) ? 1 : 0);
      expect(inCulturalName(text, start, end)).toBe(true);
      expect(inCulturalName(text, start, end + 1)).toBe(false);
    });
  it.each(['「高原踊り』', '昨年の太鼓', '『仕事帰り』'])('引用や名称の根拠を必要とする %s', text => {
    const position = text.length - 2;
    expect(inCulturalName(text, position, position + 1)).toBe(false);
  });
  it('規則の名称全体と数字を同じ範囲で扱う', () => {
    const title = '通学路点検十箇条';
    const text = title + 'を3枚配った。';
    expect(inNumberedPrinciple(text, 0, title.length)).toBe(true);
    expect(inNumberedPrinciple(text, text.indexOf('十'), text.indexOf('十') + 1)).toBe(true);
    expect(inNumberedPrinciple(text, text.indexOf('3'), text.indexOf('3') + 1)).toBe(false);
  });
});
