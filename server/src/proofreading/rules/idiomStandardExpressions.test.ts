import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { IDIOM_HEADWORDS } from './idiomHeadwords';
import { IDIOM_STANDARD_EXPRESSIONS } from './idiomStandardExpressions';
import { checkIdiomUsage } from './idiomUsage';

function context(text: string) {
  const bracketDetector = new BracketRangeDetector();
  const starts = computeLineStarts(text);
  return {
    text, checkInBrackets: true, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(starts, offset),
  };
}

describe('慣用表現の正用形', () => {
  const analyzer = new MeCabAnalyzer();

  it('空欄や重複がなく、索引の対象にできる形だけを持つ', () => {
    const indexed = new Set(IDIOM_HEADWORDS);
    expect(new Set(IDIOM_STANDARD_EXPRESSIONS).size).toBe(IDIOM_STANDARD_EXPRESSIONS.length);
    for (const phrase of IDIOM_STANDARD_EXPRESSIONS) {
      expect(phrase).toMatch(/^[一-龠々ぁ-ゖァ-ヺー]{4,24}$/u);
      expect(indexed.has(phrase)).toBe(true);
    }
  });

  it.each([
    ['目が泳ぐ', '買った覚えのない菓子の話を出すと、弟の目が泳いだ。'],
    ['口が裂けても言えない', '恩師から預かった秘密を、口が裂けても言えなかった。'],
    ['左うちわで暮らす', '左うちわで暮らすつもりが、店を任されて毎日忙しくなった。'],
    ['同じ穴のむじな', '口では批判していた二人も、結局は同じ穴のむじなだった。'],
    ['雀百まで踊り忘れず', '師匠は八十になっても舞台に立ち、雀百まで踊り忘れずだと笑った。'],
    ['鶏口牛後', '先生は鶏口牛後を引き合いに出し、小さな組織を率いる道も勧めてくれた。'],
    ['啖呵を切る', '口出しは無用だと啖呵を切ったわりに、その日のうちに助けを求めてきた。'],
    ['化けの皮が剥がれる', '帳簿を突き合わせると、見事に化けの皮が剥がれた。'],
  ])('%s を自然な形や活用で使っても訂正を求めない', async (phrase, text) => {
    expect(IDIOM_STANDARD_EXPRESSIONS).toContain(phrase);
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it.each([
    ['腹ごしらえをする', '峠に向かう前に、駅前の店で腹ごしらえをした。'],
    ['心待ちにする', '子どもたちは、春になって遊具が使える日を心待ちにしている。'],
    ['布石を打つ', '品種の保存を始めたのは、翌年の試験栽培に向けて布石を打つためだった。'],
    ['一命を取り留める', '遭難した登山者は救助隊の手当てを受けて一命を取り留めた。'],
    ['折り合いがつかない', '利用時間では折り合いがつかなかったが、曜日はすぐに決まった。'],
    ['総すかんを食う', '話し合いをせず当番表を作り直し、同じ班の仲間から総すかんを食った。'],
    ['風穴を開ける', '地域外からの応募を認め、顔ぶれが固定していた選考に風穴を開けた。'],
    ['一家言を持つ', '祖父は急須の選び方に一家言を持っていて、湯を注ぐ前にもひとしきり語った。'],
    ['第一線を退く', '写真家は第一線を退いたあとも、古いネガの保存に取り組んだ。'],
  ])('追加した連語「%s」の正しい用例を保つ', async (phrase, text) => {
    expect(IDIOM_STANDARD_EXPRESSIONS).toContain(phrase);
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it.each([
    '集会所の改修を目指し、一致団結して資材を集めた。',
    '映写技師を目指して一念発起し、機材の修理から学び始めた。',
    '旅の安全を期して、朝のうちに海を渡ります。',
    '目頭を押さえて涙を拭いた。',
    'コップを洗うため、柄の先に開いた穴に水を通した。',
    '幅の狭い橋で、対岸から来た車に道を譲った。',
    '整備員は袖を少しめくって時計を見た。',
  ])('意味が異なる自然な連語や既存の活用形を保つ「%s」', async text => {
    expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it.each([
    ['子どもたちは遠足を心待待ちにしていた。', '子どもたちは遠足を心待ちにしていた。'],
    ['講師はガラス細工で名人人の域に達した。', '講師はガラス細工で名人の域に達した。'],
    ['短いスピーチに聞き入って、目頭頭を熱くした。', '短いスピーチに聞き入って、目頭を熱くした。'],
  ])('追加見出しを使って表記を直す「%s」', async (text, expected) => {
    const findings = checkIdiomUsage(context(text), await analyzer.analyze(text));
    expect(findings.some(({ range, suggestions }) =>
      suggestions?.some(suggestion =>
        text.slice(0, range.start.character) + suggestion + text.slice(range.end.character) === expected
      )
    )).toBe(true);
    expect(checkIdiomUsage(context(expected), await analyzer.analyze(expected))).toEqual([]);
  });

  it.each([
    ['専門家は安易な牽強付付会を戒めた。', '牽強付会', '牽強付付会'],
    ['互いに批判し合う二人は同じ穴穴のむじなだ。', '同じ穴のむじな', '同じ穴穴のむじな'],
    ['双方の相談に乗る月下氷氷人となった。', '月下氷人', '月下氷氷人'],
  ])('追加した正用形で衍字を直す「%s」', async (text, suggestion, typo) => {
    const finding = checkIdiomUsage(context(text), await analyzer.analyze(text))
      .find(({ suggestions }) => suggestions?.includes(suggestion));
    expect(finding).toBeDefined();
    const start = finding!.range.start.character;
    const end = finding!.range.end.character;
    expect(text.slice(start, end)).toBe(typo);
    const corrected = text.slice(0, start) + suggestion + text.slice(end);
    expect(checkIdiomUsage(context(corrected), await analyzer.analyze(corrected))).toEqual([]);
  });
});
