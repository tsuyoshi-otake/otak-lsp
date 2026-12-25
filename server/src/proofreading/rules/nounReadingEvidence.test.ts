import * as fc from 'fast-check';
import { Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkNounReadingEvidence } from './nounReadingEvidence';

const analyzer = new MeCabAnalyzer();
const bracketDetector = new BracketRangeDetector();
function context(text: string, checkInBrackets = false) {
  const lines = computeLineStarts(text);
  return {
    text, checkInBrackets, bracketRanges: bracketDetector.detect(text), bracketDetector,
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(lines, offset),
  };
}

async function diagnose(text: string, checkInBrackets = false) {
  return checkNounReadingEvidence(context(text, checkInBrackets), await analyzer.analyze(text));
}

const frequent = '保険料を計算した。保険料を計算する。';
const rare = '保健料を計算しよう。';

describe('同じ原稿内で助詞と動詞が共通する複合名詞の読み', () => {
  it.each([
    [frequent + rare, '保健', '保険'],
    ['客席数を算出した。客席数を正確に算出する。客積数を算出しよう。', '客積', '客席'],
    ['構成図を描く。構成図をそっと描いた。更生図を描いてみた。', '更生', '構成'],
    ['発想日の記録を確認した。発送日の記録を確認する。発送日の記録を確かに確認した。', '発想', '発送'],
  ])('接尾辞と動詞の活用を変えず候補を示す %s', async (text, fragment, replacement) => {
    const start = text.indexOf(fragment);
    expect(await diagnose(text)).toMatchObject([{
      code: 'homophone', suggestions: [replacement],
      range: { start: { character: start }, end: { character: start + fragment.length } },
    }]);
    expect(await diagnose(text.replace(fragment, replacement))).toEqual([]);
  });

  it.each([
    '保険料を計算した。' + rare, frequent + rare + rare,
    frequent + '保健料を支払う。', frequent + '保健料が計算した。', frequent + '保健費を計算する。',
    frequent + '保健料を\n計算した。', frequent + '保健料を    計算した。',
    '発送日の記録を確認する。'.repeat(2) + '発想日の由来を確認した。',
    '保証料を払った。'.repeat(2) + '保障料を払う。補償料を払う。',
    '録音機の感度を調べた。'.repeat(2) + '録音器の感度を調べた。',
    '移動の制約を調べる。'.repeat(2) + '異動の制約を調べた。',
    '移動を調べる。'.repeat(2) + '異動を調べた。',
    '機器の変換率を測る。'.repeat(2) + '機器の返還率を測る。',
    '電源装置を調べた。'.repeat(2) + '電源装置を調べよう。',
    '保険料を計算する。「保険料を計算した。」' + rare, frequent + '「' + rare + '」',
    frequent + rare + '保健料を調べる。',
    frequent + rare + '\n保健料について。',
  ])('根拠の弱い表記や既存の文法検査で扱う語は保護する %s', async text => {
    expect(await diagnose(text)).toEqual([]);
  });

  it('引用の設定、文書の独立、マスク済みの根拠を区別する', async () => {
    expect(await diagnose(frequent + '「' + rare + '」', true)).toHaveLength(1);
    expect(await diagnose(rare)).toEqual([]);
    const tokens = await analyzer.analyze(frequent + rare);
    expect(checkNounReadingEvidence(context((frequent + rare).replace('計算', '  ')), tokens)).toEqual([]);
    expect(checkNounReadingEvidence(context(frequent + rare), [])).toEqual([]);
  });
});

// 形態素辞書に依存せず、実際の入力と同じ順序で構成語・読み・境界を与える。
function observations(entries: [string, string, string, string?][]) {
  const tokens: Token[] = [];
  let text = '';
  function append(surface: string, reading: string, pos: string, posDetail1: string) {
    const start = text.length;
    text += surface;
    tokens.push(new Token({
      surface, reading, start, end: text.length, pos, posDetail1,
      baseForm: reading === '*' ? '*' : surface, posDetail2: '*', posDetail3: '*',
      conjugation: '*', conjugationForm: '*', pronunciation: reading,
    }));
  }
  for (const [stem, reading, suffix, detail] of entries) {
    append(stem, reading, '名詞', detail ?? '一般');
    append(suffix, suffix === '局' ? 'キョク' : 'ケイ', '名詞', '接尾');
    append('を', 'ヲ', '助詞', '格助詞');
    append('磨く', 'ミガク', '動詞', '自立');
    append('。', '。', '記号', '句点');
  }
  return checkNounReadingEvidence(context(text), tokens);
}

describe('未登録の複合語の読みを使う条件', () => {
  it('読みが欠けた構成語を、同じ文書中で確定した二つの用例から補う', () => {
    const entries: [string, string, string][] = [
      ['光水', 'コウスイ', '計'], ['光水', 'コウスイ', '計'], ['香水', '*', '計'],
    ];
    expect(observations(entries)).toEqual([]);
    entries.push(['香水', 'コウスイ', '局']);
    expect(observations(entries)).toEqual([]);
    entries.push(['香水', 'コウスイ', '局']);
    expect(observations(entries)).toMatchObject([{ suggestions: ['光水'] }]);
    entries.push(['香水', 'カオリミズ', '局']);
    expect(observations(entries)).toEqual([]);
  });

  it('新語の表層形を固定せず、読みの差や固有名詞は保護する', () => {
    fc.assert(fc.property(
      fc.uniqueArray(fc.constantFrom(...'流珠星河光雪木羽霧羽灯空藍風海船砂青'), { minLength: 4, maxLength: 4 }),
      chars => {
        const source = chars[0] + chars[1];
        const other = chars[2] + chars[3];
        const evidence: [string, string, string][] = [[source, 'セイカ', '計'], [source, 'セイカ', '計']];
        expect(observations([...evidence, [other, 'セイカ', '計']])).toMatchObject([{ suggestions: [source] }]);
        expect(observations([...evidence, [other, 'セイガ', '計']])).toEqual([]);
        expect(observations([...evidence, [other, 'セイカ', '計', '固有名詞']])).toEqual([]);
        expect(observations([...evidence, [other, 'セイカ', '系']])).toEqual([]);
      }
    ), { numRuns: 30 });
  });
});
