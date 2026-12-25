import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';

describe('装置や取引などの用途と動作による同音名詞の照合', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  it.each([
    ['🌊深海探査装置の胡椒を修理した。', '胡椒', '故障'],
    ['無人観測用の気球の硬度を記録した。', '硬度', '高度'],
    ['精密機器の検査で合金の高度を測定した。', '高度', '硬度'],
    ['月面着陸用ドローンの期待を整備する。', '期待', '機体'],
    ['銀行の業務システムの不可を分散した。', '不可', '負荷'],
    ['新しい制御盤の敗戦をやり直す。', '敗戦', '配線'],
    ['計測端末の記憶要領を増やした。', '要領', '容量'],
    ['試作品の表面加工の校庭を自動化した。', '校庭', '工程'],
    ['実証試験用の蓄電装置の使用を定めた。', '使用', '仕様'],
    ['市営住宅の改修公示を発注した。', '公示', '工事'],
    ['変更申請の証人を得た。', '証人', '承認'],
    ['二審の承認を尋問した。', '承認', '証人'],
    ['登録申請の起源を延長する。', '起源', '期限'],
    ['火星の待機を観測した。', '待機', '大気'],
    ['胡椒を検知した新型測定器を交換する。', '胡椒', '故障'],
    ['市民文化祭の記念公演では主題歌の菓子を覚えた。', '菓子', '歌詞'],
    ['派遣社員の自給を計算する。', '自給', '時給'],
    ['市内で起きた窃盗事件の操作を進めた。', '操作', '捜査'],
    ['自治会の座談会で有権者の指示を集める。', '指示', '支持'],
  ])('%s', async (text, observed, expected) => {
    const offset = text.indexOf(observed);
    const hits = await check(text);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      range: { start: { character: offset }, end: { character: offset + observed.length } },
      suggestions: [expected]
    });
    expect(await check(text.replace(observed, expected))).toEqual([]);
  });

  it.each([
    '市営住宅の工事を公示した。',
    '探査装置の故障で胡椒の測定ができなかった。',
    '契約締結の証人を呼ぶ。',
    '火星探査機の待機を解除した。',
    '材料の高度な加工を研究する。',
    '航空機の機体にかかる負荷を測った。',
    '部品の規格を調べるため試料を採取した。',
    '容器の容量を確認したら、操作の要領を説明する。',
    '「コイルの抵抗」という表記を確認する。',
    '防災装置の使用を禁止する。',
    '太陽電池の故障を検知した。胡椒を運ぶための装置だ。',
    '記者を呼んだ担当者は汽車を待つ。',
    '資料を確認した。分析装置の仕様を変更する。',
    '新人記者への指示を出す。',
  ])('正用を保つ %s', async text => {
    expect(await check(text)).toEqual([]);
  });
});
