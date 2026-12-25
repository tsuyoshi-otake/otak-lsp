/**
 * Bracket Quote Mismatch Rule
 * 括弧引用符不一致検出器
 * Feature: remaining-grammar-rules
 * Task: 21. 括弧引用符不一致検出器の実装
 * 要件: 19.1, 19.2, 19.3
 */

import { Token } from '../../../../shared/src/types';
import { maskSharedClosingBrackets } from './legislativeQuotes';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

/**
 * 括弧ペアの定義
 *
 * 注意: ASCII の <>, "", '' は技術文書（Markdown）で以下の用途で頻繁に使用されるため除外：
 * - <> : 矢印記号 (->/<-/=>)、HTMLタグ、型パラメータ、比較演算子
 * - "" : 文字列リテラル、JSONキー/値、UIラベル引用
 * - '' : 文字列リテラル、属性値
 *
 * 日本語文書の括弧不一致検出に特化し、誤検知を削減する。
 */
const BRACKET_PAIRS: Map<string, string> = new Map([
  // 日本語括弧（主要な検出対象）
  ['「', '」'],
  ['『', '』'],
  ['（', '）'],
  ['【', '】'],
  ['〈', '〉'],
  ['《', '》'],
  ['〔', '〕'],
  // 全角ASCII括弧
  ['｛', '｝'],
  ['［', '］'],
  // ASCII括弧（丸・角・波のみ、山括弧<>は矢印誤検知のため除外）
  ['(', ')'],
  ['[', ']'],
  ['{', '}'],
  // 注: ASCII引用符 "", '' は除外（コード/JSON/UIラベルで多用されるため）
]);

/**
 * 閉じ括弧から開き括弧を取得するマップ
 */
const CLOSING_TO_OPENING: Map<string, string> = new Map();
for (const [open, close] of BRACKET_PAIRS) {
  CLOSING_TO_OPENING.set(close, open);
}

interface BracketIssue {
  type: 'unclosed' | 'unopened' | 'mismatched' | 'crossed' | 'extra';
  bracket: string;
  index: number;
  expectedBracket: string;
  outerClose?: number;
}

/**
 * 括弧引用符不一致検出器
 */
export class BracketQuoteMismatchRule implements AdvancedGrammarRule {
  name = 'bracket-quote-mismatch';
  description = '括弧・引用符の不一致を検出し、正しい対応を提案します';

  /**
   * 括弧の対応を検証
   */
  validateBrackets(source: string): BracketIssue[] {
    const text = maskSharedClosingBrackets(source);
    const issues: BracketIssue[] = [];
    // 後続の成立した括弧対の閉じ記号を、現在の引用の終端として数えない。
    // 種類別に右から対応を取る。入れ子・交差の診断は下のスタックで行う。
    const pairs = new Set<number>();
    const available = new Map<string, number>();
    for (let i = text.length - 1; i >= 0; i--) {
      const char = text[i];
      if (CLOSING_TO_OPENING.has(char)) available.set(char, (available.get(char) ?? 0) + 1);
      const close = BRACKET_PAIRS.get(char);
      if (close && (available.get(close) ?? 0) > 0) {
        pairs.add(i);
        available.set(close, available.get(close)! - 1);
      }
    }

    // スタック：開き括弧の情報
    const stack: Array<{ bracket: string; index: number }> = [];
    const openCounts = new Map<string, number>();
    const closedInSentence = new Set<string>();
    const pop = () => {
      const entry = stack.pop()!;
      openCounts.set(entry.bracket, openCounts.get(entry.bracket)! - 1);
      return entry;
    };

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (stack.length === 0 && /[。！？\r\n]/u.test(char)) closedInSentence.clear();

      // 開き括弧の処理
      if (BRACKET_PAIRS.has(char)) {
        stack.push({ bracket: char, index: i });
        openCounts.set(char, (openCounts.get(char) ?? 0) + 1);
        continue;
      }

      // 閉じ括弧の処理
      const expectedOpen = CLOSING_TO_OPENING.get(char);
      if (expectedOpen !== undefined) {
        if (stack.length === 0) {
          // スタックが空なのに閉じ括弧が出現
          issues.push({
            type: closedInSentence.has(char) ? 'extra' : 'unopened',
            bracket: char,
            index: i,
            expectedBracket: expectedOpen
          });
          continue;
        }

        const lastOpen = stack[stack.length - 1];

        // 対応する開き括弧かチェック
        if (lastOpen.bracket === expectedOpen) {
          // 正しいペア
          pop();
          closedInSentence.add(char);
        } else {
          const expectedClose = BRACKET_PAIRS.get(lastOpen.bracket)!;
          if (stack[stack.length - 2]?.bracket === expectedOpen && text[i + 1] === expectedClose) {
            issues.push({ type: 'crossed', bracket: char + expectedClose, index: i, expectedBracket: expectedClose + char });
            pop();
            pop();
            i++;
          } else if ((openCounts.get(expectedOpen) ?? 0) > 0) {
            while (stack[stack.length - 1].bracket !== expectedOpen) {
              const unclosed = pop();
              issues.push({
                type: 'unclosed', bracket: unclosed.bracket, index: unclosed.index,
                expectedBracket: BRACKET_PAIRS.get(unclosed.bracket)!, outerClose: i,
              });
            }
            pop();
          } else if (!pairs.has(lastOpen.index)) {
            issues.push({ type: 'mismatched', bracket: char, index: i, expectedBracket: expectedClose });
            pop();
          } else {
            issues.push({ type: 'unopened', bracket: char, index: i, expectedBracket: expectedOpen });
          }
        }
      }
    }

    // スタックに残っている開き括弧は未閉じ
    while (stack.length > 0) {
      const unclosed = stack.pop()!;
      issues.push({
        type: 'unclosed',
        bracket: unclosed.bracket,
        index: unclosed.index,
        expectedBracket: BRACKET_PAIRS.get(unclosed.bracket)!
      });
    }

    return issues;
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const issues = this.validateBrackets(context.documentText);

    for (const issue of issues) {
      let message: string;
      let suggestion: string;
      let start = issue.index;

      if (issue.type === 'mismatched' || issue.type === 'crossed') {
        message = `開き括弧に合わせて「${issue.bracket}」を「${issue.expectedBracket}」に変更できます。`;
        suggestion = issue.expectedBracket;
      } else if (issue.type === 'extra' ||
          (issue.type === 'unclosed' && context.documentText[issue.index + 1] === issue.bracket)) {
        message = `括弧「${issue.bracket}」に対応する括弧がありません。余分な括弧でないか確認してください。`;
        suggestion = '不要な括弧を削除する';
      } else if (issue.type === 'unclosed') {
        // 例外・定義などの補足文が完結し、直後の助詞で本文に戻る場合に限り、
        // 句点を含めた置換で閉じ位置まで示す。改行や入れ子を越えない。
        const end = /^[^()（）「」『』。！？\r\n]{1,80}。(?:[をがにでのもは]|から|まで)/u
          .exec(context.documentText.slice(issue.index + 1, issue.index + 85));
        message = `開き括弧「${issue.bracket}」に対応する閉じ括弧「${issue.expectedBracket}」がありません。`;
        suggestion = `対応する「${issue.expectedBracket}」を追加する`;
        if (end && /[（(]/u.test(issue.bracket) && /(?:除く|含む|いう|とする|限る|同じ)。/u.test(end[0])) {
          start += 1 + end[0].indexOf('。');
          suggestion = '。' + issue.expectedBracket;
        } else if (issue.outerClose !== undefined && /[（(]/u.test(issue.bracket) &&
            /^[^（）()「」『』【】\s。！？]{1,64}[」』】]$/u.test(context.documentText.slice(start + 1, Math.min(issue.outerClose + 1, start + 67)))) {
          // 引用中の短い補足が閉じられないまま外側の引用を閉じた。
          start = issue.outerClose;
          suggestion = issue.expectedBracket + context.documentText[start];
        } else if (/[「『]/u.test(issue.bracket) && /[」』](?:を|から)$/u.test(context.documentText.slice(Math.max(0, start - 3), start))) {
          // 旧名称を新名称に変更する構文に限り、変更を表す助詞の前を閉じ位置とする。
          const label = /^[^()（）「」『』、。\s！？]{1,40}?(?=に(?:改め|変更|訂正|直|修正|差し替|置き換|変え)|と(?:改め|変更|訂正|修正|す[るれ]))/u
            .exec(context.documentText.slice(start + 1, start + 52));
          if (label) {
            start += 1 + label[0].length;
            suggestion = issue.expectedBracket + context.documentText[start];
          }
        }
      } else {
        message = `閉じ括弧「${issue.bracket}」に対応する開き括弧「${issue.expectedBracket}」がありません。`;
        suggestion = `対応する「${issue.expectedBracket}」を追加するか、不要な「${issue.bracket}」を削除する`;
      }

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: start },
          end: { line: 0, character: start + issue.bracket.length }
        },
        message,
        code: 'bracket-quote-mismatch',
        ruleName: this.name,
        suggestions: [suggestion]
      }));
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableBracketQuoteMismatch;
  }
}
