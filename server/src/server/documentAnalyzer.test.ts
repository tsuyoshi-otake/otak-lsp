/**
 * DocumentAnalyzer Module Tests
 * Feature: main-ts-refactoring
 * TDD: RED -> GREEN -> REFACTOR
 */

import { createDocumentAnalyzer, DocumentAnalyzer, AnalysisResult } from './documentAnalyzer';
import { MeCabAnalyzer } from '../mecab/analyzer';
import { CommentExtractor } from '../parser/commentExtractor';
import { MarkdownFilter } from '../parser/markdownFilter';
import { TokenFilter } from '../semantic/tokenFilter';
import { GrammarChecker } from '../grammar/checker';
import { AdvancedRulesManager } from '../grammar/advancedRulesManager';
import { ProofreadingRulesManager } from '../proofreading/proofreadingRulesManager';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Configuration, SupportedLanguage, GLOSSARY_GROUPS, Token } from '../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../shared/src/advancedTypes';
import { DEFAULT_ENABLED_GLOSSARIES } from '../hover/glossary';
import { createLogger } from '../utils/logger';

describe('documentAnalyzer', () => {
  let mecabAnalyzer: MeCabAnalyzer;
  let commentExtractor: CommentExtractor;
  let markdownFilter: MarkdownFilter;
  let tokenFilter: TokenFilter;
  let grammarChecker: GrammarChecker;
  let advancedRulesManager: AdvancedRulesManager;
  let proofreadingRulesManager: ProofreadingRulesManager;
  let documentAnalyzer: DocumentAnalyzer;
  const logs: string[] = [];

  // Default configuration for tests
  const defaultConfig: Configuration = {
    enableGrammarCheck: true,
    enableSemanticHighlight: true,
    excludeTableDelimiters: true,
    enableProfileLogs: false,
    markdown: {
      analyzeCodeBlocks: true,
      analyzeTables: true,
    },
    targetLanguages: ['markdown', 'plaintext', 'javascript', 'typescript'] as SupportedLanguage[],
    debounceDelay: 250,
    maxDocumentChars: 1_000_000,
    maxNumberOfProblems: 2_000,
    hover: {
      enableWikipedia: true,
      enableGlossary: true,
      enabledGlossaries: [...DEFAULT_ENABLED_GLOSSARIES],
      enabledGlossaryGroups: GLOSSARY_GROUPS.map(g => g.id),
    },
  };

  beforeEach(async () => {
    logs.length = 0;
    mecabAnalyzer = new MeCabAnalyzer();
    commentExtractor = new CommentExtractor();
    markdownFilter = new MarkdownFilter();
    tokenFilter = new TokenFilter();
    grammarChecker = new GrammarChecker();
    advancedRulesManager = new AdvancedRulesManager();
    proofreadingRulesManager = new ProofreadingRulesManager();

    documentAnalyzer = createDocumentAnalyzer(
      mecabAnalyzer,
      commentExtractor,
      markdownFilter,
      tokenFilter,
      grammarChecker,
      advancedRulesManager,
      proofreadingRulesManager,
      createLogger((msg: string) => logs.push(msg), true)
    );
  });

  describe('createDocumentAnalyzer', () => {
    it('should create a document analyzer instance', () => {
      expect(documentAnalyzer).toBeDefined();
      expect(typeof documentAnalyzer.analyze).toBe('function');
    });
  });

  describe('DocumentAnalyzer.analyze', () => {
    it('should analyze a simple Japanese text', async () => {
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        'これはテストです。'
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result).toBeDefined();
      expect(result.tokens).toBeDefined();
      expect(result.tokens.length).toBeGreaterThan(0);
      expect(result.diagnostics).toBeDefined();
      expect(result.excludedRanges).toBeDefined();
      expect(result.lineStarts).toBeDefined();
    }, 10000);

    it('should return empty result for unsupported language', async () => {
      const document = TextDocument.create(
        'test://uri',
        'unsupported' as any,
        1,
        'This is a test.'
      );

      const config = { ...defaultConfig, targetLanguages: ['markdown'] as SupportedLanguage[] };

      const result = await documentAnalyzer.analyze(
        document,
        config,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens).toHaveLength(0);
      expect(result.diagnostics).toHaveLength(0);
    }, 10000);

    describe('インライン抑制ディレクティブ', () => {
      it('disable-next-line で次行の指定コード診断を抑制する', async () => {
        // 前提: ディレクティブ無しでは term-notation が出る
        const baselineDoc = TextDocument.create('test://uri', 'markdown', 1, 'Javascriptを使います。\n');
        const baseline = await documentAnalyzer.analyze(
          baselineDoc, defaultConfig, DEFAULT_ADVANCED_RULES_CONFIG, false
        );
        expect(baseline.diagnostics.some((d) => d.code === 'term-notation')).toBe(true);

        // ディレクティブ有りでは次行の term-notation が消える
        const directiveDoc = TextDocument.create(
          'test://uri', 'markdown', 1,
          '<!-- otak-lsp-disable-next-line term-notation -->\nJavascriptを使います。\n'
        );
        const suppressed = await documentAnalyzer.analyze(
          directiveDoc, defaultConfig, DEFAULT_ADVANCED_RULES_CONFIG, false
        );
        expect(
          suppressed.diagnostics.some((d) => d.code === 'term-notation' && d.range.start.line === 1)
        ).toBe(false);
      }, 10000);

      it('指定外のコードは抑制しない', async () => {
        const doc = TextDocument.create(
          'test://uri', 'markdown', 1,
          '<!-- otak-lsp-disable-next-line noun-chain -->\nJavascriptを使います。\n'
        );
        const result = await documentAnalyzer.analyze(
          doc, defaultConfig, DEFAULT_ADVANCED_RULES_CONFIG, false
        );
        expect(result.diagnostics.some((d) => d.code === 'term-notation')).toBe(true);
      }, 10000);
    });

    it('should return empty result for empty text', async () => {
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        '   '
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens).toHaveLength(0);
    }, 10000);

    it('should detect grammar errors', async () => {
      // Text with double particle error
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        '私はは学校に行く。'
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.diagnostics.length).toBeGreaterThan(0);
    }, 10000);

    it.each(['\n', '\r\n'])('コード範囲と本文を分け、英語のみのフェンス・言語指定をハイライトしない（%j）', async eol => {
      const text = ['東京', '```typescript', 'const x = 1;', '```', '~~~text', '京都', '~~~', '大阪'].join(eol);
      const doc = TextDocument.create('file:///tokens.md', 'markdown', 1, text);
      const result = await documentAnalyzer.analyze(doc, { ...defaultConfig,
        markdown: { analyzeCodeBlocks: true, analyzeTables: true } }, DEFAULT_ADVANCED_RULES_CONFIG, false);
      expect(result.tokens.filter(t => t.surface.trim()).map(t => t.surface)).toEqual(['東京', '京都', '大阪']);
    }, 20000);

    it.each(['```', '~~~'])('未終了の %s で最終行まで設定を反映し、行頭の単一行コードは後続本文を隠さない', async marker => {
      const sentence = '私はは学校に行きます。';
      for (const eol of ['\n', '\r\n']) {
        for (const tail of ['', eol]) {
          const text = ['```code```', sentence, marker + 'text', 'sample', sentence].join(eol) + tail;
          const doc = TextDocument.create('file:///draft.md', 'markdown', 1, text);
          for (const analyzeCodeBlocks of [false, true]) {
            const result = await documentAnalyzer.analyze(doc, { ...defaultConfig, markdown: {
              analyzeCodeBlocks, analyzeTables: true } }, DEFAULT_ADVANCED_RULES_CONFIG, false);
            const lines = result.diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line);
            expect(lines).toEqual(analyzeCodeBlocks ? [1, 4] : [1]);
            expect(result.tokens.filter(t => t.surface === '私').map(t => doc.positionAt(t.start).line)).toEqual(lines);
          }
        }
      }
    }, 20000);

    it('単一行コードと後方の閉じフェンスの間にある本文だけを残す', async () => {
      const text = ['```code```', '私はは学生です。', '```js', '私はは学生です。', '```'].join('\n');
      const doc = TextDocument.create('file:///inline.md', 'markdown', 1, text);
      const result = await documentAnalyzer.analyze(doc, { ...defaultConfig, markdown: {
        analyzeCodeBlocks: false, analyzeTables: true } }, DEFAULT_ADVANCED_RULES_CONFIG, false);
      expect(result.diagnostics.filter(d => d.code === 'double-particle').map(d => d.range.start.line)).toEqual([1]);
    }, 20000);

    it.each(['\\`私はは学生です。\\`', '記号``は未閉鎖です。私はは学生です。'])(
      'バッククォートを文字として使う本文の検査を維持し、後続のインラインコードだけを除く（%s）', async prefix => {
        const text = prefix + ' `私はは学生です。`';
        const doc = TextDocument.create('file:///escape.md', 'markdown', 1, text);
        const result = await documentAnalyzer.analyze(doc, defaultConfig, DEFAULT_ADVANCED_RULES_CONFIG, false);
        const targets = result.diagnostics.filter(d => d.code === 'double-particle');
        expect(targets.map(d => d.range.start.character)).toEqual([text.indexOf('はは')]);
        expect(result.excludedRanges.filter(r => r.type === 'inline-code').map(r => r.start)).toEqual([prefix.length + 1]);
      }, 20000);

    it('引用内の未終了フェンスは、引用終了後の本文・見出し・新しいフェンスに影響しない', async () => {
      const text = ['# 題', '> ```ts', '> ## コード', '### 見出し', '私はは学生です。', '~~~', 'x', '~~~'].join('\r\n');
      const doc = TextDocument.create('file:///quote.md', 'markdown', 1, text);
      const result = await documentAnalyzer.analyze(doc, defaultConfig, DEFAULT_ADVANCED_RULES_CONFIG, false);
      for (const [code, line] of [['heading-level-skip', 3], ['double-particle', 4], ['code-block-language', 5]]) {
        expect(result.diagnostics.filter(d => d.code === code).map(d => d.range.start.line)).toEqual([line]);
      }
    }, 20000);

    it('should handle markdown documents with code blocks', async () => {
      const document = TextDocument.create(
        'test://uri',
        'markdown',
        1,
        '# タイトル\n\nこれはテストです。\n\n```javascript\nconst x = 1;\n```\n'
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result).toBeDefined();
      expect(result.excludedRanges.length).toBeGreaterThan(0);
    }, 10000);

    it('should extract comments from code files', async () => {
      const document = TextDocument.create(
        'test://uri',
        'javascript',
        1,
        '// これはコメントです\nconst x = 1;'
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens.length).toBeGreaterThan(0);
    }, 10000);

    it('should preserve original offsets for tokens extracted from code comments', async () => {
      const text = 'const x = 1;\n// これはコメントです\nconst y = 2;';
      const document = TextDocument.create(
        'test://uri',
        'javascript',
        1,
        text
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      const commentStart = text.indexOf('//');
      const commentEnd = text.indexOf('\n', commentStart);
      const commentTokens = result.tokens.filter(token => token.start >= commentStart && token.end <= commentEnd);

      expect(commentTokens.length).toBeGreaterThan(0);
      expect(commentTokens.some(token => token.surface === 'コメント')).toBe(true);
      for (const token of commentTokens) {
        expect(text.slice(token.start, token.end)).toBe(token.surface);
      }
      expect(result.tokens.every(token => text.slice(token.start, token.end) === token.surface)).toBe(true);
      expect(result.tokens.some(token => token.surface === 'const')).toBe(false);
    }, 10000);

    it('should analyze code comments by range without sending the masked whole file to kuromoji', async () => {
      const calls: string[] = [];
      const mockMecabAnalyzer = {
        analyze: jest.fn(async (input: string) => {
          calls.push(input);
          const start = input.indexOf('コメント');
          if (start < 0) {
            return [];
          }
          return [new Token({
            surface: 'コメント',
            pos: '名詞',
            posDetail1: '一般',
            posDetail2: '*',
            posDetail3: '*',
            conjugation: '*',
            conjugationForm: '*',
            baseForm: 'コメント',
            reading: 'コメント',
            pronunciation: 'コメント',
            start,
            end: start + 'コメント'.length,
          })];
        }),
      } as unknown as MeCabAnalyzer;

      const analyzer = createDocumentAnalyzer(
        mockMecabAnalyzer,
        commentExtractor,
        markdownFilter,
        tokenFilter,
        grammarChecker,
        advancedRulesManager,
        proofreadingRulesManager
      );
      const text = 'const before = "解析対象外";\n// コメントです\nconst after = "解析対象外";';
      const document = TextDocument.create('test://uri', 'typescript', 1, text);

      const result = await analyzer.analyze(
        document,
        { ...defaultConfig, enableGrammarCheck: false },
        DEFAULT_ADVANCED_RULES_CONFIG,
        true
      );

      expect(calls).toEqual(['// コメントです']);
      expect(calls.every(call => call.length < text.length)).toBe(true);
      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0].start).toBe(text.indexOf('コメント'));
      expect(text.slice(result.tokens[0].start, result.tokens[0].end)).toBe('コメント');
    }, 10000);

    it('should run lightweight rules only when lightweightOnly is true', async () => {
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        'これはテストです。'
      );

      const lightweightResult = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        true // lightweightOnly
      );

      const fullResult = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false // full analysis
      );

      // Both should return results (may be same or different depending on content)
      expect(lightweightResult).toBeDefined();
      expect(fullResult).toBeDefined();
    }, 15000);

    it('should compute line starts correctly', async () => {
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        '行1\n行2\n行3'
      );

      const result = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      // "行1\n行2\n行3" - each line is 3 chars including \n
      // Line 1: starts at 0
      // Line 2: starts at 3 (after "行1\n")
      // Line 3: starts at 6 (after "行2\n")
      expect(result.lineStarts).toEqual([0, 3, 6]);
    }, 10000);
  });

  describe('AnalysisResult interface', () => {
    it('should have all required properties', async () => {
      const document = TextDocument.create(
        'test://uri',
        'plaintext',
        1,
        'テスト'
      );

      const result: AnalysisResult = await documentAnalyzer.analyze(
        document,
        defaultConfig,
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect('tokens' in result).toBe(true);
      expect('diagnostics' in result).toBe(true);
      expect('excludedRanges' in result).toBe(true);
      expect('lineStarts' in result).toBe(true);
    }, 10000);
  });

  describe('memory guards', () => {
    it('should skip analysis for documents exceeding maxDocumentChars', async () => {
      const text = 'これはテストです。'.repeat(50);
      const document = TextDocument.create('test://huge', 'plaintext', 1, text);

      const result = await documentAnalyzer.analyze(
        document,
        { ...defaultConfig, maxDocumentChars: 100 },
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens).toHaveLength(0);
      expect(result.status).toBe('skipped');
      expect(result.skipReason).toBe('document-too-large');
      // スキップ自体を可視化する Hint マーカーが1件出る
      expect(result.diagnostics).toHaveLength(1);
      expect(result.diagnostics[0].code).toBe('analysis-skipped');
      // lineStarts は早期リターンでも常に返す（セマンティック等の整合のため）
      expect(result.lineStarts.length).toBeGreaterThan(0);
    }, 10000);

    it('should still analyze documents within maxDocumentChars', async () => {
      const document = TextDocument.create('test://small', 'plaintext', 1, 'これはテストです。');

      const result = await documentAnalyzer.analyze(
        document,
        { ...defaultConfig, maxDocumentChars: 100 },
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens.length).toBeGreaterThan(0);
    }, 10000);

    it('should not skip when maxDocumentChars is 0 (unlimited)', async () => {
      const text = 'これはテストです。'.repeat(50);
      const document = TextDocument.create('test://unlimited', 'plaintext', 1, text);

      const result = await documentAnalyzer.analyze(
        document,
        { ...defaultConfig, maxDocumentChars: 0 },
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );

      expect(result.tokens.length).toBeGreaterThan(0);
    }, 10000);

    it('should cap diagnostics at maxNumberOfProblems', async () => {
      // 二重助詞「がが」を複数含めて複数の診断を発生させる
      const text = '本がが好き。水をを飲む。山にに登る。花とと咲く。';
      const document = TextDocument.create('test://dense', 'plaintext', 1, text);

      const uncapped = await documentAnalyzer.analyze(
        document,
        { ...defaultConfig, maxNumberOfProblems: 0 },
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );
      // 前提: ガード無しでは複数の診断が出る
      expect(uncapped.diagnostics.length).toBeGreaterThan(1);

      const capped = await documentAnalyzer.analyze(
        document,
        { ...defaultConfig, maxNumberOfProblems: 1 },
        DEFAULT_ADVANCED_RULES_CONFIG,
        false
      );
      // 上限1件 + 省略を示す末尾の Hint マーカー
      expect(capped.diagnostics).toHaveLength(2);
      expect(capped.diagnostics[1].code).toBe('diagnostics-truncated');
      expect(capped.omittedDiagnostics).toBeGreaterThan(0);
    }, 10000);
  });
});
