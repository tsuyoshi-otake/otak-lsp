import { DEFAULT_ADVANCED_RULES_CONFIG as config } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';

const analyzer = new MeCabAnalyzer();
const rule = new HomophoneRule();

async function revisions(documentText: string) {
  return rule.check(await analyzer.analyze(documentText), { documentText, sentences: [], config })
    .flatMap(d => d.suggestions.map(s => documentText.slice(0, d.range.start.character) + s +
      documentText.slice(d.range.end.character)));
}

describe('同音動詞の格と場面の組み合わせ', () => {
  it.each([
    ['🐹手作りのケージでハムスターを買っています。', '🐹手作りのケージでハムスターを飼っています。'],
    ['通路をほうきで履きました。', '通路をほうきで掃きました。'],
    ['双眼鏡のレンズをガーゼで吹いた。', '双眼鏡のレンズをガーゼで拭いた。'],
    ['鍋に味噌を咥えた。', '鍋に味噌を加えた。'],
    ['玄米を鉄鍋で要った。', '玄米を鉄鍋で煎った。'],
    ['農園にカボチャの種を巻きます。', '農園にカボチャの種を蒔きます。'],
    ['荷車に古い書類を摘む。', '荷車に古い書類を積む。'],
    ['毛布をテラスに欲した。', '毛布をテラスに干した。'],
    ['公園で同僚に合った。', '公園で同僚に会った。'],
    ['駅で友人に合った時の写真だ。', '駅で友人に会った時の写真だ。'],
    ['山のホトトギスが泣いている。', '山のホトトギスが鳴いている。'],
    ['勝負に金貨を駆ける。', '勝負に金貨を賭ける。'],
    ['電子ポットのお湯が湧きました。', '電子ポットのお湯が沸きました。'],
    ['池にメダカを話した。', '池にメダカを放した。'],
    ['旅先で古い工房を尋ねる。', '旅先で古い工房を訪ねる。'],
    ['庭の芝を狩る。', '庭の芝を刈る。'],
    ['急に霧が腫れた。', '急に霧が晴れた。'],
    ['大根を弱火で似た。', '大根を弱火で煮た。'],
    ['屋外で太鼓を討つ。', '屋外で太鼓を打つ。'],
    ['指先で背中を着いた。', '指先で背中を突いた。']
  ])('「%s」の動詞を選ぶ', async (bad, good) => {
    expect(await revisions(bad)).toContain(good);
    expect(await revisions(good)).toEqual([]);
  });

  it.each([
    'ペットショップで犬を買った。', '鳥が枝を咥えた。', '公園で友人に合う靴を選ぶ。',
    '会場で友人に合った服を探す。', '山で鹿を狩った。', '温泉から湯が湧きました。',
    '息子が泣いた。', '図書館の場所を尋ねる。', '担任に旅の話をした。', '葉を摘んだ。',
    '部員が責任を負う。', '畑で種を紙で巻いた。', 'カフェで食べる料理は母に合います。', '口笛を吹いた。'
  ])('「%s」の本来の意味を残す', async text => {
    expect(await revisions(text)).toEqual([]);
  });
});
