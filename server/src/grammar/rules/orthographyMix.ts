import { AdvancedDiagnostic } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity } from '../../../../shared/src/types';

// どちらの表記も許容し、近くに別の表記があるときだけ最初の形にそろえる。
// 読みが同じだけの別語を束ねず、同じ意味の組を明示する。
const variants = [
  ['ごみ', 'ゴミ'], ['足元', '足もと'], ['手元', '手もと'], ['全て', 'すべて'],
  ['空き箱', '空きばこ'], ['空き缶', '空きかん'], ['空き瓶', '空きびん'],
  ['振り仮名', 'ふりがな', '振りがな'], ['子ども', '子供'], ['友達', '友だち'],
  ['一人一人', '一人ひとり', 'ひとりひとり'],
];
const groups = new Map(variants.flatMap((forms, id) => forms.map(form => [form, id] as const)));
const pattern = new RegExp([...groups.keys()].sort((a, b) => b.length - a.length).join('|'), 'gu');

export function checkOrthographyMix(text: string): AdvancedDiagnostic[] {
  const results: AdvancedDiagnostic[] = [];
  const nearby = new Map<number, { form: string; index: number }>();
  for (const match of text.matchAll(pattern)) {
    const form = match[0];
    const index = match.index!;
    const id = groups.get(form)!;
    // 「人ごみ」など、別の意味の複合語や語境界をまたぐ一致を除く。
    if (form === 'ごみ' && /[人混]/u.test(text[index - 1] ?? '')) continue;
    if (form === '全て' && /\p{Script=Han}/u.test(text[index - 1] ?? '')) continue;
    if (form === 'ゴミ' && /[ァ-ヺー]/u.test(text[index - 1] ?? '')) continue;
    const prior = nearby.get(id);
    if (!prior || index - prior.index > 120 || /[\r\n]|[ \t]{2,}/u.test(text.slice(prior.index, index))) {
      nearby.set(id, { form, index });
    } else if (form !== prior.form) {
      results.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: index },
          end: { line: 0, character: index + form.length }
        },
        message: '近くで「' + prior.form + '」と「' + form + '」の両方が使われています。表記をそろえるか確認してください。',
        severity: DiagnosticSeverity.Information,
        code: 'orthography-variant',
        ruleName: 'orthography-variant',
        suggestions: [prior.form]
      }));
    }
  }
  return results;
}
