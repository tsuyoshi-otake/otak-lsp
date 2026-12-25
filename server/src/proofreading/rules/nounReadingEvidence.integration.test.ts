import { MeCabAnalyzer } from '../../mecab/analyzer';
import { DEFAULT_PROOFREADING_CONFIG } from '../proofreadingConfig';
import { ProofreadingRulesManager } from '../proofreadingRulesManager';

describe('同音語と原稿内の読みの照合の設定', () => {
  const analyzer = new MeCabAnalyzer();
  it('同音語の設定を独立して尊重し、絵文字と改行を含む原稿の位置を返す', async () => {
    const text = '保険料を計算した。保険料を計算する。\r\n🧮保健料を計算しよう。';
    const tokens = await analyzer.analyze(text);
    const manager = new ProofreadingRulesManager();
    const run = (enable: boolean, homophone: boolean, wordUsage: boolean) => {
      const categories = DEFAULT_PROOFREADING_CONFIG.categories;
      const settings = { ...DEFAULT_PROOFREADING_CONFIG, categories: {
        ...categories, typo: { ...categories.typo, enable, homophone, wordUsage }
      } };
      return manager.checkText(text, tokens, undefined, settings).filter(d => d.code === 'homophone');
    };
    expect(run(true, true, false)).toMatchObject([{
      suggestions: ['保険'], range: { start: { line: 1, character: 2 }, end: { line: 1, character: 4 } },
    }]);
    expect(run(true, true, true)).toHaveLength(1);
    expect(run(false, true, true)).toEqual([]);
    expect(run(true, false, true)).toEqual([]);
  });
});
