/**
 * インライン抑制ディレクティブ
 *
 * 文書中のコメントに書いた指示で、特定行・特定ルールの診断を抑制する。
 * Markdown の HTML コメント・各言語のコメントいずれの中に書いてもよい
 * （生テキストを行単位で走査し、コメント構文には依存しない）。
 *
 * 対応するディレクティブ:
 *   otak-lsp-disable-next-line [code ...]   次の行の診断を抑制
 *   otak-lsp-disable-line      [code ...]   同じ行の診断を抑制
 *   otak-lsp-block-line        N code       直後のMarkdown表・フェンスのN行目だけ抑制
 *   otak-lsp-disable           [code ...]   この行以降の診断を抑制（enable まで）
 *   otak-lsp-enable            [code ...]   抑制を解除
 *
 * code（診断コード / ルールID。例: noun-chain, term-notation）は省略可能で、
 * 省略時はそのスコープの全ルールを抑制する。複数指定はスペース/カンマ区切り。
 * code 列の後ろに ` -- 理由` のような説明を書いてもよい（最初の非コードトークンで打ち切る）。
 *
 * 例:
 *   <!-- otak-lsp-disable-next-line orthography-variant -- 法令用語の引用 -->
 *   // otak-lsp-disable-line term-notation
 */

import { computeLineStarts, offsetToLineAndCharacter } from '../utils/lineStarts';
import { anyRangeContainsPoint, findContainingRange, normalizeRanges, Range } from '../utils/rangeSweep';

export type DirectiveKind = 'disable-next-line' | 'disable-line' | 'disable' | 'enable';

/**
 * ディレクティブとして認める文字オフセット範囲（言語別のコメント範囲）。
 * includeRanges 指定時は範囲内のみディレクティブとみなし、
 * excludeRanges（コードフェンス等）はさらにそれを打ち消す。
 * 両方未指定時は行内位置ルール（行頭・コメント記号直後）で判定する。
 */
export interface DirectiveScopeOptions {
  /** 開始順、重複なしの実コメント範囲。 */
  includeRanges?: readonly Range[];
  excludeRanges?: { start: number; end: number }[];
  /** Markdownでのみ設定。表と複数行のコードフェンスの範囲。 */
  markdownBlocks?: readonly Range[];
}

/** 構文は合致したが無効と判定されたディレクティブ */
export interface InvalidDirective {
  /** 0始まりの行番号 */
  line: number;
  /** ディレクティブ種別 */
  kind: DirectiveKind;
  /** 無効の原因となったトークン */
  offendingToken: string;
}

/** 抑制判定器 */
export interface SuppressionScan {
  /** 1件でもディレクティブが存在したか（存在しなければフィルタを丸ごとスキップできる） */
  readonly hasDirectives: boolean;
  /** 無効と判定されたディレクティブ行（警告用） */
  readonly invalidDirectives: InvalidDirective[];
  /** 既存の有効な disable-line に別コードを追加できる位置（行番号 → UTF-16オフセット）。 */
  readonly lineCodeInsertions: ReadonlyMap<number, number>;
  /** 指定行(0始まり)・コードの診断が抑制対象か */
  isSuppressed(line: number, code: string): boolean;
}

interface BlockRange {
  start: number;
  /** 排他的上限（この行は含まない） */
  end: number;
  /** null = 全コード */
  codes: Set<string> | null;
}

// コードらしいトークン（kebab-case 小文字）。これに合致する先頭トークン列をコードとみなす。
export const CODE_TOKEN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const BLOCK_LINE_RE = /^\s*<!--\s*otak-lsp-block-line\s+([1-9]\d*)\s+(\S+)\s*-->\s*$/;
// ディレクティブ本体。長いキーワードを先に並べる（leftmost-longest 相当）。
const DIRECTIVE_RE = /otak-lsp-(disable-next-line|disable-line|disable|enable)\b/g;

/**
 * ディレクティブ行の残り（キーワード以降）からコード列を抽出する。
 * コメント閉じ記号（--> / ​*​/）は除去する。
 * コード列は先頭からの連続した kebab-case トークン。`--` 以降は理由テキストとして無視する。
 * コードでも理由マーカーでもないトークンが現れた場合は「ユーザーの意図が読み取れない」
 * ため、誤って全抑制へ拡大しないようディレクティブ全体を無効とする。
 */
interface ParsedCodes {
  codes: string[];
  /** 無効の原因となったトークン（あればディレクティブ無効） */
  invalidToken?: string;
}

function parseCodes(rest: string): ParsedCodes {
  const cleaned = rest.replace(/--+>/g, ' ').replace(/\*\//g, ' ').trim();
  if (!cleaned) return { codes: [] };
  const tokens = cleaned.split(/[\s,]+/).filter(Boolean);
  const codes: string[] = [];
  for (const token of tokens) {
    if (token.startsWith('--')) {
      break; // 理由テキスト以降は無視
    }
    if (CODE_TOKEN.test(token)) {
      codes.push(token);
    } else {
      return { codes: [], invalidToken: token };
    }
  }
  return { codes };
}

// ディレクティブ位置の判定:
//  - 行頭（空白のみ）またはコメント記号のみからなる前置部 … `// otak-lsp-...`, `<!-- otak-lsp-...`, `* otak-lsp-...`
//  - 直前がコメント開始記号 … 行中コメント `対象文 // otak-lsp-...`
// これ以外（`これはotak-lsp-disableの説明` のような本文中の言及）はディレクティブとみなさない。
const COMMENT_ONLY_PREFIX = /^[\s/*#<!>\-]*$/;
const COMMENT_TAIL = /(\/\/|<!--|\/\*|#)\s*$/;

/** 文字列や例示の中に同じ語が先に出ても、その後の実コメントを見落とさない。 */
function findDirective(line: string, start: number, included: readonly Range[] | undefined, excluded: readonly Range[]) {
  let previousEnd = 0;
  for (const match of line.matchAll(DIRECTIVE_RE)) {
    const index = match.index ?? 0;
    // 2個目以降は行頭扱いにならない。前のキーワードまで戻れば前置記号を判定できる。
    const prefix = line.slice(previousEnd, index);
    const atLineStart = previousEnd === 0 && COMMENT_ONLY_PREFIX.test(prefix);
    previousEnd = index + match[0].length;
    if (!atLineStart && !COMMENT_TAIL.test(prefix)) continue;
    const offset = start + index;
    const comment = included && findContainingRange(included, offset);
    if (included && !comment) continue;
    if (anyRangeContainsPoint(excluded, offset)) continue;
    // 行の途中で閉じるブロックコメントの後のコードは指示に含めない。
    const keywordEnd = offset + match[0].length;
    const rest = line.slice(previousEnd, comment ? comment.end - start : undefined);
    return { kind: match[1] as DirectiveKind, keywordEnd, rest };
  }
  return undefined;
}

/**
 * 生テキストから抑制ディレクティブを走査する。
 */
export function parseSuppressionDirectives(text: string, scope?: DirectiveScopeOptions): SuppressionScan {
  const lineCodeInsertions = new Map<number, number>();
  // 高速パス: ディレクティブの痕跡が無ければ何もしない
  const hasBlockLines = scope?.markdownBlocks?.length && text.includes('otak-lsp-block-line');
  if (!hasBlockLines && !text.includes('otak-lsp-disable') && !text.includes('otak-lsp-enable')) {
    return { hasDirectives: false, invalidDirectives: [], lineCodeInsertions, isSuppressed: () => false };
  }

  const lines = text.split('\n');
  const lineStarts = computeLineStarts(text);
  const excluded = normalizeRanges(scope?.excludeRanges ?? []);
  const lineAll = new Set<number>();
  const lineCodes = new Map<number, Set<string>>();
  const blocks: BlockRange[] = [];

  let allBlockStart = -1;
  const codeBlockStart = new Map<string, number>();
  let hasDirectives = false;
  const invalidDirectives: InvalidDirective[] = [];

  const addLineSuppress = (target: number, codes: string[]) => {
    if (target < 0) return;
    if (codes.length === 0) {
      lineAll.add(target);
    } else {
      const set = lineCodes.get(target) ?? new Set<string>();
      for (const c of codes) set.add(c);
      lineCodes.set(target, set);
    }
  };

  // 表やコード例の内容を変えず、直前に連続する専用コメントだけをそのブロックに関連付ける。
  // 行の削除などで相対位置が範囲外になっても、後続の本文には適用しない。
  const blockStarts = new Map<number, number>();
  if (hasBlockLines) {
    for (const block of scope?.markdownBlocks ?? []) {
      const first = offsetToLineAndCharacter(lineStarts, block.start).line;
      let i = first;
      while (i > 0) {
        const match = BLOCK_LINE_RE.exec(lines[i - 1]);
        if (!match || !CODE_TOKEN.test(match[2]) || anyRangeContainsPoint(excluded, lineStarts[i - 1])) break;
        i--;
        const target = first + Number(match[1]) - 1;
        if (target < lines.length && lineStarts[target] < block.end) {
          addLineSuppress(target, [match[2]]);
          hasDirectives = true;
        }
      }
      // もともと見出し行を対象にしていた disable-next-line も保持する。
      if (i < first) blockStarts.set(i, first);
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const directive = findDirective(lines[i], lineStarts[i], scope?.includeRanges, excluded);
    if (!directive) continue;
    const { kind, keywordEnd, rest } = directive;
    hasDirectives = true;
    const parsed = parseCodes(rest);
    if (parsed.invalidToken !== undefined) {
      invalidDirectives.push({ line: i, kind, offendingToken: parsed.invalidToken });
      continue;
    }
    const codes = parsed.codes;

    switch (kind) {
      case 'disable-next-line':
        addLineSuppress(blockStarts.get(i + 1) ?? i + 1, codes);
        break;
      case 'disable-line':
        if (codes.length > 0) lineCodeInsertions.set(i, keywordEnd);
        addLineSuppress(i, codes);
        break;
      case 'disable':
        if (codes.length === 0) {
          if (allBlockStart < 0) allBlockStart = i;
        } else {
          for (const c of codes) {
            if (!codeBlockStart.has(c)) codeBlockStart.set(c, i);
          }
        }
        break;
      case 'enable':
        if (codes.length === 0) {
          // 全解除
          if (allBlockStart >= 0) {
            blocks.push({ start: allBlockStart, end: i + 1, codes: null });
            allBlockStart = -1;
          }
          for (const [c, st] of codeBlockStart) {
            blocks.push({ start: st, end: i + 1, codes: new Set([c]) });
          }
          codeBlockStart.clear();
        } else {
          for (const c of codes) {
            const st = codeBlockStart.get(c);
            if (st !== undefined) {
              blocks.push({ start: st, end: i + 1, codes: new Set([c]) });
              codeBlockStart.delete(c);
            }
          }
        }
        break;
    }
  }

  // 未終了の disable ブロックは文末まで適用
  if (allBlockStart >= 0) {
    blocks.push({ start: allBlockStart, end: lines.length, codes: null });
  }
  for (const [c, st] of codeBlockStart) {
    blocks.push({ start: st, end: lines.length, codes: new Set([c]) });
  }

  return {
    hasDirectives,
    invalidDirectives,
    lineCodeInsertions,
    isSuppressed(line: number, code: string): boolean {
      if (lineAll.has(line)) return true;
      const codes = lineCodes.get(line);
      if (codes && codes.has(code)) return true;
      for (const block of blocks) {
        if (line >= block.start && line < block.end && (block.codes === null || block.codes.has(code))) {
          return true;
        }
      }
      return false;
    },
  };
}

/**
 * 抑制スキャンを診断列に適用する。
 * code を持たない診断は行レベル（全コード抑制）のみ対象。
 */
export function applySuppressions<T extends { range: { start: { line: number } }; code?: string | number }>(
  diagnostics: T[],
  scan: SuppressionScan
): T[] {
  if (!scan.hasDirectives) return diagnostics;
  return diagnostics.filter((diag) => {
    const code = diag.code === undefined ? '' : String(diag.code);
    return !scan.isSuppressed(diag.range.start.line, code);
  });
}
