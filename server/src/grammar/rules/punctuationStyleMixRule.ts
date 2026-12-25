/**
 * Punctuation Style Mix Rule
 * Feature: evals-ng-pattern-expansion
 * Task: 3 - Detect mixing of Japanese and Western punctuation
 *
 * Detects mixing of:
 * - Japanese: 、。
 * - Western: ，．
 */

import {
  AdvancedDiagnostic,
  AdvancedRulesConfig,
  AdvancedGrammarErrorType,
  RuleContext
} from '../../../../shared/src/advancedTypes';
import { Token } from '../../../../shared/src/types';
import { MixDetectionRule, PatternInfo } from './mixDetectionRule';
import { isNotEmpty } from '../../utils/arrayUtils';

const DIGIT = '[0-9０-９]';
const COORDINATE = `[+＋−－-]?${DIGIT}+(?:[.．]${DIGIT}+)?`;
const COORDINATES = `${COORDINATE}(?:[ \\t　]*[,，][ \\t　]*${COORDINATE})+`;
const COORDINATE_TUPLE = new RegExp(`[(（][ \\t　]*${COORDINATES}[ \\t　]*[)）]`, 'gu');
const TUPLE_FIELD = '[\\p{Script=Han}\\p{Script=Katakana}\\p{Script=Latin}0-9０-９々ー_]+';
const LABEL_TUPLE = new RegExp(`\\(${TUPLE_FIELD}(?:,${TUPLE_FIELD})+[)）]`, 'gu');
const GROUPED_DIGITS = new RegExp(`(?<!${DIGIT})${DIGIT}{1,3}(?:[,，]${DIGIT}{3})+(?!${DIGIT})`, 'gu');

function nonProsePunctuation(text: string): Set<number> {
  const positions = new Set<number>();
  // 行頭の設問・回答ラベル、小数点、数値の区切りは文の句読点として扱わない。
  for (const match of text.matchAll(/^[ \t　]*[QAＱＡ][0-9０-９]*[.．]/gimu)) {
    positions.add(match.index + match[0].length - 1);
  }
  for (const match of text.matchAll(/(?<=[0-9０-９])．(?=[0-9０-９])/gu)) {
    positions.add(match.index);
  }
  for (const pattern of [COORDINATE_TUPLE, LABEL_TUPLE, GROUPED_DIGITS]) {
    for (const match of text.matchAll(pattern)) {
      for (const comma of match[0].matchAll(/[,，]/gu)) {
        positions.add(match.index + comma.index);
      }
    }
  }
  return positions;
}

/**
 * Punctuation Style Mix Detection Rule
 * 句読点スタイルの混在を検出する
 */
export class PunctuationStyleMixRule extends MixDetectionRule {
  name = 'punctuation-style-mix';
  description = '句読点スタイルの混在（、。と，．）を検出します';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    if (context.config.proofreadingOfficialPunctuation) {
      return this.checkByRole(context.documentText);
    }
    const diagnostics = super.check(tokens, context);
    for (const diagnostic of diagnostics) {
      if (context.documentText[diagnostic.range.start.character] === ',') diagnostic.suggestions = ['、'];
    }
    return diagnostics;
  }

  /** 「，。」は一貫した書式。読点の選択に句点の数を足すと、統一先も逆転する。 */
  private checkByRole(text: string): AdvancedDiagnostic[] {
    const groups = { 読点: new Map<string, number[]>(), 句点: new Map<string, number[]>() };
    for (const { positions } of this.collectPatterns(text).values()) {
      for (const index of positions) {
        const mark = text[index];
        const group = mark === '。' || mark === '．' ? groups.句点 : groups.読点;
        const list = group.get(mark) ?? [];
        list.push(index);
        group.set(mark, list);
      }
    }
    const result: AdvancedDiagnostic[] = [];
    for (const [role, group] of Object.entries(groups)) {
      if (group.size < 2) continue;
      // 半角コンマは和文の統一先にしない。同数では一方に決め付けない。
      const choices = [...group.keys()].filter(mark => mark !== ',');
      const max = Math.max(...choices.map(mark => group.get(mark)!.length));
      const preferred = choices.filter(mark => group.get(mark)!.length === max);
      for (const [mark, positions] of group) {
        if (preferred.length === 1 && preferred[0] === mark) continue;
        for (const character of positions) {
          result.push(new AdvancedDiagnostic({
            range: { start: { line: 0, character }, end: { line: 0, character: character + 1 } },
            code: this.getRuleCode(), ruleName: this.name,
            message: role + 'に異なる記号が使われています。表記を統一してください。',
            suggestions: preferred.length === 1 ? preferred : ['同じ種類の' + role + 'に統一する']
          }));
        }
      }
    }
    return result;
  }

  /**
   * Collect punctuation patterns from text
   */
  protected collectPatterns(text: string): Map<string, PatternInfo> {
    const patterns = new Map<string, PatternInfo>();

    // Japanese punctuation: 、。
    const japaneseCommas = this.findAllPositions(text, /、/g);
    const japanesePeriods = this.findAllPositions(text, /。/g);
    const japanesePositions = [...japaneseCommas, ...japanesePeriods].sort((a, b) => a - b);

    if (isNotEmpty(japanesePositions)) {
      patterns.set('japanese', {
        count: japanesePositions.length,
        positions: japanesePositions
      });
    }

    // 英文の半角コンマは、和文の読点との混在として数えない。
    const westernCommas = this.findAllPositions(text, /，|(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]),(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu);
    const westernPeriods = this.findAllPositions(text, /．/g);
    const excludedPositions = nonProsePunctuation(text);
    const westernPositions = [...westernCommas, ...westernPeriods]
      .filter(position => !excludedPositions.has(position))
      .sort((a, b) => a - b);

    if (isNotEmpty(westernPositions)) {
      patterns.set('western', {
        count: westernPositions.length,
        positions: westernPositions
      });
    }

    return patterns;
  }

  /**
   * Create diagnostic message
   */
  protected createDiagnosticMessage(patterns: Map<string, PatternInfo>): string {
    const japaneseCount = patterns.get('japanese')?.count ?? 0;
    const westernCount = patterns.get('western')?.count ?? 0;

    return `句読点のスタイルが混在しています。日本語スタイル（、。）が${japaneseCount}箇所、欧文スタイル（，．）が${westernCount}箇所あります。どちらかに統一してください。`;
  }

  /**
   * Get suggestions for fixing
   */
  protected getSuggestions(_patterns: Map<string, PatternInfo>): string[] {
    return [
      '日本語文書では「、。」を使用してください',
      '学術論文などでは「，．」で統一することもあります'
    ];
  }

  /**
   * Get rule code
   */
  protected getRuleCode(): AdvancedGrammarErrorType {
    return 'punctuation-style-mix';
  }

  /**
   * Get config key for this rule
   */
  protected getConfigKey(): keyof AdvancedRulesConfig {
    return 'enablePunctuationStyleMix';
  }

  /**
   * Find all positions of a pattern in text
   */
  private findAllPositions(text: string, regex: RegExp): number[] {
    const positions: number[] = [];
    let match;
    const globalRegex = new RegExp(regex);
    while ((match = globalRegex.exec(text)) !== null) {
      positions.push(match.index);
    }
    return positions;
  }
}
