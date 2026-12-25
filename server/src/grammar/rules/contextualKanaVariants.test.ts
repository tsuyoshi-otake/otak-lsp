import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { KanjiOpeningRule } from './kanjiOpeningRule';
import { OrthographyVariantRule } from './orthographyVariantRule';

type Form = [surface: string, pos: string, detail?: string, baseForm?: string, reading?: string];

function createTokens(text: string, forms: Form[]): Token[] {
  let offset = 0;
  return forms.map(([surface, pos, posDetail1 = '*', baseForm = surface, reading = surface]) => {
    const start = text.indexOf(surface, offset);
    expect(start).toBeGreaterThanOrEqual(offset);
    offset = start + surface.length;
    return new Token({
      surface, pos, posDetail1, posDetail2: '*', posDetail3: '*', baseForm, reading,
      conjugation: '*', conjugationForm: '*', pronunciation: reading, start, end: offset
    });
  });
}

function check(text: string, forms: Form[], enableKanjiOpening = true) {
  const context: RuleContext = {
    documentText: text,
    sentences: [],
    config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableKanjiOpening }
  };
  const tokens = createTokens(text, forms);
  return [new KanjiOpeningRule(), new OrthographyVariantRule()]
    .filter(rule => rule.isEnabled(context.config))
    .flatMap(rule => rule.check(tokens, context));
}

const cases: Array<{ text: string; before: string; after: string; forms: Form[] }> = [
  { text: '料金が安く、且つ、丈夫だ。', before: '且つ', after: 'かつ', forms: [['且つ', '副詞']] },
  { text: '何卒ご承諾をお願いします。', before: '何卒', after: 'なにとぞ', forms: [['何卒', '副詞']] },
  { text: '費用を如何に抑えるかを考える。', before: '如何に', after: 'いかに', forms: [
    ['如何', '名詞', '形容動詞語幹'], ['に', '助詞', '副詞化']
  ] },
  { text: '寧ろ単純な手順を使う。', before: '寧ろ', after: 'むしろ', forms: [['寧ろ', '副詞']] },
  { text: '近年は年々増えて来た。', before: '来た', after: 'きた', forms: [
    ['増え', '動詞', '自立', '増える'], ['て', '助詞', '接続助詞'], ['来', '動詞', '非自立', '来る', 'キ'], ['た', '助動詞']
  ] },
  { text: '情報を集めて行く方針だ。', before: '行く', after: 'いく', forms: [
    ['集め', '動詞', '自立', '集める'], ['て', '助詞', '接続助詞'], ['行く', '動詞', '非自立']
  ] },
  { text: '総合的な精度を高めて行きます。', before: '行きます', after: 'いきます', forms: [
    ['高め', '動詞', '自立', '高める'], ['て', '助詞', '接続助詞'], ['行き', '動詞', '非自立', '行く'], ['ます', '助動詞']
  ] },
  { text: '試験を何度か重ねて来ました。', before: '来ました', after: 'きました', forms: [
    ['重ね', '動詞', '自立', '重ねる'], ['て', '助詞', '接続助詞'], ['来', '動詞', '非自立', '来る', 'キ'],
    ['まし', '助動詞', '*', 'ます'], ['た', '助動詞']
  ] },
  { text: '更新前の値は消えて仕舞う。', before: '仕舞う', after: 'しまう', forms: [
    ['消え', '動詞', '自立', '消える'], ['て', '助詞', '接続助詞'], ['仕舞う', '動詞', '自立']
  ] },
  { text: '署名して在る控えを確認する。', before: '在る', after: 'ある', forms: [
    ['し', '動詞', '自立', 'する'], ['て', '助詞', '接続助詞'], ['在る', '動詞', '自立']
  ] },
  { text: 'もう少し説明して欲しかった。', before: '欲しかった', after: 'ほしかった', forms: [
    ['説明', '名詞', 'サ変接続'], ['し', '動詞', '自立', 'する'], ['て', '助詞', '接続助詞'],
    ['欲しかっ', '形容詞', '非自立', '欲しい'], ['た', '助動詞']
  ] }
];

it('告示での「既に」は漢字開きと表記揺れの両方で漢字を保つ', async () => {
  const text = '契約は既に終了した。';
  const tokens = await new MeCabAnalyzer().analyze(text);
  const context: RuleContext = { documentText: text, sentences: [], config: DEFAULT_ADVANCED_RULES_CONFIG };
  for (const rule of [new KanjiOpeningRule(), new OrthographyVariantRule()]) {
    expect(rule.check(tokens, context)).toHaveLength(1);
    expect(rule.check(tokens, {
      ...context, config: { ...context.config, proofreadingOkuriganaMode: 'public-text-honkoku' }
    })).toEqual([]);
  }
});

it('告示での代名詞・参照表現を道路名や動詞の「通り」と区別する', async () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new KanjiOpeningRule();
  for (const [text, replacement] of [
    ['二案の何れかを採用する。', 'いずれ'],
    ['何れも満員である。', 'いずれ'],
    ['改訂の概要は左記の通りとする。', 'とおり'],
    ['年表に示す通り運行期間を延長する。', 'とおり'],
    ['別紙に記載した通りに実施する。', 'とおり'],
    ['商店街の通りを歩く。', ''],
    ['次の通りに進む。', ''],
    ['次の通りと交差する。', ''],
    ['図に示した通りに面する建物。', ''],
    ['駅前通りを通ります。', '']
  ]) {
    const tokens = await analyzer.analyze(text);
    const ctx: RuleContext = {
      documentText: text, sentences: [],
      config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingOkuriganaMode: 'public-text-honkoku' }
    };
    expect(rule.check(tokens, ctx).map(item => item.suggestions)).toEqual(
      replacement ? [['「' + replacement + '」に変更する']] : []
    );
    expect(rule.check(tokens, { ...ctx, config: DEFAULT_ADVANCED_RULES_CONFIG })).toEqual([]);
  }
});

it('賛否を表す名詞と依頼を強調する副詞の「是非」を区別する', () => {
  for (const text of ['再配置の是非を問う。', '是非について議論する。', '制度の是非が争点だ。']) {
    expect(check(text, [['是非', '名詞', '一般']])).toEqual([]);
  }
  expect(check('是非お越しください。', [['是非', '副詞']]).some(d => d.code === 'kanji-opening')).toBe(true);
});

it('期限の起算点と取扱いの対象である具体物を保つ', () => {
  expect(check('受理の時から数える。', [['時', '名詞', '非自立', '時', 'トキ']])).toEqual([]);
  expect(check('有害な物を貯蔵する。', [['物', '名詞', '非自立', '物', 'モノ']])).toEqual([]);
});

it.each(cases)('「$before」は形態素と活用に合わせ「$after」を1件提案する', ({ text, before, after, forms }) => {
  const rendered = `📄${text}`;
  const start = rendered.indexOf(before);
  const expected = {
    range: { start: { line: 0, character: start }, end: { line: 0, character: start + before.length } },
    suggestions: [`「${after}」に変更する`]
  };
  expect(check(rendered, forms)).toMatchObject([{ ...expected, code: 'kanji-opening' }]);
  expect(check(rendered, forms, false)).toMatchObject([{ ...expected, code: 'orthography-variant' }]);
});

it('移動や片付けの本動詞、欲しさを表す形容詞には仮名への変更を提案しない', () => {
  const text = '駅まで歩いて行く。ここへ走って来た。用紙を棚に仕舞う。新しい用紙が欲しい。';
  const forms: Form[] = [
    ['歩い', '動詞', '自立', '歩く'], ['て', '助詞', '接続助詞'], ['行く', '動詞', '非自立'], ['。', '記号'],
    ['走っ', '動詞', '自立', '走る'], ['て', '助詞', '接続助詞'], ['来', '動詞', '非自立', '来る', 'キ'], ['た', '助動詞'], ['。', '記号'],
    ['に', '助詞', '格助詞'], ['仕舞う', '動詞', '自立'], ['。', '記号'], ['が', '助詞', '格助詞'], ['欲しい', '形容詞', '自立']
  ];
  expect(check(text, forms)).toEqual([]);
});

it('片付けとも完了とも読める場合は確認だけを求める', () => {
  const text = '服を畳んで仕舞った。';
  const start = text.indexOf('仕舞っ');
  const forms: Form[] = [
    ['畳ん', '動詞', '自立', '畳む'], ['で', '助詞', '接続助詞'], ['仕舞っ', '動詞', '自立', '仕舞う'], ['た', '助動詞']
  ];
  expect(check(text, forms)).toMatchObject([{
    range: { start: { line: 0, character: start }, end: { line: 0, character: start + '仕舞っ'.length } },
    severity: DiagnosticSeverity.Information,
    suggestions: []
  }]);
});

it('空白や他の品詞をまたぐ文字列と固有名詞は候補にしない', () => {
  const text = '増えて 来た。如何 に応じる。劇団寧ろと何卒社を紹介する。';
  const forms: Form[] = [
    ['増え', '動詞', '自立', '増える'], ['て', '助詞', '接続助詞'], ['来', '動詞', '非自立', '来る', 'キ'], ['た', '助動詞'],
    ['如何', '名詞', '形容動詞語幹'], ['に', '助詞', '副詞化'], ['劇団寧ろ', '名詞', '固有名詞'], ['何卒', '名詞', '固有名詞']
  ];
  expect(check(text, forms)).toEqual([]);
});
