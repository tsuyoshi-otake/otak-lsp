/**
 * CodeAction プロバイダー
 * Issue #24: 診断に添付された修正候補（suggestions）を利用者へ届け、
 * 「この行の診断を抑制する」クイックフィックスを提供する。
 *
 * 安全性の方針:
 * - 修正案の説明と、現行の発行済み診断から復元できる編集を区別する。
 * - 抑制アクションはコメント内か本文の境界だけを編集し、文字列・表・コード例は変更しない。
 * - 編集は OptionalVersionedTextDocumentIdentifier で文書versionを明示し、
 *   候補表示後に文書が変更されていたら適用側が拒否できるようにする。
 * - 診断に含まれる documentVersion が現在の文書versionと異なる場合は
 *   古い診断への適用を防ぐためアクションを返さない。
 * - インフラ用のマーカー診断（解析スキップ/省略/無効ディレクティブ警告）は
 *   抑制ディレクティブの対象外なので抑制アクションを出さない。
 */

import {
  CodeAction,
  CodeActionKind,
  Command,
  Diagnostic,
  OptionalVersionedTextDocumentIdentifier,
  TextDocumentEdit,
  TextEdit,
  WorkspaceEdit,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { CODE_TOKEN, parseSuppressionDirectives } from '../grammar/suppressionDirectives';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { buildDirectiveScope } from './suppressionScope';
import { anyRangeOverlaps, findContainingRange, normalizeRanges } from '../utils/rangeSweep';
import { buildCorrectionActions, matchPublishedDiagnostics } from './correctionActions';

/** otak-lsp が発行する診断の source 値 */
const OTAK_SOURCES = new Set(['otak-lsp', 'otak-lsp-advanced', 'otak-lsp-proofreading']);

/** 抑制アクションを出さないインフラ用診断コード（ディレクティブで抑制されない） */
const INFRA_CODES = new Set(['analysis-skipped', 'diagnostics-truncated', 'otak-lsp-invalid-directive']);

/** 診断の data に添付される拡張ペイロード（documentAnalyzer が設定） */
interface DiagnosticData {
  suggestions?: unknown;
  documentVersion?: unknown;
}

/** 表示できる修正案の最大件数（診断1件あたり） */
const MAX_SUGGESTION_ACTIONS = 3;

/** 修正案タイトルの最大文字数 */
const MAX_SUGGESTION_TITLE_LENGTH = 60;

/**
 * 言語IDに応じたディレクティブコメント形式を返す。
 * Markdown/プレーンテキストは HTML コメント、その他のコード言語はラインコメント。
 */
function directiveComment(languageId: string, code: string): string {
  const directive = `otak-lsp-disable-line ${code}`;
  if (languageId === 'markdown' || languageId === 'plaintext') {
    return ` <!-- ${directive} -->`;
  }
  if (languageId === 'python') {
    return ` # ${directive}`;
  }
  return ` // ${directive}`;
}

/** 抑制と本文修正で文書の走査を共有する。コードや文字列を校正の編集対象にしない。 */
function createActionScope(document: TextDocument) {
  const { languageId } = document;
  const text = document.getText();
  const lines = text.split('\n');
  const prose = languageId === 'markdown' || languageId === 'plaintext';
  const comments = prose ? [] : new CommentExtractor().extract(text, languageId);
  const ranges = languageId === 'markdown' ? new MarkdownFilter().getExcludedRanges(text) : [];
  const scope = buildDirectiveScope(languageId, comments, ranges);
  const scan = parseSuppressionDirectives(text, scope);

  const excluded = normalizeRanges(ranges);
  const canEdit = (start: number, end: number): boolean => {
    if (prose) return !anyRangeOverlaps(excluded, start, end);
    const comment = findContainingRange(scope?.includeRanges ?? [], start);
    return comment !== undefined && end <= comment.end;
  };

  const suppress = (start: Diagnostic['range']['start'], code: string): TextEdit | undefined => {
    const line = start.line;
    const content = lines[line]?.replace(/\r$/, '');
    if (content === undefined || scan.isSuppressed(line, code)) return undefined;
    const lineStart = document.offsetAt({ line, character: 0 });
    const block = findContainingRange(scope?.markdownBlocks ?? [], lineStart);
    if (block) {
      const position = document.positionAt(block.start);
      const row = line - position.line + 1;
      const eol = lines[position.line].endsWith('\r') ? '\r\n' : '\n';
      return TextEdit.insert(position, `<!-- otak-lsp-block-line ${row} ${code} -->${eol}`);
    }

    let end = lineStart + content.length;
    let suffix = '';
    if (!prose) {
      const comment = findContainingRange(scope?.includeRanges ?? [], document.offsetAt(start));
      if (!comment) return undefined;
      // 閉じ記号の後にテンプレート文字列などが続く場合も、必ず実コメント内に挿入する。
      if (text.startsWith('/*', comment.start) && comment.end <= end && text.startsWith('*/', comment.end - 2)) {
        end = comment.end - 2;
        suffix = ' ';
      } else {
        end = Math.min(end, comment.end);
      }
    }
    const existing = scan.lineCodeInsertions.get(line);
    if (existing !== undefined) {
      return TextEdit.insert(document.positionAt(existing), ` ${code}`);
    }
    return TextEdit.insert(document.positionAt(end), directiveComment(languageId, code) + suffix);
  };
  return { suppress, canEdit };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * 文書と、コードアクション要求に含まれる診断からクイックフィックスを構築する。
 */
export function buildCodeActions(
  document: TextDocument,
  diagnostics: Diagnostic[],
  published?: readonly Diagnostic[]
): CodeAction[] {
  const actions: CodeAction[] = [];
  if (diagnostics.length === 0) return actions;
  // 既存の呼び出し元には表示と抑制だけを許す。公開済みの一覧がある場合は必ず照合する。
  const requested = published ? matchPublishedDiagnostics(diagnostics, published) : diagnostics;
  let scope: ReturnType<typeof createActionScope> | undefined;

  for (const diag of requested) {
    const source = typeof diag.source === 'string' ? diag.source : '';
    if (!OTAK_SOURCES.has(source)) {
      continue;
    }

    // 古い文書versionに由来する診断にはアクションを提供しない。
    // （documentVersion 未設定の診断は従来どおり提供する）
    const data: DiagnosticData = isObject(diag.data) ? diag.data : {};
    if (typeof data.documentVersion === 'number' && data.documentVersion !== document.version) {
      continue;
    }

    // 1) この行のこの診断コードだけを抑制するアクション。
    //    インフラ用マーカー（抑制不可）と、ディレクティブに安全に埋め込めない
    //    コード（改行・記号混入など）は対象外。
    const code = typeof diag.code === 'string' ? diag.code : '';
    const dictionaryNotice = source === 'otak-lsp' && (code === 'dictionary-check-failed' || code === 'dictionary-truncated');
    let suppression: TextEdit | undefined;
    if (CODE_TOKEN.test(code) && !INFRA_CODES.has(code) && !dictionaryNotice) {
      scope ??= createActionScope(document);
      suppression = scope.suppress(diag.range.start, code);
    }
    if (suppression) {
      const edit: WorkspaceEdit = {
        documentChanges: [
          TextDocumentEdit.create(
            OptionalVersionedTextDocumentIdentifier.create(document.uri, document.version),
            [suppression]
          ),
        ],
      };
      actions.push({
        title: `この行の診断を抑制: ${code}`,
        kind: CodeActionKind.QuickFix,
        diagnostics: [diag],
        edit,
      });
    }

    // 2) 曖昧な提案も含めて従来の説明を残す。
    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions.filter((s): s is string => typeof s === 'string' && s.length > 0)
      : [];
    for (const suggestion of suggestions.slice(0, MAX_SUGGESTION_ACTIONS)) {
      const short = suggestion.length > MAX_SUGGESTION_TITLE_LENGTH
        ? `${suggestion.slice(0, MAX_SUGGESTION_TITLE_LENGTH - 1)}…`
        : suggestion;
      actions.push({
        title: `修正案: ${short}`,
        kind: CodeActionKind.QuickFix,
        diagnostics: [diag],
        command: Command.create('修正案を表示', 'otakLsp.showSuggestion', suggestion),
      });
    }
  }

  if (published && scope) {
    for (const action of buildCorrectionActions(document, requested, published, scope.canEdit)) {
      actions.push(action);
    }
  }
  return actions;
}
