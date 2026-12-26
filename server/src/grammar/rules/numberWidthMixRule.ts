/**
 * Number Width Mix Rule
 * 全角半角数字混在バリデーター
 * Feature: remaining-grammar-rules
 * Task: 16. 全角半角混在バリデーターの実装
 * 要件: 14.1, 14.2, 14.3
 */

import { Token } from '../../../../shared/src/types';
import { inCoissuedNumber, inReferencedTitle } from '../documentReferences';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

/**
 * 全角数字
 */
const FULLWIDTH_DIGITS = '０１２３４５６７８９';

/**
 * 半角数字
 */
const HALFWIDTH_DIGITS = '0123456789';

interface NumberRun {
  value: string;
  index: number;
  isFullwidth: boolean;
}
type NumberLevel = 'body' | 'article' | 'item' | 'appendix';

// 本文の数量、条項番号、条項内の小項目にはそれぞれ別の組版が使われる。
// 「第１条と第2条」のような同じ階層での幅の不一致は引き続き比較する。
function referenceLevel(text: string, num: NumberRun): NumberLevel {
  const left = text.slice(Math.max(0, num.index - 24), num.index);
  const right = text.slice(num.index + num.value.length, num.index + num.value.length + 8);
  if (/(?:別紙|別表|別添|別冊|別記|様式|附表|付表)第?$/u.test(left) &&
      /^(?:[号表「『（(、。のがはをにとや・]|及び|又は|並びに|若しくは|$)/u.test(right)) return 'appendix';
  if (/[条項号編章節][イ-ヺ]?[（(]$/u.test(left) && /^[）)]/u.test(right)
      || left.endsWith('〈') && right.startsWith('〉')) return 'item';
  if (/第[ 　]*$/u.test(left) && /^(?:[条項号編章節款目]|の第|[、，]|及び|又は|並びに|若しくは|[-―－][0-9０-９])/u.test(right)) return 'article';
  if (/(?:第|規則|通達|通知)[0-9０-９]+[-―－]$/u.test(left)
      || /(?:規則|通達|通知)$/u.test(left) && /^[-―－][0-9０-９]/u.test(right)
      || /[条項号](?:の[0-9０-９]+)*の$/u.test(left) && /^(?:の[0-9０-９]|第|[にを、。])/u.test(right)) return 'article';
  return 'body';
}

// １桁は全角、複数桁は半角という組版は日付や条項のほか、複数の単位が
// 並ぶ統計にも見られる。数の途中で幅が変わる場合や孤立した数字には適用しない。
function consistentDigitWidths(text: string, runs: readonly NumberRun[], article: boolean): boolean {
  const units = new Set<string>();
  let datesOnly = true;
  for (const { value, index, isFullwidth } of runs) {
    const end = index + value.length;
    if ((value.length === 1) !== isFullwidth ||
        /[0-9０-９]/u.test(text[index - 1] ?? '') || /[0-9０-９]/u.test(text[end] ?? '')) return false;
    if (article) continue;
    const unit = /^(?:地点|施設|資産|団体|地域|地区|事業|世帯|[年月日時分秒都道府県市町村区件人社校点名回個つ種冊台戸棟])/u.exec(text.slice(end, end + 3))?.[0];
    if (!unit) return false;
    if (!/[年月日時分秒]/u.test(unit)) datesOnly = false;
    units.add(unit);
  }
  return article || (datesOnly && units.size > 1) || units.size >= 3;
}

/**
 * 全角半角数字混在バリデーター
 */
export class NumberWidthMixRule implements AdvancedGrammarRule {
  name = 'number-width-mix';
  description = '全角半角数字の混在を検出し、統一を提案します';

  /**
   * 全角数字かどうかを判定
   */
  isFullwidthDigit(char: string): boolean {
    return FULLWIDTH_DIGITS.includes(char);
  }

  /**
   * 半角数字かどうかを判定
   */
  isHalfwidthDigit(char: string): boolean {
    return HALFWIDTH_DIGITS.includes(char);
  }

  /**
   * 全角数字を半角に変換
   */
  toHalfwidth(text: string): string {
    let result = '';
    for (const char of text) {
      const idx = FULLWIDTH_DIGITS.indexOf(char);
      if (idx !== -1) {
        result += HALFWIDTH_DIGITS[idx];
      } else {
        result += char;
      }
    }
    return result;
  }

  /**
   * 半角数字を全角に変換
   */
  toFullwidth(text: string): string {
    let result = '';
    for (const char of text) {
      const idx = HALFWIDTH_DIGITS.indexOf(char);
      if (idx !== -1) {
        result += FULLWIDTH_DIGITS[idx];
      } else {
        result += char;
      }
    }
    return result;
  }

  /**
   * テキスト内の数字を検出
   */
  findNumbers(text: string): NumberRun[] {
    return Array.from(text.matchAll(/[０-９]+|[0-9]+/gu), match => ({
      value: match[0], index: match.index!, isFullwidth: this.isFullwidthDigit(match[0][0]),
    }));
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    if (context.config.proofreadingPreferredNumeral === 'mix') return [];
    const all = this.findNumbers(context.documentText);
    if (!all.some(n => n.isFullwidth) || !all.some(n => !n.isFullwidth)) return [];
    const numbers = all.filter(({ index, value }) => {
      const end = index + value.length;
      return !inCoissuedNumber(context.documentText, index, end) && !inReferencedTitle(context.documentText, index, end);
    });
    const groups: Record<NumberLevel, NumberRun[]> = { body: [], article: [], item: [], appendix: [] };
    const levels = numbers.map(num => referenceLevel(context.documentText, num));
    numbers.forEach((num, i) => groups[levels[i]].push(num));
    const preferred = context.config.proofreadingPreferredNumeral;
    const widths: Partial<Record<NumberLevel, boolean>> = {};
    for (const level of ['body', 'article', 'item', 'appendix'] as const) {
      const runs = groups[level];
      let full = 0, half = 0;
      for (const run of runs) {
        if (run.isFullwidth) full += run.value.length;
        else half += run.value.length;
      }
      if (!full || !half || consistentDigitWidths(context.documentText, runs, level === 'article' || level === 'appendix')) continue;
      widths[level] = preferred ? preferred === 'full' : full > half;
    }
    const diagnostics: AdvancedDiagnostic[] = [];
    for (let i = 0; i < numbers.length; i++) {
      const num = numbers[i];
      const dominantIsFullwidth = widths[levels[i]];
      if (dominantIsFullwidth === undefined) continue;
      if (num.isFullwidth !== dominantIsFullwidth) {
        const suggestion = num.isFullwidth
          ? this.toHalfwidth(num.value)
          : this.toFullwidth(num.value);

        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: num.index },
            end: { line: 0, character: num.index + num.value.length }
          },
          message: preferred
            ? `数字「${num.value}」を設定された${dominantIsFullwidth ? '全角' : '半角'}に統一することを推奨します。`
            : `数字「${num.value}」は${num.isFullwidth ? '全角' : '半角'}ですが、文書内では${dominantIsFullwidth ? '全角' : '半角'}が多く使用されています。表記を統一することを推奨します。`,
          code: 'number-width-mix',
          ruleName: this.name,
          suggestions: [`「${suggestion}」に変更して統一する`]
        }));
      }
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableNumberWidthMix;
  }
}
