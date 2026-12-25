import * as fc from 'fast-check';
import { Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkKanaVerbSpelling } from './kanaVerbSpelling';
import { checkWordUsage } from './wordUsageRule';

const analyzer = new MeCabAnalyzer();
function context(text: string, checkInBrackets = true) {
  const detector = new BracketRangeDetector();
  return {
    text, checkInBrackets, bracketDetector: detector, bracketRanges: detector.detect(text),
    offsetToPosition: (character: number) => ({ line: 0, character })
  };
}

async function changes(text: string, checkInBrackets = true) {
  const ctx = context(text, checkInBrackets);
  const tokens = await analyzer.analyze(text);
  return [...checkKanaVerbSpelling(ctx, tokens), ...checkWordUsage(ctx, tokens)].map(d => ({
    word: text.slice(d.range.start.character, d.range.end.character), suggestions: d.suggestions
  }));
}

describe('語の境界と活用から復元できる仮名の過不足', () => {
  it.each([
    ['😀リナス島のひわまりを描いた。', 'ひわまり', 'ひまわり'],
    ['タムキ村のさくらぼを量る。', 'さくらぼ', 'さくらんぼ'],
    ['ノベルク号を遠ざけけない。', '遠ざけけ', '遠ざけ'],
    ['展示室は美くて広い。', '美く', '美しく'],
    ['音響室のふいんきが和らぐ。', 'ふいんき', 'ふんいき'],
    ['隕石群をひくり返す。', 'ひくり', 'ひっくり'],
    ['研究室ににんじんんを送った。', 'にんじんん', 'にんじん'],
    ['招待状をいだき、感激した。', 'いだき', 'いただき'],
  ])('「%s」の入力誤りを周囲の固有名詞に依存せず復元する', async (text, wrong, correct) => {
    const result = await changes(text);
    expect(result.some(d => text.replace(d.word, d.suggestions?.[0] ?? d.word) === text.replace(wrong, correct))).toBe(true);
    expect(await changes(text.replace(wrong, correct))).toEqual([]);
    expect(await changes('「' + text + '」', false)).toEqual([]);
  });

  it.each([
    'リナス島のまくらを使う。', 'まくらに刺しゅうをした。', 'シノナ岬はとても静かだ。',
    'チルメクの様子をもっと調べた。', '古い絵を引き取ってもらった。', '山にすでに雪がある。',
    '新しい花が咲いているのです。', '彼の名はトトリスだ。',
    '教わったことを忘れずにいたい。', '晴れていても静かにしていたい。',
    '一緒ににんじんを洗う。', '中庭ににわとりがいる。',
    '郵便が届いたそうだ。', '来週は雨が降りそうだ。', 'その話は本当だそうだよ。',
  ])('「%s」の別語・正しい活用を維持する', async text => {
    expect(await changes(text)).toEqual([]);
  });

  it.each([
    ['釣り人が網をひろげげた。', 'ひろげげ', 'ひろげ'],
    ['通り過ぎぎた人を見送った。', '通り過ぎぎ', '通り過ぎ'],
    ['😀雨の中で遊んんだ。', '遊んん', '遊ん'],
    ['風で舞いあがっった。', '舞いあがっっ', '舞いあがっ'],
    ['荷物を受け取りりましょう。', '受け取りり', '受け取り'],
    ['鏡をみがきましした。', 'ましした', 'ました'],
    ['承認をいただきまましょう。', 'まましょう', 'ましょう'],
    ['苗に水をやてから休む。', 'やて', 'やって'],
    ['扉をしっり押さえた。', 'しっり', 'しっかり'],
    ['猫はぐっっすり眠った。', 'ぐっっすり', 'ぐっすり'],
    ['姉は妹を慰めた。兄は弟をなぐささめた。', 'なぐささめ', 'なぐさめ'],
  ])('「%s」で候補を適用した文に再度の指摘を出さない', async (text, wrong, correct) => {
    expect(await changes(text)).toEqual([{ word: wrong, suggestions: [correct] }]);
    expect(await changes(text.replace(wrong, correct))).toEqual([]);
    expect(await changes('「' + text + '」', false)).toEqual([]);
  });

  it('括弧内の動詞を他の文の語彙として利用せず、前の原稿の読みも持ち越さない', async () => {
    const typo = '兄は弟をなぐささめた。';
    expect(await changes('「妹を慰めた。」' + typo, false)).toEqual([]);
    expect(await changes(typo)).toEqual([]);
  });

  it.each([
    'みんな慌ててる。', '紙を捨ててた。', '教室に来てください。', '失くした鍵が見つかりません。',
    'こちらをご覧くださいませ。', '荷物をやたらに増やさない。', '客をもてなす。', '布をしわしわにする。',
    'あの坂を下る。', 'さまざまな生き物が暮らしている。', '強風で舞いあがった花びらを拾う。',
  ])('「%s」の反復、補助動詞、連語や通常の活用は維持する', async text => {
    expect(await changes(text)).toEqual([]);
  });
});

// 形態素辞書に載っていない語の分割を固定し、同じ文書の助詞だけを手掛かりにする。
function novelTerms(words: string[], particle = 'を') {
  let text = '';
  const tokens: Token[] = [];
  function append(surface: string, pos: string) {
    const start = text.length;
    text += surface;
    tokens.push(new Token({
      start, end: text.length, surface, pos, baseForm: pos === '名詞' ? '*' : surface,
      posDetail1: '*', posDetail2: '*', posDetail3: '*', conjugation: '*', conjugationForm: '*',
      reading: '*', pronunciation: '*',
    }));
  }
  words.forEach((word, i) => {
    append(word, '名詞');
    append(i === words.length - 1 ? particle : 'を', '助詞');
    append('選ぶ', '動詞');
    append('。', '記号');
  });
  return checkKanaVerbSpelling(context(text), tokens);
}

describe('文書内で繰り返された仮名の造語', () => {
  it('辞書にない仮名列の転置・重複・一文字脱落をその文書だけで検出する', () => {
    fc.assert(fc.property(
      fc.uniqueArray(fc.constantFrom(...'かきくけこさしすせそたちつてとなにぬねの'), { minLength: 5, maxLength: 12 }),
      fc.nat(), (chars, index) => {
        const word = chars.join('');
        const i = 1 + index % (word.length - 2);
        const head = word.slice(0, i);
        const tail = word.slice(i + 1);
        for (const variant of [head + tail, head + word[i].repeat(2) + tail,
          head + tail[0] + word[i] + tail.slice(1)]) {
          const start = 2 * (word.length + 'を選ぶ。'.length);
          expect(novelTerms([word, word, variant])).toMatchObject([{
            suggestions: [word],
            range: { start: { character: start }, end: { character: start + variant.length } }
          }]);
          expect(novelTerms([word, variant])).toEqual([]);
          expect(novelTerms([word, word, variant], 'に')).toEqual([]);
          expect(novelTerms([variant])).toEqual([]);
        }
      }), { numRuns: 30, seed: 39012 });
  });

  it('復元先が複数あるときと、別表記も複数回使うときは推測しない', () => {
    expect(novelTerms(['あいうえお', 'あいうえお', 'あいくえお', 'あいくえお', 'あいえお'])).toEqual([]);
    expect(novelTerms(['あいうえお', 'あいうえお', 'あいえお', 'あいえお'])).toEqual([]);
  });
});
