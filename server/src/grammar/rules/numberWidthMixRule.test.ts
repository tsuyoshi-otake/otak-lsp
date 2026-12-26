/**
 * Number Width Mix Rule Test
 * 全角半角数字混在バリデーターのテスト
 * Feature: remaining-grammar-rules
 * Task: 16.1 - 16.4
 */

import { NumberWidthMixRule } from './numberWidthMixRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';

describe('NumberWidthMixRule', () => {
  let rule: NumberWidthMixRule;

  beforeEach(() => {
    rule = new NumberWidthMixRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('number-width-mix');
      expect(rule.description).toContain('全角');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of number width mix', () => {
    // **Property 40: Fullwidth/halfwidth number mix detection**
    // Test: Task 16.2

    it('should detect fullwidth numbers mixed with halfwidth', () => {
      const text = '２０２５年に25件の案件を受注';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect halfwidth numbers when fullwidth is dominant', () => {
      const text = '２０２５年に25件、３０件、４０件';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect fullwidth numbers when halfwidth is dominant', () => {
      const text = '2025年に25件、３０件、40件';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Unified notation non-detection', () => {
    it.each([
      '施行日は平成25年９月７日とする。',
      '第５条第１項から第31条までを参照する。',
      '管内の４市12町に６つの拠点を置く。',
      '〈1〉地理、〈2〉歴史という２つの講座がある。',
      '2020年3月1日付、下記第２、第５及び第９－１を改める。',
      '通知第４の第１項及び規則１３―４第２項の３、同項第１号ハ(4)を参照。',
      '平成24年の要領第6条により別紙１「申請様式」と別紙２「申請要領」を改正。',
      '🚉県路第３５号・市都発第0620号連名通知を引用する。',
      '４月３日、『街の歴史―2022年の発掘―』を刊行した。',
    ])('日付・引用番号・統計の一貫した組版を保つ %s', text => {
      const context = createContext(text);
      context.config = { ...context.config, proofreadingPreferredNumeral: 'half' };
      expect(rule.check([], context)).toEqual([]);
    });

    it('参照番号と地の文を別々に比較し、同じ階層の不統一だけを元の順で示す', () => {
      const text = '🍵第５条では１２件、第6条では24件を超えるもの。';
      const context = createContext(text);
      context.config = { ...context.config, proofreadingPreferredNumeral: 'half' };
      expect(rule.check([], context).map(d => text.slice(d.range.start.character, d.range.end.character)))
        .toEqual(['５', '１２']);
    });

    it.each([
      '0４月と11月', '１３日と2日', '第１条と第2条', '平成３年から平成4年',
      '別添１と別添2を参照する。', '県総務第２号・県総務第3号通知を引用する。',
      '都市発第２0号・道総発第1122号連名通知を引用する。', '住民は「昨日は５人、今日は6人」と語った。',
    ])('同じ種類の不統一を残す %s', text => {
      expect(rule.check([], createContext(text))).not.toHaveLength(0);
    });

    it('連名通知の発出番号を除外しても本文内の数量の幅を比較する', () => {
      const text = '🦆県路第３５号・市都発第0620号連名通知に従い１２名が12校を巡った。';
      const context = createContext(text);
      context.config = { ...context.config, proofreadingPreferredNumeral: 'half' };
      expect(rule.check([], context).map(d => text.slice(d.range.start.character, d.range.end.character))).toEqual(['１２']);
    });

    // **Property 41: Unified fullwidth/halfwidth non-detection**
    // Test: Task 16.3

    it('should not flag all halfwidth numbers', () => {
      const text = '2025年に25件の案件を受注';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });

    it('should not flag all fullwidth numbers', () => {
      const text = '２０２５年に２５件の案件を受注';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });
  });

  describe('Unification suggestions', () => {
    // **Property 42: Fullwidth/halfwidth mix unification suggestion**
    // Test: Task 16.4

    it('should suggest unified format in diagnostics', () => {
      const text = '２０２５年に25件';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.suggestions && d.suggestions.length > 0)).toBe(true);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty text', () => {
      const context = createContext('');
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without numbers', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle single number', () => {
      const text = '今日は25日です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });
  });
});
