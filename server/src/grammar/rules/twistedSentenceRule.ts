/**
 * TwistedSentenceRule
 * ねじれ文を検出する
 * Feature: remaining-grammar-rules
 * 要件: 3.1, 3.2, 3.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  TwistedSentence, Sentence
} from '../../../../shared/src/advancedTypes';

/**
 * ねじれ文パターンと修正提案
 */
const TWISTED_SENTENCE_PATTERNS: Map<string, { suggestion: string; explanation: string }> = new Map([
  ['私の夢は医者になりたいです', {
    suggestion: '私の夢は医者になることです',
    explanation: '主語「夢は」と述語「なりたい」が対応していません'
  }],
  ['彼の特技は絵を上手です', {
    suggestion: '彼の特技は絵を描くことです',
    explanation: '主語「特技は」と述語「上手です」が対応していません'
  }],
  ['私の趣味は映画を見たいです', {
    suggestion: '私の趣味は映画を見ることです',
    explanation: '主語「趣味は」と述語「見たい」が対応していません'
  }],
  ['私の目標は成功したいです', {
    suggestion: '私の目標は成功することです',
    explanation: '主語「目標は」と述語「したい」が対応していません'
  }],
  ['私の希望は合格したいです', {
    suggestion: '私の希望は合格することです',
    explanation: '主語「希望は」と述語「したい」が対応していません'
  }]
]);

/**
 * ねじれ文検出用の正規表現パターン
 */
const TWISTED_PATTERNS_REGEX: Array<{ pattern: RegExp; explanation: string }> = [
  {
    pattern: /私の(夢|目標|希望|願い)は[^。]*たいです/,
    explanation: '「〜は」と「〜たいです」が対応していません。「〜は〜ことです」の形式を検討してください'
  },
  {
    pattern: /[^の]の(特技|得意|長所)は[^を。！？\s]*を[^。！？\s]*(?<!こと|点|もの)です/,
    explanation: '「〜は」と述語が対応していません。文の構造を見直してください'
  }
];

const NOMINAL_TOPICS = new Set(['目的', '目標', '趣味', '特技', '夢', '希望', '願い', '役割', '使命', '抱負', '特徴', '特色', '長所', '短所', '利点', '欠点', '理由', '原因']);
const PROPERTY = /^(?:特徴|特色|長所|短所|利点|欠点|難点)$/u;
const ACTIVITY = /^(?:目標|趣味|特技|夢|楽しみ|役割|使命|抱負)$/u;

/** 連続した一節で、名詞を主題にしながら別の動作・性質をそのまま述べた場合。 */
function nominalPredicate(sentence: Sentence): { start: number; end: number; replacement: string; topic: string } | undefined {
  let topic: string | undefined;
  let subject = false;
  let object = false;
  let complement = false;
  const { tokens } = sentence;
  const last = tokens[tokens.length - 1];
  if (!last || !/^[。！!]$/u.test(last.surface)) return undefined;
  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i];
    const previous = tokens[i - 1];
    if (previous && previous.end !== token.start) topic = undefined;
    if (token.surface === 'は' && previous?.end === token.start &&
        (NOMINAL_TOPICS.has(previous.surface) || /^(?:難点|課題|仕事|楽しみ)$/u.test(previous.surface)) &&
        tokens[i - 2]?.surface !== 'という') {
      topic = previous.surface;
      subject = object = complement = false;
      continue;
    }
    if (!topic) continue;
    const copula = tokens[i + 1];
    const suffix = tokens[i + 2];
    // 原因や目的を説明する主題には適用しない。「～ためだと思う」の引用でも語尾だけを直す。
    if ((token.surface === 'ため' && (ACTIVITY.test(topic) || /^(?:課題|仕事)$/u.test(topic)) && object ||
         token.surface === 'から' && (PROPERTY.test(topic) || ACTIVITY.test(topic)) && (subject || object)) &&
        previous && (previous.isVerb() || previous.pos === '形容詞') && previous.conjugationForm === '基本形' &&
        copula?.start === token.end && /^(?:だ|です)$/u.test(copula.surface) &&
        suffix?.start === copula.end && /^(?:[。！!]|と)$/u.test(suffix.surface)) {
      return { topic, start: token.start, end: token.end, replacement: 'こと' };
    }
    if (token.pos === '記号' && !(token.posDetail1 === '読点' && previous?.surface === 'は') ||
        /^(?:は|ので|けれど|なら|ば|ても|から|とき|場合|わけ|こと|ため|について|として)$/u.test(token.surface) ||
        (token.surface === 'も' && previous?.surface !== 'で')) topic = undefined;
    if (token.posDetail1 === '格助詞') {
      if (token.surface === 'が') subject = true;
      if (token.surface === 'を') object = true;
      if (token.surface === 'に') complement = true;
    }
  }
  const end = tokens[tokens.length - 2];
  if (!topic || end.end !== last.start) return undefined;
  const predicate = tokens[tokens.length - 3];
  if (ACTIVITY.test(topic) && !subject && (object || complement) && end.surface === 'ます' &&
      end.baseForm === 'ます' && predicate?.isVerb() && predicate.conjugationForm === '連用形' &&
      predicate.posDetail1 === '自立' && predicate.baseForm !== '*') {
    return { topic, start: predicate.start, end: end.end, replacement: predicate.baseForm + 'ことです' };
  }
  if (!NOMINAL_TOPICS.has(topic)) return undefined;
  const polite = end.surface === 'です' && end.pos === '助動詞' && predicate?.isVerb() && predicate.conjugationForm === '基本形';
  if (polite) return { topic, start: end.start, end: end.end, replacement: 'ことです' };
  if (/^(?:理由|原因)$/u.test(topic)) {
    const action = predicate?.baseForm === 'する' ? tokens[tokens.length - 4]?.surface : predicate?.baseForm;
    if (!subject || end.conjugation !== '特殊・タ' || !predicate?.isVerb() && predicate?.baseForm !== 'ない' ||
        /^(?:述べる|説明|解明|調査|究明|確認|分析|報告|特定|公表|発表|指摘|記載|語る|明かす|書く|伝える|示す|話す|言う|答える|調べる|突き止める)$/u.test(action ?? '')) return undefined;
    return { topic, start: end.start, end: end.end, replacement: end.surface + 'からだ' };
  }
  if (PROPERTY.test(topic)) {
    if ((!subject && !object && !tokens.some(t => t.surface === 'に')) || end.conjugationForm !== '基本形' ||
        !(end.pos === '形容詞' || end.baseForm === 'ない')) return undefined;
    return { topic, start: end.start, end: end.end, replacement: end.surface + '点だ' };
  }
  if (subject || !object || !end.isVerb() || end.conjugationForm !== '基本形' || end.posDetail1 === '非自立') return undefined;
  return { topic, start: end.start, end: end.end, replacement: end.surface + 'ことだ' };
}

/**
 * ねじれ文検出ルール
 */
export class TwistedSentenceRule implements AdvancedGrammarRule {
  name = 'twisted-sentence';
  description = 'ねじれ文（主語と述語の不対応）を検出します';

  /**
   * テキストからねじれ文を検出
   * @param text テキスト
   * @returns 検出されたねじれ文のリスト
   */
  detectTwistedSentences(text: string): TwistedSentence[] {
    const results: TwistedSentence[] = [];

    // パターンマッチング
    for (const [pattern, info] of TWISTED_SENTENCE_PATTERNS) {
      let index = text.indexOf(pattern);
      while (index !== -1) {
        results.push({
          sentence: null,
          subjectPart: pattern.split('は')[0] + 'は',
          predicatePart: pattern.split('は')[1] ?? '',
          range: {
            start: { line: 0, character: index },
            end: { line: 0, character: index + pattern.length }
          },
          suggestions: [info.suggestion]
        });
        index = text.indexOf(pattern, index + 1);
      }
    }

    // 正規表現パターンマッチング
    for (const { pattern, explanation } of TWISTED_PATTERNS_REGEX) {
      const match = text.match(pattern);
      if (match && match.index !== undefined) {
        // 既に同じ位置で検出済みでないか確認
        const alreadyDetected = results.some(r =>
          r.range.start.character <= match.index! &&
          r.range.end.character >= match.index! + match[0].length
        );

        if (!alreadyDetected) {
          results.push({
            sentence: null,
            subjectPart: match[0],
            predicatePart: '',
            range: {
              start: { line: 0, character: match.index },
              end: { line: 0, character: match.index + match[0].length }
            },
            suggestions: [explanation]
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
    const errors = this.detectTwistedSentences(context.documentText);

    for (const sentence of context.sentences) {
      const correction = nominalPredicate(sentence);
      if (!correction) continue;
      const { topic, start, end, replacement } = correction;
      diagnostics.push(new AdvancedDiagnostic({
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } },
        message: `「${topic}は」に対応する文末の形を確認してください。`,
        code: 'twisted-sentence', ruleName: this.name, severity: DiagnosticSeverity.Information,
        suggestions: [replacement]
      }));
    }

    for (const error of errors) {
      diagnostics.push(new AdvancedDiagnostic({
        range: error.range,
        message: `ねじれ文が検出されました。主語と述語の対応を確認してください。`,
        code: 'twisted-sentence',
        ruleName: this.name,
        suggestions: error.suggestions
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
    return config.enableTwistedSentence;
  }
}
