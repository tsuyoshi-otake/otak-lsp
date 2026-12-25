import { DEFAULT_ADVANCED_RULES_CONFIG, AdvancedGrammarRule } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { SentenceParser } from '../sentenceParser';
import { StyleConsistencyRule } from './styleConsistencyRule';
import { TwistedSentenceRule } from './twistedSentenceRule';

describe('主題と述語の対応・書き言葉の文体', () => {
  const analyzer = new MeCabAnalyzer();
  const style = new StyleConsistencyRule();
  const twisted = new TwistedSentenceRule();

  async function check(rule: AdvancedGrammarRule, text: string) {
    const tokens = await analyzer.analyze(text);
    return rule.check(tokens, {
      config: DEFAULT_ADVANCED_RULES_CONFIG, documentText: text, sentences: SentenceParser.parseSentences(text, tokens)
    });
  }

  it.each([
    [twisted, '生徒の目標は地元の祭りを記録する。', '生徒の目標は地元の祭りを記録することだ。'],
    [twisted, '姉の夢は飛行機を操縦するです。', '姉の夢は飛行機を操縦することです。'],
    [twisted, '欠席の理由は電車が止まった。', '欠席の理由は電車が止まったからだ。'],
    [twisted, 'この粘土の長所は色が明るい。', 'この粘土の長所は色が明るい点だ。'],
    [style, '本校では毎月避難訓練を実施してます。', '本校では毎月避難訓練を実施しています。'],
    [style, '当該製品は海外から運んでる。', '当該製品は海外から運んでいる。'],
    [style, '規定により貸与した機械を転売しちゃいけません。', '規定により貸与した機械を転売してはいけません。'],
    [style, '管理者は各部屋を施錠しなきゃならない。', '管理者は各部屋を施錠しなければならない。'],
    [style, '事前に控えを複写しとくものとする。', '事前に控えを複写しておくものとする。'],
    [style, '本契約は期限を設けないっていう条件である。', '本契約は期限を設けないという条件である。'],
    [style, '本件は公開の対象じゃない。', '本件は公開の対象ではない。'],
    [style, '本制度は暫定措置なんで、別途定める。', '本制度は暫定措置であるため、別途定める。'],
    [style, '協議は終了したけども、別途手続を要する。', '協議は終了したものの、別途手続を要する。']
  ] as const)('提案した範囲だけを直すと正しい文になる %s / %s', async (rule, original, expected) => {
    const text = '🗒️' + original;
    const found = await check(rule, text);
    expect(found).toHaveLength(1);
    const [{ range, suggestions }] = found;
    expect(text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character)).toBe('🗒️' + expected);
    expect(await check(rule, expected)).toEqual([]);
  });

  it.each([
    'この人の特技は琴を弾くことです。', '下校の理由は私が説明した。', '遠足の目的は、話し合いの結果、変更した。',
    '学校の特徴は校長に聞く。', '夢は夜によく見る。', '目標は書類を　　作成する。',
    '申請してるの？', '今度会ったら言っとく。', '課長は「申請期限が過ぎちゃう」と言った。',
    '紅茶を飲んでる。', '委員は期限までに申請していなかった。', '本件に関する資料は届いていない。',
    '本規則では資料としてたな卸資産の明細を添付する。'
  ])('会話・引用・除外境界と正しい係り受けを保つ %s', async text => {
    expect(await check(style, text)).toEqual([]);
    expect(await check(twisted, text)).toEqual([]);
  });
});
