import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import { checkOfficialConjunctions } from './officialConjunctions';

const CONJUNCTIONS = {
  code: 'matawa-wakushikuwa',
  primary: { kanji: '又は', hiragana: 'または' },
  secondary: { kanji: '若しくは', hiragana: 'もしくは' }
} as const;

/**
 * 選択肢を結ぶ接続詞の選択と、告示・通知向けの漢字表記を確認する。
 * 例: 「A、B又はC」「A若しくはB又はC若しくはD」
 */
export class MatawaWakushikuwaRule implements AdvancedGrammarRule {
  name = CONJUNCTIONS.code;
  description = '「又は」「若しくは」の使い分けをチェックします';

  check(_tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    return checkOfficialConjunctions(context, CONJUNCTIONS);
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableMatawaWakushikuwa;
  }
}
