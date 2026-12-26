/**
 * Dash Tilde Normalization Rule
 * ダッシュチルダ正規化器
 * Feature: remaining-grammar-rules
 * Task: 23. ダッシュチルダ正規化器の実装
 * 要件: 21.1, 21.2, 21.3
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

/**
 * 範囲を表す記号（正規化対象）
 */
const RANGE_SYMBOLS = [
  '-',    // ハイフンマイナス (U+002D)
  '\u2010', // ハイフン (U+2010)
  '\u2011', // ノンブレーキングハイフン (U+2011)
  '\u2012', // フィギュアダッシュ (U+2012)
  '\u2013', // エンダッシュ (U+2013)
  '\u2014', // エムダッシュ (U+2014)
  '\u2015', // 水平線 (U+2015)
  '\uFF0D', // 全角ハイフンマイナス (U+FF0D)
  '\u301C', // 波ダッシュ (U+301C)
  '\uFF5E', // 全角チルダ (U+FF5E)
  '~',    // チルダ (U+007E)
];

/**
 * 推奨される範囲記号（日本語では波ダッシュまたは全角チルダ）
 */
const RECOMMENDED_SYMBOL = '〜'; // U+301C 波ダッシュ

/**
 * 範囲表現のパターン
 */
interface RangeExpression {
  text: string;
  index: number;
  symbol: string;
  symbolIndex: number;
}

// 枝番号・図表番号・規則番号ではハイフンも識別子の一部になる。
// 「10-15ページ」や「第3-5章」のような範囲と区別できる根拠を要求する。
function isReference(text: string, match: RegExpExecArray): boolean {
  if (!/^[0-9０-９]+[-−—–][0-9０-９]+$/u.test(match[0])) return false;
  const left = text.slice(Math.max(0, match.index - 20), match.index);
  const right = text.slice(match.index + match[0].length, match.index + match[0].length + 40);
  if (/(?:別表|図表|図|表|別紙|様式|資料|規則|告示|通知|通達|項目|条文|設問|問|番号)[ 　]*(?:第)?$/u.test(left)
      && !/^(?:ページ|頁|件|日|年|時間|人|分|秒|章|条|項|節)/u.test(right)) return true;
  if (/^[-−—–][0-9０-９]/u.test(right) || /[0-9０-９][-−—–]$/u.test(left)) return true;
  return /^(?:の|に)(?:取扱い?|取り扱い|規定|定め|掲げ|準じ|従い|適用|例に|ただし書|本文|解釈|趣旨)/u.test(right)
    && /第|条|項|号|章|節|通達|規則|令|告示|適用|同法/u.test(left + right);
}

/**
 * ダッシュチルダ正規化器
 */
export class DashTildeNormalizationRule implements AdvancedGrammarRule {
  name = 'dash-tilde-normalization';
  description = 'ダッシュ・チルダの不統一を検出し、統一を提案します';

  /**
   * 範囲記号かどうかを判定
   */
  isRangeSymbol(char: string): boolean {
    return RANGE_SYMBOLS.includes(char);
  }

  /**
   * テキスト内の範囲表現を検出
   */
  findRangeExpressions(text: string): RangeExpression[] {
    const results: RangeExpression[] = [];
    const dateRanges = Array.from(text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g), m => ({ start: m.index!, end: m.index! + m[0].length }));

    // 数字/時刻 + 記号 + 数字/時刻 のパターンを検出
    // 例: 9:00-18:00, 10-15, 1〜10
    const patterns = [
      // 時刻範囲: HH:MM-HH:MM
      /(\d{1,2}:\d{2})([-−—–〜~～])(\d{1,2}:\d{2})/g,
      // 数字範囲: N-M
      /(?<![0-9０-９])([0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?)([-−—–〜~～])([0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?)/gu,
    ];

    for (const pattern of patterns) {
      let match: RegExpExecArray | null;
      let dateIndex = 0;
      while ((match = pattern.exec(text)) !== null) {
        while (dateIndex < dateRanges.length && dateRanges[dateIndex].end <= match.index) dateIndex++;
        if (dateIndex < dateRanges.length && dateRanges[dateIndex].start < match.index + match[0].length) continue;
        const symbol = match[2];
        if (isReference(text, match)) continue;

        // 推奨記号以外の場合のみ記録
        if (symbol !== RECOMMENDED_SYMBOL) {
          results.push({
            text: match[0],
            index: match.index,
            symbol,
            symbolIndex: match.index + match[1].length
          });
        }
      }
    }

    // インデックス順にソート
    results.sort((a, b) => a.index - b.index);

    // 重複を除去（長いマッチを優先）
    const filtered: RangeExpression[] = [];
    for (const expr of results) {
      // 開始位置順なので、直前の確定区間との重なりだけを確認すればよい。
      const previous = filtered[filtered.length - 1];
      if (!previous || expr.index >= previous.index + previous.text.length) {
        filtered.push(expr);
      } else if (expr.text.length > previous.text.length) {
        filtered[filtered.length - 1] = expr;
      }
    }

    return filtered;
  }

  /**
   * 記号名を取得
   */
  getSymbolName(symbol: string): string {
    switch (symbol) {
      case '-': return 'ハイフンマイナス';
      case '\u2013': return 'エンダッシュ';
      case '\u2014': return 'エムダッシュ';
      case '\uFF0D': return '全角ハイフン';
      case '~': return '半角チルダ';
      case '\uFF5E': return '全角チルダ';
      case '〜': return '波ダッシュ';
      default: return 'ダッシュ類';
    }
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const ranges = this.findRangeExpressions(context.documentText);

    for (const range of ranges) {
      const suggestedText = range.text.replace(range.symbol, RECOMMENDED_SYMBOL);

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: range.index },
          end: { line: 0, character: range.index + range.text.length }
        },
        message: `範囲表現「${range.text}」の${this.getSymbolName(range.symbol)}は、波ダッシュ「〜」に統一することを推奨します。`,
        code: 'dash-tilde-normalization',
        ruleName: this.name,
        suggestions: [`「${suggestedText}」に変更する`]
      }));
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableDashTildeNormalization;
  }
}
