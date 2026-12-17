import { DiagnosticSeverity } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

/** 和文の句読点の二重入力。記号の引用や余韻を表す長い連続は対象外。 */
export function checkDuplicatePunctuation(ctx: ProofreadingRuleContext): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  for (const match of ctx.text.matchAll(/。{2,}|、{2,}/g)) {
    if (match[0].length !== 2) continue;
    const before = ctx.text[match.index - 1] ?? '';
    const after = ctx.text[match.index + 2] ?? '';
    if (/[「『（【“"']/.test(before) && /[」』）】”"']/.test(after)) continue;

    diagnostics.push({
      range: {
        start: ctx.offsetToPosition(match.index + 1),
        end: ctx.offsetToPosition(match.index + 2)
      },
      message: `「${match[0][0]}」が2つ続いています。重複していないか確認してください。`,
      severity: DiagnosticSeverity.Information,
      code: 'duplicate-punctuation'
    });
  }
  return diagnostics;
}
