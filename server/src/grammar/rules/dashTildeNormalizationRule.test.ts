/**
 * Dash Tilde Normalization Rule Test
 * ダッシュチルダ正規化器のテスト
 * Feature: remaining-grammar-rules
 * Task: 23.1 - 23.4
 */

import { DashTildeNormalizationRule } from './dashTildeNormalizationRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';

describe('DashTildeNormalizationRule', () => {
  let rule: DashTildeNormalizationRule;

  beforeEach(() => {
    rule = new DashTildeNormalizationRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('dash-tilde-normalization');
      expect(rule.description).toContain('ダッシュ');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of symbol inconsistency', () => {
    // **Property 61: Symbol inconsistency detection**
    // Test: Task 23.2

    it('should detect hyphen in range expression', () => {
      const text = '受付時間 9:00-18:00';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect en-dash in range expression', () => {
      const text = 'ページ 10-15 を参照';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect mixed symbols in same document', () => {
      const text = '9:00-18:00と10〜15';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Consistent symbol non-detection', () => {
    // **Property 62: Consistent symbol non-detection**
    // Test: Task 23.3

    it('should not flag consistent tilde usage', () => {
      const text = '9:00〜18:00と10〜15';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });

    it('should not flag single range expression', () => {
      const text = '9:00〜18:00に営業';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });
  });

  describe('Unification suggestions', () => {
    // **Property 63: Symbol mix unification suggestion**
    // Test: Task 23.4

    it('should suggest unified symbol', () => {
      const text = '9:00-18:00';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.suggestions && d.suggestions.length > 0)).toBe(true);
    });
  });

  describe('Various range patterns', () => {
    it.each([
      '通達の８-３に規定する場合を除く。', '別紙 12-4の記載を参照する。',
      '7-3の定めに従い、同項を読み替える。', '規則12-35第２条に掲げるもの。',
      '資料Aの項目1-4-9及び図3-7を示す。',
    ])('番号の区切りに使うハイフンを保つ %s', text => {
      expect(rule.findRangeExpressions(text)).toEqual([]);
    });

    it('番号と通常の数値範囲を区別する', () => {
      const text = '📚図3-2から図3-4の補足は第4-6章、資料10-15ページに掲載。';
      expect(rule.findRangeExpressions(text).map(r => r.text)).toEqual(['4-6', '10-15']);
    });

    it.each(['8,200～12,300', '３，１００．２～５，９００', '45.2～87.3'])('桁区切りと小数部を保持する %s', value => {
      const text = '😀' + value + '件';
      expect(rule.findRangeExpressions(text)).toEqual([
        { text: value, index: 2, symbol: '～', symbolIndex: text.indexOf('～') }
      ]);
    });
    it('should detect time range with hyphen', () => {
      const text = '10:00-12:00';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect number range with hyphen', () => {
      const text = '1-10の範囲';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect page range with en-dash', () => {
      const text = 'pp.10-20';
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

    it('should handle text without range expressions', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle proper tilde usage', () => {
      const text = '1〜10の範囲';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });
  });
});
