import { Token } from '../../../../shared/src/types';
import { AdvancedDiagnostic, AdvancedGrammarRule, AdvancedRulesConfig, RuleContext } from '../../../../shared/src/advancedTypes';
import { isTypoInsideBracket, typoBracketRanges } from './typoBracketScope';

/** 五段動詞の未然形に余分な「さ」が接続した使役形を検出する。 */
export class SaIreRule implements AdvancedGrammarRule {
  name = 'sa-ire-detection';
  description = '五段動詞のさ入れ表現を検出します';

  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const brackets = typoBracketRanges(context);
    for (let i = 0; i + 1 < tokens.length; i++) {
      const verb = tokens[i];
      const auxiliary = tokens[i + 1];
      if (verb.end !== auxiliary.start || verb.pos !== '動詞' || !verb.conjugation.startsWith('五段') ||
          !verb.conjugationForm.startsWith('未然') || auxiliary.pos !== '動詞' || auxiliary.posDetail1 !== '接尾') continue;
      if (isTypoInsideBracket(verb.start, brackets)) continue;
      const surface = verb.surface + auxiliary.surface;
      // 「待たす」などの短い使役形は「待たさ／せる」と分かれる。
      // 「任させる」「探させる」など通常のサ行五段や、さらに使役する文は除く。
      const splitCausative = auxiliary.baseForm === 'せる' && auxiliary.surface.startsWith('せ') &&
        /^(?:聞か|聴か|待た|持た|立た|働か|歩か|行か|動か|休ま|読ま|歌わ|使わ|話さ|書か|帰ら|座ら|走ら|買わ|習わ|乗ら|遊ば|飲ま)さ$/u.test(verb.surface) &&
        /^て(?:いただ|頂|くださ|下さ|もら|貰|ほし|欲し)/u.test(context.documentText.slice(auxiliary.end, auxiliary.end + 7));
      if (!splitCausative && (auxiliary.baseForm !== 'させる' || !auxiliary.surface.startsWith('させ'))) continue;
      const suggestion = splitCausative ? verb.surface.slice(0, -1) + auxiliary.surface : verb.surface + auxiliary.surface.slice(1);
      diagnostics.push(new AdvancedDiagnostic({
        range: { start: { line: 0, character: verb.start }, end: { line: 0, character: auxiliary.end } },
        message: `「${surface}」は、共通語では「${suggestion}」への言い換えを検討してください。`,
        code: 'sa-ire',
        ruleName: this.name,
        suggestions: [suggestion],
      }));
    }
    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableSaIreDetection;
  }
}
