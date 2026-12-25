import { Frame, NounEntry, noun, predicate, suffix } from './homophoneNounClues';

// 語義を区別する手掛かりを、修飾語・対象の性質や動作・固有の連語に分ける。
// 性質や動作の共有は同じ分野の名詞に限る。例えば「人工〜の高度」と
// 「高度を測った人工〜」はどちらも飛行に関する語が必要になる。
export function sense(
  reading: string, alternatives: string, word: string, meaning: string,
  modifier: RegExp, relation: RegExp, specific?: RegExp
): NounEntry {
  const head = new RegExp('(?:' + modifier.source + ')(?:[のな]|への|からの|による|に関する|用の|向けの|内の|にある|での|上の|における|に伴う|に対する|に必要な|に使う|に適した|で使う|に設けた|で用いる)?' +
    '(?:(?:新し|古|大き|小さ|長|短|高|低)い|新たな|大規模な|小規模な|専用の|初めての|昨年度の|今年度の|最新の)?$', 'u');
  // 読点や別の目的語を越えず、短い連体節や手段・場所を挟む場合も扱う。
  const dependent = new RegExp('^(?:からの?|までの?|[のはもがをでにへ])(?:は|も)?[^、，を。]{0,10}?(?:' + relation.source + ')', 'u');
  const reversed = new RegExp('(?:' + relation.source + ')(?:[をがでに][^、，を]{1,9})?(?:した|する|された|される|った|いた|た|ている|ていた|る|の)' +
    '(?:[一-龯ァ-ヺー]{1,8}の?)?$', 'u');
  const direct = predicate('をがはも', relation);
  // 未知の製品名の後ろに付く量・費用・担当者なども、後続の動作を確認する。
  // 「～化する」「～的な」など語義を変える接尾辞は飛ばさない。
  const withUnit = new RegExp('^(?:数|量|料|費|額|率|日|名|時間|担当者|責任者|係|向け|用|室|所|場|機|車|船|証|券|表|図|書|計|法|版|型|品|業|者)' +
    '(?:を|が|の|で|から|は|に)(?:は|も)?(?:さらに|詳しく|新たに|正確に|改めて)?(?:' + relation.source + ')', 'u');
  const frames: Frame[] = [[
    context => head.test(context.leftClause),
    context => dependent.test(context.right) || direct(context) || withUnit.test(context.right) ||
      reversed.test(context.leftClause)
  ]];
  // この語義に特有な部分名や複合語は修飾語なしでもよい。未知の表記では
  // 通常どおり、二つの根拠のあるフレームだけを採用する。
  if (specific) frames.push([suffix(specific)]);
  return noun(reading, alternatives, word, meaning, ...frames);
}
