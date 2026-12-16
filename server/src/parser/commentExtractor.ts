/**
 * Comment Extractor
 * プログラミング言語のコメントを抽出する
 * Feature: japanese-grammar-analyzer
 * 要件: 2.1, 2.2, 2.3, 2.4, 2.5
 */

import { CommentRange } from '../../../shared/src/types';
import { isBlank } from '../utils/stringUtils';

// JavaScript で次に式が始まる位置だけ / を正規表現の候補にする。
const BEFORE_EXPRESSION = new Set([
  'return', 'throw', 'yield', 'await', 'case', 'delete', 'typeof', 'void',
  'new', 'in', 'instanceof', 'of', 'else', 'do', 'default',
]);

/** 正規表現内の引用符やコメント記号を読み飛ばす。文字クラス内の / は終端ではない。 */
function regexLiteralEnd(text: string, start: number): number | undefined {
  let inClass = false;
  for (let i = start + 1; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n' || ch === '\r') break;
    if (ch === '\\') {
      if (text[i + 1] === '\n' || text[i + 1] === '\r') break;
      i++;
    } else if (ch === '[') {
      inClass = true;
    } else if (ch === ']') {
      inClass = false;
    } else if (ch === '/' && !inClass) {
      return i + 1;
    }
  }
  return undefined;
}

/**
 * コメント抽出器
 */
export class CommentExtractor {
  /**
   * テキストからコメントを抽出
   */
  extract(text: string, languageId: string): CommentRange[] {
    if (isBlank(text)) {
      return [];
    }

    switch (languageId) {
      case 'c':
      case 'cpp':
      case 'java':
        return this.extractCStyleComments(text, false);
      case 'javascript':
      case 'typescript':
        return this.extractCStyleComments(text, true);
      case 'python':
        return this.extractPythonComments(text);
      case 'rust':
        return this.extractRustComments(text);
      case 'markdown':
        return this.extractMarkdown(text);
      default:
        return [];
    }
  }

  /**
   * C系言語のコメントを抽出（C, C++, Java, JavaScript, TypeScript）
   */
  private extractCStyleComments(text: string, javascript: boolean): CommentRange[] {
    const comments: CommentRange[] = [];
    let i = 0;
    let inString = false;
    let stringChar = '';
    let inTemplateString = false;
    let expressionStart = true;
    let skipRegexOnLine = false;

    while (i < text.length) {
      const char = text[i];
      const nextChar = text[i + 1];
      if (char === '\n' || char === '\r') skipRegexOnLine = false;

      // 文字列リテラルの処理
      if (!inString && !inTemplateString) {
        if (javascript && char === '/' && nextChar !== '/' && nextChar !== '*' && expressionStart && !skipRegexOnLine) {
          const end = regexLiteralEnd(text, i);
          if (end !== undefined) {
            expressionStart = false;
            i = end;
            continue;
          }
          // 未完成の文字クラスで、後続の / ごとに同じ行末まで再走査しない。
          skipRegexOnLine = true;
        }
        if (char === '"' || char === "'") {
          expressionStart = false;
          inString = true;
          stringChar = char;
          i++;
          continue;
        }
        if (char === '`') {
          expressionStart = false;
          inTemplateString = true;
          i++;
          continue;
        }
      } else if (inString) {
        if (char === '\\') {
          i += 2; // エスケープシーケンスをスキップ
          continue;
        }
        if (char === stringChar) {
          inString = false;
          stringChar = '';
        }
        i++;
        continue;
      } else if (inTemplateString) {
        if (char === '\\') {
          i += 2;
          continue;
        }
        if (char === '`') {
          inTemplateString = false;
        }
        i++;
        continue;
      }

      // 行コメント
      if (char === '/' && nextChar === '/') {
        const start = i;
        let end = text.indexOf('\n', i);
        if (end === -1) {
          end = text.length;
        }
        comments.push({
          start,
          end,
          text: text.substring(start, end),
          type: 'line'
        });
        i = end;
        continue;
      }

      // ブロックコメント
      if (char === '/' && nextChar === '*') {
        const start = i;
        let end = text.indexOf('*/', i + 2);
        if (end === -1) {
          end = text.length;
        } else {
          end += 2; // '*/' を含める
        }
        comments.push({
          start,
          end,
          text: text.substring(start, end),
          type: 'block'
        });
        i = end;
        continue;
      }

      // 空白とコメントは直前の式の状態を変えない。
      if (javascript && !/\s/.test(char)) {
        if (/[\w$]/.test(char)) {
          const start = i++;
          while (i < text.length && /[\w$]/.test(text[i])) i++;
          expressionStart = BEFORE_EXPRESSION.has(text.slice(start, i));
          continue;
        }
        if ((char === '+' || char === '-') && nextChar === char) {
          i += 2;
          continue;
        }
        expressionStart = '([{,:;=!?&|+-*%~^<>/'.includes(char);
      }
      i++;
    }

    return comments;
  }

  /**
   * Pythonのコメントを抽出
   */
  private extractPythonComments(text: string): CommentRange[] {
    const comments: CommentRange[] = [];
    let i = 0;
    let statementStart = true;
    let depth = 0;

    while (i < text.length) {
      const char = text[i];
      if (char === '\n') {
        statementStart = depth === 0 && text[i - (text[i - 1] === '\r' ? 2 : 1)] !== '\\';
        i++;
        continue;
      }
      if (/\s/.test(char)) {
        i++;
        continue;
      }

      // 独立した三重引用符だけを文書文字列として解析する。代入値や引数は読み飛ばす。
      if (statementStart && /[rRuU]/.test(char) && /["']/.test(text[i + 1])) i++;
      if (text[i] === '"' || text[i] === "'") {
        const start = i;
        const triple = text.startsWith(text[i].repeat(3), i);
        const delimiter = triple ? text[i].repeat(3) : text[i];
        i += delimiter.length;
        while (i < text.length && !text.startsWith(delimiter, i)) {
          if (!triple && text[i] === '\n') break;
          i += text[i] === '\\' ? 2 : 1;
        }
        if (text.startsWith(delimiter, i)) i += delimiter.length;
        i = Math.min(i, text.length);
        if (triple && statementStart) {
          comments.push({ start, end: i, text: text.slice(start, i), type: 'block' });
        }
        statementStart = false;
        continue;
      }

      if (char === '#') {
        const newline = text.indexOf('\n', i);
        const end = newline < 0 ? text.length : newline;
        comments.push({ start: i, end, text: text.slice(i, end), type: 'line' });
        i = end;
        continue;
      }

      if ('([{'.includes(char)) depth++;
      if (')]}'.includes(char)) depth = Math.max(0, depth - 1);
      statementStart = false;
      i++;
    }

    return comments;
  }

  /**
   * Rustのコメントを抽出
   */
  private extractRustComments(text: string): CommentRange[] {
    const comments: CommentRange[] = [];
    let i = 0;
    let inString = false;

    while (i < text.length) {
      const char = text[i];
      const nextChar = text[i + 1];

      // 文字列リテラルの処理
      if (!inString) {
        // 文字リテラル内の " は文字列の開始ではない。ライフタイム 'a は飛ばさない。
        if (char === "'" && nextChar !== undefined) {
          const width = nextChar === '\\' || (text.codePointAt(i + 1) ?? 0) > 0xffff ? 2 : 1;
          if (text[i + 1 + width] === "'") {
            i += width + 2;
            continue;
          }
        }
        // Raw string literal r"..." or r#"..."#
        if (char === 'r' && (nextChar === '"' || nextChar === '#')) {
          let hashes = 0;
          let j = i + 1;
          while (text[j] === '#') {
            hashes++;
            j++;
          }
          // r#type などの生識別子には開始引用符がない。
          if (text[j] !== '"') {
            i = j;
            continue;
          }
          const closePattern = '"' + '#'.repeat(hashes);
          const end = text.indexOf(closePattern, j + 1);
          if (end !== -1) {
            i = end + closePattern.length;
          } else {
            i = text.length;
          }
          continue;
        }
        if (char === '"') {
          inString = true;
          i++;
          continue;
        }
      } else if (inString) {
        if (char === '\\') {
          i += 2;
          continue;
        }
        if (char === '"') {
          inString = false;
        }
        i++;
        continue;
      }

      // ドキュメントコメント (///)
      if (char === '/' && nextChar === '/' && text[i + 2] === '/') {
        const start = i;
        let end = text.indexOf('\n', i);
        if (end === -1) {
          end = text.length;
        }
        comments.push({
          start,
          end,
          text: text.substring(start, end),
          type: 'line'
        });
        i = end + 1;
        continue;
      }

      // 行コメント
      if (char === '/' && nextChar === '/') {
        const start = i;
        let end = text.indexOf('\n', i);
        if (end === -1) {
          end = text.length;
        }
        comments.push({
          start,
          end,
          text: text.substring(start, end),
          type: 'line'
        });
        i = end + 1;
        continue;
      }

      // ネストされたブロックコメント
      if (char === '/' && nextChar === '*') {
        const start = i;
        let depth = 1;
        i += 2;

        while (i < text.length && depth > 0) {
          if (text[i] === '/' && text[i + 1] === '*') {
            depth++;
            i += 2;
          } else if (text[i] === '*' && text[i + 1] === '/') {
            depth--;
            i += 2;
          } else {
            i++;
          }
        }

        comments.push({
          start,
          end: i,
          text: text.substring(start, i),
          type: 'block'
        });
        continue;
      }

      i++;
    }

    return comments;
  }

  /**
   * Markdownファイル全体を抽出
   */
  private extractMarkdown(text: string): CommentRange[] {
    if (isBlank(text)) {
      return [];
    }

    return [{
      start: 0,
      end: text.length,
      text: text,
      type: 'block'
    }];
  }
}
