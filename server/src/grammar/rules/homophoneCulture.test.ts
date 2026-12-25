import { DEFAULT_ADVANCED_RULES_CONFIG as config } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { HomophoneRule } from './homophoneRule';
import { CULTURE_SENSES } from './homophoneCulture';

const analyzer = new MeCabAnalyzer();
const rule = new HomophoneRule();
const check = async (documentText: string) => rule.check(await analyzer.analyze(documentText), {
  documentText, config, sentences: [],
});

describe('学校、職場、競技と芸術の同音語', () => {
  it('候補が自分自身と競合しない', () => {
    for (const entry of CULTURE_SENSES) expect(entry.alternatives).not.toContain(entry.word);
  });

  it.each([
    ['🏫分校の好調が着任した。', '好調', '校長'],
    ['母校の公聴が退任した。', '公聴', '校長'],
    ['母校の行動で卒業式を開いた。', '行動', '講堂'],
    ['博士課程の終了証明書を受け取る。', '終了', '修了'],
    ['小学校の休職の献立を考える。', '休職', '給食'],
    ['今月の丘陵が振り込まれた。', '丘陵', '給料'],
    ['生徒会の初期が議事録を作った。', '初期', '書記'],
    ['卓球の結晶に進出した。', '結晶', '決勝'],
    ['高校野球の感染チケットを予約した。', '感染', '観戦'],
    ['先発党首の防御率を調べた。', '党首', '投手'],
    ['駅伝の奏者がたすきを受け取る。', '奏者', '走者'],
    ['フルートの走者を招いた。', '走者', '奏者'],
    ['校歌の菓子を覚えた。', '菓子', '歌詞'],
    ['ピアノの学府を譜面台に置いた。', '学府', '楽譜'],
    ['劇場の開園のベルが鳴った。', '開園', '開演'],
    ['油絵の心眼を見極める。', '心眼', '真贋'],
  ])('対象範囲と置換後の正用を確認する　%s', async (text, wrong, correct) => {
    const start = text.indexOf(wrong);
    expect(await check(text)).toEqual([expect.objectContaining({
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + wrong.length } },
      suggestions: [correct],
    })]);
    expect(await check(text.replace(wrong, correct))).toEqual([]);
  });

  it.each([
    '大学の選考に応募する。', '講習の終了時刻を確認する。', '給食を食べた後に休職の相談をした。',
    'スポーツ観戦の特典を受け取る。', '駅伝の感想を伝えた。', '学期の終わりに楽器を返す。',
    '演奏会の感想を聞かせてください。', 'ピアノの奏者がマラソンを完走した。', '体操の協議を進める。',
    '画家は展覧会で作品の出典を説明した。', '音楽の授業で四季の変化を感じる。'
  ])('近くに関連語があっても正用を保つ　%s', async text => {
    expect(await check(text)).toEqual([]);
  });
});
