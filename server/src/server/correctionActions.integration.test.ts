import { TextDocumentEdit } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { resolveConfiguration } from './configManager';
import { createDocumentAnalyzer } from './documentAnalyzer';
import { buildCodeActions } from './codeActionProvider';

describe('実際の診断から作ったクイックフィックス', () => {
  const analyzer = createDocumentAnalyzer(
    new MeCabAnalyzer(), new CommentExtractor(), new MarkdownFilter(), new TokenFilter(),
    new GrammarChecker(), new AdvancedRulesManager(), new ProofreadingRulesManager()
  );

  async function analyze(doc: TextDocument) {
    const settings = resolveConfiguration({});
    const result = await analyzer.analyze(doc, settings.config, settings.advancedConfig, false,
      undefined, undefined, settings.proofreadingConfig);
    expect(result.status).toBe('completed');
    return result.diagnostics;
  }

  it('重複する句点を1文字だけ取り除き、再解析で指摘が消える', async () => {
    const doc = TextDocument.create('file:///single.md', 'markdown', 42, '次の予定です。\r\n😀本日は休みです。。');
    const diagnostics = await analyze(doc);
    const target = diagnostics.filter(d => d.code === 'duplicate-punctuation');
    expect(target).toHaveLength(1);
    const actions = buildCodeActions(doc, target, diagnostics);
    const change = actions.find(a => a.title.startsWith('修正を適用'))?.edit?.documentChanges?.[0];
    if (!TextDocumentEdit.is(change)) throw new Error('単発修正がありません。');
    const fixed = TextDocument.applyEdits(doc, change.edits);
    expect(fixed).toBe('次の予定です。\r\n😀本日は休みです。');
    const updated = TextDocument.create(doc.uri, doc.languageId, doc.version + 1, fixed);
    expect((await analyze(updated)).some(d => d.code === 'duplicate-punctuation')).toBe(false);
    expect(buildCodeActions(updated, target, diagnostics)).toEqual([]);
  }, 20000);

  it('技術用語を文書全体で統一しても、コードと抑制された行はそのまま残る', async () => {
    const lines = [
      'Javascriptの説明です。', '例は `Javascript` です。', '<!-- otak-lsp-disable-next-line term-notation -->',
      'Javascriptと書きます。', '😀Javascriptの資料です。',
    ];
    const doc = TextDocument.create('file:///batch.md', 'markdown', 7, lines.join('\r\n'));
    const diagnostics = await analyze(doc);
    const targets = diagnostics.filter(d => d.code === 'term-notation');
    expect(targets.map(d => d.range.start.line)).toEqual([0, 4]);
    const actions = buildCodeActions(doc, [targets[0]], diagnostics);
    const batch = actions.find(a => a.title.includes('一括プレビュー'));
    expect(batch?.command?.command).toBe('otakLsp.previewFixes');
    expect(batch?.edit).toBeUndefined();
    const fixed = TextDocument.applyEdits(doc, batch?.command?.arguments?.[0].edits);
    expect(fixed).toBe(['JavaScriptの説明です。', ...lines.slice(1, 4), '😀JavaScriptの資料です。'].join('\r\n'));
    const updated = TextDocument.create(doc.uri, doc.languageId, 8, fixed);
    expect((await analyze(updated)).some(d => d.code === 'term-notation')).toBe(false);
  }, 20000);
});
