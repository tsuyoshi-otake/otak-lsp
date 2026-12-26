/**
 * 疑問符/感嘆符の後の空白チェック
 */

import { DiagnosticSeverity } from '../../../../shared/src/types';
import { ExcludedRange } from '../../../../shared/src/markdownFilterTypes';
import { isEscapedAt } from '../../parser/markdownFilter/rangeUtils';
import { ProofreadingDiagnostic, ProofreadingRuleContext, isClosingBracket } from './proofreadingRuleTypes';

const QE_PATTERN = /[?!？！]/g;

export function checkSpaceAfterQuestionExclamation(ctx: ProofreadingRuleContext, markdownRanges?: readonly ExcludedRange[]): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  const imageMarkers = new Set((markdownRanges ?? []).filter(r => r.type === 'link-marker' && ctx.text[r.start] === '!').map(r => r.start));
  let match;

  while ((match = QE_PATTERN.exec(ctx.text)) !== null) {
    const index = match.index;

    if (imageMarkers.has(index) ||
        (markdownRanges !== undefined && index > 0 && ctx.text.startsWith('<!--', index - 1) &&
         !isEscapedAt(ctx.text, index - 1))) continue;

    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(index, ctx.bracketRanges)) {
      continue;
    }

    const next = ctx.text[index + 1];
    if (!next) {
      continue;
    }
    if (/[\s?!？！]/u.test(next) || isClosingBracket(next)) {
      continue;
    }
    // 欧文の名称末尾の感嘆符は、補足括弧や格助詞の前では文末記号ではない。
    if (/[!！]/u.test(match[0]) &&
        /[A-ZＡ-Ｚ][A-ZＡ-Ｚ0-9０-９]{1,30}[ \t　]?[!！]{1,3}$/u.test(ctx.text.slice(Math.max(0, index - 35), index + 1)) &&
        /^(?:[（(をのがには]|として|という|から|まで)/u.test(ctx.text.slice(index + 1, index + 5))) continue;

    diagnostics.push({
      range: {
        start: ctx.offsetToPosition(index),
        end: ctx.offsetToPosition(index + 1),
      },
      message: '疑問符/感嘆符の後に空白がありません。後続の文が続く場合は1文字分空けてください。',
      severity: DiagnosticSeverity.Information,
      code: 'space-after-question-exclamation',
      suggestions: [`${match[0]}　`],
    });
  }

  return diagnostics;
}
