/**
 * Ambiguous Term Rule Test
 * 曖昧語検出ルールのテスト
 */

import { AmbiguousTermRule } from './ambiguousTermRule';
import { DiagnosticSeverity } from '../../../../shared/src/types';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';

describe('AmbiguousTermRule', () => {
  let rule: AmbiguousTermRule;

  beforeEach(() => {
    rule = new AmbiguousTermRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  it('should detect ambiguous time expression', () => {
    const text = '早めに提出してください。';
    const diagnostics = rule.check([], createContext(text));

    expect(diagnostics.length).toBeGreaterThan(0);
    expect(diagnostics[0].code).toBe('ambiguous-term');
    expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Hint);
  });

  it('should detect ambiguous quantity expression', () => {
    const text = '少人数で実施します。';
    const diagnostics = rule.check([], createContext(text));

    expect(diagnostics.length).toBeGreaterThan(0);
  });

  it.each([
    '現在二千世帯が、およそ、仮設住宅に入っています。',
    '市内の２０名の方は、だいたい、徒歩で来ました。',
    'およそ30万円です。',
    'おおよそ２．５億円を見込む。',
    'だいたい1週間で届きます。',
    'およそ三週間で完了する。',
    'だいたい ５件です。'
  ])('%s のように数値がある概数表現は指摘しない', text => {
    expect(rule.check([], createContext(text))).toHaveLength(0);
  });

  it('制度名の中の頻度と文中の指示を区別する', () => {
    const text = '随時受付型相談事業では随時連絡を受ける。';
    const found = rule.check([], createContext(text));
    expect(found.map(d => d.range.start.character)).toEqual([text.lastIndexOf('随時')]);
  });

  it('数値のない概数表現だけを指摘し、明示を求める', () => {
    const text = 'だいたい1週間で届きます。送料はおおよそ同じ金額です。';
    const start = text.indexOf('おおよそ');
    const diagnostics = rule.check([], createContext(text));

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: 'ambiguous-term',
      suggestions: ['範囲や日数を数値で示す'],
      range: {
        start: { line: 0, character: start },
        end: { line: 0, character: start + 'おおよそ'.length }
      }
    });
  });

  it('「一部」のような数量を表さない語は具体的な数値と区別する', () => {
    expect(rule.check([], createContext('対象はおよそ一部の機器です。'))).toHaveLength(1);
  });

  it('should not flag when no ambiguous terms exist', () => {
    const text = '申請期限は令和8年1月10日です。';
    const diagnostics = rule.check([], createContext(text));

    expect(diagnostics).toHaveLength(0);
  });
});
