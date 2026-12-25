/**
 * No Particle Chain Rule
 * 助詞「の」の連続使用を検出する
 * Feature: additional-grammar-rules
 * 要件: 3.1, 3.2, 3.3, 3.4
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  NoParticleChain,
  Sentence
} from '../../../../shared/src/advancedTypes';
import { isNotEmpty } from '../../utils/arrayUtils';

/**
 * 助詞「の」連続使用検出ルール
 */
export class NoParticleChainRule implements AdvancedGrammarRule {
  name = 'no-particle-chain';
  description = '助詞「の」の連続使用を検出します';

  /**
   * 連続判定で「境界」として扱う文字
   * - 括弧内は補足情報であることが多く、本文と同一チェーンにすると誤検知が増えるため
   */
  private static readonly CHAIN_BOUNDARY_PATTERN = /[（）()「」『』【】〈〉《》、，,；;。！？!?\s]/u;
  private static readonly PHRASE_BOUNDARIES = new Set([
    '助詞', '動詞', '形容詞', '助動詞', '接続詞', '連体詞', '副詞'
  ]);

  /**
   * 「の」同士を同一チェーンとして扱う最大距離（文字オフセット差）
   */
  private static readonly DEFAULT_MAX_GAP = 20;

  /**
   * テキストから助詞「の」の連続を検出
   * @param text テキスト（documentText）
   * @param sentences 文リスト（SentenceParserの結果）
   * @param threshold 閾値
   * @returns 検出された連続使用のリスト
   */
  detectNoChains(text: string, sentences: Sentence[], threshold: number): NoParticleChain[] {
    const results: NoParticleChain[] = [];

    for (const sentence of sentences) {
      if (!sentence.text.trim()) continue;

      let start = 0;
      let last: Token | undefined;
      let count = 0;
      const flush = () => {
        if (last && count >= threshold) results.push(this.createChain(count, start, last.end));
        last = undefined;
        count = 0;
      };

      // 文内の出現順で走査し、並列助詞や「に関する」などの複合助詞をまたがない。
      for (let index = 0; index < sentence.tokens.length; index++) {
        const token = sentence.tokens[index];
        if (token.surface !== 'の' || token.pos !== '助詞' ||
            (token.posDetail1 !== '連体化' && token.posDetail1 !== '*')) {
          // 「その他」は列挙の接続に使われても代名詞として解析される。
          if (last && (NoParticleChainRule.PHRASE_BOUNDARIES.has(token.pos) ||
              token.surface === 'その他' || token.surface === 'の' ||
              (token.posDetail1 === '非自立' && token.surface === 'ため'))) flush();
          continue;
        }
        // 「との」「への」「としての」は前の助詞と一体で修飾する。
        const prev = sentence.tokens[index - 1];
        if (prev?.pos === '助詞' && prev.end === token.start && prev.surface !== 'の') continue;
        if (last && (token.start - last.start > NoParticleChainRule.DEFAULT_MAX_GAP ||
            NoParticleChainRule.CHAIN_BOUNDARY_PATTERN.test(text.slice(last.end, token.start)))) flush();
        if (!last) start = token.start;
        last = token;
        count++;
      }
      flush();
    }

    return results;
  }

  /**
   * チェーン情報を作成
   */
  private createChain(count: number, start: number, end: number): NoParticleChain {
    return {
      tokens: [],
      chainLength: count,
      range: {
        start: { line: 0, character: start },
        end: { line: 0, character: end }
      },
      suggestions: this.generateSuggestions()
    };
  }

  /**
   * 修正提案を生成
   */
  private generateSuggestions(): string[] {
    return [
      '文を分割して「の」の使用回数を減らす',
      '一部を別の表現に置き換える（例：「における」「に関する」）',
      '主語を明確にして文を書き換える'
    ];
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const threshold = context.config.noParticleChainThreshold || 3;

    const sentences =
      isNotEmpty(context.sentences)
        ? context.sentences
        : [new Sentence({ text: context.documentText, tokens, start: 0, end: context.documentText.length })];

    const chains = this.detectNoChains(context.documentText, sentences, threshold);

    for (const chain of chains) {
      diagnostics.push(new AdvancedDiagnostic({
        range: chain.range,
        message: `助詞「の」が${chain.chainLength}回連続しています（閾値: ${threshold}回）。文の書き換えを検討してください。`,
        code: 'no-particle-chain',
        ruleName: this.name,
        suggestions: chain.suggestions
      }));
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableNoParticleChain;
  }
}
