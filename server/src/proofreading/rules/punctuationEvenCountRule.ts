/**
 * 約物の偶数チェック（二点リーダ・三点リーダー・ダッシュ・波線）
 */

import { DiagnosticSeverity } from '../../../../shared/src/types';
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
    }
    // 記号名の説明などで「…」のように単体を引用した箇所は維持する。
    if (spec.code === 'even-leader' && count === 1 &&
        ['「」', '『』', '“”', '""'].includes(ctx.text.slice(start - 1, start) + ctx.text.slice(end, end + 1))) continue;
    if (spec.code === 'even-wave' && count === 1) {
      let before = start - 1;
      let after = end;
      while (before >= 0 && /[ \t]/.test(ctx.text[before])) before--;
      while (after < ctx.text.length && /[ \t]/.test(ctx.text[after])) after++;
      if (/\d/.test(ctx.text[before] ?? '') && /\d/.test(ctx.text[after] ?? '')) continue;
    }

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
