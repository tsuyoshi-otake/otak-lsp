import { DiagnosticSeverity } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DiagnosticSeverity as InternalSeverity } from '../../../shared/src/types';
import type { NounSentence, NounService } from '../contextualNouns/types';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { resolveConfiguration } from './configManager';
import { buildCorrectionActions } from './correctionActions';
import { createDocumentAnalyzer } from './documentAnalyzer';

function words(sentences: readonly NounSentence[]) {
  return sentences.flatMap(({ start, text, nouns }) => nouns.map(({ a, b, reading }) => ({
    a: start + a, b: start + b, surface: text.slice(a, b), reading,
  })));
}

describe('全文解析での名詞の文脈判定', () => {
  const check = jest.fn<ReturnType<NounService['check']>, Parameters<NounService['check']>>();
  const grammar = new GrammarChecker();
  const analyzer = createDocumentAnalyzer(
    new MeCabAnalyzer(), new CommentExtractor(), new MarkdownFilter(), new TokenFilter(),
    grammar, new AdvancedRulesManager(), new ProofreadingRulesManager(),
    undefined, undefined, { check, dispose() {} }
  );
  const markdown = (text: string) => TextDocument.create('file:///nouns.md', 'markdown', 7, text);
  const analyze = (doc: TextDocument, settings: unknown = {}, lightweight = false) => {
    const config = resolveConfiguration(settings);
    return analyzer.analyze(doc, config.config, config.advancedConfig, lightweight,
      undefined, undefined, config.proofreadingConfig);
  };
  beforeEach(() => {
    check.mockReset().mockResolvedValue([]);
  });

  it('発出記号内の名詞は候補にせず、同一文の本文の同じ名詞は推論に渡す', async () => {
    const text = '📚令和九年二月七日付け研資料発０２０７第２号を基に資料を整理する。';
    await analyze(markdown(text));
    const candidates = words(check.mock.calls[0][1]).filter(t => t.surface === '資料');
    expect(candidates.map(c => c.a)).toEqual([text.lastIndexOf('資料')]);
  });

  it('既定で読みと文内のUTF-16位置を渡し、原文の範囲と版に候補を返す。一括修正はしない', async () => {
    const text = '東京へ行く。\r\n😀資料を読む。説明を書く。';
    const doc = markdown(text);
    check.mockResolvedValue([{ a: 10, b: 12, suggestions: ['飼料'] }]);
    const pending = analyze(doc);
    TextDocument.update(doc, [{ text: '更新後。' }], 8);
    const result = await pending;
    expect(check).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledWith(doc.uri, [
      { start: 8, text: '😀資料を読む。', nouns: [{ a: 2, b: 4, reading: 'シリョウ' }] },
      { start: 16, text: '説明を書く。', nouns: [{ a: 0, b: 2, reading: 'セツメイ' }] },
    ]);
    const suggestions = result.diagnostics.filter(d => d.code === 'homophone');
    expect(suggestions).toMatchObject([{
      source: 'otak-lsp-proofreading', severity: DiagnosticSeverity.Information,
      range: { start: { line: 1, character: 2 }, end: { line: 1, character: 4 } },
      data: { suggestions: ['飼料'], documentVersion: 7 },
    }]);
    expect(buildCorrectionActions(markdown(text), suggestions, suggestions, () => true)).toEqual([]);
  }, 20000);

  it('軽量解析、対象なし、各種無効設定では推論を依頼しない', async () => {
    const doc = markdown('資料を読む。');
    await analyze(doc, {}, true);
    await analyze(markdown('東京へ行く。\n`資料`'));
    await analyze(doc, { enableGrammarCheck: false });
    await analyze(doc, { advanced: { enableHomophone: false } });
    for (const typo of [{ enable: false }, { homophone: false }, { contextualNouns: false }]) {
      await analyze(doc, { proofreading: { mergeMode: 'merge', typo } });
    }
    expect(check).not.toHaveBeenCalled();
    await analyze(doc);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('コード・表・引用・複数行の括弧を文脈からも除外し、設定を戻すと対象に含める', async () => {
    const doc = markdown([
      '`資料`と「写真', '説明」の記録。', '> 報告。', '', '| 項目 |', '| --- |', '| 品質 |',
      '', '```text', '書類。', '```',
    ].join('\r\n'));
    await analyze(doc, {
      markdown: { analyzeTables: false, analyzeCodeBlocks: false },
      proofreading: { typo: { checkInBrackets: false } },
    });
    const filtered = check.mock.calls[0][1];
    expect(words(filtered).map(w => w.surface)).toEqual(['記録']);
    expect(filtered[0].text).not.toContain('説明');
    expect(words(filtered)[0].a).toBe(doc.getText().indexOf('記録'));
    await analyze(doc);
    expect(words(check.mock.calls[1][1]).map(w => w.surface)).toEqual(['写真', '説明', '記録', '項目', '品質', '書類']);
  });

  it('コード文書ではコメント内だけを対象にする', async () => {
    const doc = TextDocument.create('file:///nouns.ts', 'typescript', 1, 'const x = "案件"; // 😀資料を読む。');
    await analyze(doc);
    const sentences = check.mock.calls[0][1];
    expect(words(sentences)).toMatchObject([{ surface: '資料', a: doc.getText().indexOf('資料') }]);
    expect(sentences[0].text).not.toContain('案件');
  });

  it('規則と範囲の一部が重なる候補を除き、別の行の候補には既存の抑制指示を適用する', async () => {
    const doc = markdown('人事の移動の辞令を受け取った。\n<!-- otak-lsp-disable-next-line homophone -->\n資料を読む。\n資料を読む。');
    check.mockImplementation(async (_, sentences) => words(sentences)
      .filter(w => w.surface === '移動' || w.surface === '資料')
      .map(({ a, b, surface }) => ({ a, b, suggestions: [surface === '移動' ? '異動' : '飼料'] })));
    const result = await analyze(doc);
    expect(words(check.mock.calls[0][1]).filter(w => ['移動', '資料'].includes(w.surface))).toHaveLength(3);
    expect(result.diagnostics.filter(d => d.code === 'homophone').map(d =>
      [d.range.start.line, doc.getText(d.range), d.data.suggestions])).toEqual([
      [0, '移動の辞令', ['異動の辞令']], [3, '資料', ['飼料']],
    ]);
  });

  it('別コードの既存診断が複数行を覆う場合は、両端に隣接した名詞だけに候補を示す', async () => {
    const doc = markdown('資料。\r\n資料。\r\n資料。');
    const existing = jest.spyOn(grammar, 'check').mockReturnValueOnce([{
      range: { start: { line: 0, character: 2 }, end: { line: 2, character: 0 } },
      source: 'otak-lsp', code: 'different-rule', message: '既存の診断', severity: InternalSeverity.Information,
    }]);
    check.mockImplementation(async (_, sentences) => words(sentences)
      .map(({ a, b }) => ({ a, b, suggestions: ['飼料'] })));
    try {
      const result = await analyze(doc);
      expect(words(check.mock.calls[0][1])).toHaveLength(3);
      expect(result.diagnostics.filter(d => d.code === 'homophone').map(d => d.range.start.line)).toEqual([0, 2]);
      expect(result.diagnostics.some(d => d.code === 'different-rule')).toBe(true);
    } finally {
      existing.mockRestore();
    }
  });

  it('不正な範囲と原語を退け、重複のない候補を最大3件示す', async () => {
    const doc = markdown('`資料`。資料と説明。');
    check.mockResolvedValue([
      { a: 1, b: 3, suggestions: ['飼料'] },
      { a: 5, b: 7, suggestions: ['資料', '', '飼料', '飼料', '試料', '史料', '死霊'] },
      { a: 8, b: 9, suggestions: ['説'] },
    ]);
    const result = await analyze(doc);
    expect(result.diagnostics.filter(d => d.code === 'homophone')).toMatchObject([{
      range: { start: { line: 0, character: 5 } }, data: { suggestions: ['飼料', '試料', '史料'] },
    }]);
  });

  it('推論の例外があっても従来の診断を失わない', async () => {
    const doc = markdown('人事の移動の辞令を受け取った。');
    const baseline = await analyze(doc, { proofreading: { typo: { contextualNouns: false } } });
    check.mockRejectedValueOnce(new Error('推論失敗'));
    const result = await analyze(doc);
    expect(check).toHaveBeenCalledTimes(1);
    expect(result.diagnostics).toEqual(baseline.diagnostics);
    expect(result.diagnostics.some(d => d.code === 'homophone')).toBe(true);
  });

  it('長すぎる文を飛ばし、名詞を含む最初の32文までを1回で依頼する', async () => {
    const doc = markdown('資料' + 'あ'.repeat(1022) + '。\r\n' + '読む。資料。'.repeat(33));
    await analyze(doc);
    expect(check).toHaveBeenCalledTimes(1);
    const sentences = check.mock.calls[0][1];
    expect(sentences).toHaveLength(32);
    expect(sentences[0].text).toBe('資料。');
    expect(sentences[31].start).toBe(doc.getText().lastIndexOf('資料。') - '読む。資料。'.length);
  });
});
