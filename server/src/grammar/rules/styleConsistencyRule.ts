/**
 * Style Consistency Rule
 * 文体の混在を検出する
 * Feature: advanced-grammar-rules
 * 要件: 1.1, 1.2, 1.3, 1.4, 1.5
 */

import { DiagnosticSeverity, Token, Range } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  Sentence,
  StyleType,
  StyleInconsistency
} from '../../../../shared/src/advancedTypes';
import { containsJapanese } from '../../utils/regexPatterns';
import { BracketRangeDetector } from '../../proofreading/bracketRangeDetector';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { splitLines } from '../../utils/stringUtils';
import { writtenForms } from './writtenStyle';

const GODAN_CONTINUATIVE = new Map([
  ['う', 'い'], ['く', 'き'], ['ぐ', 'ぎ'], ['す', 'し'], ['つ', 'ち'],
  ['ぬ', 'に'], ['ぶ', 'び'], ['む', 'み'], ['る', 'り']
]);
const GODAN_PAST = new Map([
  ['う', 'った'], ['く', 'いた'], ['ぐ', 'いだ'], ['す', 'した'], ['つ', 'った'],
  ['ぬ', 'んだ'], ['ぶ', 'んだ'], ['む', 'んだ'], ['る', 'った']
]);

/** 過去形の音便も原形から連用形に戻す。活用が判別できない語に候補を作らない。 */
function politeVerbStem(token: Token): string | undefined {
  const word = token.baseForm;
  if (word === 'くる' && token.conjugation.startsWith('カ変')) return 'き';
  if (word === '来る' || (token.conjugation.startsWith('一段') && word.endsWith('る'))) return word.slice(0, -1);
  if (token.conjugation.startsWith('サ変') && word.endsWith('する')) return word.slice(0, -2) + 'し';
  if (!token.conjugation.startsWith('五段')) return undefined;
  if (token.conjugation.includes('特殊') && word.endsWith('る')) return word.slice(0, -1) + 'い';
  const ending = GODAN_CONTINUATIVE.get(word.slice(-1));
  if (ending) return word.slice(0, -1) + ending;
  return undefined;
}

function getEndingTokenIndex(sentence: Sentence): number {
  const { tokens } = sentence;
  let i = tokens.length - 1;
  while (i >= 0 && /^[。！？!?\s]+$/u.test(tokens[i].surface)) i--;
  const last = tokens[i];
  return last && /^[。！？!?\s]*$/u.test(sentence.text.slice(last.end - sentence.start)) ? i : -1;
}

function isPastEnding(token: Token): boolean {
  return token.pos === '助動詞' && token.conjugation === '特殊・タ' && (token.surface === 'た' || token.surface === 'だ');
}

/** 文末の述語だけを対象にし、体言止め、引用の末尾、既に敬体の文は維持する。 */
function politeEnding(sentence: Sentence): { start: number; end: number; suggestion: string } | undefined {
  const { tokens } = sentence;
  const i = getEndingTokenIndex(sentence);
  if (i < 0) return undefined;
  const last = tokens[i];
  const previous = tokens[i - 1];
  const adjacent = previous?.end === last.start;
  // 「読んだ」の「だ」も過去の助動詞（特殊・タ）。断定の「だ」と区別する。
  const past = isPastEnding(last) && adjacent;
  if (last.conjugation === '特殊・ダ' && last.surface === 'だ') {
    return { start: last.start, end: last.end, suggestion: 'です' };
  }
  if (last.surface === 'ある' && adjacent && previous.surface === 'で' && previous.pos === '助動詞') {
    return { start: previous.start, end: last.end, suggestion: 'です' };
  }
  if (past && previous.conjugation === '特殊・ダ') {
    return { start: previous.start, end: last.end, suggestion: 'でした' };
  }
  const verb = past ? previous : last;
  if (verb.baseForm === 'ない' && (verb.pos === '形容詞' || verb.pos === '助動詞')) {
    const previousVerb = tokens[past ? i - 2 : i - 1];
    const negativeEnding = past ? 'ませんでした' : 'ません';
    // IPA辞書では「募集はない」のような存在の否定も助動詞に分かれることがある。
    const existential = previousVerb?.end === verb.start && previousVerb.pos === '助詞' &&
      /^[はがも]$/u.test(previousVerb.surface);
    if (verb.pos === '形容詞' || existential) {
      return { start: verb.start, end: last.end, suggestion: 'あり' + negativeEnding };
    }
    if (previousVerb?.pos !== '動詞' || previousVerb.end !== verb.start) return undefined;
    const stem = politeVerbStem(previousVerb);
    return stem ? { start: previousVerb.start, end: last.end, suggestion: stem + negativeEnding } : undefined;
  }
  if (verb.pos === '形容詞' && (past || verb.conjugationForm === '基本形')) {
    return { start: verb.start, end: last.end, suggestion: sentence.text.slice(verb.start - sentence.start, last.end - sentence.start) + 'です' };
  }
  if (verb.pos !== '動詞' || (!past && verb.conjugationForm !== '基本形')) return undefined;
  const stem = politeVerbStem(verb);
  if (stem === undefined) return undefined;
  return { start: verb.start, end: last.end, suggestion: stem + (past ? 'ました' : 'ます') };
}

function plainEnding(sentence: Sentence): { start: number; end: number; suggestion: string } | undefined {
  const i = getEndingTokenIndex(sentence);
  if (i < 1) return undefined;
  const ending = sentence.tokens[i];
  const previous = sentence.tokens[i - 1];
  if (previous.end !== ending.start) return undefined;
  if (ending.pos === '助動詞' && ending.baseForm === 'ます' && ending.surface === 'ます' && previous.pos === '動詞') {
    return { start: previous.start, end: ending.end, suggestion: previous.baseForm };
  }
  if (isPastEnding(ending) && previous.pos === '助動詞') {
    const predicate = sentence.tokens[i - 2];
    if (predicate?.end !== previous.start) return undefined;
    if (previous.baseForm === 'です' && predicate.pos === '名詞') {
      return { start: previous.start, end: ending.end, suggestion: 'だった' };
    }
    if (previous.baseForm === 'ます' && previous.surface === 'まし' && predicate.pos === '動詞') {
      const word = predicate.baseForm;
      let past: string | undefined;
      if (word === 'くる' && predicate.conjugation.startsWith('カ変')) past = 'きた';
      else if (word === '来る' || (predicate.conjugation.startsWith('一段') && word.endsWith('る'))) past = word.slice(0, -1) + 'た';
      else if (predicate.conjugation.startsWith('サ変') && word.endsWith('する')) past = word.slice(0, -2) + 'した';
      else if (predicate.conjugation.startsWith('五段')) {
        const suffix = predicate.conjugation.includes('カ行促音便') ? 'った' : GODAN_PAST.get(word.slice(-1));
        if (suffix) past = predicate.conjugation.includes('ウ音便') ? word + 'た' : word.slice(0, -1) + suffix;
      }
      if (past) return { start: predicate.start, end: ending.end, suggestion: past };
    }
  }
  if (ending.pos === '助動詞' && ending.surface === 'です' && previous.pos === '名詞') {
    return { start: ending.start, end: ending.end, suggestion: 'だ' };
  }
  return undefined;
}

function dominantStyle(styles: StyleType[]): StyleType {
  let keigoCount = 0;
  let joutaiCount = 0;
  for (const style of styles) {
    if (style === 'keigo') keigoCount++;
    if (style === 'joutai') joutaiCount++;
  }
  if (keigoCount === 0 && joutaiCount === 0) return 'neutral';
  // 同数の場合は敬体を優先する。
  return keigoCount >= joutaiCount ? 'keigo' : 'joutai';
}

/**
 * 文体一貫性チェックルール
 * 敬体（です・ます調）と常体（である調）の混在を検出する
 */
export class StyleConsistencyRule implements AdvancedGrammarRule {
  name = 'style-consistency';
  description = '文体の混在（敬体/常体）を検出し、設定に応じて敬体への統一を提案します';

  /**
   * Markdownテーブル行から、文体判定に使う「例文」部分（インラインコード）を抽出する。
   * - `| ... | \`例文\` |` のような行だけを対象にする
   * - インラインコードが無いテーブル行は、文体チェックの対象外（neutral）として扱う
   */
  private extractInlineCodeFromTableRow(text: string): { text: string; start: number; end: number } | null {
    // テーブル行らしさの軽い判定（誤爆防止）
    if (!/^\s*\|/.test(text) || !text.includes('|')) {
      return null;
    }

    const matches = Array.from(text.matchAll(/`([^`]+)`/g));
    if (matches.length === 0) {
      return null;
    }

    // 最も「文っぽい」候補を優先（日本語を含む/長いもの）
    let best = matches[0];
    for (const m of matches) {
      const candidate = m[1] ?? '';
      const bestCandidate = best[1] ?? '';
      const candidateLooksJapanese = containsJapanese(candidate);
      const bestLooksJapanese = containsJapanese(bestCandidate);
      if (candidateLooksJapanese && !bestLooksJapanese) {
        best = m;
        continue;
      }
      if (candidateLooksJapanese === bestLooksJapanese && candidate.length > bestCandidate.length) {
        best = m;
      }
    }

    const fullMatch = best[0] ?? '';
    const inner = best[1] ?? '';
    const index = typeof best.index === 'number' ? best.index : text.indexOf(fullMatch);
    if (index < 0) {
      return null;
    }

    // backtick 内側のみを range 対象にする
    const start = index + 1;
    const end = start + inner.length;
    return { text: inner, start, end };
  }

  /**
   * 文の文体を判定
   * @param sentence 文
   * @returns 文体タイプ
   */
  detectStyle(sentence: Sentence, allowPlainVerbEnding = true): StyleType {
    const inline = this.extractInlineCodeFromTableRow(sentence.text);
    if (/^\s*\|/.test(sentence.text) && sentence.text.includes('|') && !inline) {
      // テーブル行（インラインコードなし）は文体判定の対象外にする
      return 'neutral';
    }

    const text = (inline ? inline.text : sentence.text)
      .trim()
      .replace(/^[\s|`]+/, '')
      .replace(/[\s|`]+$/, '')
      .replace(/[。！？!?]+$/u, '');

    // 活用した敬体と、文末の丁寧な依頼も同じ文体として扱う。
    if (/(?:です|でした|でしょう|ます|ました|ません(?:でした)?|ましょう|ください|下さい)$/u.test(text)) {
      return 'keigo';
    }

    // 常体（である、〜ている、〜てある、〜た、〜だ）
    // 「である」は明確な常体
    if (/である$/.test(text)) {
      return 'joutai';
    }

    // 「〜ている」「〜てある」も常体として扱う
    if (/ている$/.test(text) || /てある$/.test(text)) {
      return 'joutai';
    }

    // 「〜だ」で終わる場合も常体（ただし「んだ」などの口語は除外）
    if (/[^ん]だ$/.test(text)) {
      return 'joutai';
    }

    // 活用形と文の終端を確認し、語尾の文字だけで常体とは判断しない。
    if (allowPlainVerbEnding && !inline && /[。！？!?]$/u.test(sentence.text.trimEnd())) {
      const i = getEndingTokenIndex(sentence);
      const last = sentence.tokens[i];
      const previous = sentence.tokens[i - 1];
      if (last && ((last.pos === '動詞' || last.pos === '形容詞') && last.conjugationForm === '基本形' ||
          last.pos === '助動詞' && last.baseForm === 'ない' ||
          isPastEnding(last) && previous?.end === last.start &&
            /^(?:動詞|形容詞|助動詞)$/u.test(previous.pos))) return 'joutai';
    }

    // 中立（その他）
    return 'neutral';
  }

  /**
   * 文書内で最も多く使用されている文体を取得
   * @param sentences 文のリスト
   * @returns 支配的な文体
   */
  getDominantStyle(sentences: Sentence[]): StyleType {
    return dominantStyle(sentences.map(sentence => this.detectStyle(sentence)));
  }

  /**
   * 文体の不整合を検出
   * @param sentences 文のリスト
   * @returns 不整合のリスト
   */
  findInconsistencies(
    sentences: Sentence[],
    classify: (sentence: Sentence) => StyleType = sentence => this.detectStyle(sentence)
  ): StyleInconsistency[] {
    const inconsistencies: StyleInconsistency[] = [];
    const styles = sentences.map(classify);
    const prevailingStyle = dominantStyle(styles);

    // 支配的な文体がneutralの場合は不整合なし
    if (prevailingStyle === 'neutral') {
      return [];
    }

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const detectedStyle = styles[i];

      // 敬体と常体の混在のみを検出（中立は無視）
      if (detectedStyle !== 'neutral' && detectedStyle !== prevailingStyle) {
        const inline = this.extractInlineCodeFromTableRow(sentence.text);
        inconsistencies.push({
          sentence,
          detectedStyle,
          dominantStyle: prevailingStyle,
          range: inline ? this.createRange(sentence, inline.start, inline.end) : this.createRange(sentence)
        });
      }
    }

    return inconsistencies;
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト（未使用、コンテキストの文を使用）
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const detector = new BracketRangeDetector();
    const brackets = detector.detect(context.documentText);
    if (context.config.proofreadingPreferPolite) {
      for (const sentence of context.sentences) {
        const ending = politeEnding(sentence);
        if (!ending || detector.isInsideBracket(ending.start, brackets)) continue;
        diagnostics.push(new AdvancedDiagnostic({
          range: this.createRange(sentence, ending.start - sentence.start, ending.end - sentence.start),
          message: `敬体にそろえる場合は、文末を「${ending.suggestion}」に変更できます。`,
          code: 'style-inconsistency',
          ruleName: this.name,
          severity: DiagnosticSeverity.Information,
          suggestions: [ending.suggestion]
        }));
      }
      return diagnostics;
    }
    const lineStarts = context.shared?.lineStarts ?? computeLineStarts(context.documentText);
    const lines = context.shared?.lines ?? splitLines(context.documentText);
    const structuralLines = lines.map(line => /^[ \t]*(?:#{1,6}[ \t]|[-*+][ \t]|\d+[.)][ \t]|・)/u.test(line));
    const quoteLines = lines.map(line => /^[ \t]*>/u.test(line));
    for (const sentence of context.sentences) {
      for (const { start, end, replacement } of writtenForms(sentence)) {
        const { line } = offsetToLineAndCharacter(lineStarts, start);
        if (quoteLines[line] || structuralLines[line] || detector.isInsideBracket(start, brackets)) continue;
        diagnostics.push(new AdvancedDiagnostic({
          range: this.createRange(sentence, start - sentence.start, end - sentence.start),
          message: '書き言葉にそろえる場合は、口語の短縮形を改めることができます。',
          code: 'style-inconsistency', ruleName: this.name,
          severity: DiagnosticSeverity.Information, suggestions: [replacement]
        }));
      }
    }
    const inconsistencies = this.findInconsistencies(context.sentences, sentence => {
      // 文分割により閉じ括弧が次の文に移っても、引用中の文末を集計から除く。
      const ending = sentence.start + sentence.text.trimEnd().length - 1;
      const start = sentence.start + sentence.text.length - sentence.text.trimStart().length;
      const { line } = offsetToLineAndCharacter(lineStarts, start);
      if (quoteLines[line] || detector.isInsideBracket(ending, brackets)) return 'neutral';
      return this.detectStyle(sentence, !structuralLines[line]);
    });

    for (const inconsistency of inconsistencies) {
      const styleName = inconsistency.detectedStyle === 'keigo' ? '敬体' : '常体';
      const dominantStyleName = inconsistency.dominantStyle === 'keigo' ? '敬体' : '常体';
      const suggestedEnding = inconsistency.dominantStyle === 'keigo' ? 'です/ます' : 'である';
      const ending = inconsistency.dominantStyle === 'keigo'
        ? politeEnding(inconsistency.sentence)
        : plainEnding(inconsistency.sentence);

      diagnostics.push(new AdvancedDiagnostic({
        range: ending ? this.createRange(inconsistency.sentence,
          ending.start - inconsistency.sentence.start, ending.end - inconsistency.sentence.start) : inconsistency.range,
        message: `文体の混在が検出されました。この文は${styleName}ですが、文書全体は${dominantStyleName}が主に使用されています。`,
        code: 'style-inconsistency',
        ruleName: this.name,
        severity: ending ? DiagnosticSeverity.Warning : DiagnosticSeverity.Information,
        suggestions: ending ? [ending.suggestion] : [`文末を「${suggestedEnding}」に統一してください`]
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
    return config.enableStyleConsistency;
  }

  /**
   * 文から範囲を作成
   * @param sentence 文
   * @returns 範囲
   */
  private createRange(sentence: Sentence, localStart = 0, localEnd = sentence.text.length): Range {
    const safeStart = Math.max(0, localStart);
    const safeEnd = Math.max(safeStart, localEnd);
    const startOffset = sentence.start + safeStart;
    const endOffset = sentence.start + safeEnd;
    return {
      start: { line: 0, character: startOffset },
      end: { line: 0, character: endOffset }
    };
  }
}
