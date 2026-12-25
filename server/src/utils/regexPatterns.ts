/**
 * 正規表現パターンユーティリティ
 *
 * プロジェクト全体で使用される共通の正規表現パターンを提供する
 */

/**
 * Markdownコードブロックパターン（```...```）
 */
export const CODE_BLOCK_PATTERN = /```[\s\S]*?```/g;

/**
 * Markdownインラインコードパターン（`...`）
 */
export const INLINE_CODE_PATTERN = /`[^`\n]+`/g;

/**
 * 日本語文字パターン（ひらがな、カタカナ、漢字）
 */
export const JAPANESE_CHAR_PATTERN = /[ぁ-んァ-ン一-龠]/;

/**
 * 英数字トークンパターン（技術用語向け）
 */
export const TERM_TOKEN_PATTERN = /[A-Za-z0-9.+#/_:-]+/g;

/**
 * 英単語セグメントパターン
 */
export const WORD_SEGMENT_PATTERN = /[A-Za-z0-9_]+/g;

/** スペル検査と繰り返し検査で共通の最小単位。Workerの起動判定にも使う。 */
export const SPELL_WORD_PATTERN = /[A-Za-z]{2,}/g;

/**
 * 文分割の終端記号パターン
 */
export const SENTENCE_TERMINATORS = /[。！？!?]/;

/**
 * 正規表現パターンを複製（グローバルフラグをリセット）
 *
 * @param pattern - 複製する正規表現
 * @returns 新しい正規表現インスタンス
 */
export function cloneRegex(pattern: RegExp): RegExp {
  return new RegExp(pattern.source, pattern.flags);
}

/**
 * テキスト内のコードブロック範囲を検出
 *
 * @param text - 対象テキスト
 * @returns コードブロックの範囲配列
 */
export function findCodeBlockRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const regex = cloneRegex(CODE_BLOCK_PATTERN);
  let match;
  while ((match = regex.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

/**
 * テキスト内のインラインコード範囲を検出
 *
 * @param text - 対象テキスト
 * @returns インラインコードの範囲配列
 */
export function findInlineCodeRanges(text: string): Array<{ start: number; end: number }> {
  const ranges: Array<{ start: number; end: number }> = [];
  const regex = cloneRegex(INLINE_CODE_PATTERN);
  let match;
  while ((match = regex.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

/**
 * テキストに日本語文字が含まれているかチェック
 *
 * @param text - チェックするテキスト
 * @returns 日本語文字が含まれている場合true
 */
export function containsJapanese(text: string): boolean {
  return JAPANESE_CHAR_PATTERN.test(text);
}
