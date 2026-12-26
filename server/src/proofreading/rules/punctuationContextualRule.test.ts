import { BracketRangeDetector } from '../bracketRangeDetector';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { MarkdownFilter } from '../../parser/markdownFilter';
import { checkDuplicatePunctuation } from './duplicatePunctuationRule';
import { checkPeriodBeforeCloseBracket } from './periodBeforeCloseBracketRule';
import { checkPunctuationEvenCount } from './punctuationEvenCountRule';
import { ProofreadingRuleContext } from './proofreadingRuleTypes';
import { checkSpaceAfterQuestionExclamation } from './spaceAfterQuestionExclamationRule';

const analyzer = new MeCabAnalyzer();
const bracketDetector = new BracketRangeDetector();

function context(text: string): ProofreadingRuleContext {
  return {
    text,
    bracketDetector,
    bracketRanges: bracketDetector.detect(text),
    checkInBrackets: true,
    offsetToPosition: offset => ({ line: 0, character: offset }),
  };
}

describe('文脈に基づく約物の診断', () => {
  it.each([
    ['😀北口に回ると、、、郵便受けが見つかった。', '、、', '削除する', '😀北口に回ると、郵便受けが見つかった。'],
    ['札の裏には番号：：三と記載した。', '：', '削除する', '札の裏には番号：三と記載した。'],
    ['次に、。藍を少しずつ溶かす。', '。', '削除する', '次に、藍を少しずつ溶かす。'],
    ['説明を聞いたあと 、金具を確かめた。', ' ', '削除する', '説明を聞いたあと、金具を確かめた。'],
    ['苗は午前に植え。土が乾いたら水をやる。', '。', '、', '苗は午前に植え、土が乾いたら水をやる。'],
    ['点検結果を担当者に伝えた、', '、', '。', '点検結果を担当者に伝えた。'],
    ['店主は「油を温め直します」。と客に伝えた。', '。', '削除する', '店主は「油を温め直します」と客に伝えた。'],
  ])('「%s」の対象「%s」と候補を確認する', async (text, target, suggestion, corrected) => {
    const result = checkDuplicatePunctuation(context(text), await analyzer.analyze(text));
    expect(result).toHaveLength(1);
    const [{ range, suggestions }] = result;
    const start = range.start.character;
    const end = range.end.character;
    expect(text.slice(start, end)).toBe(target);
    expect(suggestions).toEqual([suggestion]);
    const replacement = suggestion === '削除する' ? '' : suggestion;
    expect(text.slice(0, start) + replacement + text.slice(end)).toBe(corrected);
    expect(checkDuplicatePunctuation(context(corrected), await analyzer.analyze(corrected))).toEqual([]);
  });

  it('記号の引用、余韻の表現、文末の引用は維持する', async () => {
    const text = '「、、、」や「：：」は記号の例です。余韻が残る。。。店主は「以上です」。';
    expect(checkDuplicatePunctuation(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it('Markdownのインラインコードとリンク先にある約物は対象外にする', async () => {
    const markdown = '`次に、。` [作業例](./例、、.md)\n次に、。色を確かめる。';
    const { filteredText } = new MarkdownFilter().filter(markdown);
    const result = checkDuplicatePunctuation(context(filteredText), await analyzer.analyze(filteredText));
    expect(result).toMatchObject([
      { range: { start: { character: markdown.indexOf('。', markdown.indexOf('\n')) } }, suggestions: ['削除する'] },
    ]);
  });

  it('地の文の一部になる丸括弧や引用の後には句点を補わない', () => {
    expect(checkPeriodBeforeCloseBracket(context('地図の凡例（「×」は工事中を指します）は裏面にあります。'))).toEqual([]);
    expect(checkPeriodBeforeCloseBracket(context('店主は「油を温め直します」。と客に伝えた。'))).toEqual([]);
    const text = '（以下「資料」という）';
    expect(checkPeriodBeforeCloseBracket(context(text))).toMatchObject([
      { suggestions: ['。）'], range: { start: { character: text.length - 1 }, end: { character: text.length } } },
    ]);
  });

  it('疑問符の後に全角空白を提案し、引用の閉じ括弧の前は維持する', () => {
    expect(checkSpaceAfterQuestionExclamation(context('聞こえますか？次に進みます。')))
      .toMatchObject([{ suggestions: ['？　'] }]);
    expect(checkSpaceAfterQuestionExclamation(context('「聞こえますか？」と担当者は尋ねた。'))).toEqual([]);
  });

  it('奇数個の約物には隣接する偶数の候補を示す', () => {
    const settings = { evenLeader: true, evenDash: true, evenWave: true };
    const result = checkPunctuationEvenCount(context('風が吹く………空が暗まる―――灯がともる。'), settings);
    expect(result.map(diagnostic => diagnostic.suggestions)).toEqual([['…………', '……'], ['――――', '――']]);
    expect(checkPunctuationEvenCount(context('「…」と記し、工事車両K―2を示す。'), settings)).toEqual([]);
    expect(checkPunctuationEvenCount(context('ロゴの i―Link、標示板２７―Ｃと規則九―三を参照。'), settings)).toEqual([]);
    expect(checkPunctuationEvenCount(context('計画―継続の判断。'), settings)).toHaveLength(1);
  });

  it.each([
    '項目(3)～(5)を参照。', '手順（１２） 〜 （１６）を確認。', '第２条～第５条に掲げるもの。',
    '様式第３号（総括表～添付資料）の項目を確認する。', '別紙（申込書 〜 世帯の構成員）を提出する。',
    '第七号書式(住所欄～代表者の氏名)に記入。',
    '雨天時は順延（午後５時半～）。', '相談会 14:15 ～ 受付', '上映は午前九時三十分〜',
    '🎫午前１０：００～\r\n会議室で実施します。',
    '開催期間は7月～8月です。', '午前９時〜午後３時に受け付ける。', '三月〜五月に実施した。',
    '長さは1.5cm～2.5cmです。', '定員は１０　〜　２０名。', '三〜五件を確認。'
  ])('範囲をつなぐ単独の波線を維持する %s', text => {
    expect(checkPunctuationEvenCount(context(text), { evenLeader: false, evenDash: false, evenWave: true })).toEqual([]);
  });

  it.each(['あ〜、そうだ。', '練習～(5)です。', '手順(1)～未定。', '7月～休館。', '7月～～～8月。', '２～\n７日。', '3件～8箱。'])(
    '範囲に当たらない奇数個の波線だけを指摘する %s', sample => {
      const prefix = '😀期間は2月～4月。';
      const result = checkPunctuationEvenCount(context(prefix + sample), { evenLeader: true, evenDash: true, evenWave: true });
      const start = prefix.length + sample.search(/[〜～]/u);
      expect(result).toMatchObject([{ code: 'even-wave', range: { start: { character: start } } }]);
    }
  );

  it.each(['書式（開始～）を見た。', '友人は「待って～帰って」と叫んだ。', '別表（図表～一覧)を引用。', '添付の説明（最初～最後）を読む。'])(
    '通常の括弧や不完全な範囲で波線の指摘を残す %s', text => {
      expect(checkPunctuationEvenCount(context(text), { evenWave: true, evenDash: false, evenLeader: false })).toHaveLength(1);
    });

  it('題名の副題を示す一対の線と、本文の単独ダッシュを区別する', () => {
    const text = '📖著書『水辺の街―運河の歴史―』を刊行。次は―東京だ。';
    const start = text.lastIndexOf('―');
    const options = { evenLeader: false, evenWave: false, evenDash: true };
    expect(checkPunctuationEvenCount(context(text), options)).toMatchObject([
      { code: 'even-dash', range: { start: { character: start }, end: { character: start + 1 } } },
    ]);
    for (const sample of ['「おはよう―元気か―」と話す。', '映画「故郷―川沿いの町」を公開。', '映画『故郷―川沿いの町―」を公開。']) {
      expect(checkPunctuationEvenCount(context(sample), options).length).toBeGreaterThan(0);
    }
  });
});
