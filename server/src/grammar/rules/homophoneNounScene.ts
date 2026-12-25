import { Clue, Frame, NounEntry, noun, predicate, suffix } from './homophoneNounClues';

// 単位が別の形態素に取り込まれても、表記と読みが一致した分だけを切り離す。
// 「率いる」「化する」のように格助詞が続かない用法は判定対象にしない。
const unitReadings = new Map([
  ['数', 'スウ'], ['量', 'リョウ'], ['料', 'リョウ'], ['費', 'ヒ'], ['額', 'ガク'], ['率', 'リツ'],
  ['日', 'ビ'], ['名', 'メイ'], ['係', 'ガカリ'], ['用', 'ヨウ'], ['室', 'シツ'], ['所', 'ショ'],
  ['場', 'ジョウ'], ['機', 'キ'], ['車', 'シャ'], ['船', 'セン'], ['証', 'ショウ'], ['券', 'ケン'],
  ['表', 'ヒョウ'], ['図', 'ズ'], ['書', 'ショ'], ['計', 'ケイ'], ['法', 'ホウ'], ['版', 'バン'],
  ['型', 'ガタ'], ['品', 'ヒン'], ['業', 'ギョウ'], ['者', 'シャ'],
  ['欄', 'ラン'], ['録', 'ロク'], ['状', 'ジョウ'], ['票', 'ヒョウ'], ['系', 'ケイ'], ['科', 'カ'],
]);
const unitPrefix = '^(?:時間|担当者|責任者|向け|' + [...unitReadings.keys()].join('|') + ')';

export function stemBeforeUnit(surface: string, reading: string): { word: string; reading: string } | undefined {
  if (surface.length < 3) return;
  const sound = unitReadings.get(surface.slice(-1));
  if (sound && reading.endsWith(sound)) {
    return { word: surface.slice(0, -1), reading: reading.slice(0, -sound.length) };
  }
  return;
}

// 語義を区別する手掛かりを、修飾語・対象の性質や動作・固有の連語に分ける。
// 性質や動作の共有は同じ分野の名詞に限る。例えば「人工〜の高度」と
// 「高度を測った人工〜」はどちらも飛行に関する語が必要になる。
export function sceneField(modifier: RegExp): Clue {
  const head = new RegExp('(?:' + modifier.source + ')(?:[のな]|への|からの|による|に関する|用の|向けの|内の|にある|での|上の|における|に伴う|に対する|に必要な|に使う|に適した|で使う|に設けた|で用いる)?' +
    '(?:(?:新し|古|大き|小さ|長|短|高|低)い|新たな|大規模な|小規模な|専用の|初めての|昨年度の|今年度の|最新の)?$', 'u');
  const field: Clue = context => head.test(context.leftClause);
  return Object.assign(field, { modifier });
}

export function sceneClues(modifier: RegExp, relation: RegExp): [Clue, Clue, Clue] {
  // 読点や別の目的語を越えず、短い連体節や手段・場所を挟む場合も扱う。
  const dependent = new RegExp('^(?:からの?|までの?|[のはもがをでにへ])(?:は|も)?[^、，を。]{0,10}?(?:' + relation.source + ')', 'u');
  // 「AとBの相性」の B が属性に対応する場合。引用や独立した述語には広げない。
  const comparison = new RegExp('^と[一-龯ァ-ヺー]{0,6}(?:' + relation.source +
    ')[一-龯ァ-ヺー]{0,6}の(?:相性|違い|差異|比較|境界|区別|関係|共通点)', 'u');
  const reversed = new RegExp('(?:' + relation.source + ')(?:[をがでに][^、，を]{1,9})?(?:した|する|された|される|った|いた|た|ている|ていた|る|の)' +
    '(?:[一-龯ァ-ヺー]{1,8}の?)?$', 'u');
  const direct = predicate('をがはも', relation);
  // 未知の製品名の後ろに付く量・費用・担当者なども、後続の動作を確認する。
  // 「～化する」「～的な」など語義を変える接尾辞は飛ばさない。
  const withUnit = new RegExp(unitPrefix +
    '(?:を|が|の|で|から|は|に)(?:は|も)?(?:さらに|詳しく|新たに|正確に|改めて)?(?:' + relation.source + ')', 'u');
  const linked: Clue = context => dependent.test(context.right) || comparison.test(context.right) ||
    direct(context) || withUnit.test(context.right) || reversed.test(context.leftClause);
  return [sceneField(modifier), Object.assign(linked, { relation }), context => withUnit.test(context.right)];
}

export function sense(
  reading: string, alternatives: string, word: string, meaning: string,
  modifier: RegExp, relation: RegExp, specific?: RegExp
): NounEntry {
  const [field, linked, unit] = sceneClues(modifier, relation);
  const frames: Frame[] = [[field, linked], [context => !!context.joinedStem, field, unit]];
  // この語義に特有な部分名や複合語は修飾語なしでもよい。未知の表記では
  // 通常どおり、二つの根拠のあるフレームだけを採用する。
  if (specific) frames.push([suffix(specific)]);
  return noun(reading, alternatives, word, meaning, ...frames);
}
