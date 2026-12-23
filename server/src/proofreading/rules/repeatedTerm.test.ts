import * as fc from 'fast-check';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkRepeatedTerms } from './repeatedTerm';

function check(text: string) {
  const bracketDetector = new BracketRangeDetector();
  return checkRepeatedTerms({
    text, bracketDetector, bracketRanges: bracketDetector.detect(text), checkInBrackets: false,
    offsetToPosition: character => ({ line: 0, character })
  });
}

describe('同じ文書にある語を手掛かりにした校正', () => {
  it('造語の内側の脱落・転置・二度打ちに対して、該当語だけを復元する', () => {
    const letters = fc.uniqueArray(fc.constantFrom(...'アイウエオカキクケコサシスセソタチツテトナニヌネノ'), {
      minLength: 5, maxLength: 18
    });
    fc.assert(fc.property(letters, fc.nat(), (chars, index) => {
      const word = chars.join('');
      const i = 1 + index % (word.length - 3);
      const head = word.slice(0, i);
      const tail = word.slice(i + 1);
      for (const variant of [head + tail, head + word[i].repeat(2) + tail,
        head + tail[0] + word[i] + tail.slice(1)]) {
        const prefix = '😀' + word + 'を選び、' + word + 'を加えた。';
        const result = check(prefix + variant + 'を使う。');
        expect(result).toMatchObject([{
          range: { start: { character: prefix.length }, end: { character: prefix.length + variant.length } },
          suggestions: [word]
        }]);
        expect(check(word + 'と' + variant)).toEqual([]);
      }
    }), { numRuns: 50, seed: 9048 });
  });

  it.each([
    'アカサタナをアカサタナと、アカマタナをアカマタナと、アカタナ。',
    'ウミネコ属のウミネコ属。ウミネコ。',
    '情報量管理室と情報量管理室。情報管理室。',
    'カタログセットと「カタログセット」。カタロセット。',
    'カタログセットとカタログセット。カタロセットとカタロセット。'
  ])('複数候補、異なる概念、反復不足では提案しない %s', text => {
    expect(check(text)).toEqual([]);
  });
});
