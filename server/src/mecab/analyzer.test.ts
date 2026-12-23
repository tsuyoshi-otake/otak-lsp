/**
 * MeCab Analyzerのユニットテスト
 * Feature: japanese-grammar-analyzer
 * 要件: 1.1, 1.2, 1.3, 1.5, 8.1, 8.4
 */

import { MeCabAnalyzer } from './analyzer';
import { Token } from '../../../shared/src/types';
import * as fc from 'fast-check';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// MeCabの利用可能性を確認
let mecabAvailable = false;

describe('MeCab Analyzer', () => {
  let analyzer: MeCabAnalyzer;

  // kuromoji.jsの初期化には時間がかかる場合があるため、タイムアウトを延長
  beforeAll(async () => {
    analyzer = new MeCabAnalyzer();
    mecabAvailable = await analyzer.isAvailable();
    if (!mecabAvailable) {
      console.warn('MeCab is not available. Some tests will be skipped.');
    }
  }, 30000); // 30秒のタイムアウト

  describe('isAvailable', () => {
    it('should return boolean indicating MeCab availability', async () => {
      const result = await analyzer.isAvailable();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('analyze', () => {
    it('連続する未知文字を限られたメモリで解析し表層と位置を維持する', () => {
      const script = `
        const assert = require('node:assert/strict');
        const { MeCabAnalyzer } = require('./server/src/mecab/analyzer');
        (async () => {
          const analyzer = new MeCabAnalyzer();
          for (const fragment of [String.fromCodePoint(0xE000).repeat(130000), ' '.repeat(20000), 'a'.repeat(20000), '1'.repeat(20000), '😀'.repeat(10000)]) {
            const text = '前' + fragment + '後';
            const tokens = await analyzer.analyze(text);
            let offset = 0;
            for (const token of tokens) {
              assert.equal(token.start, offset);
              assert.ok(token.end > offset);
              assert.equal(text.slice(token.start, token.end), token.surface);
              offset = token.end;
            }
            assert.equal(offset, text.length);
          }
          console.log('analyzed');
        })().catch(error => { console.error(error); process.exitCode = 1; });
      `;
      const output = execFileSync(process.execPath, ['--max-old-space-size=256', '-r', 'ts-node/register/transpile-only', '-e', script], {
        cwd: process.cwd(), encoding: 'utf8', timeout: 30000,
      });
      expect(output.trim()).toBe('analyzed');
    }, 40000);
    it.each([
      '😀私の母',
      '𠮷野家の話',
      '猫😀😄は好き。',
      '前\u0000後',
      '\u0000',
      '\uD83D今日',
      '今日\uD83D',
      '\uDF63\uD83D',
      '👩‍💻私はは行く。',
    ])('特殊文字を含む入力のトークンが元文書と一致する: %s', async text => {
      const tokens = await analyzer.analyze(text);
      expect(tokens.length).toBeGreaterThan(0);
      let end = 0;
      for (const token of tokens) {
        expect(token.start).toBe(end);
        expect(token.end).toBeGreaterThan(token.start);
        expect(token.end).toBeLessThanOrEqual(text.length);
        expect(text.slice(token.start, token.end)).toBe(token.surface);
        end = token.end;
      }
      expect(tokens.map(token => token.surface).join('')).toBe(text);
    });

    it('連続する絵文字と読点の後もUTF-16の位置で単語を取り出せる', async () => {
      const text = '😀🍣🍺東京、😀😀大阪';
      expect(await analyzer.analyze(text)).toMatchObject([
        { surface: '😀🍣🍺', start: 0, end: 6 },
        { surface: '東京', start: 6, end: 8 },
        { surface: '、', start: 8, end: 9 },
        { surface: '😀😀', start: 9, end: 13 },
        { surface: '大阪', start: 13, end: 15 },
      ]);
    });

    it('改行直後の絵文字を空白トークンに含めない', async () => {
      expect(await analyzer.analyze('。\n😀🍣🍺東京')).toMatchObject([
        { surface: '。', start: 0, end: 1 },
        { surface: '\n', posDetail1: '空白', start: 1, end: 2 },
        { surface: '😀🍣🍺', posDetail1: '一般', start: 2, end: 8 },
        { surface: '東京', start: 8, end: 10 },
      ]);
    });

    it('特殊文字の位置や隣接を変えても、原文をトークン列から復元できる', async () => {
      await fc.assert(fc.asyncProperty(
        fc.array(fc.constantFrom('私', 'は', '猫', ' ', '。', '\u0000', '😀', '𠮷', '😄', '\uFFFD'), { maxLength: 15 }),
        async fragments => {
          const text = `前${fragments.join('')}後`;
          const tokens = await analyzer.analyze(text);
          expect(tokens.map(token => token.surface).join('')).toBe(text);
          for (const token of tokens) {
            expect(text.slice(token.start, token.end)).toBe(token.surface);
          }
        },
      ), { numRuns: 100, seed: 20261027 });
    });

    it('should return empty array for empty string', async () => {
      const tokens = await analyzer.analyze('');
      expect(tokens).toEqual([]);
    });

    it('should analyze simple Japanese text when MeCab is available', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const tokens = await analyzer.analyze('日本語');
      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens[0]).toBeInstanceOf(Token);
      expect(tokens[0].surface).toBe('日本語');
    });

    it('should include position information for each token when MeCab is available', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const tokens = await analyzer.analyze('私は行く');
      expect(tokens.length).toBeGreaterThan(0);

      // 各トークンが位置情報を持っていることを確認
      let expectedStart = 0;
      for (const token of tokens) {
        expect(token.start).toBe(expectedStart);
        expect(token.end).toBe(expectedStart + token.surface.length);
        expectedStart = token.end;
      }
    });

    it('should preserve source offsets when kuromoji skips whitespace', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const text = '   これは テストです';
      const tokens = await analyzer.analyze(text);

      expect(tokens.length).toBeGreaterThan(0);
      for (const token of tokens) {
        expect(text.slice(token.start, token.end)).toBe(token.surface);
      }
      const firstNonBlankToken = tokens.find(token => token.surface.trim().length > 0);
      expect(firstNonBlankToken?.start).toBe(3);
    });

    it('should not reuse cached tokens for distinct texts with the same sampled shape', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      MeCabAnalyzer.clearCache();
      const first = 'これは猫です';
      const second = 'これも猫ます';

      await analyzer.analyze(first);
      const tokens = await analyzer.analyze(second);
      const reconstructed = tokens.map(t => t.surface).join('');

      expect(reconstructed).toBe(second);
      expect(MeCabAnalyzer.getCacheStats().misses).toBe(2);
    });

    it('should provide POS information for each token when MeCab is available', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const tokens = await analyzer.analyze('私は学校に行く');
      expect(tokens.length).toBeGreaterThan(0);

      // 各トークンが品詞情報を持っていることを確認
      for (const token of tokens) {
        expect(token.pos).toBeDefined();
        expect(token.pos.length).toBeGreaterThan(0);
      }
    });

    it('should provide base form and reading for each token when MeCab is available', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const tokens = await analyzer.analyze('食べる');
      expect(tokens.length).toBeGreaterThan(0);

      // 原形と読みがあることを確認
      for (const token of tokens) {
        expect(token.baseForm).toBeDefined();
        expect(token.reading).toBeDefined();
      }
    });

    it('should handle mixed Japanese and non-Japanese text', async () => {
      if (!mecabAvailable) {
        console.warn('Skipping test: MeCab not available');
        return;
      }

      const tokens = await analyzer.analyze('Hello日本語World');
      expect(tokens.length).toBeGreaterThan(0);

      // 全トークンの表層形を連結すると元のテキストになることを確認
      const reconstructed = tokens.map(t => t.surface).join('');
      expect(reconstructed).toBe('Hello日本語World');
    });
  });

  describe('getVersion', () => {
    it('使用中のkuromoji-optimizedの版を表示する', async () => {
      const manifest = require.resolve('kuromoji-optimized/package.json');
      const { version } = JSON.parse(readFileSync(manifest, 'utf8')) as { version: string };
      expect(await analyzer.getVersion()).toContain('kuromoji-optimized ' + version);
    });

    // kuromoji-optimizedは常にバージョンを返す（外部依存がないため）
    it('should return version string even with different path (kuromoji-optimized mode)', async () => {
      const unavailableAnalyzer = new MeCabAnalyzer('/nonexistent/path/mecab');
      const version = await unavailableAnalyzer.getVersion();
      expect(version).toContain('kuromoji-optimized');
    });
  });

  describe('parseMeCabOutput', () => {
    it('should parse standard MeCab output format', () => {
      const output = `日本語\t名詞,一般,*,*,*,*,日本語,ニホンゴ,ニホンゴ
EOS`;
      const tokens = analyzer.parseMeCabOutput(output);

      expect(tokens.length).toBe(1);
      expect(tokens[0].surface).toBe('日本語');
      expect(tokens[0].pos).toBe('名詞');
      expect(tokens[0].posDetail1).toBe('一般');
      expect(tokens[0].baseForm).toBe('日本語');
      expect(tokens[0].reading).toBe('ニホンゴ');
    });

    it('should handle multiple tokens', () => {
      const output = `私\t名詞,代名詞,一般,*,*,*,私,ワタシ,ワタシ
は\t助詞,係助詞,*,*,*,*,は,ハ,ワ
行く\t動詞,自立,*,*,五段・カ行促音便,基本形,行く,イク,イク
EOS`;
      const tokens = analyzer.parseMeCabOutput(output);

      expect(tokens.length).toBe(3);
      expect(tokens[0].surface).toBe('私');
      expect(tokens[0].isNoun()).toBe(true);
      expect(tokens[1].surface).toBe('は');
      expect(tokens[1].isParticle()).toBe(true);
      expect(tokens[2].surface).toBe('行く');
      expect(tokens[2].isVerb()).toBe(true);
    });

    it('should calculate correct positions', () => {
      const output = `私\t名詞,代名詞,一般,*,*,*,私,ワタシ,ワタシ
は\t助詞,係助詞,*,*,*,*,は,ハ,ワ
EOS`;
      const tokens = analyzer.parseMeCabOutput(output);

      expect(tokens[0].start).toBe(0);
      expect(tokens[0].end).toBe(1);
      expect(tokens[1].start).toBe(1);
      expect(tokens[1].end).toBe(2);
    });

    it('should handle empty output', () => {
      const tokens = analyzer.parseMeCabOutput('EOS\n');
      expect(tokens).toEqual([]);
    });

    it('should handle output with missing fields', () => {
      const output = `テスト\t名詞,一般
EOS`;
      const tokens = analyzer.parseMeCabOutput(output);

      expect(tokens.length).toBe(1);
      expect(tokens[0].surface).toBe('テスト');
      expect(tokens[0].pos).toBe('名詞');
      // 不足フィールドは '*' で埋められる
      expect(tokens[0].baseForm).toBe('*');
    });
  });
});
