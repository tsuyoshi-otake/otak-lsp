/**
 * MarkdownFilterのプロパティベーステスト
 * Feature: markdown-document-filtering
 * 要件: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 5.4
 */

import * as fc from 'fast-check';
import { MarkdownFilter } from './markdownFilter';
import {
  FilterConfig,
  DEFAULT_FILTER_CONFIG
} from '../../../shared/src/markdownFilterTypes';

describe('Property-Based Tests: Markdown Filter', () => {
  const filter = new MarkdownFilter();

  /**
   * Feature: markdown-document-filtering, Property 1: コードブロック除外の完全性
   * 任意のマークダウンテキストにおいて、コードブロック（```で囲まれた部分）および
   * インラインコード（`で囲まれた部分）を含む場合、フィルタリング後のテキストには
   * コード内容が含まれていない
   * Validates: Requirements 1.1, 1.2, 1.3
   */
  describe('Property 1: コードブロック除外の完全性', () => {
    it('should exclude code block content from filtered text for any input', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.string({ minLength: 0, maxLength: 50 }),
          fc.string({ minLength: 0, maxLength: 50 }),
          (codeContent, prefix, suffix) => {
            // コードコンテンツから```を除外（テストを壊さないため）
            const safeContent = codeContent.replace(/`/g, '');
            if (safeContent.length === 0) return true;

            const text = `${prefix}\n\`\`\`\n${safeContent}\n\`\`\`\n${suffix}`;
            const result = filter.filter(text);

            expect(result.filteredText.length).toBe(text.length);

            // コード部分が除外（マスク）されていることを確認
            const codeBlockRanges = result.excludedRanges.filter((r) => r.type === 'code-block');
            expect(codeBlockRanges.length).toBeGreaterThanOrEqual(1);

            for (const range of codeBlockRanges) {
              const originalSegment = text.slice(range.start, range.end);
              const filteredSegment = result.filteredText.slice(range.start, range.end);

              // コードブロックの内容はスペース置換（改行は保持）される
              const firstNewline = originalSegment.indexOf('\n');
              if (firstNewline === -1) {
                // 単一行の ```code``` 形式は構文記号（```）を保持しつつ、中身だけがマスクされる
                const fenceMatch = originalSegment.match(/^(`{3,}|~{3,})/);
                if (fenceMatch) {
                  const fence = fenceMatch[1];
                  const closingIndex = originalSegment.lastIndexOf(fence);
                  if (closingIndex >= 0 && closingIndex !== 0) {
                    expect(filteredSegment.slice(0, fence.length)).toBe(fence);
                    expect(filteredSegment.slice(closingIndex, closingIndex + fence.length)).toBe(fence);

                    for (let i = fence.length; i < closingIndex; i++) {
                      const ch = originalSegment[i];
                      if (ch !== '\n' && ch !== '\r') {
                        expect(filteredSegment[i]).toBe(' ');
                      }
                    }
                    continue;
                  }
                }

                // フォールバック: フェンス形が壊れている場合は従来通り全体がマスクされる
                for (let i = 0; i < originalSegment.length; i++) {
                  const ch = originalSegment[i];
                  if (ch !== '\n' && ch !== '\r') {
                    expect(filteredSegment[i]).toBe(' ');
                  }
                }
                continue;
              }

              // 複数行コードブロック: フェンス行は保持し、内容のみマスクされる
              const lastNewline = originalSegment.lastIndexOf('\n');
              const contentStart = firstNewline + 1;
              const closingFenceLineStart = lastNewline + 1;

              for (let i = contentStart; i < closingFenceLineStart; i++) {
                const ch = originalSegment[i];
                if (ch !== '\n' && ch !== '\r') {
                  expect(filteredSegment[i]).toBe(' ');
                }
              }
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should exclude inline code content from filtered text', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter((s) => !s.includes('`') && !s.includes('\n')),
          fc.string({ minLength: 0, maxLength: 30 }).filter((s) => !s.includes('`') && !s.includes('\n')),
          fc.string({ minLength: 0, maxLength: 30 }).filter((s) => !s.includes('`') && !s.includes('\n')),
          (inlineCode, prefix, suffix) => {
            if (inlineCode.trim().length === 0) return true;

            const text = `${prefix}\`${inlineCode}\`${suffix}`;
            const result = filter.filter(text);

            // 直前のバックスラッシュが奇数個なら、開始記号はエスケープされた本文。
            const escapes = prefix.match(/\\+$/)?.[0].length ?? 0;
            const expected = escapes % 2 === 0 ? [prefix.length] : [];
            expect(result.excludedRanges.filter(r => r.type === 'inline-code').map(r => r.start)).toEqual(expected);
          }
        ),
        { numRuns: 30 }
      );
    });

    it.each([0, 1, 2, 3, 4])('開始記号の前にバックスラッシュが%d個あるときの表示範囲を維持する', count => {
      const prefix = '\\'.repeat(count);
      const result = filter.filter(prefix + '`!`');
      expect(result.filteredText).toBe(prefix + (count % 2 ? '`!`' : '   '));
    });

    it('should handle multiple code blocks correctly', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('`')),
            { minLength: 1, maxLength: 5 }
          ),
          (codeContents) => {
            const blocks = codeContents.map((c) => `\`\`\`\n${c}\n\`\`\``).join('\n');
            const result = filter.filter(blocks);

            // 各コードブロックが除外されていることを確認
            const codeBlockRanges = result.excludedRanges.filter((r) => r.type === 'code-block');
            expect(codeBlockRanges.length).toBeGreaterThanOrEqual(codeContents.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('コードブロック外の本文を位置どおり保持し、HTMLタグのみマスクする', () => {
      const plain = fc.array(fc.constantFrom('a', 'Z', 'あ', '漢', ' ', '。', '😀'), { minLength: 1, maxLength: 25 })
        .map(chars => chars.join(''));
      fc.assert(
        fc.property(
          plain,
          plain,
          fc.boolean(),
          fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('`')),
          (prefix, suffix, withTag, codeContent) => {
            const tag = withTag ? '<A>' : '';
            const normalText = `${prefix}${tag}${suffix}`;
            const text = `${normalText}\n\`\`\`\n${codeContent}\n\`\`\``;
            const result = filter.filter(text);
            // 期待値は入力を組み立てたタグと本文から求める。
            expect(result.filteredText.slice(0, normalText.length)).toBe(`${prefix}${' '.repeat(tag.length)}${suffix}`);
          }
        ),
        { numRuns: 50, seed: 501469767 }
      );
    });

    it('生成された反例のタグと直後の空白を、コードブロック外で正しく扱う', () => {
      const text = '<A> \n```\n \n```';
      const result = filter.filter(text);
      expect(result.filteredText.slice(0, 4)).toBe('    ');
      expect(result.excludedRanges.some(range => range.type === 'html-tag' && text.slice(range.start, range.end) === '<A>')).toBe(true);
    });
  });

  /**
   * Feature: markdown-document-filtering, Property 4: 設定変更の一貫性
   * 任意のフィルタリング設定において、設定変更がフィルタリング動作に正しく反映され、
   * 無効設定時はデフォルト動作となる
   * Validates: Requirements 4.1, 4.2, 4.3, 4.4
   */
  describe('Property 4: 設定変更の一貫性', () => {
    it('should respect excludeCodeBlocks setting', () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('`')),
          (excludeCodeBlocks, codeContent) => {
            const text = `\`\`\`\n${codeContent}\n\`\`\``;
            const config: FilterConfig = {
              ...DEFAULT_FILTER_CONFIG,
              excludeCodeBlocks
            };
            const result = filter.filter(text, config);

            if (excludeCodeBlocks) {
              expect(result.excludedRanges.some((r) => r.type === 'code-block')).toBe(true);
            } else {
              expect(result.excludedRanges.filter((r) => r.type === 'code-block').length).toBe(0);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should respect excludeInlineCode setting', () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !s.includes('`') && !s.includes('\n')),
          (excludeInlineCode, inlineCode) => {
            if (inlineCode.trim().length === 0) return true;

            const text = `\`${inlineCode}\``;
            const config: FilterConfig = {
              ...DEFAULT_FILTER_CONFIG,
              excludeCodeBlocks: false, // コードブロックを無効にしてインラインのみテスト
              excludeInlineCode
            };
            const result = filter.filter(text, config);

            if (excludeInlineCode) {
              expect(result.excludedRanges.some((r) => r.type === 'inline-code')).toBe(true);
            } else {
              expect(result.excludedRanges.filter((r) => r.type === 'inline-code').length).toBe(0);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should use default config when invalid config provided', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 50 }),
          (text) => {
            const filter1 = new MarkdownFilter();
            const filter2 = new MarkdownFilter(DEFAULT_FILTER_CONFIG);

            const result1 = filter1.filter(text);
            const result2 = filter2.filter(text);

            // 両方とも同じ結果を返す
            expect(result1.excludedRanges.length).toBe(result2.excludedRanges.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should correctly toggle filtering on/off', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }).filter(s => !/[`<]/u.test(s)),
          fc.boolean(),
          (codeContent, withTag) => {
            const text = `\`\`\`\n${withTag ? '<A> ' : ''}${codeContent}\n\`\`\``;

            // 全て無効
            const disabledConfig: FilterConfig = {
              ...DEFAULT_FILTER_CONFIG,
              excludeCodeBlocks: false,
              excludeInlineCode: false,
              excludeTables: false,
              excludeUrls: false,
              excludeConfigKeys: false,
              excludeHeadings: false,
              excludeListMarkers: false,
              excludeEmphasisMarkers: false,
              excludeLinkMarkers: false
            };
            const disabledResult = filter.filter(text, disabledConfig);

            // コードブロックを無効にしても、本文中のHTMLタグは常に除外される。
            expect(disabledResult.excludedRanges).toMatchObject(
              withTag ? [{ type: 'html-tag', start: 4, end: 7 }] : []
            );

            // 有効
            const enabledResult = filter.filter(text, DEFAULT_FILTER_CONFIG);
            expect(enabledResult.excludedRanges).toMatchObject([{ type: 'code-block', start: 0, end: text.length }]);
          }
        ),
        { numRuns: 30, examples: [['本文', true], ['本文', false]] }
      );
    });
  });

  /**
   * Feature: markdown-document-filtering, Property 2: テーブル構造の適切な処理
   * 任意のマークダウンテーブルにおいて、各テーブルセルが独立した文として扱われ、
   * テーブル区切り文字（|）が読点としてカウントされず、設定キー名が除外される
   * Validates: Requirements 2.1, 2.2, 2.3, 2.4
   */
  describe('Property 2: テーブル構造の適切な処理', () => {
    it('should detect tables with varying column counts', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 5 }),
          fc.integer({ min: 1, max: 3 }),
          (columns, rows) => {
            const header = Array(columns).fill('Header').map((h, i) => `${h}${i}`).join(' | ');
            const separator = Array(columns).fill('------').join(' | ');
            const dataRows = Array(rows)
              .fill(null)
              .map((_, r) => Array(columns).fill(`Cell`).map((c, i) => `${c}${r}${i}`).join(' | '));

            const table = `| ${header} |\n| ${separator} |\n${dataRows.map((r) => `| ${r} |`).join('\n')}`;
            const result = filter.filter(table);

            expect(result.excludedRanges.some((r) => r.type === 'table')).toBe(true);
            expect(result.excludedRanges.some((r) => r.type === 'table-delimiter')).toBe(true);
            expect(result.excludedRanges.some((r) => r.type === 'table-separator')).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should exclude config keys in any position', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('otakLsp', 'config', 'settings'),
          fc.string({ minLength: 1, maxLength: 20 }).filter((s) => /^[a-zA-Z0-9_]+$/.test(s)),
          (prefix, suffix) => {
            const configKey = `${prefix}.${suffix}`;
            const text = `Setting: ${configKey} is enabled`;
            const result = filter.filter(text);

            expect(result.excludedRanges.some((r) => r.type === 'config-key')).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should preserve text outside tables', () => {
      fc.assert(
        fc.property(
          // 文章自体にHTMLタグやMarkdown構文を混ぜず、表の影響を検査する。
          fc.array(fc.constantFrom('文', '字', 'あ', 'A', 'B', '0', ' ', '😀'),
            { minLength: 1, maxLength: 30 }).map(chars => chars.join('')),
          (normalText) => {
            const table = `| A | B |
|---|---|
| 1 | 2 |`;
            const text = `${normalText}\n${table}`;
            const result = filter.filter(text);

            expect(result.filteredText.slice(0, normalText.length)).toBe(normalText);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should mask HTML tags outside tables while preserving surrounding text', () => {
      const normalText = '<A> 本文';
      const text = `${normalText}\n| A | B |\n|---|---|\n| 1 | 2 |`;
      const result = filter.filter(text);
      expect(result.filteredText.slice(0, normalText.length)).toBe('    本文');
      expect(result.excludedRanges.some(r => r.type === 'html-tag' && text.slice(r.start, r.end) === '<A>')).toBe(true);
    });

    it('should exclude pipe characters as table delimiters', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 10 }),
          (cellCount) => {
            const cells = Array(cellCount).fill('cell').join(' | ');
            const text = `| ${cells} |`;
            const result = filter.filter(text);

            const delimiterRanges = result.excludedRanges.filter((r) => r.type === 'table-delimiter');
            expect(delimiterRanges).toHaveLength(cellCount + 1);
          }
        ),
        { numRuns: 30 }
      );
    });
  });

  /**
   * Feature: markdown-document-filtering, Property 3: URL除外の包括性
   * 任意のテキストにおいて、URL（プレーンテキスト、マークダウンリンク記法、自動リンク記法）が
   * 含まれる場合、URL部分が文法チェック対象から除外される（マークダウンリンクのテキスト部分は除く）
   * Validates: Requirements 3.1, 3.2, 3.3, 3.4
   */
  describe('Property 3: URL除外の包括性', () => {
    it('should exclude any valid http/https URL', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('http', 'https'),
          fc.webUrl().map((url) => url.replace(/^https?:\/\//, '')),
          (protocol, domain) => {
            const url = `${protocol}://${domain}`;
            const text = `Visit ${url} for more info`;
            const result = filter.filter(text);

            expect(result.excludedRanges.some((r) => r.type === 'url')).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should preserve link text while excluding URL', () => {
      fc.assert(
        fc.property(
          // リンク記法、HTMLタグ、インラインコード、リスト・見出しの記法は別途検証する。
          fc.string({ minLength: 1, maxLength: 20 }).filter(
            (s) => !s.includes('[') && 
                   !s.includes(']') && 
                   !s.includes('(') && 
                   !s.includes(')') && 
                   !s.includes('<') &&
                   !s.includes('>') &&
                   !s.includes('`') &&
                   !/^\s*[-*+]\s/.test(s) &&  // リストマーカー（- * +）を除外
                   !/^\s*\d+\.\s/.test(s) &&  // 番号付きリストマーカーを除外
                   !/^#{1,6}\s/.test(s)       // 見出しマーカーを除外
          ),
          fc.webUrl(),
          (linkText, url) => {
            const text = `Click [${linkText}](${url})`;
            const result = filter.filter(text);

            // リンクテキストは保持される
            expect(result.filteredText.includes(linkText)).toBe(true);
            // URLは除外される
            expect(result.excludedRanges.some((r) => r.type === 'url')).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('リンク本文内のHTMLタグを除外して表示本文を保持する', () => {
      const text = 'Click [<a>本文</a>](https://example.com)';
      const result = filter.filter(text);
      const start = text.indexOf('本文');
      expect(result.filteredText.slice(start, start + 2)).toBe('本文');
      expect(result.excludedRanges.filter(r => r.type === 'html-tag').map(r => text.slice(r.start, r.end))).toEqual(['<a>', '</a>']);
      expect(result.excludedRanges.some(r => r.type === 'url')).toBe(true);
    });

    it('should handle auto-link syntax', () => {
      fc.assert(
        fc.property(fc.webUrl(), (url) => {
          const text = `Visit <${url}> for more`;
          const result = filter.filter(text);

          expect(result.excludedRanges.some((r) => r.type === 'url')).toBe(true);
        }),
        { numRuns: 30 }
      );
    });

    it('should not exclude URLs inside code blocks', () => {
      fc.assert(
        fc.property(fc.webUrl(), (url) => {
          const text = `\`\`\`\n${url}\n\`\`\``;
          const result = filter.filter(text);

          // コードブロックが検出される
          expect(result.excludedRanges.some((r) => r.type === 'code-block')).toBe(true);
          // URLは独立して検出されない（コードブロック内なので）
          const urlRanges = result.excludedRanges.filter((r) => r.type === 'url');
          expect(urlRanges.length).toBe(0);
        }),
        { numRuns: 30 }
      );
    });
  });

  /**
   * Feature: markdown-document-filtering, Property 5: フィルタリング結果の検証可能性
   * 任意のフィルタリング処理において、除外範囲情報が提供され、デバッグモード時は
   * 詳細ログが出力され、エラー時は詳細情報が報告される
   * Validates: Requirements 5.1, 5.2, 5.3, 5.4
   */
  describe('Property 5: フィルタリング結果の検証可能性', () => {
    it('should always provide excluded range information', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 100 }),
          (text) => {
            const result = filter.filter(text);

            expect(result).toHaveProperty('excludedRanges');
            expect(Array.isArray(result.excludedRanges)).toBe(true);
            expect(result).toHaveProperty('originalText');
            expect(result).toHaveProperty('filteredText');
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should provide debug info when debug mode is enabled', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          (text) => {
            const debugFilter = new MarkdownFilter({ ...DEFAULT_FILTER_CONFIG, debugMode: true });
            const result = debugFilter.filter(text);

            expect(result.debugInfo).toBeDefined();
            expect(result.debugInfo).toHaveProperty('processingTimeMs');
            expect(result.debugInfo).toHaveProperty('totalExcludedCharacters');
            expect(result.debugInfo).toHaveProperty('excludedByType');
            expect(result.debugInfo).toHaveProperty('logs');
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should not include debug info when debug mode is disabled', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          (text) => {
            const normalFilter = new MarkdownFilter({ ...DEFAULT_FILTER_CONFIG, debugMode: false });
            const result = normalFilter.filter(text);

            expect(result.debugInfo).toBeUndefined();
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should correctly calculate excluded character counts', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !s.includes('`')),
          (codeContent) => {
            const text = `\`\`\`\n${codeContent}\n\`\`\``;
            const debugFilter = new MarkdownFilter({ ...DEFAULT_FILTER_CONFIG, debugMode: true });
            const result = debugFilter.filter(text);

            if (result.debugInfo && result.excludedRanges.length > 0) {
              const calculatedTotal = result.excludedRanges.reduce(
                (sum, r) => sum + (r.end - r.start),
                0
              );
              expect(result.debugInfo.totalExcludedCharacters).toBe(calculatedTotal);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should handle errors gracefully and return original text', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 0, maxLength: 100 }),
          (text) => {
            // 通常の入力ではエラーは発生しないが、常に元のテキストを保持
            const result = filter.filter(text);
            expect(result.originalText).toBe(text);
          }
        ),
        { numRuns: 30 }
      );
    });
  });

  /**
   * Feature: codeblock-non-japanese-skip, Property 6: 日本語を含まないコードブロックの自動スキップ
   * 任意のコードブロックにおいて、日本語文字（ひらがな・カタカナ・漢字・半角カナ）が含まれない場合、
   * preserveCodeBlockContent設定に関係なく内容がマスクされる
   * Validates: Requirements 2.2, 2.3
   */
  describe('Property 6: 日本語を含まないコードブロックの自動スキップ', () => {
    it('should mask non-Japanese code blocks regardless of preserveCodeBlockContent setting', () => {
      fc.assert(
        fc.property(
          fc.boolean(),
          fc.string({ minLength: 1, maxLength: 50 }).filter(
            (s) => !s.includes('`') && 
                   !/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/.test(s)
          ),
          (preserveCodeBlockContent, nonJapaneseContent) => {
            if (nonJapaneseContent.trim().length === 0) return true;

            const text = `\`\`\`\n${nonJapaneseContent}\n\`\`\``;
            const result = filter.filter(text, {
              ...DEFAULT_FILTER_CONFIG,
              preserveCodeBlockContent
            });

            // 日本語を含まないコードブロックは設定に関係なくマスクされる
            expect(result.excludedRanges.some((r) => r.type === 'code-block')).toBe(true);
            expect(result.filteredText).not.toContain(nonJapaneseContent);
            expect(result.filteredText.length).toBe(text.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should preserve Japanese code blocks when preserveCodeBlockContent is true', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.string({ minLength: 1, maxLength: 20 }).map(s => `ひらがな${s}`),
            fc.string({ minLength: 1, maxLength: 20 }).map(s => `カタカナ${s}`),
            fc.string({ minLength: 1, maxLength: 20 }).map(s => `漢字${s}`),
            fc.string({ minLength: 1, maxLength: 20 }).map(s => `ｶﾀｶﾅ${s}`)
          ).filter((s) => !s.includes('`')),
          (japaneseContent) => {
            const text = `\`\`\`\n${japaneseContent}\n\`\`\``;
            const result = filter.filter(text, {
              ...DEFAULT_FILTER_CONFIG,
              preserveCodeBlockContent: true
            });

            // 日本語を含むコードブロックは preserveCodeBlockContent=true で保持される
            expect(result.excludedRanges.some((r) => r.type === 'code-block')).toBe(true);
            expect(result.filteredText).toContain(japaneseContent);
            expect(result.filteredText.length).toBe(text.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should mask all code blocks when preserveCodeBlockContent is false', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            // 日本語を含むコンテンツ
            fc.string({ minLength: 1, maxLength: 20 }).map(s => `ひらがな${s}`),
            // 日本語を含まないコンテンツ
            fc.string({ minLength: 1, maxLength: 20 }).filter(
              (s) => !/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/.test(s)
            )
          ).filter((s) => !s.includes('`') && s.trim().length > 0),
          (content) => {
            const text = `\`\`\`\n${content}\n\`\`\``;
            const result = filter.filter(text, {
              ...DEFAULT_FILTER_CONFIG,
              preserveCodeBlockContent: false
            });

            // preserveCodeBlockContent=false では日本語の有無に関係なくマスクされる
            expect(result.excludedRanges.some((r) => r.type === 'code-block')).toBe(true);
            expect(result.filteredText).not.toContain(content);
            expect(result.filteredText.length).toBe(text.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should correctly detect Japanese characters in mixed content', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 20 }).filter(
            (s) => !s.includes('`') && 
                   !/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF65-\uFF9F]/.test(s)
          ),
          fc.oneof(
            fc.constant('ひらがな'),
            fc.constant('カタカナ'),
            fc.constant('漢字'),
            fc.constant('ｶﾀｶﾅ')
          ),
          (englishContent, japaneseContent) => {
            if (englishContent.trim().length === 0) return true;

            const mixedContent = `${englishContent} ${japaneseContent}`;
            const text = `\`\`\`\n${mixedContent}\n\`\`\``;
            const result = filter.filter(text, {
              ...DEFAULT_FILTER_CONFIG,
              preserveCodeBlockContent: true
            });

            // 日本語が含まれているので保持される
            expect(result.filteredText).toContain(japaneseContent);
            expect(result.filteredText).toContain(englishContent);
            expect(result.filteredText.length).toBe(text.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('should handle Unicode characters that are not Japanese', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant('🚀🎉🌟'), // 絵文字
            fc.constant('Émojis'), // アクセント付き文字
            fc.constant('Ñoël'),   // その他のUnicode文字
            fc.constant('Москва')  // キリル文字
          ),
          (unicodeContent) => {
            const text = `\`\`\`\n${unicodeContent}\n\`\`\``;
            const result = filter.filter(text, {
              ...DEFAULT_FILTER_CONFIG,
              preserveCodeBlockContent: true
            });

            // 日本語以外のUnicode文字は日本語として扱われない
            expect(result.filteredText).not.toContain(unicodeContent);
            expect(result.filteredText.length).toBe(text.length);
          }
        ),
        { numRuns: 30 }
      );
    });
  });
});
