/**
 * 約物の偶数チェック（二点リーダ・三点リーダー・ダッシュ・波線）
 */

import { DiagnosticSeverity } from '../../../../shared/src/types';
import { enclosingReference, inReferencedTitle } from '../../grammar/documentReferences';
import { ProofreadingDiagnostic, ProofreadingRuleContext, escapeRegex } from './proofreadingRuleTypes';

interface EvenSpec {
  char: string;
  name: string;
  code: string;
}

export interface PunctuationEvenCountConfig {
  evenLeader: boolean;
  evenDash: boolean;
  evenWave: boolean;
}

const NUMBER = '[0-9０-９〇一二三四五六七八九十百千万億]+';
const ITEM = '(?:\\(' + NUMBER + '\\)|（' + NUMBER + '）)';
const LEFT_ITEM = new RegExp(ITEM + '$', 'u');
const RIGHT_ITEM = new RegExp('^' + ITEM, 'u');
const LEFT_UNIT = new RegExp(NUMBER + '([\\p{Script=Han}\\p{Script=Katakana}ーA-Za-z％%℃]{1,8})$', 'u');
const RIGHT_VALUE = new RegExp('^(?:第|午[前後])?' + NUMBER + '(?:[.．][0-9０-９]+)?', 'u');
const START_TIME = /(?:[0-9０-９一二三四五六七八九十]{1,3}時(?:半|[0-9０-９一二三四五六七八九十]{1,3}分)?|[0-9０-９]{1,2}[:：][0-5０-５][0-9０-９])$/u;

// 様式の括弧内では、番号の代わりに欄名や書類名を範囲の両端に置くことがある。
const FORM_LABEL = /(?:様式|書式|別表|別紙|別冊|別添|附表|付表|図表|資料)(?:第?[0-9０-９〇一二三四五六七八九十百]{1,6}号?)?$/u;
const FIELD_NAME = /^[\p{Script=Han}々ァ-ヺー0-9０-９A-Za-z]{1,24}(?:の[\p{Script=Han}々ァ-ヺー0-9０-９A-Za-z]{1,16}){0,3}$/u;
function isFormRange(text: string, start: number, end: number): boolean {
  const note = enclosingReference(text, start, end, 'note');
  return !!note && FORM_LABEL.test(text.slice(Math.max(0, note.start - 20), note.start - 1))
    && FIELD_NAME.test(text.slice(note.start, start).trim()) && FIELD_NAME.test(text.slice(end, note.end).trim());
}

// 項目番号は両側とも括弧付き、単位付きの数値は同じ単位が続くことを確認する。
// 空白は同じ行の範囲で読み飛ばし、判定に使う文字列の長さを制限する。
function isNumericRange(text: string, start: number, end: number): boolean {
  while (start > 0 && /[ \t　]/u.test(text[start - 1])) start--;
  while (end < text.length && /[ \t　]/u.test(text[end])) end++;
  const left = text.slice(Math.max(0, start - 24), start);
  const right = text.slice(end, end + 24);
  // 催しの案内等で開始時刻だけを示した場合、閉じ括弧や行末で範囲が開いたままになる。
  if (START_TIME.test(left) && /^(?:$|[)）】」』。\r\n]|開始|開場|開演|受付|提供|配信|放送)/u.test(right)) return true;
  if (LEFT_ITEM.test(left)) return RIGHT_ITEM.test(right);
  const value = RIGHT_VALUE.exec(right);
  if (!value) return false;
  if (/[0-9０-９〇一二三四五六七八九十百千万億]$/u.test(left)) return true;
  const unit = LEFT_UNIT.exec(left)?.[1];
  return unit !== undefined && right.startsWith(unit, value[0].length);
}

function checkSingleChar(ctx: ProofreadingRuleContext, spec: EvenSpec): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  const pattern = new RegExp(`${escapeRegex(spec.char)}+`, 'g');
  let match;

  while ((match = pattern.exec(ctx.text)) !== null) {
    const count = match[0].length;
    if (count % 2 === 0) {
      continue;
    }
    const start = match.index;
    const end = match.index + match[0].length;
    // 型番や略称の英数字をつなぐ横線は、文中のダッシュとは区別する。
    if (spec.code === 'even-dash' && count === 1) {
      const fragment = ctx.text.slice(start - 1, end + 1);
      if (/^[A-Za-zＡ-Ｚａ-ｚ0-9０-９〇一二三四五六七八九十][―—][A-Za-zＡ-Ｚａ-ｚ0-9０-９〇一二三四五六七八九十]$/u.test(fragment)) continue;
      if (inReferencedTitle(ctx.text, start, end)) continue;
    }
    // 記号名の説明などで「…」のように単体を引用した箇所は維持する。
    if (spec.code === 'even-leader' && count === 1 &&
        ['「」', '『』', '“”', '""'].includes(ctx.text.slice(start - 1, start) + ctx.text.slice(end, end + 1))) continue;
    if (spec.code === 'even-wave' && count === 1 &&
        (isNumericRange(ctx.text, start, end) || isFormRange(ctx.text, start, end))) continue;

    const suggestions = spec.code === 'even-leader' || spec.code === 'even-dash' ? [match[0] + spec.char] : undefined;
    // 文中の長い連続では、続く地の文との区切りを保ちながら一字減らす選択肢もある。
    if (count > 1 && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(ctx.text[end] ?? '')) {
      suggestions?.push(match[0].slice(1));
    }
    diagnostics.push({
      range: {
        start: ctx.offsetToPosition(start),
        end: ctx.offsetToPosition(end),
      },
      message: `${spec.name}は偶数個で使用することを推奨します（現在: ${count}個）`,
      severity: DiagnosticSeverity.Information,
      code: spec.code,
      ...(suggestions ? { suggestions } : {}),
    });
  }

  return diagnostics;
}

export function checkPunctuationEvenCount(
  ctx: ProofreadingRuleContext,
  config: PunctuationEvenCountConfig
): ProofreadingDiagnostic[] {
  const specs: EvenSpec[] = [];

  if (config.evenLeader) {
    specs.push({ char: '‥', name: '二点リーダ', code: 'even-leader' });
    specs.push({ char: '…', name: '三点リーダー', code: 'even-leader' });
  }
  if (config.evenDash) {
    specs.push({ char: '―', name: 'ダッシュ', code: 'even-dash' });
    specs.push({ char: '—', name: 'ダッシュ', code: 'even-dash' });
  }
  if (config.evenWave) {
    specs.push({ char: '〜', name: '波線', code: 'even-wave' });
    specs.push({ char: '～', name: '波線', code: 'even-wave' });
  }

  return specs.flatMap((spec) => checkSingleChar(ctx, spec));
}
