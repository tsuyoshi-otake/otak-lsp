import { ExcludedRange } from '../../../../shared/src/markdownFilterTypes';
import { findClosingParenForMarkdownLink, isEscapedAt, isOverlapping } from './rangeUtils';

/**
 * URLを検出する。
 */
export function findUrls(text: string, existingRanges: ExcludedRange[]): ExcludedRange[] {
  const ranges: ExcludedRange[] = [];

  const isOverlappingAny = (start: number, end: number): boolean => {
    return isOverlapping(start, end, existingRanges) || isOverlapping(start, end, ranges);
  };

  const addUrlRange = (start: number, end: number, reason: string): void => {
    if (start >= end) {
      return;
    }
    if (isOverlappingAny(start, end)) {
      return;
    }
    ranges.push({
      start,
      end,
      type: 'url',
      content: text.substring(start, end),
      reason
    });
  };

  // 参照リンクの定義はラベル・宛先・タイトルの全体が非表示。
  // 脚注や通常の次行、入力途中の定義を巻き込まないよう、完結した行だけを受け付ける。
  const definition = /^ {0,3}\[(?!\^)([^\[\]\r\n]{1,999})\]:[ \t]*(?:<[^<>\r\n]+>|[^\s<>]+)(?:(?:[ \t]+|[ \t]*\r?\n[ \t]*)(?:"[^"\r\n]*"|'[^'\r\n]*'|\([^()\r\n]*\)))?[ \t]*(?=\r?$)/gm;
  for (const match of text.matchAll(definition)) {
    if (!match[1].trim()) continue;
    addUrlRange(match.index, match.index + match[0].length, '参照リンク定義');
  }

  // マークダウンリンクのURL/タイトル部分 [text](...)/![alt](...)
  let openBrackets = 0;
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] === '\n' || text[i] === '\r') openBrackets = 0;
    else if (text[i] === '[' && !isEscapedAt(text, i)) openBrackets++;
    if (text[i] !== ']' || isEscapedAt(text, i)) {
      continue;
    }
    if (openBrackets === 0) continue;
    openBrackets--;
    if (text[i + 1] !== '(') continue;

    const contentStart = i + 2;
    const closingParen = findClosingParenForMarkdownLink(text, contentStart);
    if (closingParen === -1) {
      continue;
    }

    // 改行後の通常本文を未完成リンクの宛先として飲み込まない。
    // 改行後に引用符付きタイトルが続く正当なリンクは維持する。
    const destination = text.slice(contentStart, closingParen);
    const lineBreak = destination.search(/[\r\n]/);
    if (lineBreak >= 0 && !/^\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|\([^()\r\n]*\))\s*$/.test(destination.slice(lineBreak))) {
      continue;
    }
    if (lineBreak >= 0) openBrackets = 0;

    addUrlRange(contentStart, closingParen, 'マークダウンリンクURL検出');
    i = closingParen;
  }

  // 自動リンク <url>
  const autoLinkPattern = /<(https?:\/\/[^\s<>]+)>/gi;
  let match;
  while ((match = autoLinkPattern.exec(text)) !== null) {
    addUrlRange(match.index, match.index + match[0].length, '自動リンク検出');
  }

  // 裸のURLだけを和文の区切りで切る。リンク先の日本語や対応する括弧は残す。
  const plainUrlPattern = /https?:\/\//gi;
  const pairs = new Map([['(', ')'], ['[', ']'], ['{', '}'], ['（', '）']]);
  while ((match = plainUrlPattern.exec(text)) !== null) {
    const start = match.index;
    const closing: string[] = [];
    let end = plainUrlPattern.lastIndex;
    for (; end < text.length; end++) {
      const ch = text[end];
      if (/[\s<>`。、，．！？「」『』【】]/.test(ch)) break;
      const close = pairs.get(ch);
      if (close) closing.push(close);
      else if (/[)\]}）]/.test(ch) && closing.pop() !== ch) break;
    }
    const bodyStart = plainUrlPattern.lastIndex;
    plainUrlPattern.lastIndex = end;
    while (end > bodyStart && /[.,;:!?"']/.test(text[end - 1])) end--;
    if (end > bodyStart) addUrlRange(start, end, 'URL検出');
  }

  return ranges;
}

/**
 * 設定キー名を検出する。
 */
export function findConfigKeys(text: string, existingRanges: ExcludedRange[]): ExcludedRange[] {
  const ranges: ExcludedRange[] = [];
  const configKeyPattern = /\b(?:otakLsp|config|settings)\.[a-zA-Z0-9_.]+/g;
  let match;

  while ((match = configKeyPattern.exec(text)) !== null) {
    if (!isOverlapping(match.index, match.index + match[0].length, existingRanges)) {
      ranges.push({
        start: match.index,
        end: match.index + match[0].length,
        type: 'config-key',
        content: match[0],
        reason: '設定キー名検出'
      });
    }
  }

  return ranges;
}

/**
 * カスタムパターンを検出する。
 */
export function findCustomPatterns(
  text: string,
  patterns: RegExp[],
  existingRanges: ExcludedRange[]
): ExcludedRange[] {
  const ranges: ExcludedRange[] = [];

  for (const pattern of patterns) {
    // グローバルフラグを追加（なければ）
    const globalPattern = pattern.global
      ? pattern
      : new RegExp(pattern.source, pattern.flags + 'g');

    let match;
    while ((match = globalPattern.exec(text)) !== null) {
      if (!isOverlapping(match.index, match.index + match[0].length, existingRanges)) {
        ranges.push({
          start: match.index,
          end: match.index + match[0].length,
          type: 'custom',
          content: match[0],
          reason: `カスタムパターン検出: ${pattern.source}`
        });
      }
    }
  }

  return ranges;
}
