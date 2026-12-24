import * as vscode from 'vscode';
import { preparePreview, previewFixes } from './previewFixes';

jest.mock('vscode', () => ({
  Range: class {
    constructor(public a: number, public b: number, public c: number, public d: number) {}
    get start() { return { line: this.a, character: this.b }; }
    get end() { return { line: this.c, character: this.d }; }
  },
  WorkspaceEdit: class { replace = jest.fn(); },
  Uri: { from: ({ scheme }: { scheme: string }) => ({ toString: () => scheme }) },
  commands: { executeCommand: jest.fn() },
  window: { showInformationMessage: jest.fn(), showWarningMessage: jest.fn(), showErrorMessage: jest.fn() },
  workspace: {
    applyEdit: jest.fn(), onDidCloseTextDocument: jest.fn(), registerTextDocumentContentProvider: jest.fn(),
  },
}), { virtual: true });

function setup() {
  jest.resetAllMocks();
  const uri = 'file:///sample.md';
  const document = {
    version: 3, uri: { toString: () => uri, path: '/sample.md' },
    getText: () => '😀私はは書いた。君はは読んだ。',
    offsetAt: (p: vscode.Position) => Math.min(16, p.character),
    positionAt: (n: number) => ({ isEqual: (p: vscode.Position) => !p.line && p.character === n }),
  };
  Object.assign(vscode.window, { activeTextEditor: { document } });
  const dispose = jest.fn();
  (vscode.workspace.onDidCloseTextDocument as jest.Mock).mockReturnValue({ dispose });
  (vscode.workspace.registerTextDocumentContentProvider as jest.Mock).mockReturnValue({ dispose });
  (vscode.workspace.applyEdit as jest.Mock).mockResolvedValue(true);
  const edit = (character: number) => ({
    oldText: 'はは', newText: 'は',
    range: { start: { line: 0, character }, end: { line: 0, character: character + 2 } },
  });
  const payload = { uri, version: 3, edits: [edit(3), edit(10)] };
  return { payload, document, dispose, edit };
}

describe('修正の差分プレビュー', () => {
  it('UTF-16の2箇所を同一の編集で表示し、承認後に一度適用する', async () => {
    const { payload, dispose } = setup();
    (vscode.window.showInformationMessage as jest.Mock).mockResolvedValue('適用');
    await previewFixes(payload);
    const provider = (vscode.workspace.registerTextDocumentContentProvider as jest.Mock).mock.calls[0][1];
    expect(provider.provideTextDocumentContent()).toBe('😀私は書いた。君は読んだ。');
    expect((vscode.commands.executeCommand as jest.Mock).mock.calls[0][0]).toBe('vscode.diff');
    expect(vscode.workspace.applyEdit).toHaveBeenCalledTimes(1);
    expect((vscode.workspace.applyEdit as jest.Mock).mock.calls[0][0].replace).toHaveBeenCalledTimes(2);
    expect(dispose).toHaveBeenCalledTimes(2);
  });

  it.each(['取消', '変更', '閉じる', '例外'])('%sの場合は適用せずに後始末する', async mode => {
    const { payload, document, dispose } = setup();
    (vscode.window.showInformationMessage as jest.Mock).mockImplementation(async () => {
      if (mode === '変更') document.version++;
      if (mode === '閉じる') (vscode.workspace.onDidCloseTextDocument as jest.Mock).mock.calls[0][0](document);
      if (mode === '例外') throw new Error('表示失敗');
      return mode === '取消' ? 'キャンセル' : '適用';
    });
    await previewFixes(payload);
    expect(vscode.workspace.applyEdit).not.toHaveBeenCalled();
    expect(dispose).toHaveBeenCalledTimes(2);
    if (mode === '例外') expect(vscode.window.showErrorMessage).toHaveBeenCalled();
  });

  it('別文書、旧版、矛盾した置換や範囲を拒否する', () => {
    const { payload, document, edit } = setup();
    for (const change of [
      { uri: 'file:///b' }, { version: 2 }, { edits: [edit(3), edit(3)] }, { edits: [edit(17)] },
      { edits: [{ ...edit(3), oldText: 'がが' }] }, { edits: [{ ...edit(3), newText: '\n' }] },
    ]) {
      expect(preparePreview(document as unknown as vscode.TextDocument, { ...payload, ...change })).toBeUndefined();
    }
  });
});
