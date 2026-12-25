import * as fc from 'fast-check';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkCompoundSpelling } from './compoundSpelling';

const analyzer = new MeCabAnalyzer();
async function suggestions(text: string) {
  const bracketDetector = new BracketRangeDetector();
  return checkCompoundSpelling({
    text, checkInBrackets: false, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: character => ({ line: 0, character }),
  }, await analyzer.analyze(text)).map(d =>
    text.slice(0, d.range.start.character) + d.suggestions![0] + text.slice(d.range.end.character));
}

describe('複合語の漢字の取り違えと二度打ち', () => {
  it.each([
    ['😀オルシアの電力変感装置を動かす。', '😀オルシアの電力変換装置を動かす。'],
    ['耐風試険の記録が届く。', '耐風試験の記録が届く。'],
    ['展示台の幅を計測し解像度度を変更する。', '展示台の幅を計測し解像度を変更する。'],
    ['気象観測所の復厩を急ぐ。', '気象観測所の復旧を急ぐ。'],
  ])('%s', async (source, target) => {
    expect(await suggestions(source)).toEqual([target]);
  });
  it.each(['高知県の市町村名を検索する。', '定期受診のため人力で移動する。', '各自の希望を聞いて開場する。',
    '「復厩」の文字を確認した。', '真夏に堂々と発進した。', '桜島駅を訪ねた翌日日程を決定する。',
    '出発日は三月三日である。', '約五千万人の観客が選手を応援した。', '約十万年の間に活発な活動が続いた。',
    '大町町の職員に会う。', '館内にいる委員会会長を呼ぶ。'])('正用を保つ %s', async text => {
    expect(await suggestions(text)).toEqual([]);
  });
  it('任意の製品番号の直後でも診断範囲が変わらない', async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 10, max: 99999 }), async n => {
      expect(await suggestions(`🛠️装置Z${n}の更心を始める。`)).toEqual([`🛠️装置Z${n}の更新を始める。`]);
    }), { numRuns: 12 });
  });
});
