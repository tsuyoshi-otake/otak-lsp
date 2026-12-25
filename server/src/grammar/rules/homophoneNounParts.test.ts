import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';

describe('名詞の前にある対象と後にある構成要素', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG,
  });

  it.each([
    ['🪶星見台観測所の保証人の書名欄に本人がサインした。', '書名', '署名'],
    ['光ファイバー敷設費の性急書に税額を加える。', '性急', '請求'],
    ['雲海音楽学院の学制証は写真が必要だ。', '学制', '学生'],
    ['転入生歓迎会の正体状に会場を書き忘れた。', '正体', '招待'],
    ['比較言語学先行の卒業生が集う。', '先行', '専攻'],
    ['管制官採用私見の受験者を募る。', '私見', '試験'],
    ['全国紙の連載生地の筆者に会う。', '生地', '記事'],
  ])('未知の複合語や修飾がある「%s」の候補を必要な範囲だけに出す', async (text, bad, good) => {
    const offset = text.indexOf(bad);
    expect(await check(text)).toMatchObject([{
      suggestions: [good], range: { start: { character: offset }, end: { character: offset + bad.length } },
    }]);
    expect(await check(text.replace(bad, good))).toEqual([]);
  });

  it.each([
    '図書館の書名欄に名前を書いた。', '入学願書の書名欄に課題図書を記入した。',
    '新しい学制の卒業生を訪ねた。', '魚の生地に塩を加える。', '情報光学の講義を準備した。',
    '大学の学制を改めた。証明書の発行を担当した。', '記念式典の正体が分からない。',
    '生物化学の授業を履修する。', '採用担当としての私見をまとめた。',
    '展示会の招待状に返信した。', '本の書名欄に著者の氏名を記入する。',
  ])('一方の手掛かりしかない表記と正用を維持する「%s」', async text => {
    expect(await check(text)).toEqual([]);
  });
});
