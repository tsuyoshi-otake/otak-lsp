/**
 * No Particle Chain Ruleのユニットテスト
 * Feature: additional-grammar-rules
 * 要件: 3.1, 3.3, 3.4
 */

import { NoParticleChainRule } from './noParticleChainRule';
import { Token } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { SentenceParser } from '../sentenceParser';
import { MeCabAnalyzer } from '../../mecab/analyzer';

describe('NoParticleChainRule', () => {
  let rule: NoParticleChainRule;

  beforeEach(() => {
    rule = new NoParticleChainRule();
  });

  describe('実解析での名詞句の区切り', () => {
    const analyzer = new MeCabAnalyzer();
    const check = async (text: string) => {
      const tokens = await analyzer.analyze(text);
      return rule.check(tokens, createContext(text, tokens));
    };

    it.each([
      'トロエンの宇宙港における貨物の積載の基準を定めた。',
      '灯台の整備に関する島の委員会の会則を改めた。',
      'ルフカの技師や工房の匠の図案を見た。',
      '彗星の軌道の測定と衛星の組成の調査を行う。',
      '鉱石の鑑定その他宝石の価値の調査を依頼する。',
      '鉱脈の分布の把握による資源の管理を進める。',
      '降雨のため舗道の一部の舗装を延期した。',
      '隣国との国境の橋の工事が始まった。',
      '工房の窓の錠「月の雫」を撮った。'
    ])('異なる修飾や並列をまたいで「の」を数えない %s', async text => {
      expect(await check(text)).toEqual([]);
    });

    it('並列の両側に残る本物の連続は、それぞれの範囲だけを指摘する', async () => {
      const text = 'アズリオの工房の窓の錠とルフェノの館の外壁の模様を写した。';
      const diagnostics = await check(text);
      expect(diagnostics.map(({ range }) => text.slice(range.start.character, range.end.character)))
        .toEqual(['の工房の窓の', 'の館の外壁の']);
      for (const diagnostic of diagnostics) expect(diagnostic.message).toContain('3回連続');
    });
  });

  /**
   * ヘルパー関数: トークンを作成
   */
  const createToken = (
    surface: string,
    pos: string,
    start: number
  ): Token => {
    return new Token({
      surface,
      pos,
      posDetail1: '*',
      posDetail2: '*',
      posDetail3: '*',
      conjugation: '*',
      conjugationForm: '*',
      baseForm: surface,
      reading: surface,
      pronunciation: surface,
      start,
      end: start + surface.length
    });
  };

  const createTokens = (text: string): Token[] => {
    const tokens: Token[] = [];
    let segmentStart = 0;

    for (let i = 0; i < text.length; i++) {
      if (text[i] !== 'の') continue;

      if (segmentStart < i) {
        const segment = text.substring(segmentStart, i);
        if (segment.trim().length > 0) {
          tokens.push(createToken(segment, '名詞', segmentStart));
        }
      }

      tokens.push(createToken('の', '助詞', i));
      segmentStart = i + 1;
    }

    if (segmentStart < text.length) {
      const segment = text.substring(segmentStart);
      if (segment.trim().length > 0) {
        tokens.push(createToken(segment, '名詞', segmentStart));
      }
    }

    return tokens;
  };

  const createContext = (text: string, tokens: Token[], threshold?: number): RuleContext => ({
    documentText: text,
    sentences: SentenceParser.parseSentences(text, tokens),
    config: {
      ...DEFAULT_ADVANCED_RULES_CONFIG,
      noParticleChainThreshold: threshold ?? 3
    }
  });

  describe('check', () => {
    it('should detect 3 consecutive "no" particles (要件 3.1)', () => {
      const text = '東京の会社の部長の息子';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('no-particle-chain');
      expect(diagnostics[0].message).toContain('の');
    });

    it('should detect 4 consecutive "no" particles', () => {
      const text = '東京の会社の部長の息子の友達';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('no-particle-chain');
    });

    it('should not detect 2 "no" particles (要件 3.3)', () => {
      const text = '彼の家の庭';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should include chain count in message (要件 3.4)', () => {
      const text = '東京の会社の部長の息子';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].message).toMatch(/\d+回/);
    });

    it('should respect threshold setting', () => {
      const text = '東京の会社の部長の息子の友達'; // 4回
      const tokens = createTokens(text);

      // 閾値5で検出されない
      const context5 = createContext(text, tokens, 5);
      const diagnostics5 = rule.check(tokens, context5);
      expect(diagnostics5).toHaveLength(0);

      // 閾値3で検出される
      const context3 = createContext(text, tokens, 3);
      const diagnostics3 = rule.check(tokens, context3);
      expect(diagnostics3.length).toBeGreaterThan(0);
    });

    it('should provide suggestions for rewriting', () => {
      const text = '東京の会社の部長の息子';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].suggestions.length).toBeGreaterThan(0);
    });

    it('should not detect text without "no" particle', () => {
      const text = 'これはテストです';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should not count "no" across parentheses boundary', () => {
      const text = '箇条書きの前置き文（次の行が箇条書きの場合）も警告対象です。';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics).toHaveLength(0);
    });
  });

  describe('isEnabled', () => {
    it('should return true when enabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableNoParticleChain: true };
      expect(rule.isEnabled(config)).toBe(true);
    });

    it('should return false when disabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableNoParticleChain: false };
      expect(rule.isEnabled(config)).toBe(false);
    });
  });

  describe('multiple chains', () => {
    it('should detect multiple chains in same text', () => {
      const text = '東京の会社の部長の息子。大阪の支店の課長の娘。';
      const tokens = createTokens(text);
      const context = createContext(text, tokens);
      const diagnostics = rule.check(tokens, context);

      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });
  });
});
