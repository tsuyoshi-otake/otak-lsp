import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { SentenceParser } from '../sentenceParser';
import { ParticleRepetitionRule } from './particleRepetitionRule';

describe('ParticleRepetitionRule', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new ParticleRepetitionRule();

  const check = async (documentText: string) => {
    const tokens = await analyzer.analyze(documentText);
    return rule.check(tokens, {
      documentText,
      sentences: SentenceParser.parseSentences(documentText, tokens),
      config: DEFAULT_ADVANCED_RULES_CONFIG
    });
  };

  it.each([
    '出張の帰りに美術館に行った。',
    '買い物のついでに郵便局に寄った。',
    '昼休みに校庭に集まった。',
    '仕上げに生地の表面に卵黄を塗りました。',
    'お礼に先生に本を渡しました。',
    '手始めに原稿に目を通しました。',
    '母に週末に電話します。',
    '8時に玄関に集合します。',
    '所長は先ほど研究室にお戻りになりました。',
    '所長は先ほど研究室にお戻りになられました。',
    'お客様が展示室にお入りになりました。',
    '日曜に駅にお越しになりました。',
    'どうぞ、席にお掛けになる。',
    'こちらの椅子におかけになってください。'
  ])('用法の異なる「に」がある「%s」は反復として診断しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    '打合せのために会場に向かう。',
    'その場合にどこに連絡すればよいか確認します。',
    '結果が出る前に担当者に知らせます。',
    '所長が先に会場の前に着きました。',
    'まだ明るいうちに駅に向かいます。',
    '交付日に窓口に書類を取りに来てください。',
    '荷物を棚に積みっぱなしにしないでください。',
    '窓口の職員に丁寧に応対してもらった。',
    '提出資料を一覧に登録済みのものに限ります。',
    '在校生と長期欠席により別扱いとなった生徒に通知します。',
    '申請時の見積額と支払額との差を記載してください。'
  ])('係り方の異なる助詞がある「%s」は反復として診断しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    '傘を持っていくかどうか、朝の天気予報を見て決めた。',
    '変更が必要か否かを確認します。',
    '決勝の接戦に観客は手に汗を握った。',
    '決勝の接戦に観客は手に水を握った。',
    '中継を手に汗をにぎりながら見守った。'
  ])('定型表現に含まれる助詞を別の助詞と重ねて数えない %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    ['次回は朝に学校に病院に行く。', 'に病院に'],
    ['昼に午後に出かけます。', 'に午後に'],
    ['仕上げに生地の表面に側面に卵黄を塗りました。', 'に側面に'],
    ['研究室に隣の部屋にお入りになりました。', 'に隣の部屋に'],
    ['席に椅子にお掛けになりました。', 'に椅子に'],
    ['手に腕に湿布を貼った。', 'に腕に'],
    ['学校の近くに病院に行く。', 'に病院に'],
    ['先生に部長に連絡した。', 'に部長に'],
    ['その場合に事務所に窓口に申請書を届けます。', 'に窓口に'],
    ['説明のために受付に会議室に立ち寄った。', 'に会議室に'],
    ['建物の前に道路脇に車を止めました。', 'に道路脇に']
  ])('「%s」の同じ用法の「に」は範囲「%s」を1件診断する', async (text, expectedRange) => {
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    const [{ code, range, message, suggestions }] = diagnostics;
    expect(code).toBe('particle-repetition');
    expect(text.slice(range.start.character, range.end.character)).toBe(expectedRange);
    expect(message).toContain('「に」が2回');
    expect(suggestions).toEqual(['文を分割する', '別の表現に言い換える']);
  });

  it('同じ使い方の複合助詞の反復は引き続き診断する', async () => {
    const text = '設備に対する不安や担当者に対する不満がある。';
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('「に対する」が2回');
    expect(text.slice(diagnostics[0].range.start.character, diagnostics[0].range.end.character))
      .toBe('に対する不安や担当者に対する');
  });

  it.each([
    ['館内では展示ケース', '手を触れないでください。'],
    ['高温の部分', '指先を触れないようご注意ください。'],
  ])('接触先の助詞だけを「に」に変える候補を示す %s', async (before, after) => {
    expect(await check(before + 'を' + after)).toMatchObject([{
      code: 'particle-repetition',
      range: { start: { line: 0, character: before.length }, end: { line: 0, character: before.length + 1 } },
      suggestions: ['に'],
    }]);
    expect(await check(before + 'に' + after)).toEqual([]);
  });

  it('別の動作や引用の内外では接触先とみなさない', async () => {
    expect(await check('資料を手を動かして作成した。')).toMatchObject([{
      suggestions: ['文を分割する', '別の表現に言い換える'],
    }]);
    expect(await check('資料を「手を触れない」と書いた箱に収めた。')).toEqual([]);
  });
});
