import type { CommentRange } from '../../../shared/src/types';
import type { ExcludedRange } from '../../../shared/src/markdownFilterTypes';
import type { DirectiveScopeOptions } from '../grammar/suppressionDirectives';

/**
 * 抑制ディレクティブの走査範囲を言語別に決める。
 * - markdown: HTML コメント（<!-- -->）内のみ、コードブロック等の除外範囲は除く。
 * - コード言語: CommentExtractor が抽出した実コメント内のみ
 *   （文字列リテラル内の "// otak-lsp-..." 等はディレクティブにしない）。
 * - plaintext: コメント構文が無いため行内位置ルールに委ねる（undefined）。
 */
export function buildDirectiveScope(
  text: string,
  languageId: string,
  commentRanges: CommentRange[],
  excludedRanges: ExcludedRange[],
  quoteRanges: ExcludedRange[] = [],
): DirectiveScopeOptions | undefined {
  if (languageId === 'plaintext') {
    return quoteRanges.length > 0 ? { excludeRanges: quoteRanges } : undefined;
  }
  if (languageId === 'markdown') {
    const includeRanges: { start: number; end: number }[] = [];
    const re = /<!--[\s\S]*?-->/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      includeRanges.push({ start: m.index, end: m.index + m[0].length });
    }
    // 単一行のインラインフェンスはその行の末尾に指示を書ける。
    const markdownBlocks = excludedRanges.filter(r => r.type === 'table' || r.codeBody !== undefined);
    return { includeRanges, excludeRanges: [...excludedRanges, ...quoteRanges], markdownBlocks };
  }
  // Python の文書文字列は校正対象だが、コメント指示や編集を許可しない。
  const includeRanges = languageId === 'python' ? commentRanges.filter(r => r.type === 'line') : commentRanges;
  return { includeRanges, excludeRanges: quoteRanges };
}
