/**
 * NounChainRule
 * 名詞の連続を検出する
 * Feature: remaining-grammar-rules
 * 要件: 10.1, 10.2, 10.3
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  NounChain
} from '../../../../shared/src/advancedTypes';
import { isBlank } from '../../utils/stringUtils';
import { isNotEmpty } from '../../utils/arrayUtils';

// 算用数字と漢数字を含む日付、法令番号、発出文書の定型を扱う。
const ERA = '(?:明治|大正|昭和|平成|令和)';
const NUMBER = '[0-9０-９〇零一二三四五六七八九十百千万]';
const YEAR = `${ERA}?(?:元|${NUMBER}{1,4})年`;
const MONTH = `${YEAR}${NUMBER}{1,3}月`;
const DATE = `${MONTH}${NUMBER}{1,3}日`;
const TIME = '(?:午前|午後)?[0-9０-９]{1,2}時[0-9０-９]{1,2}分(?:[0-9０-９]{1,2}秒)?';
const DATED_EXPRESSION = new RegExp(
  `^(?:${DATE}${TIME}|${TIME}|${MONTH}(?:${NUMBER}{1,3}日)?` +
  `(?:以(?:前|後|降)|前後|現在|分|号|付け?|発行|刊行)?)$`, 'u'
);
const NUMBERED_REFERENCE = new RegExp(`^第${NUMBER}+(?:号|条|項|款|編|章|節|目)$`, 'u');
const ISSUER = '[\\p{Script=Han}]{1,32}(?:省|庁|都|道|府|県|市|区|町|村)[\\p{Script=Han}]{0,32}';
const DOCUMENT_KIND = '(?:法律|政令|(?:[\\p{Script=Han}]{1,24})?(?:省令|府令|規則|条例|告示|訓令))';
const REFERENCE_YEAR = `${ERA}(?:元|${NUMBER}{1,4})年`;
const DATED_NOTICE = new RegExp(
  `^(?:${REFERENCE_YEAR}${DOCUMENT_KIND}|${DATE}付け?${ISSUER}(?:長|官|知事)通知)$`, 'u'
);
const NUMBERED_NOTICE = new RegExp(
  `${DATE}(?:付け?)?[\\p{Script=Han}]{1,12}[０-９0-9]{0,8}第(?:${NUMBER}|[ \\t　]){1,20}号`, 'u'
);
const ZONING_CATEGORY = new RegExp(
  `^第${NUMBER}+種(?:[低中高]+層)?(?:住居|住宅|商業|工業)(?:専用)?地域$`, 'u'
);
const UNIT_PRICE = /^[一二三四五六七八九十0-9０-９]+(?:人|個|件|台|本)(?:当たり|あたり)[一二三四五六七八九十百千万億0-9０-９]+円$/u;

// 参照先の名称や発出番号の途中に助詞を挿入すると、原典と照合できなくなる。
function isFormalReference(document: string, start: number, end: number): boolean {
  const text = document.slice(start, end);
  // 「第」は接頭詞に分割されるため、判定時だけ名詞列の直前を含める。
  const numberedText = start > 0 && document[start - 1] === '第' ? `第${text}` : text;
  if (NUMBERED_REFERENCE.test(numberedText) || ZONING_CATEGORY.test(numberedText) || DATED_NOTICE.test(text)) return true;
  // 「〜に関する…について」と引用した通知名や、公的手続の名称を保持する。
  if (/^(?:オンライン)?(?:資格確認|本人確認|電子申請|情報提供)等?システム$/u.test(text)) return true;
  const opening = /([「『])([^「」『』。\r\n]*)$/u.exec(document.slice(Math.max(0, start - 160), start));
  const closing = /^([^「」『』。\r\n]*)([」』])/u.exec(document.slice(end, end + 160));
  if (opening && closing && closing[2] === (opening[1] === '「' ? '」' : '』')) {
    const title = opening[2] + text + closing[1];
    if (/(?:について|申(?:込|請)書|届(?:出)?書|証明書|報告書|調査書|計画書|規程|要領|要綱|指針)$/u.test(title)) return true;
  }
  // 対象を限定する制度上の複合語と影響調査・調査書の名称を保持する。
  if (/^(?:\p{Script=Han}{2,}等?影響(?:評価|調査)(?:書)?|\p{Script=Han}{2,}等対象[\p{Script=Han}\p{Script=Katakana}]*サービス)$/u.test(text)) return true;
  // 漢数字や全角数字の途中で名詞列が切れる場合も、発出日と文書番号の両方を確かめる。
  const base = Math.max(0, start - 36);
  const nearby = document.slice(base, end + 40);
  const citation = NUMBERED_NOTICE.exec(nearby);
  if (citation && base + citation.index <= start && end <= base + citation.index + citation[0].length) return true;
  if (/(?:法施行(?:規則|令)|(?:基本|保険|対策|措置|防止|管理|保護)法)等?$/u.test(text)) return true;
  if (/^(?:[0-9０-９一二三四五六七八九十〇]+号)?[一-龠]{1,10}(?:省|庁)[一-龠]{1,18}(?:局長|課長)(?:通知)?$/u.test(text)) return true;
  if (/(?:局長|課長)連名通知$/u.test(text)) return true;
  return /(?:保険(?:団体連合会|中央会)|診療報酬支払基金|ウイルス感染症|インフルエンザ等感染症)$/u.test(text);
}

/**
 * 名詞連続パターン（読みにくい例）
 */
const NOUN_CHAIN_PATTERNS: Map<string, string> = new Map([
  ['東京都渋谷区松濤一丁目住所', '「東京都渋谷区松濤一丁目の住所」のように助詞を挿入'],
  ['品質管理体制強化計画書', '「品質管理体制の強化計画書」のように分割'],
  ['情報システム管理者連絡先', '「情報システム管理者の連絡先」のように分割'],
  ['顧客満足度向上施策検討会議', '「顧客満足度向上のための施策検討会議」のように分割']
]);

/**
 * 名詞連続検出ルール
 */
export class NounChainRule implements AdvancedGrammarRule {
  name = 'noun-chain';
  description = '名詞の連続による読みにくさを検出します';

  private hasWordChars(text: string): boolean {
    // 全角数字も名詞列に含め、日付や文書番号の途中で分割しない。
    return /[0-9０-９A-Za-z\u3040-\u30FF\u3400-\u9FFF]/.test(text);
  }

  private isSymbolLikeNounToken(token: Token): boolean {
    return token.isNoun() && !this.hasWordChars(token.surface);
  }

  private shouldIgnoreInMarkdownLink(text: string, startOffset: number, endOffset: number): boolean {
    const clamp = (n: number) => Math.max(0, Math.min(n, text.length));
    const start = clamp(startOffset);
    const end = clamp(endOffset);
    if (end <= start) {
      return false;
    }

    // 1行内のインラインリンク `[text](url)` / 参照リンク `[text][id]` は名詞連続の対象外とする
    const lineStart = Math.max(text.lastIndexOf('\n', start - 1), text.lastIndexOf('\r', start - 1)) + 1;
    let lineEnd = text.indexOf('\n', start);
    const crEnd = text.indexOf('\r', start);
    if (lineEnd === -1 || (crEnd !== -1 && crEnd < lineEnd)) {
      lineEnd = crEnd;
    }
    if (lineEnd === -1) {
      lineEnd = text.length;
    }

    const line = text.slice(lineStart, lineEnd);

    const inlineLinkRe = /\[[^\]\r\n]+\]\((?:\\.|[^)\r\n])+\)/g;
    const refLinkRe = /\[[^\]\r\n]+\]\[[^\]\r\n]+\]/g;

    const overlapsAny = (re: RegExp): boolean => {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(line))) {
        const mStart = lineStart + (match.index ?? 0);
        const mEnd = mStart + match[0].length;
        if (start < mEnd && end > mStart) {
          return true;
        }
      }
      return false;
    };

    return overlapsAny(inlineLinkRe) || overlapsAny(refLinkRe);
  }

  private shouldIgnoreAsLabel(text: string, startOffset: number, endOffset: number): boolean {
    const clamp = (n: number) => Math.max(0, Math.min(n, text.length));
    const start = clamp(startOffset);
    const end = clamp(endOffset);
    if (end <= start) {
      return false;
    }

    // 行頭（ブロッククォート/箇条書きマーカーを除いた先頭）に現れる「ラベル: 説明」形式は許容する
    // 例: **IPA辞書内蔵**: npm installだけですぐに使えます
    const lineStart = Math.max(
      text.lastIndexOf('\n', start - 1),
      text.lastIndexOf('\r', start - 1)
    ) + 1;
    let lineEnd = text.indexOf('\n', start);
    const crEnd = text.indexOf('\r', start);
    if (lineEnd === -1 || (crEnd !== -1 && crEnd < lineEnd)) {
      lineEnd = crEnd;
    }
    if (lineEnd === -1) {
      lineEnd = text.length;
    }

    const line = text.slice(lineStart, lineEnd);
    let contentLocalIndex = line.search(/[^\t ]/);
    if (contentLocalIndex === -1) {
      return false;
    }

    // 先頭のブロッククォート/箇条書きマーカーは除外してラベル判定する（MarkdownFilter がマーカーを保持するため）
    const listMatch =
      line.match(/^(\s*(?:>\s*)*)(\s*[-*+]\s+)/) ||
      line.match(/^(\s*(?:>\s*)*)(\s*\d+\.\s+)/);
    if (listMatch) {
      contentLocalIndex = listMatch[1].length + listMatch[2].length;
    } else {
      const blockquoteMatch = line.match(/^\s*(?:>\s*)+/);
      if (blockquoteMatch) {
        contentLocalIndex = blockquoteMatch[0].length;
      }
    }
    while (contentLocalIndex < line.length && /[ \t]/.test(line[contentLocalIndex])) {
      contentLocalIndex++;
    }

    const contentStart = lineStart + contentLocalIndex;

    // チェーンが行頭ラベルの範囲外（途中から始まっている）なら対象外
    if (start < contentStart) {
      return false;
    }

    const restOfLine = text.slice(contentStart, lineEnd);
    const colonMatch = /[:：]/.exec(restOfLine);
    if (!colonMatch || colonMatch.index === undefined) {
      return false;
    }

    const colonLocalIndex = colonMatch.index;
    if (colonLocalIndex > 40) {
      return false;
    }

    const colonOffset = contentStart + colonLocalIndex;
    if (colonOffset + 1 < end) {
      return false;
    }

    // チェーンがラベル範囲内に収まっていないなら対象外
    if (start > colonOffset + 1) {
      return false;
    }

    const label = restOfLine.slice(0, colonLocalIndex);
    if (/[ \t]/.test(label)) {
      return false;
    }

    let core = label;
    if ((core.startsWith('**') && core.endsWith('**')) || (core.startsWith('__') && core.endsWith('__'))) {
      core = core.slice(2, -2);
    }
    if (isBlank(core)) {
      return false;
    }

    return true;
  }

  /**
   * テキストから名詞連続を検出
   * @param text テキスト
   * @param tokens トークンリスト
   * @param threshold 閾値
   * @returns 検出された名詞連続のリスト
   */
  detectNounChains(text: string, tokens: Token[], threshold: number): NounChain[] {
    const results: NounChain[] = [];

    // パターンマッチング（既知の問題パターン）
    for (const [pattern, suggestion] of NOUN_CHAIN_PATTERNS) {
      let index = text.indexOf(pattern);
      while (index !== -1) {
        results.push({
          nouns: [],
          chainLength: pattern.length,
          range: {
            start: { line: 0, character: index },
            end: { line: 0, character: index + pattern.length }
          },
          suggestion
        });
        index = text.indexOf(pattern, index + 1);
      }
    }

    // トークンベースの名詞連続検出
    if (isNotEmpty(tokens)) {
      let consecutiveNouns: Token[] = [];

      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        if (token.isNoun() && !this.isSymbolLikeNounToken(token)) {
          consecutiveNouns.push(token);
        } else {
          // 名詞連続が終了
          if (consecutiveNouns.length >= threshold) {
            const firstNoun = consecutiveNouns[0];
            const lastNoun = consecutiveNouns[consecutiveNouns.length - 1];

            // 既にパターンマッチで検出済みでないか確認
            const alreadyDetected = results.some(r =>
              r.range.start.character <= firstNoun.start &&
              r.range.end.character >= lastNoun.end
            );

            if (!alreadyDetected) {
              results.push({
                nouns: [...consecutiveNouns],
                chainLength: consecutiveNouns.length,
                range: {
                  start: { line: 0, character: firstNoun.start },
                  end: { line: 0, character: lastNoun.end }
                },
                suggestion: '名詞の間に助詞を挿入して読みやすくしてください'
              });
            }
          }
          consecutiveNouns = [];
        }
      }

      // 最後の連続をチェック
      if (consecutiveNouns.length >= threshold) {
        const firstNoun = consecutiveNouns[0];
        const lastNoun = consecutiveNouns[consecutiveNouns.length - 1];

        const alreadyDetected = results.some(r =>
          r.range.start.character <= firstNoun.start &&
          r.range.end.character >= lastNoun.end
        );

        if (!alreadyDetected) {
          results.push({
            nouns: [...consecutiveNouns],
            chainLength: consecutiveNouns.length,
            range: {
              start: { line: 0, character: firstNoun.start },
              end: { line: 0, character: lastNoun.end }
            },
            suggestion: '名詞の間に助詞を挿入して読みやすくしてください'
          });
        }
      }
    }

    return results;
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const threshold = context.config.nounChainThreshold;
    const errors = this.detectNounChains(context.documentText, tokens, threshold);

    for (const error of errors) {
      const startOffset = error.range.start.character;
      const endOffset = error.range.end.character;
      const chain = context.documentText.slice(startOffset, endOffset);
      const date = context.documentText[startOffset - 1] === 'の' ? chain.replace(/^(?:うち|内)/u, '') : chain;
      if (DATED_EXPRESSION.test(date) || UNIT_PRICE.test(chain) ||
          isFormalReference(context.documentText, startOffset, endOffset)) {
        continue;
      }
      if (this.shouldIgnoreAsLabel(context.documentText, startOffset, endOffset)) {
        continue;
      }
      if (this.shouldIgnoreInMarkdownLink(context.documentText, startOffset, endOffset)) {
        continue;
      }
      diagnostics.push(new AdvancedDiagnostic({
        range: error.range,
        message: `名詞が連続して読みにくくなっています。${error.suggestion}`,
        code: 'noun-chain',
        ruleName: this.name,
        suggestions: [error.suggestion]
      }));
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableNounChain;
  }
}
