import { MeCabAnalyzer } from '../mecab/analyzer';
import { checkContextualParticle } from './contextualParticleRule';

describe('連語の途中からの打ち直し', () => {
  const analyzer = new MeCabAnalyzer();
  async function edits(text: string) {
    const tokens = await analyzer.analyze(text);
    return tokens.flatMap((_, index) => {
      const hit = checkContextualParticle({ tokens, index });
      return hit?.code === 'particle-sequence'
        ? [text.slice(0, hit.start) + hit.suggestion + text.slice(hit.end)] : [];
    });
  }

  it.each([
    ['宴会についについて尋ねた。', '宴会について尋ねた。'],
    ['宿ででは履き替える。', '宿では履き替える。'],
    ['四人ととも優勝した。', '四人とも優勝した。'],
  ])('形態素の分割にかかわらず一度だけ直す %s', async (bad, good) => {
    expect(await edits(bad)).toEqual([good]);
    expect(await edits(good)).toEqual([]);
  });

  it.each(['三人とともに歩いた。', '本番でではなく練習で失敗した。', '宴会につい について尋ねた。'])(
    '共同動作・否定の対比・空白を保持する %s', async text => {
      expect(await edits(text)).toEqual([]);
    });
});
