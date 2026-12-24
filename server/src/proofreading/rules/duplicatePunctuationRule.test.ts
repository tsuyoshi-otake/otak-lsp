import { DiagnosticSeverity } from '../../../../shared/src/types';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkDuplicatePunctuation } from './duplicatePunctuationRule';

function check(text: string) {
  const bracketDetector = new BracketRangeDetector();
  const lines = computeLineStarts(text);
  return checkDuplicatePunctuation({
    text, bracketDetector, checkInBrackets: true, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: offset => offsetToLineAndCharacter(lines, offset),
  });
}

describe('句読点の重複の診断レベル', () => {
  it('終止表現直後の句点重複は、余分な句点だけをエラーにする', () => {
    const text = '😀受付を終了しました。。\r\n次は明日です。';
    const character = text.indexOf('。。') + 1;
    expect(check(text)).toMatchObject([{
      code: 'duplicate-punctuation',
      severity: DiagnosticSeverity.Error,
      range: { start: { line: 0, character }, end: { line: 0, character: character + 1 } },
      suggestions: ['削除する'],
    }]);
  });

  it.each<[string, DiagnosticSeverity]>([
    ['資料をご覧ください。。', DiagnosticSeverity.Error],
    ['ここは、、以前は駅でした。', DiagnosticSeverity.Warning],
    ['いよいよ開幕。。', DiagnosticSeverity.Warning],
    ['「本当です。。」とつぶやく。', DiagnosticSeverity.Information],
    ['「そうです。。でも」と口ごもる。', DiagnosticSeverity.Information],
    ['はい、、、続けてください。', DiagnosticSeverity.Information],
    ['確かめます　。', DiagnosticSeverity.Information],
  ])('文脈ごとに重複や空白の確度を分ける %s', (text, severity) => {
    expect(check(text)).toMatchObject([{ code: 'duplicate-punctuation', severity }]);
  });

  it('記号単体の引用や句点3連続は診断しない', () => {
    expect(check('記号「。。」の例です。。。')).toEqual([]);
  });
});
