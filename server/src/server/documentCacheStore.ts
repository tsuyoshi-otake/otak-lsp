/**
 * DocumentCacheStore
 *
 * 解析結果（トークン・テキスト・除外範囲・行開始位置・セマンティックトークン）の
 * URI 単位のキャッシュを集約管理する。
 */

import { SemanticTokens } from 'vscode-languageserver/node';
import { Token } from '../../../shared/src/types';
import { ExcludedRange } from '../../../shared/src/markdownFilterTypes';

export interface DocumentCacheEntry {
  tokens: Token[];
  text: string;
  excludedRanges: ExcludedRange[];
  /**
   * 解析対象になった文字オフセット範囲（コード言語のコメント範囲）。
   * 未設定の場合は「全テキスト - excludedRanges」が解析対象。
   */
  includedRanges?: { start: number; end: number }[];
  lineStarts: number[];
}

interface SemanticTokensCacheValue {
  tokens: Token[];
  lineStarts: number[];
  semanticTokens: SemanticTokens;
}

export class DocumentCacheStore {
  // 本文とその位置情報は一括で置き換える。空本文・空の除外範囲も有効な結果。
  private readonly entries = new Map<string, DocumentCacheEntry>();
  private readonly semanticTokensCache = new Map<string, SemanticTokensCacheValue>();

  setAnalysisResult(
    uri: string,
    tokens: Token[],
    text: string,
    excludedRanges: ExcludedRange[],
    lineStarts: number[],
    includedRanges?: { start: number; end: number }[]
  ): void {
    this.setEntry(uri, { tokens, text, excludedRanges, lineStarts, includedRanges });
  }

  setEntry(uri: string, entry: DocumentCacheEntry): void {
    this.entries.set(uri, entry);
    this.semanticTokensCache.delete(uri);
  }

  getEntry(uri: string): DocumentCacheEntry | undefined {
    return this.entries.get(uri);
  }

  getText(uri: string): string | undefined {
    return this.entries.get(uri)?.text;
  }

  getSemanticTokensCache(uri: string): SemanticTokensCacheValue | undefined {
    return this.semanticTokensCache.get(uri);
  }

  setSemanticTokensCache(uri: string, value: SemanticTokensCacheValue): void {
    this.semanticTokensCache.set(uri, value);
  }

  clear(uri: string): void {
    this.entries.delete(uri);
    this.semanticTokensCache.delete(uri);
  }

  clearAll(): void {
    this.entries.clear();
    this.semanticTokensCache.clear();
  }
}
