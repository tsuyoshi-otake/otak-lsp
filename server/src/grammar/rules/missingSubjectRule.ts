/**
 * MissingSubjectRule
 * 主語の欠如を検出する
 * Feature: remaining-grammar-rules
 * 要件: 2.1, 2.2, 2.3
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  Sentence
} from '../../../../shared/src/advancedTypes';

// 発話者が明らかなあいさつ・応答・名乗り。文全体が該当するときだけ除外する。
const FIXED_EXPRESSIONS = [
  /^(?:いつも|平素より)?お世話になって(?:おります|います)。$/,
  /^(?:お疲れ(?:さま|様)です|お待たせしました|お手数をおかけします|以上です)。$/,
  /^(?:承知|了解|失礼)(?:いた)?しました。$/,
  /^(?:ご(?:協力|確認|理解|検討)のほど[、，]?)?(?:どうぞ|何卒)?よろしくお願い(?:いた|致)?します。$/,
  /^[\p{L}・]{1,12}と申します。$/u
];

/**
 * 主語欠如検出ルール
 */
export class MissingSubjectRule implements AdvancedGrammarRule {
  name = 'missing-subject';
  description = '主語が欠如している文を検出します';

  /**
   * 主語欠如の可能性があるか判定
   */
  private shouldReport(sentence: Sentence): boolean {
    const trimmed = sentence.text.trim();
    if (!trimmed) {
      return false;
    }

    // Markdownのコードフェンス行は対象外
    if (/^(\s*(?:>\s*)*)(`{3,}|~{3,})(.*)$/.test(trimmed)) {
      return false;
    }

    // 短い文で主語指標（は、が）がない場合
    if (trimmed.length >= 25) {
      return false;
    }
    if (trimmed.includes('は') || trimmed.includes('が')) {
      return false;
    }
    // 「犬も猫も好きです」「写真もあります」。副詞の「とても」は含めない。
    if (sentence.tokens.some((token, i) => token.surface === 'も' && token.pos === '助詞' &&
        sentence.tokens[i - 1]?.pos === '名詞' && sentence.tokens[i - 1].end === token.start)) {
      return false;
    }

    if (FIXED_EXPRESSIONS.some(expression => expression.test(trimmed))) {
      return false;
    }

    return (
      trimmed.endsWith('ました。') ||
      trimmed.endsWith('ます。') ||
      trimmed.endsWith('です。') ||
      trimmed.endsWith('かったです。')
    );
  }

  private computeTrimmedOffsets(sentence: Sentence): { startOffset: number; endOffset: number } | null {
    const raw = sentence.text;
    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }

    const startInSentence = raw.indexOf(trimmed);
    if (startInSentence < 0) {
      return null;
    }

    const startOffset = sentence.start + startInSentence;
    const endOffset = startOffset + trimmed.length;
    if (endOffset <= startOffset) {
      return null;
    }

    return { startOffset, endOffset };
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(_tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];

    for (const sentence of context.sentences) {
      if (!this.shouldReport(sentence)) {
        continue;
      }

      const offsets = this.computeTrimmedOffsets(sentence);
      if (!offsets) {
        continue;
      }

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: offsets.startOffset },
          end: { line: 0, character: offsets.endOffset }
        },
        message: '主語が明示されていない可能性があります。主語を明示することを検討してください',
        code: 'missing-subject',
        ruleName: this.name,
        suggestions: ['「私は」「彼は」などの主語を追加']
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
    return config.enableMissingSubject;
  }
}
