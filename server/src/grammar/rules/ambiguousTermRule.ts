/**
 * Ambiguous Term Rule
 * 曖昧な表現を検出する
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

const AMBIGUOUS_TERM_PATTERNS: Array<{
  pattern: RegExp;
  guidance: string;
  suggestions: string[];
}> = [
  {
    pattern: /早めに/g,
    guidance: '期限を具体的な日時で示してください。',
    suggestions: ['具体的な期限や時刻を記載する']
  },
  {
    pattern: /少人数/g,
    guidance: '人数を具体的な数値で示してください。',
    suggestions: ['人数を数値で示す']
  },
  {
    // 概数でも、数値が続くなら数値の記載は求めない。「一部」のような語は数値とみなさない。
    pattern: /(?:だいたい|おお?よそ)(?![ \t　]*(?:[+＋−－-]?[0-9０-９]|[〇零一二三四五六七八九十百千万億兆]+(?=[人円年月日時分秒件個本回倍割台冊枚、。％%]|週|[かカヶ]月|(?:キロ|センチ|ミリ)?(?:メートル|グラム|リットル)|$)))/g,
    guidance: '範囲を具体的な数値で示してください。',
    suggestions: ['範囲や日数を数値で示す']
  },
  {
    pattern: /(?:適宜|随時|順次)/g,
    guidance: 'タイミングや頻度を具体化してください。',
    suggestions: ['実施タイミングや頻度を明記する']
  },
  {
    pattern: /(?:なるべく|できるだけ|可能な限り)/g,
    guidance: '条件や上限を具体化してください。',
    suggestions: ['条件や上限を数値で示す']
  }
];

/**
 * 曖昧語検出ルール
 */
export class AmbiguousTermRule implements AdvancedGrammarRule {
  name = 'ambiguous-term';
  description = '曖昧な表現を検出します';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const text = context.documentText;

    for (const { pattern, guidance, suggestions } of AMBIGUOUS_TERM_PATTERNS) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        // 「随時対応型」などの区分名は頻度を指示する副詞ではない。
        if (/^(?:随時|順次|適宜)$/u.test(match[0]) &&
            /^[一-龯]{1,6}(?:型|方式|制度)(?:[一-龯のをにはがで、。]|$)/u.test(text.slice(pattern.lastIndex, pattern.lastIndex + 10))) continue;
        // 発話で「十人が、およそ、…」と補った概数。別の節に現れた数字は使わない。
        if (/^(?:だいたい|おお?よそ)$/u.test(match[0]) && /[、，]/u.test(text[pattern.lastIndex]) &&
            /[0-9０-９〇零一二三四五六七八九十百千万億兆](?:人|名|件|世帯|台|戸)(?:の(?:方々?|人々?|住民|参加者))?[がはを][、，]$/u.test(
              text.slice(Math.max(0, match.index - 16), match.index))) continue;
        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: match.index },
            end: { line: 0, character: match.index + match[0].length }
          },
          message: `曖昧な表現「${match[0]}」が使用されています。${guidance}`,
          severity: DiagnosticSeverity.Hint,
          code: 'ambiguous-term',
          ruleName: this.name,
          suggestions
        }));
      }
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableAmbiguousTerm;
  }
}
