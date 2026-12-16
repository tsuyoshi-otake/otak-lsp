/**
 * Issue #26: 実際の言語別抽出・Markdownフィルターから抑制適用までを検証する。
 * includeRangesをfixtureで正解に設定せず、本番の境界をそのまま通す。
 */
import { TextDocument } from 'vscode-languageserver-textdocument';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { createDocumentAnalyzer } from './documentAnalyzer';
import { resolveConfiguration } from './configManager';
import { buildCodeActions } from './codeActionProvider';
import { TextDocumentEdit, TextEdit } from 'vscode-languageserver/node';

describe('Issue #26: 言語抽出と診断抑制の接続', () => {
  const snapshot = resolveConfiguration({});
  const analyzer = createDocumentAnalyzer(
    new MeCabAnalyzer(), new CommentExtractor(), new MarkdownFilter(),
    new TokenFilter(), new GrammarChecker(), new AdvancedRulesManager(), new ProofreadingRulesManager()
  );
  const sentence = '私はは学校に行きます。';
  const analyze = (target: TextDocument) => analyzer.analyze(
    target, snapshot.config, snapshot.advancedConfig, false,
    undefined, undefined, snapshot.proofreadingConfig
  );

  async function suppress(doc: TextDocument, code: string, line: number): Promise<TextDocument> {
    const before = await analyze(doc);
    const target = before.diagnostics.find(d => d.code === code && d.range.start.line === line);
    if (!target) throw new Error(`対象の診断がありません ${code} (行 ${line})`);
    const edit = buildCodeActions(doc, [target]).find(a => a.edit)?.edit?.documentChanges?.[0];
    if (!TextDocumentEdit.is(edit)) throw new Error('版付き文書編集が必要');
    expect(edit.textDocument).toEqual({ uri: doc.uri, version: doc.version });
    return TextDocument.create(doc.uri, doc.languageId, doc.version + 1,
      TextDocument.applyEdits(doc, edit.edits as TextEdit[]));
  }

  it.each([
    ['typescript', 'const re = /["]/;'],
    ['javascript', 'const re = /["]/;'],
    ['rust', 'let r#type = 1;'],
    ['rust', "let quote = '\"';"],
  ])('%s の %s の後も実コメントの診断とトークン位置を維持する', async (language, prefix) => {
    const text = prefix + '\r\n// ' + sentence;
    const result = await analyze(TextDocument.create('file:///comments', language, 1, text));
    expect(result.status).toBe('completed');
    expect(result.diagnostics.find(d => d.code === 'double-particle')?.range.start.line).toBe(1);
    expect(result.tokens.some(t => t.surface === '私' && t.start === text.indexOf('私'))).toBe(true);
  }, 20000);

  it.each(['msg = """', '"""'])('Pythonの %s にある指示は後続のコメントに効かず、文字列内を編集しない', async opening => {
    const text = [opening, sentence, '# otak-lsp-disable', '"""', '# ' + sentence].join('\n');
    const doc = TextDocument.create('file:///code.py', 'python', 1, text);
    const { diagnostics } = await analyze(doc);
    const targets = diagnostics.filter(d => d.code === 'double-particle');
    expect(targets.map(d => d.range.start.line)).toEqual(opening === '"""' ? [1, 4] : [4]);
    expect(buildCodeActions(doc, targets.filter(d => d.range.start.line === 1)).some(a => a.edit)).toBe(false);
    expect((await suppress(doc, 'double-particle', 4)).getText()).toBe(text + ' # otak-lsp-disable-line double-particle');
  }, 20000);

  it.each(['\n', '\r\n'])('ブロックコメント後のテンプレート文字列を変更しない（%j）', async eol => {
    const suffix = '*/ const msg = `abc' + eol + 'def`;';
    const doc = TextDocument.create('file:///code.ts', 'typescript', 1, '/* ' + sentence + ' ' + suffix);
    const changed = await suppress(doc, 'double-particle', 0);
    expect(changed.getText().endsWith(suffix)).toBe(true);
    expect((await analyze(changed)).diagnostics.some(d => d.code === 'double-particle')).toBe(false);
  }, 20000);

  it.each([['markdown', ''], ['plaintext', ''], ['typescript', '// '], ['python', '# ']])(
    '%s の同じ行で2回抑制しても、先の指定と別行の診断を保つ', async (language, prefix) => {
      const line = prefix + '私ははJavascriptを使います。';
      const doc = TextDocument.create('file:///two', language, 1, line + '\r\n' + line);
      const once = await suppress(doc, 'double-particle', 0);
      const twice = await suppress(once, 'term-notation', 0);
      expect(twice.getText().match(/otak-lsp-disable-line/g)).toHaveLength(1);
      const { diagnostics } = await analyze(twice);
      expect(diagnostics.some(d => d.code === 'otak-lsp-invalid-directive')).toBe(false);
      for (const code of ['double-particle', 'term-notation']) {
        expect(diagnostics.filter(d => d.code === code).map(d => d.range.start.line)).toEqual([1]);
      }
    }, 20000);

  it.each([
    ['表', ['| 番号 | 文 |', '|---|---|', `| 1 | ${sentence} |`, `| 2 | ${sentence} |`], 2],
    ['コードフェンス', ['```js', `const a = "${sentence}";`, `const b = "${sentence}";`, '```'], 1],
  ] as const)('%s の内容を保ち、指定した行だけ抑制する', async (_, rows, line) => {
    for (const eol of ['\n', '\r\n']) {
      const original = [...rows, '', sentence].join(eol);
      const doc = TextDocument.create('file:///block.md', 'markdown', 1, original);
      const once = await suppress(doc, 'double-particle', line);
      expect(once.getText().endsWith(eol + original)).toBe(true);
      const result = await analyze(once);
      expect(result.diagnostics.some(d => d.code === 'table-column-mismatch')).toBe(false);
      expect(result.diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line))
        .toEqual([line + 2, rows.length + 2]);
      const twice = await suppress(once, 'double-particle', line + 2);
      expect(twice.getText().endsWith(eol + original)).toBe(true);
      expect((await analyze(twice)).diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line))
        .toEqual([rows.length + 3]);
    }
  }, 20000);
  it('手動で指定したコード・理由を残し、文字列やインラインコード内の例は編集しない', async () => {
    const reason = 'noun-chain, term-notation -- 固有名詞';
    const doc = TextDocument.create('file:///manual.md', 'markdown', 1,
      `${sentence} <!-- otak-lsp-disable-line ${reason} -->`);
    const changed = await suppress(doc, 'double-particle', 0);
    expect(changed.getText()).toContain(reason);
    expect((await analyze(changed)).diagnostics.some(d => d.code === 'double-particle')).toBe(false);
    const example = '`<!-- otak-lsp-disable-line noun-chain -->`';
    const sample = TextDocument.create(doc.uri, 'markdown', 1, example + ' ' + sentence);
    const edited = await suppress(sample, 'double-particle', 0);
    expect(edited.getText().startsWith(example)).toBe(true);
    expect((await analyze(edited)).diagnostics.some(d => d.code === 'double-particle')).toBe(false);
    const literal = 'const s = "// otak-lsp-disable-line noun-chain";';
    const ts = TextDocument.create('file:///example.ts', 'typescript', 1, literal + ' // ' + sentence);
    const updated = await suppress(ts, 'double-particle', 0);
    expect(updated.getText().startsWith(literal)).toBe(true);
    expect((await analyze(updated)).diagnostics.some(d => d.code === 'double-particle')).toBe(false);
  }, 20000);

  it('フェンス直前にある disable-next-line の対象は追加後も開始フェンスのまま', async () => {
    const text = [
      '<!-- otak-lsp-disable-next-line code-block-language -->',
      '~~~', sentence, '~~~', '', sentence,
    ].join('\n');
    const doc = TextDocument.create('file:///fence.md', 'markdown', 1, text);
    const result = await analyze(await suppress(doc, 'double-particle', 2));
    expect(result.diagnostics.map(d => [d.code, d.range.start.line])).toEqual([['double-particle', 6]]);
  }, 20000);

  it('終了記号のないフェンスの開始行に抑制コメントを書き込まない', async () => {
    const doc = TextDocument.create('file:///empty-fence.md', 'markdown', 1, '```');
    const edited = await suppress(doc, 'code-block-language', 0);
    expect(edited.getText()).toBe('<!-- otak-lsp-block-line 1 code-block-language -->\n```');
    expect((await analyze(edited)).diagnostics.filter(d => d.code === 'code-block-language')).toEqual([]);
  }, 20000);

  it('表の範囲外や表から離れた行指定は後続の本文を抑制しない', async () => {
    const text = [
      '<!-- otak-lsp-block-line 3 double-particle -->', '',
      '<!-- otak-lsp-block-line 5 double-particle -->',
      '| 例 | 文 |', '|---|---|', `| 1 | ${sentence} |`, '', sentence,
    ].join('\n');
    const result = await analyze(TextDocument.create('file:///short.md', 'markdown', 1, text));
    expect(result.diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line)).toEqual([5, 7]);
  }, 20000);

  const cases: Array<{ name: string; language: string; text: string; codeBlocks: boolean; suppressed: boolean }> = [
    { name: '通常の文は検出される', language: 'markdown', text: sentence, codeBlocks: true, suppressed: false },
    { name: 'コードの文字列内の類似表記は後続の実コメントを抑制しない', language: 'typescript', text: `const example = "// otak-lsp-disable -- example";\n// ${sentence}`, codeBlocks: true, suppressed: false },
    { name: 'コメント内の説明にある設定名だけでは後続の診断を抑制しない', language: 'typescript', text: `// 説明で otak-lsp-disable -- という設定名を紹介します\n// ${sentence}`, codeBlocks: true, suppressed: false },
    { name: 'コード解析有効でもフェンス内サンプルは本文を抑制しない', language: 'markdown', text: `\`\`\`text\n<!-- otak-lsp-disable -->\n\`\`\`\n${sentence}`, codeBlocks: true, suppressed: false },
    { name: 'コード解析無効でもフェンス内サンプルは本文を抑制しない', language: 'markdown', text: `\`\`\`text\n<!-- otak-lsp-disable -->\n\`\`\`\n${sentence}`, codeBlocks: false, suppressed: false },
    { name: '本文の明示的なHTMLコメント指示は診断を抑制する', language: 'markdown', text: `<!-- otak-lsp-disable-next-line double-particle -->\n${sentence}`, codeBlocks: true, suppressed: true },
  ];

  it.each(cases)('$name', async ({ language, text, codeBlocks, suppressed }) => {
    const config = { ...snapshot.config, markdown: { ...snapshot.config.markdown, analyzeCodeBlocks: codeBlocks } };
    const result = await analyzer.analyze(
      TextDocument.create('file:///suppression-integration', language, 1, text),
      config, snapshot.advancedConfig, false, undefined, undefined, snapshot.proofreadingConfig
    );
    expect(result.status).toBe('completed');
    expect(result.diagnostics.some(diagnostic => diagnostic.code === 'double-particle')).toBe(!suppressed);
  }, 20000);

  it.each(['markdown', 'plaintext', 'typescript', 'python'])('%s: 抑制アクションを適用すると対象行だけが抑制される', async language => {
    const prefix = language === 'typescript' ? '// ' : language === 'python' ? '# ' : '';
    const document = TextDocument.create('file:///quickfix', language, 7, `${prefix}${sentence}\n${prefix}${sentence}`);
    const after = await analyze(await suppress(document, 'double-particle', 0));
    expect(after.diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line)).toEqual([1]);
  }, 20000);
});
