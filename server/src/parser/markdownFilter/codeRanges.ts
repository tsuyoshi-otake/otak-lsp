import { ExcludedRange } from '../../../../shared/src/markdownFilterTypes';
import { findMarkdownFences } from '../../../../shared/src/markdownSyntax';
import { isEscapedAt } from './rangeUtils';

const INLINE_CODE_PRESERVE_IN_TABLE_REGEX =
  /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\u3005\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/;

/** 構造ルール用の範囲から、実際の解析で除く箇所を取り出す。 */
export function markdownAnalysisExclusions(
  ranges: readonly ExcludedRange[], analyzeTables: boolean, analyzeCodeBlocks: boolean
): { start: number; end: number }[] {
  const result: { start: number; end: number }[] = [];
  for (const range of ranges) {
    if (range.type === 'table' && analyzeTables) continue;
    const body = range.codeBody;
    if (range.type === 'code-block' && analyzeCodeBlocks && body?.hasJapanese) {
      result.push({ start: range.start, end: body.start });
      if (body.end < range.end) result.push({ start: body.end, end: range.end });
    } else {
      result.push(range);
    }
  }
  return result;
}

/** 行単位でフェンスとインラインコードを検出し、フェンスの本文は再走査しない。 */
export function findCodeRanges(
  text: string, lines: string[], excludeBlocks: boolean, excludeInline: boolean
): ExcludedRange[] {
  const ranges: ExcludedRange[] = [];
  const fences = excludeBlocks ? findMarkdownFences(lines) : [];
  let nextFence = 0;
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const fence = fences[nextFence];
    if (fence?.startLine === i) {
      const start = offset;
      const openingEnd = start + lines[i].length + 1;
      while (i < fence.endLineExclusive) {
        offset += lines[i].length + 1;
        i++;
      }
      i--;
      nextFence++;
      const end = offset - 1;
      const bodyStart = Math.min(end, openingEnd);
      const bodyEnd = fence.closed ? end - lines[i].length : end;
      const hasJapanese = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/.test(
        text.slice(bodyStart, bodyEnd)
      );
      ranges.push({
        start, end, type: 'code-block', content: text.slice(start, end), reason: 'コードブロック検出',
        codeBody: { start: bodyStart, end: bodyEnd, hasJapanese },
      });
      continue;
    }

    const line = lines[i];
    if (line.includes('`')) {
      // 同じ長さの次の記号を右から記録する。未対応の記号を短くして再利用しない。
      const runs = Array.from(line.matchAll(/`+/g), m => ({ start: m.index!, width: m[0].length, close: -1 }));
      const next = new Map<number, number>();
      for (let j = runs.length - 1; j >= 0; j--) {
        const run = runs[j];
        run.close = next.get(run.width) ?? -1;
        next.set(run.width, j);
      }
      for (let j = 0; j < runs.length; j++) {
        const run = runs[j];
        if (run.close < 0 || isEscapedAt(line, run.start)) continue;
        // 従来の単一行の三連バッククォートは構造ルール用に記号を残す。
        const block = excludeBlocks && run.width === 3;
        if (block || excludeInline) {
          const start = offset + run.start;
          const end = offset + runs[run.close].start + run.width;
          ranges.push({
            start, end, type: block ? 'code-block' : 'inline-code', content: text.slice(start, end),
            reason: block ? 'コードブロック検出' : 'インラインコード検出',
          });
        }
        j = run.close;
      }
    }
    offset += line.length + 1;
  }
  return ranges;
}

/**
 * テーブルセル内の日本語インラインコードだけは本文として残す。
 */
export function restoreInlineCodeInTables(ranges: ExcludedRange[]): ExcludedRange[] {
  const tableRanges = ranges.filter((r) => r.type === 'table');
  if (tableRanges.length === 0) {
    return ranges;
  }

  const shouldPreserveInlineCode = (inlineCode: ExcludedRange): boolean => {
    const stripped = inlineCode.content.replace(/^`+/, '').replace(/`+$/, '');
    return INLINE_CODE_PRESERVE_IN_TABLE_REGEX.test(stripped);
  };

  return ranges.filter((range) => {
    if (range.type !== 'inline-code') {
      return true;
    }
    if (!shouldPreserveInlineCode(range)) {
      return true;
    }
    return !tableRanges.some((table) => range.start >= table.start && range.end <= table.end);
  });
}
