import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';

describe('名詞句と格助詞に基づく同音動詞の判定', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new HomophoneRule();
  const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
    documentText, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG,
  });

  it.each([
    ['祖父の懐中時計を治した。', '祖父の懐中時計を直した。'],
    ['🤖工場の機械をすぐ治します。', '🤖工場の機械をすぐ直します。'],
    ['病気を直すために休養を取った。', '病気を治すために休養を取った。'],
    ['新しい図書館に務めていた。', '新しい図書館に勤めていた。'],
    ['交流会の司会を勤めます。', '交流会の司会を務めます。'],
    ['再発防止に勤めなければならない。', '再発防止に努めなければならない。'],
    ['店の記事が昨日の新聞に乗った。', '店の記事が昨日の新聞に載った。'],
    ['通勤のために電車に載っている。', '通勤のために電車に乗っている。'],
    ['給料日に住民税を収めた。', '給料日に住民税を納めた。'],
    ['試合で勝利を納めた。', '試合で勝利を収めた。'],
    ['みんなの期待に答えたい。', 'みんなの期待に応えたい。'],
    ['観客の質問に応えました。', '観客の質問に答えました。'],
    ['急に雨が降り、予定を換えた。', '急に雨が降り、予定を変えた。'],
    ['部品の納期を伸ばしてもらう。', '部品の納期を延ばしてもらう。'],
    ['運動の前に背筋を延ばした。', '運動の前に背筋を伸ばした。'],
    ['教材の誤字を治せば印刷できる。', '教材の誤字を直せば印刷できる。'],
  ])('辞書形と活用を区別し「%s」の語尾を変えない', async (text, expected) => {
    const findings = await check(text);
    expect(findings).toHaveLength(1);
    const [{ range, suggestions, severity }] = findings;
    expect(severity).toBe(DiagnosticSeverity.Information);
    const corrected = text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character);
    expect(corrected).toBe(expected);
    expect(await check(expected)).toEqual([]);
  });

  it.each([
    '会社に勤める友人が、委員長を務めながら普及に努めている。',
    '辞書に載った名前を見て、乗り物に乗った。',
    '相手の質問に答えず、声援に応える。',
    '日程を早め、店で外貨を日本円に換えた。',
    '記念写真を取り出してから、景色を撮った。',
    '時計を\n治した。',
    '手を伸ばして、棚に置いた本を取る。',
    '機械を使って効率を上げる。',
  ])('「%s」では別の動詞を勧めない', async text => {
    expect(await check(text)).toEqual([]);
  });
});
