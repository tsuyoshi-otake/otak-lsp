/**
 * Advanced Rule Context
 * 高度ルール実行時のMarkdown文脈調整を管理する
 */

import {
  AdvancedGrammarRule,
  AdvancedRuleSharedContext,
  RuleContext,
  Sentence
} from '../../../shared/src/advancedTypes';
import { ExcludedRange } from '../../../shared/src/markdownFilterTypes';
import { isNotEmpty } from '../utils/arrayUtils';
import { findClosingParenForMarkdownLink, isEscapedAt } from '../parser/markdownFilter/rangeUtils';
import {
  buildMaskedTextByMaskRanges,
  normalizeRanges,
  sweepFilterByOverlap,
} from '../utils/rangeSweep';

const TABLE_PRESERVED_CHARS: ReadonlySet<string> = new Set(['|', '\\', '-', ':']);

const ORIGINAL_TEXT_FOR_MARKDOWN_STRUCTURE_RULES = new Set<string>([
  'bullet-style-mix',
  'emphasis-style-mix',
  'heading-level-skip',
  'table-column-mismatch',
  'code-block-language'
]);

const ORIGINAL_TEXT_FOR_TABLE_PROSE_RULES = new Set<string>([
  'weak-expression',
  'ambiguous-term',
  'beki-usage',
  'term-notation',
  'kanji-opening',
  'redundant-expression',
  'tautology',
  'okurigana-variant',
  'orthography-variant',
  'katakana-chouon',
  'halfwidth-kana',
  'dash-tilde-normalization',
  'nakaguro-usage'
]);

/**
 * code-block が「自然言語の例文」として書かれているかを判定
 */
export function isProseCodeBlock(range: ExcludedRange): boolean {
  if (range.type !== 'code-block') {
    return false;
  }

  // 単一行の ```code``` は既存互換の「コードブロック」扱いなので除外する
  if (!range.content.includes('\n') && !range.content.includes('\r')) {
    return false;
  }

  const firstLine = range.content.split(/\r?\n/, 1)[0] ?? '';
  const stripped = firstLine.replace(/^\s*(?:>\s*)*/, '');
  const match = stripped.match(/^([`~]{3,})(.*)$/);
  if (!match) {
    return false;
  }

  const info = match[2].trim();
  if (!info) {
    // 言語未指定はコードサンプルであることが多いので除外
    return false;
  }

  const language = info.split(/\s+/)[0].toLowerCase();
  return (
    language === 'markdown' ||
    language === 'md' ||
    language === 'text' ||
    language === 'plaintext' ||
    language === 'txt'
  );
}

/**
 * テーブル範囲に重なる文を除外
 * （Markdownの文法チェックではテーブル全体を対象外にする）
 *
 * 旧実装は `sentences.filter(.some(...))` で O(S×R) だったが、
 * 範囲を正規化したうえで overlap スイープを使うことで O(S+R) に圧縮する。
 */
export function filterOutTableSentences(sentences: Sentence[], excludedRanges: ExcludedRange[]): Sentence[] {
  const tableRanges = excludedRanges.filter((r) => r.type === 'table');
  if (tableRanges.length === 0) {
    return sentences;
  }
  const sortedRanges = normalizeRanges(tableRanges);
  return sweepFilterByOverlap(sentences, sortedRanges, /* keepOverlapping */ false);
}

/**
 * テーブル内のテキストをスペースでマスクする
 * - 文法チェックからテーブル内容を除外するため
 * - 改行と区切り文字（|, \, -, :）は保持して行位置・テーブル構造を崩さない
 *
 * 旧実装は `text.split('')` で N 個の小文字列を割り当てていたが、
 * O(N) のバッファ書き出しに置換して GC 圧を抑える。
 */
export function maskTableContent(text: string, excludedRanges: ExcludedRange[]): string {
  const tableRanges = excludedRanges.filter((r) => r.type === 'table');
  if (tableRanges.length === 0) {
    return text;
  }
  return buildMaskedTextByMaskRanges(text, tableRanges, TABLE_PRESERVED_CHARS);
}

/** 表や箇条書きの手順「〜ます。」は動作主が明らかで、箇条書きの各項目は独立している。 */
function adjustStructuredSentences(
  context: RuleContext,
  excludedRanges: ExcludedRange[],
  rule: 'missing-subject' | 'monotonous-ending'
): Sentence[] {
  const markers = excludedRanges.filter(r =>
    r.type === 'list-marker' || (rule === 'missing-subject' && r.type === 'table'));
  if (!markers.length) return context.sentences;

  const sentences: Sentence[] = [];
  let markerIndex = 0;
  let lineEnd = -1;
  let previousItem = -1;
  for (const sentence of context.sentences) {
    while (markerIndex < markers.length && markers[markerIndex].start <= sentence.start) {
      const marker = markers[markerIndex++];
      lineEnd = marker.type === 'table' ? marker.end : context.documentText.indexOf('\n', marker.end);
      if (lineEnd < 0) lineEnd = context.documentText.length;
    }
    const item = sentence.start < lineEnd ? markerIndex : -1;
    if (rule === 'missing-subject' && item !== -1 && sentence.text.trimEnd().endsWith('ます。')) {
      continue;
    }
    if (rule === 'monotonous-ending' && sentences.length > 0 && item !== previousItem) {
      const start = sentences[sentences.length - 1].end;
      sentences.push(new Sentence({ text: ' ', tokens: [], start, end: start + 1 }));
    }
    sentences.push(sentence);
    previousItem = item;
  }
  return sentences;
}

/**
 * monotonous-ending は「連続」を見るルールのため、Markdownテーブル内では行（=セル）の境界で連続判定をリセットする。
 * - 例: 各行の例文が「...です。」で終わる表だと誤検出しやすい
 * - 一方で 1セル内に複数文がある場合は検出したいので、行内の分割結果は維持する
 */
function insertBoundariesBetweenTableRows(
  sentences: Sentence[],
  documentText: string,
  excludedRanges: ExcludedRange[]
): Sentence[] {
  if (sentences.length < 2) {
    return sentences;
  }

  const tableRanges = excludedRanges.filter((r) => r.type === 'table');
  if (tableRanges.length === 0) {
    return sentences;
  }

  const findTableRange = (offset: number): ExcludedRange | null => {
    for (const range of tableRanges) {
      if (offset >= range.start && offset < range.end) {
        return range;
      }
    }
    return null;
  };

  const hasTableBoundaryBetween = (start: number, end: number): boolean => {
    const safeStart = Math.max(0, Math.min(start, documentText.length));
    const safeEnd = Math.max(safeStart, Math.min(end, documentText.length));
    for (let i = safeStart; i < safeEnd; i++) {
      if (documentText[i] === '\n' || documentText[i] === '\r' ||
          (documentText[i] === '|' && !isEscapedAt(documentText, i))) {
        return true;
      }
    }
    return false;
  };

  const withBoundaries: Sentence[] = [];
  for (let i = 0; i < sentences.length; i++) {
    const current = sentences[i];
    withBoundaries.push(current);

    if (i === sentences.length - 1) {
      break;
    }

    const next = sentences[i + 1];
    const currentTable = findTableRange(current.start);
    const nextTable = findTableRange(next.start);

    const shouldInsertBoundary =
      Boolean(currentTable || nextTable) &&
      (
        currentTable !== nextTable ||
        (currentTable !== null && nextTable !== null && hasTableBoundaryBetween(current.end, next.start))
      );

    if (!shouldInsertBoundary) {
      continue;
    }

    const boundaryStart = Math.max(0, Math.min(current.end, documentText.length));
    const boundaryEnd = Math.min(boundaryStart + 1, documentText.length);
    if (boundaryEnd <= boundaryStart) {
      continue;
    }

    withBoundaries.push(new Sentence({
      text: ' ',
      tokens: [],
      start: boundaryStart,
      end: boundaryEnd
    }));
  }

  return withBoundaries;
}

/**
 * 指定タイプの除外範囲内にある文を「境界」に置き換える
 * - 非本文（コードブロック等）を丸ごと取り除くと、前後の本文が隣接して誤検出が増える可能性がある
 * - そのため、除外区間は「本文セグメントの区切り」として扱う
 */
function replaceSentencesOverlappingExcludedTypesWithBoundary(
  sentences: Sentence[],
  excludedRanges: ExcludedRange[] | undefined,
  types: ExcludedRange['type'][]
): Sentence[] {
  if (!isNotEmpty(excludedRanges)) {
    return sentences;
  }

  const typeSet = new Set(types);
  const targets = excludedRanges.filter((r) => typeSet.has(r.type));
  if (targets.length === 0) {
    return sentences;
  }

  // 旧実装は targets.some(...) で O(S×R) だった。
  // 範囲を正規化してスイープで O(S+R) に圧縮する。
  const sortedTargets = normalizeRanges(targets);
  const isMonotonic = sentences.length < 2 || sentences.every(
    (s, i) => i === 0 || sentences[i - 1].start <= s.start
  );

  const replaced: Sentence[] = [];
  let pendingBoundary = false;
  let rangeIndex = 0;

  for (const sentence of sentences) {
    let overlaps: boolean;
    if (isMonotonic) {
      while (
        rangeIndex < sortedTargets.length &&
        sortedTargets[rangeIndex].end <= sentence.start
      ) {
        rangeIndex++;
      }
      const current = sortedTargets[rangeIndex];
      overlaps = !!current && sentence.start < current.end && sentence.end > current.start;
    } else {
      overlaps = sortedTargets.some(
        (range) => sentence.start < range.end && sentence.end > range.start
      );
    }

    if (!overlaps) {
      pendingBoundary = false;
      replaced.push(sentence);
      continue;
    }

    if (pendingBoundary) {
      continue;
    }

    const end = Math.min(sentence.end, sentence.start + 1);
    replaced.push(new Sentence({
      text: ' ',
      tokens: [],
      start: sentence.start,
      end
    }));
    pendingBoundary = true;
  }

  return replaced;
}

/**
 * ルールごとの文脈（RuleContext）調整
 * - Markdownの非本文（コードブロック等）を「本文」として扱うと誤検出しやすいルールがあるため、ここで除外する
 * - originalShared が渡された場合は documentText 差し替え時に shared も差し替え、
 *   ルールが context.shared.lines を再利用できるようにする（splitLines の重複削減）
 */
export function buildRuleContextForRule(
  rule: AdvancedGrammarRule,
  baseContext: RuleContext,
  excludedRanges?: ExcludedRange[],
  originalText?: string,
  originalShared?: AdvancedRuleSharedContext
): RuleContext {
  if ((rule.name === 'long-sentence' || rule.name === 'sentence-complexity') && excludedRanges) {
    // フィルター後も位置とリンクの括弧は保持される。入れ子の画像リンクも
    // 構文とリンク先のみを除き、表示テキストはそのまま数える。
    const text = baseContext.documentText;
    const hiddenTextRanges: Array<{ start: number; end: number }> = [];
    hiddenTextRanges.push(...excludedRanges.filter(r => r.type === 'html-tag'));
    const codeRanges = normalizeRanges(excludedRanges.filter(r => r.type === 'code-block' || r.type === 'inline-code'));
    const openings: number[] = [];
    let codeIndex = 0;
    for (let i = 0; i < text.length; i++) {
      while (codeIndex < codeRanges.length && codeRanges[codeIndex].end <= i) codeIndex++;
      if (codeIndex < codeRanges.length && codeRanges[codeIndex].start <= i) {
        i = codeRanges[codeIndex].end - 1;
        continue;
      }
      if (text[i] === '\n' || text[i] === '\r') openings.length = 0;
      else if (text[i] === '[' && !isEscapedAt(text, i)) openings.push(i);
      else if (text[i] === ']' && !isEscapedAt(text, i) && openings.length) {
        const opening = openings.pop()!;
        if (text[i + 1] !== '(') continue;
        const close = findClosingParenForMarkdownLink(text, i + 2);
        if (close < 0 || /[\r\n]/.test(text.slice(i, close))) continue;
        const start = opening > 0 && text[opening - 1] === '!' && !isEscapedAt(text, opening - 1) ? opening - 1 : opening;
        hiddenTextRanges.push({ start, end: opening + 1 }, { start: i, end: close + 1 });
        i = close;
      }
    }
    return { ...baseContext, hiddenTextRanges: normalizeRanges(hiddenTextRanges) };
  }
  // Markdown テーブルのマスク（analyzeTables=false）でも、構造/表記の一部ルールは原文を参照したい。
  // - EVALS 表などの「例文」をテーブルに載せるケースで、記号がマスクされると検出できなくなるため
  if (
    ORIGINAL_TEXT_FOR_MARKDOWN_STRUCTURE_RULES.has(rule.name) &&
    typeof originalText === 'string'
  ) {
    return {
      ...baseContext,
      documentText: originalText,
      shared: originalShared ?? baseContext.shared
    };
  }

  // テーブルは既定でマスクされるが、「弱い表現」や「表記ゆれ」などは表セル内の自然言語でも有用なので原文で判定する
  if (
    ORIGINAL_TEXT_FOR_TABLE_PROSE_RULES.has(rule.name) &&
    typeof originalText === 'string'
  ) {
    return {
      ...baseContext,
      documentText: originalText,
      shared: originalShared ?? baseContext.shared
    };
  }

  if ((rule.name === 'monotonous-ending' || rule.name === 'missing-subject') && excludedRanges) {
    const sentences = adjustStructuredSentences(baseContext, excludedRanges, rule.name);
    return {
      ...baseContext,
      sentences: rule.name === 'monotonous-ending'
        ? insertBoundariesBetweenTableRows(sentences, baseContext.documentText, excludedRanges)
        : sentences
    };
  }

  // Markdownコードブロック内の文を本文扱いしない（誤検出抑止）
  if (rule.name === 'conjunction-repetition' || rule.name === 'adversative-ga') {
    const codeBlockRanges = excludedRanges?.filter((r) => r.type === 'code-block') ?? [];
    const codeBlocksToExclude = codeBlockRanges.filter((r) => !isProseCodeBlock(r));
    return {
      ...baseContext,
      sentences: replaceSentencesOverlappingExcludedTypesWithBoundary(baseContext.sequenceSentences ?? baseContext.sentences, codeBlocksToExclude, ['code-block'])
    };
  }

  return baseContext;
}
