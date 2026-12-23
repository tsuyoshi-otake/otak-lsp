import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import { checkOfficialConjunctions } from './officialConjunctions';

const CONJUNCTIONS = {
  code: 'oyobi-narabini',
  primary: { kanji: '及び', hiragana: 'および' },
  secondary: { kanji: '並びに', hiragana: 'ならびに' }
} as const;

/**
 * 並列する項目を結ぶ接続詞の選択と、告示・通知向けの漢字表記を確認する。
 * 例: 「A、B及びC」「A及びB並びにC及びD」
 */
export class OyobiNarabiniRule implements AdvancedGrammarRule {
  name = CONJUNCTIONS.code;
  description = '「及び」「並びに」の使い分けをチェックします';

  check(_tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    return checkOfficialConjunctions(context, CONJUNCTIONS);
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableOyobiNarabini;
  }
}
