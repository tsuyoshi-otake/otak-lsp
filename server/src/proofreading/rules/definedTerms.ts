import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 名称の一字違いだけでは誤記と判断しない。略称の宣言、宛先の指定など、
// 同一の名称を使う根拠がある場合に限り原稿内の表記を候補にする。
function oneDifference(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let count = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++count > 1) return false;
  return count === 1;
}

type Report = (start: number, name: string, source: string) => void;

function checkAliases(text: string, tokens: readonly Token[], report: Report): void {
  const declarations = /(?:以下[、, ]*|を)「([\p{sc=Han}ァ-ヶー]{2,16})」と(?:いう|呼ぶ|略す|略記|称す|表記)/gu;
  if (!declarations.test(text)) return;
  declarations.lastIndex = 0;
  const at = new Map(tokens.map((t, i) => [t.start, i]));
  const names = new Map<string, { name: string; end: number } | null>();
  for (const m of text.matchAll(declarations)) {
    const name = m[1];
    const start = m.index! + m[0].indexOf('「') + 1;
    let i = at.get(start);
    if (i === undefined) continue;
    let reading = '', pos = start;
    while (pos < start + name.length && tokens[i]?.start === pos && tokens[i].reading && tokens[i].reading !== '*') {
      reading += tokens[i].reading;
      pos = tokens[i++].end;
    }
    if (pos !== start + name.length) continue;
    if (!names.has(reading)) names.set(reading, { name, end: m.index! + m[0].length });
    else if (names.get(reading)?.name !== name) names.set(reading, null);
  }
  if (!names.size) return;
  for (let i = 0; i < tokens.length; i++) {
    const start = tokens[i].start;
    if (start && /[\p{sc=Han}ァ-ヶー「『]/u.test(text[start - 1])) continue;
    let reading = '', end = start;
    for (let j = i; j < tokens.length; j++) {
      const t = tokens[j];
      if (t.start !== end || t.end - start > 16 || !/^(?:名詞|接頭詞)$/u.test(t.pos) || !t.reading || t.reading === '*') break;
      reading += t.reading;
      end = t.end;
      const entry = names.get(reading);
      if (!entry || start < entry.end || !/[のはがをにへ]/u.test(text[end] ?? '')) continue;
      const actual = text.slice(start, end);
      if (!oneDifference(actual, entry.name)) continue;
      // 短い略称は「本稿の目的」「本誌の読者」など別の主題との混同を避ける。
      if (actual.length === 2 && !/^の(?:[^\s、。]{0,6})(?:場|館|室|舎|棟|階|庭|職員|教員|学生|児童|施設|利用者|構内|敷地)/u.test(text.slice(end, end + 12))) continue;
      report(start, entry.name, '文中で定義した略称');
    }
  }
}

function checkLabels(text: string, report: Report): void {
  for (const m of text.matchAll(/「([^「」\s、。]{3,24})」(?:の|という)(?:看板|案内板|表札|標識|銘板)/gu)) {
    const label = m[1];
    const following = text.slice(m.index! + m[0].length, m.index! + m[0].length + 96).split(/[。\r\n]/u)[0];
    const stem = label.slice(0, -1);
    const start = following.indexOf(stem);
    if (start < 0) continue;
    const name = following.slice(start, start + label.length);
    // 施設名の末尾が同じ読みの別字で書かれた場合に限定する。
    if (['館管巻官', '園円縁', '校稿港', '所書署', '場状上', '堂道動'].some(
      group => name.endsWith(group[0]) && group.slice(1).includes(label.slice(-1))
    )) report(m.index! + 1, name, '本文の施設名');
  }
  for (const m of text.matchAll(/([\p{sc=Han}ぁ-んァ-ヶー]{3,24}(?:課|局|部|係|室|事務所|事務局))への?(?:郵便|送付|郵送|申請|提出|連絡|問合せ|問い合わせ)[^。\r\n「]{0,72}「([^「」\s、。]{3,24}?)(?:宛て?|御中|行き?)」/gu)) {
    const actual = m[2], name = m[1].slice(-actual.length);
    if (actual.length >= 4 && name.endsWith(actual.slice(-1)) && oneDifference(actual, name)) {
      report(m.index! + m[0].indexOf('「') + 1, name, '送付先の名称');
    }
  }
  for (const m of text.matchAll(/「([\p{sc=Han}ぁ-んァ-ヶー]{2,8})[都道府県市区町村]」から(?:取った|採った|抜き出した)([二三四五六七八2-8２-８])文?字「([^」\s]{2,8})」/gu)) {
    const n = Number(m[2].normalize('NFKC')) || '〇一二三四五六七八'.indexOf(m[2]);
    if (n === m[1].length && oneDifference(m[3], m[1])) {
      report(m.index! + m[0].lastIndexOf('「') + 1, m[1], '引用元の地名');
    }
  }
}

export function checkDefinedTerms(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  if (!ctx.checkInBrackets || !ctx.text.includes('「')) return [];
  const diagnostics: ProofreadingDiagnostic[] = [];
  const report: Report = (start, name, source) => {
    diagnostics.push({
      code: 'kana-usage', severity: DiagnosticSeverity.Information,
      message: source + 'と表記が異なります。「' + name + '」を指すか確認してください。',
      suggestions: [name],
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + name.length) }
    });
  };
  checkAliases(ctx.text, tokens, report);
  checkLabels(ctx.text, report);
  return diagnostics;
}
