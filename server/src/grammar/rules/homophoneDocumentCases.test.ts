import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { documentCaseHomophones } from './homophoneDocumentCases';
import { HomophoneRule } from './homophoneRule';

describe('同じ文書内で繰り返す格関係に基づく同音語の確認', () => {
  const rule = new HomophoneRule();
  // 辞書に載っていない語を、分割や読みが明示された入力で再現する。
  function check(text: string, inBrackets = true) {
    const tokens: Token[] = [];
    for (const match of text.matchAll(/試料|装置|製品|発送|発想|構造|構造体|光束|高速|記録|測定|する|し|た|を|の|./gu)) {
      const surface = match[0];
      const verb = surface === 'する' || surface === 'し';
      const reading = ['発送', '発想'].includes(surface) ? 'ハッソウ' :
        ['光束', '高速'].includes(surface) ? 'コウソク' : '*';
      tokens.push(new Token({
        surface, start: match.index!, end: match.index! + surface.length, reading,
        pos: /^[をの]$/u.test(surface) ? '助詞' : verb ? '動詞' : /^[「」。]$/u.test(surface) ? '記号' : '名詞',
        posDetail1: /^(?:発送|発想|測定|記録)$/u.test(surface) ? 'サ変接続' : '一般', posDetail2: '*', posDetail3: '*',
        baseForm: verb ? 'する' : surface,
        pronunciation: '*', conjugation: '*', conjugationForm: '*',
      }));
    }
    return rule.check(tokens, {
      documentText: text, sentences: [],
      config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets: inBrackets },
    });
  }

  it('未登録の同音語を目的語と述語の組で照合し、後続の用例と比較できる', () => {
    const text = '試料を発想した。試料を発送する。試料を発送した。';
    const start = text.indexOf('発想');
    expect(check(text)).toMatchObject([{
      range: { start: { character: start }, end: { character: start + 2 } },
      severity: DiagnosticSeverity.Information, suggestions: ['発送'],
    }]);
    expect(check('試料を発想した。')).toEqual([]);
  });

  it('修飾語・格・述語が同じ場合に限り、サ変名詞の前の語を照合する', () => {
    expect(check('装置の光束を測定した。装置の光束を測定する。装置の高速を測定した。'))
      .toMatchObject([{ suggestions: ['光束'] }]);
    expect(check('装置の光束を測定した。装置の光束を測定する。装置の高速を記録した。')).toEqual([]);
  });

  it.each([
    '試料を発送した。試料を発想した。',
    '試料を発送した。試料を発送する。製品を発想した。',
    '試料を発送した。試料を発送する。試料を発想した。製品を発想した。',
    '試料を発送した。試料を発送する。試料を\n発想した。',
    '「試料を発送した。」試料を発送する。試料を発想した。',
    '「試料を発想した。」試料を発送する。試料を発送した。',
  ])('「%s」では根拠不足や除外範囲の表記を候補にしない', text => {
    expect(check(text, false)).toEqual([]);
  });
});

describe('複合語と副詞を含む用例の照合', () => {
  const analyzer = new MeCabAnalyzer();
  const suggest = async (text: string, excluded = -1) =>
    Array.from(documentCaseHomophones(await analyzer.analyze(text), text, start => start === excluded));

  it.each([
    ['計測機器の変換率を正確に測る。計測機器の変換率を測った。計測機器の返還率を測ろう。', '返還', '変換'],
    ['出荷品を迅速に発想した。出荷品をすぐ発送した。出荷品を発送する。', '発想', '発送'],
  ])('「%s」の孤立した表記だけを提案する', async (text, bad, preferred) => {
    expect(await suggest(text)).toMatchObject([{ token: { surface: bad, start: text.indexOf(bad) }, preferred }]);
    expect(await suggest(text, text.indexOf(preferred))).toEqual([]);
  });

  it.each([
    '通信機器の返還率を測る。',
    '計測機器の返還額を測る。',
    '計測機器の返還率を記録する。',
    '計測機器の返還率を\n測る。',
  ])('「%s」のように格の要素や連続性が違う場合は見送る', async text => {
    expect(await suggest('計測機器の変換率を測る。計測機器の変換率を測った。' + text)).toEqual([]);
  });
});
