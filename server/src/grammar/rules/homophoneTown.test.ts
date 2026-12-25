import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';
import { TOWN_SENSES } from './homophoneTown';

describe('まちづくり・交通・地理とエネルギーの同音異義語', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG,
  });

  it.each([
    ['📍町の人工密度を比較する。', '人工', '人口'],
    ['市内の地下の下落率を調べた。', '地下', '地価'],
    ['駅前の該当が点灯した。', '該当', '街灯'],
    ['台所の拝観が腐食した。', '拝観', '配管'],
    ['古い校舎の会談の手すりを磨く。', '会談', '階段'],
    ['室内の証明の明るさを調節する。', '証明', '照明'],
    ['新幹線の下線が断線した。', '下線', '架線'],
    ['駅前で斜線変更の合図を出した。', '斜線', '車線'],
    ['小包の敗走を追跡する。', '敗走', '配送'],
    ['旅客機の登場手続が始まった。', '登場', '搭乗'],
    ['山頂の加工から噴煙が上がった。', '加工', '火口'],
    ['渓谷の高揚が見頃を迎えた。', '高揚', '紅葉'],
    ['温泉の厳選の湧出量を測る。', '厳選', '源泉'],
    ['電柱の伝染が垂れ下がっている。', '伝染', '電線'],
  ])('「%s」の誤変換だけを指摘し、修正後の表記を許す', async (text, wrong, correct) => {
    const offset = text.indexOf(wrong);
    expect(await check(text)).toEqual([expect.objectContaining({
      range: { start: { line: 0, character: offset }, end: { line: 0, character: offset + wrong.length } },
      suggestions: [correct],
    })]);
    expect(await check(text.replace(wrong, correct))).toEqual([]);
  });

  it.each([
    '人工衛星の軌道を調べる。',
    '地下の倉庫に集まった。',
    '駅前の街頭演説を聞いた。',
    '書類の該当箇所を丸で囲む。',
    '神社の特別拝観に申し込んだ。',
    '建物の所有権を証明する。',
    '列車の起動時間を測った。',
    '資料の数字に下線を引いた。',
    '交差点の手前で斜線を引いた。',
    '旅客機の登場で移動時間が短くなった。',
    '木材の加工を工場に頼んだ。',
    '温泉旅館を厳選した。',
    '太陽の光に目がくらんだ。',
    '自然公園の散策を楽しんだ。',
  ])('別の語義や異なる係り先を許す「%s」', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('未知の建物名でも用途と述語の両方を要求する', () => {
    const entry = TOWN_SENSES.find(item => item.word === '配管')!;
    const matches = (leftClause: string, right: string) => entry.frames.some(frame =>
      frame.length >= 2 && frame.every(clue => clue({
        left: leftClause, leftClause, right, afterCase: '', afterAdjunct: '', afterCaseGoalPredicate: '',
      })));
    expect(matches('碧森棟の給湯用の', 'が昨夜凍結した。')).toBe(true);
    expect(matches('碧森棟の給湯用の', 'の予約をする。')).toBe(false);
    expect(matches('碧森寺の', 'が昨夜凍結した。')).toBe(false);
  });
});
