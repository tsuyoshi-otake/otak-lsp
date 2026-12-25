import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';

describe('名詞の修飾語と属性から同音語の意味を区別する', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG,
  });

  it.each([
    ['🛰高度を下げた偵察衛生が見えた。', '衛生', '衛星'],
    ['離心率を求めた水星の起動を比べた。', '起動', '軌道'],
    ['通信設備の高圧伝染の絶縁を確かめる。', '伝染', '電線'],
    ['短波受信海路の抵抗器が故障した。', '海路', '回路'],
    ['町の弦楽団が初の減額四重奏に挑む。', '減額', '弦楽'],
    ['顕微鏡で眼底の欠陥の血流を調べた。', '欠陥', '血管'],
    ['太平洋の改訂に眠る熱水鉱床を探す。', '改訂', '海底'],
    ['住宅ローンの返済には普通預金講座から送金した。', '講座', '口座'],
    ['校庭の隣に児童後援の遊具が移された。', '後援', '公園'],
    ['空港で旅客非行機を眺める。', '非行', '飛行'],
    ['手作りの登記の釉薬にひびが入った。', '登記', '陶器'],
    ['小児市価医院で定期健診を受ける。', '市価', '歯科'],
  ])('語の範囲だけを修正する「%s」', async (text, wrong, correct) => {
    const offset = text.indexOf(wrong);
    expect(await check(text)).toEqual([expect.objectContaining({
      range: { start: { line: 0, character: offset }, end: { line: 0, character: offset + wrong.length } },
      suggestions: [correct],
    })]);
    expect(await check(text.replace(wrong, correct))).toEqual([]);
  });

  it.each([
    '法人口座の残高は毎朝照合する。',
    '衛生管理の講座で食中毒を防ぐ方法を学んだ。',
    '通信衛生管理を徹底する。',
    '通信衛生の高度化に取り組む。',
    '銀行の講座を開設した。',
    '昨年の死亡率を測定する。',
    '全体の死亡を減らす取り組みだ。',
    '人工衛星の起動を遠隔で試みる。',
    '船での移動には海路を選んだ。',
    'アプリの起動時間を測った。',
    '学期中は楽器を借りられる。',
    '母校の工事の工程を確認する。',
    '運動部の記者が鉄橋を走って渡った。',
    '外科手術用ロボットの欠陥を公表した。',
    '旧館と新館では後者の屋根を先に補修した。',
    '新しい銀行の講座で預金について話す。',
    '通信  衛生の高度な研修を実施した。',
    '合唱曲の練習後に菓子をもらった。',
  ])('別の分野・係り先を許す「%s」', async text => {
    expect(await check(text)).toEqual([]);
  });
});
