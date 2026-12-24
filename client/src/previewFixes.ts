import * as vscode from 'vscode';

interface Position { line: number; character: number }
interface PreviewEdit {
  oldText: string;
  newText: string;
  range: { start: Position; end: Position };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

function isPosition(value: unknown): value is Position {
  return isRecord(value) && Number.isSafeInteger(value.line) && Number.isSafeInteger(value.character)
    && Number(value.line) >= 0 && Number(value.character) >= 0;
}

function isEdit(value: unknown): value is PreviewEdit {
  return isRecord(value) && typeof value.oldText === 'string' && value.oldText.length > 0
    && typeof value.newText === 'string' && value.newText !== value.oldText
    && !/[\r\n\0]/u.test(value.newText) && isRecord(value.range)
    && isPosition(value.range.start) && isPosition(value.range.end)
    && value.range.start.line === value.range.end.line;
}

/** 同じ版の本文・範囲・元の語句を照合し、差分表示と適用に同じ編集を使う。 */
export function preparePreview(document: vscode.TextDocument, payload: unknown) {
  if (!isRecord(payload) || payload.uri !== document.uri.toString() || payload.version !== document.version
    || !Array.isArray(payload.edits) || !payload.edits.length || !payload.edits.every(isEdit)) return;

  const text = document.getText();
  const parts: string[] = [];
  const changes = new vscode.WorkspaceEdit();
  let offset = 0;
  for (const edit of payload.edits) {
    const { start, end } = edit.range;
    const range = new vscode.Range(start.line, start.character, end.line, end.character);
    const a = document.offsetAt(range.start);
    const b = document.offsetAt(range.end);
    // offsetAt は範囲外の位置を丸めるため、逆変換も照合する。
    if (end.character <= start.character || a < offset || !document.positionAt(a).isEqual(range.start)
      || !document.positionAt(b).isEqual(range.end) || text.slice(a, b) !== edit.oldText) return;
    parts.push(text.slice(offset, a), edit.newText);
    changes.replace(document.uri, range, edit.newText);
    offset = b;
  }
  parts.push(text.slice(offset));
  return { changes, after: parts.join(''), count: payload.edits.length, version: document.version };
}

let sequence = 0;

/** 読み取り専用の比較を開く。プレビューを閉じるか、確認中に元の文書が変われば適用しない。 */
export async function previewFixes(payload: unknown): Promise<void> {
  const document = vscode.window.activeTextEditor?.document;
  const preview = document && preparePreview(document, payload);
  if (!document || !preview) {
    void vscode.window.showWarningMessage('修正対象が一致しません。本文で修正案を選び直してください。');
    return;
  }
  const title = 'otak-lsp 修正プレビュー（' + preview.count + '件）';
  const scheme = 'otak-lsp-preview-' + (++sequence);
  const uri = vscode.Uri.from({ scheme, path: document.uri.path });
  const provider = vscode.workspace.registerTextDocumentContentProvider(scheme, {
    provideTextDocumentContent: () => preview.after,
  });
  let closed = false;
  const listener = vscode.workspace.onDidCloseTextDocument(doc => {
    if (doc === document || doc.uri.toString() === uri.toString()) closed = true;
  });
  try {
    await vscode.commands.executeCommand('vscode.diff', document.uri, uri, title, { preview: true });
    const answer = await vscode.window.showInformationMessage(
      title + ' の変更を適用しますか？', '適用', 'キャンセル'
    );
    if (answer !== '適用') return;
    if (closed || document.isClosed || document.version !== preview.version) {
      void vscode.window.showWarningMessage('文書が変わったため修正を中止しました。修正案を選び直してください。');
      return;
    }
    if (!await vscode.workspace.applyEdit(preview.changes)) {
      void vscode.window.showWarningMessage('変更を適用できませんでした。文書の状態を確認してください。');
    }
  } catch {
    void vscode.window.showErrorMessage('修正プレビューを処理できませんでした。文書の状態を確認してください。');
  } finally {
    listener.dispose();
    provider.dispose();
  }
}
