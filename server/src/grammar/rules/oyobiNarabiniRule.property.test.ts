/**
 * OyobiNarabiniRuleの接続詞の使い分けと、告示・通知向けの表記を検証する。
 * Feature: official-document-rules
 */

import * as fc from 'fast-check';
import { OyobiNarabiniRule } from './oyobiNarabiniRule';
import { Token, DiagnosticSeverity } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext, Sentence } from '../../../../shared/src/advancedTypes';

describe('OyobiNarabiniRule', () => {
  const rule = new OyobiNarabiniRule();

  const createToken = (surface: string, pos: string, start: number): Token =>
    new Token({
      surface,
      pos,
      posDetail1: '*',
      posDetail2: '*',
      posDetail3: '*',
      conjugation: '*',
      conjugationForm: '*',
      baseForm: surface,
      reading: surface,
      pronunciation: surface,
      start,
      end: start + surface.length
    });

  const createSentence = (
    text: string,
    start = 0,
    tokens = Array.from(text.matchAll(/及び|および|並びに|ならびに/gu),
      match => createToken(match[0], '接続詞', start + (match.index ?? 0)))
  ): Sentence => new Sentence({ text, tokens, start, end: start + text.length });

  const createContext = (text: string, sentences: Sentence[], preferKanjiConjunctions?: boolean): RuleContext => ({
    documentText: text,
    sentences,
    config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableOyobiNarabini: true, preferKanjiConjunctions }
  });

  it('読替対象の断片は保ち、引用外の接続詞は判定する', () => {
    const text = '原本並びに写しのうち「及び」とあるのは「並びに」とする。';
    const issues = rule.check([], createContext(text, [createSentence(text)]));
    expect(issues.map(d => d.range.start.character)).toEqual([2]);
    const normal = '「申請書並びに資料」を提出してください。';
    expect(rule.check([], createContext(normal, [createSentence(normal)]))).toHaveLength(1);
  });

  it('「並びに」を単独使用した箇所ごとに警告する', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom('項目A', '項目B', '項目C'), { minLength: 2, maxLength: 4 }), items => {
        const text = items.join('並びに');
        const sentence = createSentence(text);
        const diagnostics = rule.check(sentence.tokens, createContext(text, [sentence]));

        expect(diagnostics).toHaveLength(items.length - 1);
        for (const diagnostic of diagnostics) {
          expect(diagnostic.code).toBe('oyobi-narabini');
          expect(diagnostic.severity).toBe(DiagnosticSeverity.Information);
          expect(diagnostic.suggestions).toEqual(['「及び」に変更する']);
        }
      }),
      { numRuns: 30 }
    );
  });

  it('同列の3項目以上を「及び」で結んでも警告しない', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom('氏名', '住所', '年齢', '電話番号', '職業'), {
        minLength: 3, maxLength: 5
      }), items => {
        const text = `${items.slice(0, -1).join('、')}及び${items[items.length - 1]}を記載する。`;
        const sentence = createSentence(text);
        expect(rule.check(sentence.tokens, createContext(text, [sentence], true))).toHaveLength(0);
      }),
      { numRuns: 30 }
    );
  });

  it('別の文にある「および」は「並びに」の単独使用警告を抑制しない', () => {
    const first = '氏名および住所を記載する。';
    const second = '申請書並びに添付資料を提出する。';
    const text = first + second;
    const sentences = [createSentence(first), createSentence(second, first.length)];
    const start = text.indexOf('並びに');

    expect(rule.check(sentences.flatMap(sentence => sentence.tokens), createContext(text, sentences))).toMatchObject([{
      code: 'oyobi-narabini',
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + '並びに'.length } },
      suggestions: ['「及び」に変更する']
    }]);
  });

  it.each([
    { text: '氏名、所属および役職を名簿に記す。', expected: [['および', '及び']] },
    { text: '原本ならびに写しを添える。', expected: [['ならびに', '及び']] },
    { text: '職員及び家族ならびに来賓を招く。', expected: [['ならびに', '並びに']] },
    { text: '職員および家族並びに来賓を招く。', expected: [['および', '及び']] },
    { text: '職員および家族ならびに来賓を招く。', expected: [['および', '及び'], ['ならびに', '並びに']] },
    { text: '職員及び家族並びに来賓を招く。', expected: [] }
  ])('告示・通知向けの表記を有効にした場合だけ「$text」に漢字を提案する', ({ text, expected }) => {
    const sentence = createSentence(text);

    expect(rule.check(sentence.tokens, createContext(text, [sentence]))).toHaveLength(0);
    expect(rule.check(sentence.tokens, createContext(text, [sentence], false))).toHaveLength(0);
    expect(rule.check(sentence.tokens, createContext(text, [sentence], true)).map(diagnostic => [
      text.slice(diagnostic.range.start.character, diagnostic.range.end.character),
      diagnostic.suggestions[0]
    ])).toEqual(expected.map(([surface, replacement]) => [surface, `「${replacement}」に変更する`]));
  });

  it('トークンがない呼び出しは、従来の漢字の単独使用だけを文面から指摘する', () => {
    const first = '申請書並びに添付資料を提出する。';
    const second = '氏名、所属および役職を名簿に記す。';
    const text = first + second;
    const start = text.indexOf('並びに');
    const sentences = [createSentence(first, 0, []), createSentence(second, first.length, [])];

    expect(rule.check([], createContext(text, sentences, true))).toMatchObject([{
      code: 'oyobi-narabini',
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + '並びに'.length } },
      suggestions: ['「及び」に変更する']
    }]);
  });

  it('「ならび」と「に」が続く動詞の用法と、動詞の「及び」には提案を出さない', () => {
    const text = '列にならびに行くと、参加者は百人に及びます。';
    const tokens = [
      createToken('ならび', '動詞', text.indexOf('ならび')),
      createToken('に', '助詞', text.indexOf('ならび') + 'ならび'.length),
      createToken('及び', '動詞', text.indexOf('及び'))
    ];

    expect(rule.check(tokens, createContext(text, [createSentence(text, 0, tokens)], true))).toHaveLength(0);
  });

  it('動詞の「及び」が同じ文にあっても「並びに」の単独使用を指摘する', () => {
    const text = '百人に及びますが、原本並びに写しが必要です。';
    const tokens = [
      createToken('及び', '動詞', text.indexOf('及び')),
      createToken('並びに', '接続詞', text.indexOf('並びに'))
    ];

    expect(rule.check(tokens, createContext(text, [createSentence(text, 0, tokens)], true))
      .map(diagnostic => diagnostic.suggestions)).toEqual([['「及び」に変更する']]);
  });
});
