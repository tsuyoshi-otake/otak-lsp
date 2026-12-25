import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';
import { NOUN_RELATIONS } from './homophoneNounRelations';

describe('名詞の分野と動作を共有して別の表記を読みから推定する', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG,
  });

  it.each([
    ['🌡️北極圏観測所の基音を記録した。', '基音', '気温'],
    ['森の市民楽団の伴走を練習した。', '伴走', '伴奏'],
    ['新幹線の社内を点検した。', '社内', '車内'],
    ['連絡用電波の受診を確認した。', '受診', '受信'],
    ['大学の構座を受講した。', '構座', '講座'],
    ['会計の長簿を記入した。', '長簿', '帳簿'],
  ])('修飾語と動作の両方から「%s」を照合する', async (text, bad, good) => {
    const diagnostics = await check(text);
    const start = text.indexOf(bad);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      suggestions: [good],
      range: { start: { character: start }, end: { character: start + bad.length } },
    });
    expect(await check(text.replace(bad, good))).toEqual([]);
  });

  it.each([
    '音階の基音を記録した。', '市民楽団の伴走を引き受けた。',
    '徒歩競技の伴走を練習した。', '地域の委員が診察券を持参した。',
    '新幹線の開業日を迎えた。社内を点検した。', '電波の届かない場所で受診を確認した。',
    '母校の抗議を受けた。', '観測所で採取した資料の基音を記録した。',
  ])('分野だけ、動作だけ、別の節だけの「%s」は直さない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('分野の語彙は二つの手掛かりを必要とし、誤記例を登録しない', () => {
    for (const entry of NOUN_RELATIONS) {
      expect(entry.alternatives).toHaveLength(0);
      expect(entry.frames.every(frame => frame.length >= 2)).toBe(true);
      expect(entry.reading).toMatch(/^[ァ-ヺー]+$/u);
    }
  });
});
