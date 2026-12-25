import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';
import { SCIENCE_SENSES } from './homophoneScience';

const analyzer = new MeCabAnalyzer();
const rule = new HomophoneRule();
async function revisions(text: string) {
  return rule.detectHomophoneErrors(text, await analyzer.analyze(text))
    .flatMap(e => e.expected.map(s => text.slice(0, e.range.start.character) + s + text.slice(e.range.end.character)));
}

describe('医療、研究、生物、気象と環境の同音異義語', () => {
  it.each([
    ['膝の間接を曲げた。', '膝の関節を曲げた。'],
    ['血清の交代を検出した。', '血清の抗体を検出した。'],
    ['入浴の解除を必要とする。', '入浴の介助を必要とする。'],
    ['研究者の仮設を検証する。', '研究者の仮説を検証する。'],
    ['電球の拘束を測定する。', '電球の光束を測定する。'],
    ['雪の決勝を観察した。', '雪の結晶を観察した。'],
    ['酵母の発行を促す。', '酵母の発酵を促す。'],
    ['蛍の発行を観察した。', '蛍の発光を観察した。'],
    ['葉の機構を顕微鏡で観察する。', '葉の気孔を顕微鏡で観察する。'],
    ['野鳥の整体を調査した。', '野鳥の生態を調査した。'],
    ['海岸の官庁の時刻を調べる。', '海岸の干潮の時刻を調べる。'],
    ['余震の進度を記録した。', '余震の震度を記録した。'],
    ['空気の感想を防ぐ。', '空気の乾燥を防ぐ。'],
  ])('「%s」では語の前後と意味が合う候補を示す', async (text, expected) => {
    expect(await revisions(text)).toContain(expected);
    expect(await revisions(expected)).toEqual([]);
  });

  it.each([
    '先生は賞状を読み上げた。', '会員証の発行を申請した。', '病院の機構を見直した。',
    '水泳の決勝を観戦した。', '選手の交代を求める。', '荷物の追跡を解除する。',
    '港に近い官庁で働いた。', '葉の色の変化について感想を述べた。', '会場の仮設トイレを片付けた。',
    '海洋観測地点の深度を記録した。', '湖の最大深度を測る。', '水深の分布図と深度分布図を比較する。',
  ])('正しい別義を保護する %s', async text => {
    expect(await revisions(text)).toEqual([]);
  });

  it('正用を誤変換候補に含めず、各語義に左右を組み合わせる根拠を持たせる', () => {
    for (const entry of SCIENCE_SENSES) {
      expect(entry.alternatives).not.toContain(entry.word);
      expect(entry.frames.some(frame => frame.length > 1)).toBe(true);
    }
  });
});
