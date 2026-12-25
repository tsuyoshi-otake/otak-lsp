/**
 * Bracket Quote Mismatch Rule Test
 * 括弧引用符不一致検出器のテスト
 * Feature: remaining-grammar-rules
 * Task: 21.1 - 21.4
 */

import { BracketQuoteMismatchRule } from './bracketQuoteMismatchRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';

describe('BracketQuoteMismatchRule', () => {
  let rule: BracketQuoteMismatchRule;

  beforeEach(() => {
    rule = new BracketQuoteMismatchRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('bracket-quote-mismatch');
      expect(rule.description).toContain('括弧');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of bracket mismatch', () => {
    // **Property 55: Bracket/quote mismatch detection**
    // Test: Task 21.2

    it('should detect unclosed Japanese quote', () => {
      const text = '彼は「すぐ戻ると言った。';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect unclosed parenthesis', () => {
      const text = '（重要なお知らせです。';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect unopened closing bracket', () => {
      const text = '重要なお知らせです）';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Proper bracket matching non-detection', () => {
    // **Property 56: Proper bracket/quote matching non-detection**
    // Test: Task 21.3

    it('should not flag properly matched Japanese quotes', () => {
      const text = '彼は「すぐ戻る」と言った。';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });

    it('should not flag properly matched parentheses', () => {
      const text = '（重要なお知らせです）';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });

    it('should not flag properly nested brackets', () => {
      const text = '（「テスト」を実行）';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });
  });

  describe('Mismatch correction suggestions', () => {
    // **Property 57: Bracket/quote mismatch suggestion**
    // Test: Task 21.4

    it('should suggest closing bracket', () => {
      const text = '「テスト';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.suggestions && d.suggestions.length > 0)).toBe(true);
    });

    it.each([
      ['😀面接室（別館の奥〕へ進む。', '〕', '）'],
      ['操作画面で【字幕を表示する］を選ぶ。', '］', '】'],
      ['彼は『船出」と題した。', '」', '』'],
      ['表示を「低速』から「高速」に変更します。', '』', '」'],
      ['機材（予備を含む。は別館で保管します。', '。', '。）'],
      ['日付(以下「開始日」という。)は「初日』から「基準日」に直す。', '』', '」'],
      ['点検報告（確認欄【済）】は保存する。', '）】', '】）'],
      ['案内を『赤』から『黄緑に変更します。', 'に', '』に'],
      ['😀「白い庭（別名雪原」に集合します。', '」', '）」'],
    ])('「%s」の不一致を一つの候補にまとめる', (text, target, replacement) => {
      const found = rule.check([], createContext(text));
      expect(found).toHaveLength(1);
      const [{ range, suggestions }] = found;
      expect(text.slice(range.start.character, range.end.character)).toBe(target);
      expect(suggestions).toEqual([replacement]);
      const fixed = text.slice(0, range.start.character) + replacement + text.slice(range.end.character);
      expect(rule.check([], createContext(fixed))).toEqual([]);
    });

    it('単独の発言や改行をまたぐ注釈の終端は推測しない', () => {
      for (const text of ['彼は「方針を早めに変更するそうだ。', '「白い庭（別名\n雪原」を紹介する。']) {
        expect(rule.check([], createContext(text))[0].suggestions?.[0]).toContain('追加する');
      }
    });

    it('対応する閉じ括弧が後続する場合、途中の余分な括弧を置換しない', () => {
      const issues = rule.validateBrackets('「本文］の続き」');
      expect(issues).toMatchObject([{ type: 'unopened', bracket: '］' }]);
    });

    it('同じ文に成立済みの括弧対があるとき余分な閉じ括弧だけを指す', () => {
      const text = '〈春の部〉には二つの演目があります〉。';
      const found = rule.check([], createContext(text));
      expect(found).toMatchObject([{
        range: { start: { character: text.lastIndexOf('〉') }, end: { character: text.lastIndexOf('〉') + 1 } },
        suggestions: ['不要な括弧を削除する']
      }]);
    });
  });

  describe('Various bracket types', () => {
    it('should detect unclosed square brackets', () => {
      const text = '【重要';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect unclosed double quotes', () => {
      const text = '『テスト';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should handle ASCII brackets', () => {
      const text = '(test';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty text', () => {
      const context = createContext('');
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without brackets', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle multiple properly matched brackets', () => {
      const text = '「A」「B」「C」';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });
  });
});
