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

  it.each([
    ['🏠申請者の指名を転記した。', '指名', '氏名'],
    ['医療機関で診察券の発酵を依頼した。', '発酵', '発行'],
    ['契約書の因子を貼った。', '因子', '印紙'],
    ['和室の商事を張り替えた。', '商事', '障子'],
    ['浴室の拝観を修理した。', '拝観', '配管'],
    ['歩道の証明を点灯した。', '証明', '照明'],
    ['宿泊費の生産を済ませた。', '生産', '精算'],
    ['来月の有給休暇ではカードの決裁を取り消した。', '決裁', '決済'],
    ['木綿の記事を裁断した。', '記事', '生地'],
    ['名人戦の寄附を並べた。', '寄附', '棋譜'],
    ['野球部の等級を指導した。', '等級', '投球'],
    ['在職照明書を取り寄せた。', '照明', '証明'],
    ['屋内協議場を改修する。', '協議', '競技'],
    ['代表戦の幹線チケットを購入した。', '幹線', '観戦'],
  ])('暮らしや仕事の「%s」で語幹だけを示す', async (text, incorrect, correct) => {
    const index = text.indexOf(incorrect);
    expect(await check(text)).toEqual([expect.objectContaining({
      suggestions: [correct],
      range: { start: { line: 0, character: index }, end: { line: 0, character: index + incorrect.length } },
    })]);
    expect(await check(text.replace(incorrect, correct))).toEqual([]);
  });

  it.each([
    'この契約では預金の元本を保証する。', '作家の生地を訪問する。', '研究者が原因となる因子を調べた。',
    '新しい照明を使った在職者の写真を添付した。', '申請者の指名を受けた代理人が出席した。',
    '名人戦の寄付を募る。', '買い物をしてから、新聞の記事を切り取った。', '社員の移動を確認する。',
    '社員の昇級を発表する。', '野球部が新たな等級を設けた。', '公園の管理について協議した。',
    '代表戦の感染対策を強化した。', '事務所では人事の担当者が移動経路を調べた。',
  ])('別の動作や接尾語を持つ「%s」は保護する', async text => {
    expect(await check(text)).toEqual([]);
  });
});
