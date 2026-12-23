/**
 * Punctuation Style Mix Rule Tests
 * Feature: evals-ng-pattern-expansion
 * Task: 3.1 - TDD tests for PunctuationStyleMixRule
 */

import { Token } from '../../../../shared/src/types';
import {
  RuleContext,
  DEFAULT_ADVANCED_RULES_CONFIG,
  AdvancedRulesConfig
} from '../../../../shared/src/advancedTypes';
import { PunctuationStyleMixRule } from './punctuationStyleMixRule';

describe('PunctuationStyleMixRule', () => {
  let rule: PunctuationStyleMixRule;
  let context: RuleContext;
  const emptyTokens: Token[] = [];

  beforeEach(() => {
    rule = new PunctuationStyleMixRule();
    context = {
      documentText: '',
      sentences: [],
      config: {
        ...DEFAULT_ADVANCED_RULES_CONFIG,
        enablePunctuationStyleMix: true
      } as AdvancedRulesConfig
    };
  });

  describe('basic detection', () => {
    it('和文中の半角コンマにだけ和文の読点を提案する', () => {
      context.documentText = '😀作業は、採寸,裁断、縫製の順に行う。';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        suggestions: ['、'],
        range: { start: { character: context.documentText.indexOf(',') }, end: { character: context.documentText.indexOf(',') + 1 } }
      });
      context.documentText = '価格は1,000円です。標題は Apples, Pears です。';
      expect(rule.check(emptyTokens, context)).toEqual([]);
    });

    it.each([
      'A．利用には、申請書が必要です。',
      '　Ｑ２．窓口は開いていますか。\r\nＡ２．午前中は、開いています。',
      '濃度は0.75％、上限は1．25％です。',
      '利用者は1，500人、会場は二つです。',
      '原点から（−2．5，4，7）の位置に、目印を置きます。',
      '記録欄に(北端,南端)と(出発,到着)を入力します。'
    ])('文の区切りとして使わない記号を混在に数えない %s', text => {
      context.documentText = text;
      expect(rule.check(emptyTokens, context)).toEqual([]);
    });

    it('ラベルや数値があっても、本文の欧文句読点を元の位置で診断する', () => {
      context.documentText = '😀資料です。\r\nＡ２．値は（−2.5，4）です。係数は８．７です。しかし，次回は未定です。';
      const expectedStart = context.documentText.lastIndexOf('，');
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'punctuation-style-mix',
        range: { start: { character: expectedStart }, end: { character: expectedStart + 1 } }
      });
    });

    it('括弧内の文章に使われた句読点は混在を検査する', () => {
      context.documentText = '予備があります。（北端，南端のどちらでも使えます。）';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].range.start.character).toBe(context.documentText.indexOf('，'));
    });

    it('should detect mix of Japanese and Western punctuation (comma)', () => {
      context.documentText = 'これは例文です。しかし，これは混在している。';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(1);
      expect(diagnostics[0].code).toBe('punctuation-style-mix');
    });

    it('should detect mix of Japanese and Western punctuation (period)', () => {
      context.documentText = '明日は晴れです．でも、風は強い。';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(1);
    });

    it('should not detect mix when only Japanese punctuation is used', () => {
      context.documentText = 'これは例文です。しかし、これは統一されている。';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(0);
    });

    it('should not detect mix when only Western punctuation is used', () => {
      context.documentText = 'これは例文です．しかし，これは統一されている．';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(0);
    });
  });

  describe('symmetry property', () => {
    it('should detect mix with Japanese first, then Western', () => {
      context.documentText = '日本語、文章，混在';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(2);
    });

    it('should detect mix with Western first, then Japanese', () => {
      context.documentText = '文章，混在、日本語';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(2);
    });
  });

  describe('edge cases', () => {
    it('should handle empty text', () => {
      context.documentText = '';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without punctuation', () => {
      context.documentText = 'これは句読点がない文です';
      const diagnostics = rule.check(emptyTokens, context);
      expect(diagnostics.length).toBe(0);
    });
  });

  describe('configuration', () => {
    it('should be disabled when config is false', () => {
      const config = {
        ...DEFAULT_ADVANCED_RULES_CONFIG,
        enablePunctuationStyleMix: false
      } as AdvancedRulesConfig;
      expect(rule.isEnabled(config)).toBe(false);
    });

    it('should be enabled when config is true', () => {
      const config = {
        ...DEFAULT_ADVANCED_RULES_CONFIG,
        enablePunctuationStyleMix: true
      } as AdvancedRulesConfig;
      expect(rule.isEnabled(config)).toBe(true);
    });
  });
});
