/**
 * Term Notation Rule
 * 技術用語の表記を統一する
 * Feature: advanced-grammar-rules
 * 要件: 10.1, 10.2, 10.3, 10.4, 10.5, 12.1, 12.2, 12.3, 12.4, 12.5, 13.4
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { findHtmlTagRanges } from '../technicalTextRanges';
import { activeTechnicalNames, localTechnicalNames, localTechnicalSpelling, technicalName, technicalSpelling } from '../../dictionaries/technicalSpelling';
import { technicalKanaSpelling } from '../../dictionaries/technicalKanaSpelling';
import { technicalKanjiSpelling } from '../../dictionaries/technicalKanjiSpelling';
import { technicalTermSpellings } from '../../dictionaries/technicalTermSpelling';
import { technicalContrasts } from '../../dictionaries/technicalConcepts';
import { contextualTerms } from '../../dictionaries/contextualTerms';
import { relationSuggestions } from '../../dictionaries/technicalRelations';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import {
  AWS_NOTATION_RULES,
  AZURE_NOTATION_RULES,
  GENERATIVE_AI_NOTATION_RULES,
  OCI_NOTATION_RULES,
  WEB_TECH_NOTATION_RULES
} from '../../dictionaries/termNotationDictionary';
import { findCodeBlockRanges, findInlineCodeRanges, TERM_TOKEN_PATTERN, WORD_SEGMENT_PATTERN } from '../../utils/regexPatterns';
import { isNotBlank, splitLines } from '../../utils/stringUtils';
import { anyRangeOverlaps, normalizeRanges, Range } from '../../utils/rangeSweep';

type PhraseTrieNode = {
  correct?: string;
  children: Map<string, PhraseTrieNode>;
};

type CompiledDictionary = {
  singleWord: Map<string, string>;
  activeNames: ReadonlyMap<string, string | null>;
  phraseTrieRoot: PhraseTrieNode;
  maxPhraseWords: number;
};

// 定義や用途を同じ文中に明示したときに限り、取り違えの可能性を示す。
// キャプチャした語句だけを置換し、説明自体や後続の助詞には触れない。
const TECHNICAL_CONTEXT = [
  { pattern: /(?:画面|表示内容)[^。！？\r\n]{0,18}(?:記録|保存|共有)[^。！？\r\n]{0,12}?(スクリーンセーバー)(?=を(?:撮|取得))/gu,
    replacement: 'スクリーンショット', purpose: '画面の内容を画像に残す場合' },
  { pattern: /(?:画像|写真|イラスト)の(?:横幅|縦幅|幅|高さ)(?:は|が|を)[ \t]*[0-9０-９]+[ \t]*(バイト)/gu,
    replacement: 'ピクセル', purpose: '画像の寸法を画素数で表す場合' },
  { pattern: /(?:先に(?:届いた|入れた|受けた)[^。！？\r\n]{0,10}から|先入れ先出し|到着順)[^。！？\r\n]{0,25}?(スタック)(?=に(?:入れ|積|格納)|を使)/gu,
    replacement: 'キュー', purpose: '先に入れたデータから順に取り出す場合' },
  { pattern: /(?:変更を取り消|以前の版に戻|元に戻)[^。！？\r\n]{0,16}?(ロールフォワード)/gu,
    replacement: 'ロールバック', purpose: '変更を取り消して元の状態に戻す場合' },
  { pattern: /(?:秒|分|単位時間)(?:あたり|当たり)に?[^。！？\r\n]{0,14}(?:件数|処理量|転送量)を(レイテンシー?)/gu,
    replacement: 'スループット', purpose: '単位時間当たりの処理量を示す場合' },
  { pattern: /本人(?:か|であること)を(?:確かめる|確認する)(?:手続き|処理|仕組み|こと)を(認可)/gu,
    replacement: '認証', purpose: '本人であることを確認する場合' },
  { pattern: /(?:同じ画素値|元のデータ|元の画像)を(?:完全に)?復元できる(?:方式|形式|こと)[^。！？\r\n]{0,14}?(非可逆圧縮)(?=を(?:選|使|採用))/gu,
    replacement: '可逆圧縮', purpose: '圧縮前のデータを完全に復元する場合' },
  { pattern: /(?:同じ|重複)[^。！？\r\n]{0,16}(?:行|レコード)を[1１一](?:件|行)だけ残す(?:作業|処理|操作|こと)を(正規化)/gu,
    replacement: '重複排除', purpose: '同じ行を一つにまとめる場合' },
  { pattern: /(?:結果|処理)[^。！？\r\n]{0,12}まで呼び出し元が待つ[^。！？\r\n]{0,12}?(非同期)(?=で|処理)/gu,
    replacement: '同期', purpose: '呼び出し元が処理の完了まで待つ場合' },
  { pattern: /実行を(?:止め|中断し|一時停止し)て[^。！？\r\n]{0,16}?(ウォッチ式)(?=を設定)/gu,
    replacement: 'ブレークポイント', purpose: '指定した位置で実行を止める場合' },
  { pattern: /中央の(?:[2２二]つ?の?)?(?:値|数値)(?:の平均)?を(最頻値)/gu,
    replacement: '中央値', purpose: '順に並べたデータの中央を表す場合' },
  { pattern: /(?:トランザクション|変更)を(ロールバック)(?=して(?:変更|更新|処理)を確定)/gu,
    replacement: 'コミット', purpose: 'トランザクションの変更を確定する場合' },
  { pattern: /(?:(?:数値|整数)(?:専用|型)?の?(?:引数|変数)に文字列|文字列(?:専用|型)?の?(?:引数|変数)に(?:数値|整数))を(?:渡|代入)[^。！？\r\n]{0,12}?(構文エラー)/gu,
    replacement: '型エラー', purpose: '引数や変数の型と値の型が合わない場合' },
  { pattern: /(?:トークン列|字句列)[^。！？\r\n]{0,18}?構文木を(?:組み立て|生成す|作)[^。！？\r\n]{0,9}?(レキサー?)/gu,
    replacement: 'パーサー', purpose: '字句の列から構文木を作る場合' },
  { pattern: /(?:ソースコード|原始プログラム)を(?:機械語|実行形式)(?:へ|に)(?:翻訳|変換)[^。！？\r\n]{0,14}?(インタープリター?)/gu,
    replacement: 'コンパイラー', purpose: 'ソースをあらかじめ機械語に変換する場合' },
  { pattern: /オブジェクト(?:ファイル|コード)[^。！？\r\n]{0,16}?実行(?:ファイル|形式)に(?:まとめ|結合)[^。！？\r\n]{0,12}?(ローダー?)/gu,
    replacement: 'リンカー', purpose: '複数のオブジェクトを結合して実行形式を作る場合' },
  { pattern: /(?:原本|データ|元のファイル)を(?:失|紛失)[^。！？\r\n]{0,14}?(?:復元|復旧)[^。！？\r\n]{0,32}?(キャッシュ)(?=として|を(?:作|保存))/gu,
    replacement: 'バックアップ', purpose: '消失に備えて復旧用の複製を保存する場合' },
  { pattern: /(?:前回|直前)(?:の|に取得した)バックアップ(?:から|以降)[^。！？\r\n]{0,14}?(?:だけ|のみ)を(?:保存|記録|コピー)[^。！？\r\n]{0,12}?(差分バックアップ)/gu,
    replacement: '増分バックアップ', purpose: '最後の完全バックアップではなく直前の取得分を基準にする場合' },
  { pattern: /(?:社内端末|利用者|クライアント)(?:の代理で|に代わって)[^。！？\r\n]{0,26}?(リバースプロキシー?)/gu,
    replacement: 'フォワードプロキシ', purpose: 'クライアント側で通信を中継する場合' },
  { pattern: /(?:ルートディレクトリー?|ファイルシステムのルート)から(?:始まる|の)(相対パス)/gu,
    replacement: '絶対パス', purpose: '起点が作業ディレクトリに依存しない場合' },
  { pattern: /(?:文字数|長さ)(?:が|は)(?:ゼロ|[0０零])(?:文字)?の(ヌル|NULL)(?!文字)/gu,
    replacement: '空文字列', purpose: '値の欠如と区別して長さゼロの文字列を表す場合' },
  { pattern: /(?:同時に読|同時に参照)[^。！？\r\n]{0,12}?(?:書き込み|更新)(?:は|を)(?:待|禁止|防)[^。！？\r\n]{0,15}?(排他ロック)/gu,
    replacement: '共有ロック', purpose: '複数の読み取りを許して書き込みだけを制限する場合' },
  { pattern: /参照できる[^。！？\r\n]{0,16}?(?:登録済み|存在する)[^。！？\r\n]{0,25}?(主キー)(?=制約)/gu,
    replacement: '外部キー', purpose: '参照先に存在する値だけを許す参照整合性制約の場合' },
  { pattern: /(?:Content-Type|Content-Length|User-Agent|Cache-Control)(?:[ \t]*)(?:は|を)(ペイロード)(?=に(?:含め|置|記載))/giu,
    replacement: 'ヘッダー', purpose: 'HTTP のフィールドを格納する場合' },
  { pattern: /同じ入力[^。！？\r\n]{0,12}?同じ(?:出力|結果)を返す[^。！？\r\n]{0,14}?(冪等性)/gu,
    replacement: '決定性', purpose: '同じ入力に対して常に同じ結果が得られる性質を表す場合' },
  { pattern: /(?:順序|並び順)(?:が|は)(?:不要|無関係)[^。！？\r\n]{0,12}?(?:同じ値|重複)[^。！？\r\n]{0,10}?(?:だけ保持|許さない)[^。！？\r\n]{0,14}?(リスト)(?=を|と|です)/gu,
    replacement: '集合', purpose: '重複を許さず要素の順序を区別しない型の場合' },
  { pattern: /(?:ハードディスク|SSD|磁気ディスク)に(?:残る|保存する|記録する)[^。！？\r\n]{0,15}?(主記憶装置)/gu,
    replacement: '補助記憶装置', purpose: '永続的な保存に用いるディスク装置の場合' },
  { pattern: /(?:各ビット|複数のビット)を(?:別々|複数)の(?:線|信号線)[^。！？\r\n]{0,10}?(?:一度に|同時に)送[^。！？\r\n]{0,20}?(シリアル通信)/gu,
    replacement: 'パラレル通信', purpose: '複数の線でビットを並行に送る場合' },
  { pattern: /中央の(?:専用)?サーバー?に(?:だけ|のみ)(?:要求|接続)[^。！？\r\n]{0,16}?(ピアツーピア)/gu,
    replacement: 'クライアントサーバー', purpose: '各端末が中央のサーバーだけに要求する構成の場合' },
  { pattern: /(ビット深度)(?=(?:は|を|が|：)\s*[0-9０-９.]+\s*[kM]?Hz\b)/gu,
    replacement: 'サンプリング周波数', purpose: '音声の標本化の頻度を Hz で表す場合' },
  { pattern: /コミットに(?:名前|目印)を付け[^。！？\r\n]{0,16}?追従させない[^。！？\r\n]{0,16}?(ブランチ)/gu,
    replacement: 'タグ', purpose: '特定のコミットに固定した名前を付ける場合' },
];

/**
 * 技術用語表記統一ルール
 */
export class TermNotationRule implements AdvancedGrammarRule {
  name = 'term-notation';
  description = '技術用語の表記を統一します';

  private customRules: Map<string, string> = new Map();
  private cachedDictionaryKey: string | null = null;
  private cachedDictionaries: Map<string, string> | null = null;
  private cachedCompiledKey: string | null = null;
  private cachedCompiled: CompiledDictionary | null = null;

  /**
   * コードブロック（```...```）の範囲を取得
   */
  private getCodeBlockRanges(text: string): Array<{ start: number; end: number }> {
    return findCodeBlockRanges(text);
  }

  /**
   * インラインコード（`...`）の範囲を取得
   */
  private getInlineCodeRanges(text: string): Array<{ start: number; end: number }> {
    return findInlineCodeRanges(text);
  }

  /**
   * テーブルの「誤表記例」列の範囲を取得
   * 形式: | 誤った表記 | 正しい表記 |
   */
  private getTableExampleColumnRanges(text: string, sharedLines?: string[]): Array<{ start: number; end: number }> {
    const ranges: Array<{ start: number; end: number }> = [];
    // 共有コンテキストの lines を再利用して splitLines の重複を避ける
    const lines = sharedLines ?? splitLines(text);
    let offset = 0;

    for (const line of lines) {
      // テーブル行（| で始まる）
      if (/^\s*\|/.test(line) && line.includes('|')) {
        const cells = line.split('|');
        // 最初の非空セル（誤表記例列）を除外
        if (cells.length >= 3) {
          let cellStart = 0;
          for (let i = 0; i < cells.length; i++) {
            if (i === 0) {
              cellStart = cells[i].length + 1; // 最初の空セル + |
              continue;
            }
            if (i === 1 && isNotBlank(cells[i]) && !/^[-:]+$/.test(cells[i].trim())) {
              // 最初の内容セル（誤表記例）を除外範囲に追加
              const cellEnd = cellStart + cells[i].length;
              ranges.push({ start: offset + cellStart, end: offset + cellEnd });
            }
            break;
          }
        }
      }
      offset += line.length + 1; // +1 for newline
    }
    return ranges;
  }

  /**
   * 指定位置が除外範囲内かどうかを判定
   *
   * 旧実装はエラー毎に `.some(...)` で O(E×R)。除外範囲はソート＆マージ済みで
   * 渡される前提とし、ここでは `anyRangeOverlaps` の二分探索で O(log R) に圧縮する。
   */
  private isInExcludedRegion(
    index: number,
    length: number,
    sortedMergedRanges: readonly Range[]
  ): boolean {
    return anyRangeOverlaps(sortedMergedRanges, index, index + length);
  }

  /**
   * 有効な辞書を取得
   */
  getActiveDictionaries(config: AdvancedRulesConfig): Map<string, string> {
    const cacheKey = this.buildDictionaryKey(config);
    if (this.cachedDictionaryKey === cacheKey && this.cachedDictionaries) {
      return this.cachedDictionaries;
    }

    const combined = new Map<string, string>();

    if (config.enableWebTechDictionary) {
      for (const [incorrect, correct] of WEB_TECH_NOTATION_RULES) {
        combined.set(incorrect, correct);
      }
    }
    if (config.enableGenerativeAIDictionary) {
      for (const [incorrect, correct] of GENERATIVE_AI_NOTATION_RULES) {
        combined.set(incorrect, correct);
      }
    }
    if (config.enableAWSDictionary) {
      for (const [incorrect, correct] of AWS_NOTATION_RULES) {
        combined.set(incorrect, correct);
      }
    }
    if (config.enableAzureDictionary) {
      for (const [incorrect, correct] of AZURE_NOTATION_RULES) {
        combined.set(incorrect, correct);
      }
    }
    if (config.enableOCIDictionary) {
      for (const [incorrect, correct] of OCI_NOTATION_RULES) {
        combined.set(incorrect, correct);
      }
    }

    // カスタムルールを追加
    if (config.customNotationRules) {
      for (const [k, v] of config.customNotationRules) {
        combined.set(k, v);
      }
    }
    for (const [k, v] of this.customRules) {
      combined.set(k, v);
    }

    this.cachedDictionaryKey = cacheKey;
    this.cachedDictionaries = combined;
    return combined;
  }

  /**
   * カスタムルールを追加
   */
  addCustomRule(incorrect: string, correct: string): void {
    this.customRules.set(incorrect, correct);
    this.cachedDictionaryKey = null;
    this.cachedDictionaries = null;
    this.cachedCompiledKey = null;
    this.cachedCompiled = null;
  }

  /**
   * 正しい表記を取得
   */
  getCorrectNotation(term: string, config: AdvancedRulesConfig): string | null {
    const dictionaries = this.getActiveDictionaries(config);
    return dictionaries.get(term) ?? null;
  }

  /**
   * テキスト内の誤った表記を検出
   */
  detectIncorrectNotation(text: string, config: AdvancedRulesConfig, excludedRanges: readonly Range[] = []): Array<{ incorrect: string; correct: string; index: number }> {
    const { singleWord, activeNames, phraseTrieRoot, maxPhraseWords } = this.getCompiledDictionaries(config);

    const termTokenRegex = new RegExp(TERM_TOKEN_PATTERN.source, TERM_TOKEN_PATTERN.flags);
    const tokens: Array<{ value: string; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = termTokenRegex.exec(text)) !== null) {
      const value = m[0];
      const start = m.index;
      tokens.push({ value, start, end: start + value.length });
    }

    const isWhitespaceOnly = (between: string): boolean => /^\s+$/.test(between);

    const results: Array<{ incorrect: string; correct: string; index: number }> = [];
    const localNames = config.enableWebTechDictionary && tokens.length >= 3
      ? localTechnicalNames(tokens.filter(t => t.value.length >= 6 &&
        text[t.start - 1] !== '@' && text[t.end] !== '@' &&
        !this.isInExcludedRegion(t.start, t.value.length, excludedRanges)).map(t => t.value))
      : undefined;

    for (let i = 0; i < tokens.length; ) {
      let node: PhraseTrieNode | null = phraseTrieRoot;
      let best: { endIndex: number; correct: string } | null = null;

      for (let j = i; j < tokens.length && j < i + maxPhraseWords; j += 1) {
        if (j > i) {
          const between = text.slice(tokens[j - 1].end, tokens[j].start);
          if (!isWhitespaceOnly(between)) {
            break;
          }
        }

        node = node.children.get(tokens[j].value) ?? null;
        if (!node) {
          break;
        }

        if (node.correct) {
          best = { endIndex: j, correct: node.correct };
        }
      }

      // 明示された置換を優先し、未登録の分かち書き・大小文字の組み合わせも調べる。
      // 改行や除外範囲を埋めた連続空白をまたがず、最大3語の固有名詞だけを扱う。
      if (!best && config.enableWebTechDictionary && !this.customRules.has(tokens[i].value) &&
          !config.customNotationRules?.has(tokens[i].value)) {
        for (let j = i + 1; j < tokens.length && j < i + 3; j++) {
          if (tokens[j].start !== tokens[j - 1].end + 1 || text[tokens[j].start - 1] !== ' ') break;
          if (tokens[j].end - tokens[i].start > 40) break;
          if (this.customRules.has(tokens[j].value) || config.customNotationRules?.has(tokens[j].value)) break;
          const name = technicalName(text.slice(tokens[i].start, tokens[j].end), config, activeNames);
          if (name) best = { endIndex: j, correct: name };
        }
      }

      // 標準ライブラリの小文字モジュール名は大文字のファイル形式名と区別する。
      if (/^(?:csv|json|xml|html|http|sqlite3)$/u.test(tokens[i].value) &&
          /^モジュール/u.test(text.slice(tokens[i].end, tokens[i].end + 5)) &&
          !this.customRules.has(tokens[i].value) && !config.customNotationRules?.has(tokens[i].value)) {
        i++;
        continue;
      }
      if (best) {
        const start = tokens[i].start;
        const end = tokens[best.endIndex].end;
        // 正式名の末尾が別名としても登録されている場合、すでにある接頭語を重ねない。
        if (best.correct.length > end - start && text.slice(Math.max(0, end - best.correct.length), end) === best.correct) {
          i = best.endIndex + 1;
          continue;
        }
        results.push({
          incorrect: text.slice(start, end),
          correct: best.correct,
          index: start
        });
        i = best.endIndex + 1;
        continue;
      }

      const token = tokens[i];
      const correct = singleWord.get(token.value) ??
        (config.enableWebTechDictionary ? technicalSpelling(text, token.start, token.value, config, activeNames) : undefined) ??
        (!activeNames.has(token.value) ? localTechnicalSpelling(text, token.start, token.value, localNames) : undefined);
      if (correct) {
        results.push({
          incorrect: token.value,
          correct,
          index: token.start
        });
        i += 1;
        continue;
      }

      // vscode-languageclient のような複合語に対して、区切り文字（-/.など）で分割して部分一致も拾う。
      // 既存実装（正規表現 + \\b）と同等の検出を目指す。
      const segmentRegex = new RegExp(WORD_SEGMENT_PATTERN.source, WORD_SEGMENT_PATTERN.flags);
      let segment: RegExpExecArray | null;
      while ((segment = segmentRegex.exec(token.value)) !== null) {
        const part = segment[0];
        const partCorrect = singleWord.get(part);
        if (!partCorrect) {
          continue;
        }

        results.push({
          incorrect: part,
          correct: partCorrect,
          index: token.start + segment.index
        });
      }

      i += 1;
    }

    if (config.enableWebTechDictionary) {
      // 和語を挟む複合名は辞書語全体に対応する場合に限る。
      for (const match of text.matchAll(/(?<![ァ-ヺー])[ァ-ヺー]{2,12}[ぁ-ん]{2,4}[ァ-ヺー]{2,16}(?![ァ-ヺー])/gu)) {
        const correct = technicalKanaSpelling(text, match.index!, match[0]);
        if (correct) results.push({ incorrect: match[0], correct, index: match.index! });
      }
      // 片仮名に似た漢字を語中に一つ含む OCR 誤記も、辞書の候補がある場合だけ扱う。
      for (const match of text.matchAll(/[ァ-ヺー]+(?:[夕卜力口工二](?!\p{Script=Han})[ァ-ヺー]*)?|[入出]カ(?![ァ-ヺー])\p{Script=Han}*|\p{Script=Han}{2,}/gu)) {
        const incorrect = match[0];
        const index = match.index!;
        const correct = singleWord.get(incorrect) ?? (/[ァ-ヺー]/u.test(incorrect[0])
          ? technicalKanaSpelling(text, index, incorrect)
          : technicalKanjiSpelling(text, index, incorrect));
        if (correct) results.push({ incorrect, correct, index });
      }
      // 先に得た辞書・明示表記・単一文字種の候補を優先し、同じ文字範囲に二度提案しない。
      const occupied = new Set<number>();
      for (const { incorrect, index } of results) {
        for (let i = 0; i < incorrect.length; i++) occupied.add(index + i);
      }
      const excluded = (start: number, length: number) => this.isInExcludedRegion(start, length, excludedRanges);
      for (const entry of technicalTermSpellings(text, excluded)) {
        if (this.customRules.has(entry.incorrect) || config.customNotationRules?.has(entry.incorrect)) continue;
        let overlap = false;
        for (let i = 0; i < entry.incorrect.length; i++) {
          if (occupied.has(entry.index + i)) { overlap = true; break; }
        }
        if (!overlap) results.push(entry);
      }
    }
    return results;
  }

  private buildDictionaryKey(config: AdvancedRulesConfig): string {
    const flags = [
      config.enableWebTechDictionary ? '1' : '0',
      config.enableGenerativeAIDictionary ? '1' : '0',
      config.enableAWSDictionary ? '1' : '0',
      config.enableAzureDictionary ? '1' : '0',
      config.enableOCIDictionary ? '1' : '0'
    ].join('');

    const customEntries: Array<[string, string]> = [];
    if (config.customNotationRules) {
      for (const [k, v] of config.customNotationRules) {
        customEntries.push([k, v]);
      }
    }
    for (const [k, v] of this.customRules) {
      customEntries.push([k, v]);
    }

    customEntries.sort((a, b) => {
      if (a[0] < b[0]) return -1;
      if (a[0] > b[0]) return 1;
      if (a[1] < b[1]) return -1;
      if (a[1] > b[1]) return 1;
      return 0;
    });

    const customKey = customEntries.map(([k, v]) => `${k}=>${v}`).join('|');
    return `${flags}:${customKey}`;
  }

  private getCompiledDictionaries(config: AdvancedRulesConfig): CompiledDictionary {
    const cacheKey = this.buildDictionaryKey(config);
    if (this.cachedCompiledKey === cacheKey && this.cachedCompiled) {
      return this.cachedCompiled;
    }

    const dictionaries = this.getActiveDictionaries(config);

    const singleWord = new Map<string, string>();
    const phraseTrieRoot: PhraseTrieNode = { children: new Map() };
    let maxPhraseWords = 1;

    for (const [incorrect, correct] of dictionaries) {
      if (incorrect === correct) {
        continue;
      }

      const parts = incorrect.trim().split(/\s+/g).filter((v) => v.length > 0);
      if (parts.length <= 1) {
        singleWord.set(incorrect, correct);
        continue;
      }

      maxPhraseWords = Math.max(maxPhraseWords, parts.length);
      let node = phraseTrieRoot;
      for (const part of parts) {
        const next = node.children.get(part) ?? { children: new Map() };
        node.children.set(part, next);
        node = next;
      }
      node.correct = correct;
    }

    const activeNames = activeTechnicalNames(dictionaries.values());
    const compiled = { singleWord, activeNames, phraseTrieRoot, maxPhraseWords };
    this.cachedCompiledKey = cacheKey;
    this.cachedCompiled = compiled;
    return compiled;
  }

  /**
   * 文法チェックを実行
   * Feature: advanced-rules-shared-preprocessing-cache
   * - context.shared がある場合は共有コンテキストのコード範囲を使用
   * - context.shared がない場合は従来通り個別に計算（フォールバック）
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const text = context.documentText;

    // 除外範囲を取得（コードブロック、インラインコード、テーブル誤表記例列）
    // Feature: advanced-rules-shared-preprocessing-cache
    // 共有コンテキストがあれば再利用、なければ個別計算
    const codeBlockRanges = context.shared?.codeBlockRanges ?? this.getCodeBlockRanges(text);
    const inlineCodeRanges = context.shared?.inlineCodeRanges ?? this.getInlineCodeRanges(text);
    // 二分探索のためソート＆マージ済みの正規化範囲を作る（O(R log R)。
    // 以降のエラー判定は O(log R)、合計 O(E log R)）。
    const excludedRanges = normalizeRanges([
      ...codeBlockRanges,
      ...inlineCodeRanges,
      ...findHtmlTagRanges(text),
      ...this.getTableExampleColumnRanges(text, context.shared?.lines)
    ]);

    const errors = this.detectIncorrectNotation(text, context.config, excludedRanges);

    for (const error of errors) {
      // ファイル拡張子は識別子の一部であり、本文の技術用語ではない。
      if (error.index > 0 && text[error.index - 1] === '.' &&
          error.index > 1 && /[\w-]/.test(text[error.index - 2])) continue;
      // 除外範囲内の検出はスキップ
      if (this.isInExcludedRegion(error.index, error.incorrect.length, excludedRanges)) {
        continue;
      }

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: error.index },
          end: { line: 0, character: error.index + error.incorrect.length }
        },
        message: `技術用語の表記「${error.incorrect}」は「${error.correct}」に統一してください。`,
        severity: DiagnosticSeverity.Information,
        code: 'term-notation',
        ruleName: this.name,
        suggestions: [`「${error.correct}」に変更する`]
      }));
    }

    // 表記自体は正しいので、用途を特定できる短い文脈に限って確認を促す。
    if (context.config.enableWebTechDictionary) {
      const reported = new Set<number>();
      for (const { pattern, replacement, purpose } of TECHNICAL_CONTEXT) {
        for (const match of text.matchAll(pattern)) {
          const end = match.index! + match[0].length;
          // 比較や否定で正しい区別を述べている場合は、逆の用語を勧めない。
          if (/^(?:ではな|でなく|とは異な|と区別|じゃな|とは呼ば|を使わ)/u.test(text.slice(end, end + 6))) continue;
          if (/[ \t]{2,}/u.test(match[0])) continue;
          if (this.isInExcludedRegion(match.index!, match[0].length, excludedRanges)) continue;
          reported.add(end - match[1].length);
          diagnostics.push(new AdvancedDiagnostic({
            range: {
              start: { line: 0, character: end - match[1].length },
              end: { line: 0, character: end }
            },
            message: `${purpose}は「${replacement}」が適切か確認してください。`,
            severity: DiagnosticSeverity.Information,
            code: 'term-notation',
            ruleName: this.name,
            suggestions: [replacement]
          }));
        }
      }
      for (const { start, end, replacement, scopeStart, scopeEnd } of technicalContrasts(text)) {
        if (reported.has(start) || this.isInExcludedRegion(scopeStart, scopeEnd - scopeStart, excludedRanges)) continue;
        reported.add(start);
        diagnostics.push(new AdvancedDiagnostic({
          range: { start: { line: 0, character: start }, end: { line: 0, character: end } },
          message: `説明に照らして「${text.slice(start, end)}」と「${replacement}」のどちらが適切か確認してください。`,
          severity: DiagnosticSeverity.Information,
          code: 'term-notation',
          ruleName: this.name,
          suggestions: relationSuggestions(text.slice(start, end), replacement)
        }));
      }
      const excluded = (a: number, b: number) => this.isInExcludedRegion(a, b - a, excludedRanges);
      const spelling = normalizeRanges(errors.map(e => ({ start: e.index, end: e.index + e.incorrect.length })));
      for (const { start, end, replacement, inferred } of contextualTerms(text, excluded)) {
        if (reported.has(start) || anyRangeOverlaps(spelling, start, end)) continue;
        if (this.customRules.has(text.slice(start, end)) || context.config.customNotationRules?.has(text.slice(start, end))) continue;
        reported.add(start);
        diagnostics.push(new AdvancedDiagnostic({
          range: { start: { line: 0, character: start }, end: { line: 0, character: end } },
          message: inferred
            ? `文脈から「${replacement}」を候補に挙げました。「${text.slice(start, end)}」の用法を確認してください。`
            : `前後の説明には「${replacement}」がよく合います。「${text.slice(start, end)}」の用法を確認してください。`,
          severity: DiagnosticSeverity.Information,
          code: 'term-notation',
          ruleName: this.name,
          suggestions: [replacement]
        }));
      }
    }
    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableTermNotation;
  }
}
