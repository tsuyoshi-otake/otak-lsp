/**
 * MatawaWakushikuwaRuleの接続詞の使い分けと、告示・通知向けの表記を検証する。
 * Feature: official-document-rules
 */

import * as fc from 'fast-check';
import { MatawaWakushikuwaRule } from './matawaWakushikuwaRule';
import { Token, DiagnosticSeverity } from '../../../../shared/src/types';
import { DEFAULT_ADVANCED_RULES_CONFIG, RuleContext, Sentence } from '../../../../shared/src/advancedTypes';

describe('MatawaWakushikuwaRule', () => {
  const rule = new MatawaWakushikuwaRule();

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
    tokens = Array.from(text.matchAll(/又は|または|若しくは|もしくは/gu),
      match => createToken(match[0], '接続詞', start + (match.index ?? 0)))
  ): Sentence => new Sentence({ text, tokens, start, end: start + text.length });

  const createContext = (text: string, sentences: Sentence[], preferKanjiConjunctions?: boolean): RuleContext => ({
    documentText: text,
    sentences,
    config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableMatawaWakushikuwa: true, preferKanjiConjunctions }
  });

  it('「若しくは」を単独使用した箇所ごとに警告する', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom('項目A', '項目B', '項目C'), { minLength: 2, maxLength: 4 }), items => {
        const text = items.join('若しくは');
        const sentence = createSentence(text);
        const diagnostics = rule.check(sentence.tokens, createContext(text, [sentence]));

        expect(diagnostics).toHaveLength(items.length - 1);
        for (const diagnostic of diagnostics) {
          expect(diagnostic.code).toBe('matawa-wakushikuwa');
          expect(diagnostic.severity).toBe(DiagnosticSeverity.Information);
          expect(diagnostic.suggestions).toEqual(['「又は」に変更する']);
        }
      }),
      { numRuns: 30 }
    );
  });

  it('同列の3項目以上を「又は」で結んでも警告しない', () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.constantFrom('月曜', '火曜', '水曜', '木曜', '金曜'), {
        minLength: 3, maxLength: 5
      }), items => {
        const text = `${items.slice(0, -1).join('、')}又は${items[items.length - 1]}に実施する。`;
        const sentence = createSentence(text);
        expect(rule.check(sentence.tokens, createContext(text, [sentence], true))).toHaveLength(0);
      }),
      { numRuns: 30 }
    );
  });

  it('別の文にある「または」は「若しくは」の単独使用警告を抑制しない', () => {
    const first = '窓口または郵送で受け付ける。';
    const second = '電話若しくはメールで連絡する。';
    const text = first + second;
    const sentences = [createSentence(first), createSentence(second, first.length)];
    const start = text.indexOf('若しくは');

    expect(rule.check(sentences.flatMap(sentence => sentence.tokens), createContext(text, sentences))).toMatchObject([{
      code: 'matawa-wakushikuwa',
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + '若しくは'.length } },
      suggestions: ['「又は」に変更する']
    }]);
  });

  it.each([
    { text: '回答方法は電話、郵便または電子メールとする。', expected: [['または', '又は']] },
    { text: '原本もしくは写しを添える。', expected: [['もしくは', '又は']] },
    { text: '職員もしくは家族又は来賓が提出する。', expected: [['もしくは', '若しくは']] },
    { text: '職員若しくは家族または来賓が提出する。', expected: [['または', '又は']] },
    { text: '職員もしくは家族または来賓が提出する。', expected: [['もしくは', '若しくは'], ['または', '又は']] },
    { text: '職員若しくは家族又は来賓が提出する。', expected: [] }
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
    const first = '電話若しくはメールで連絡する。';
    const second = '回答方法は電話、郵便または電子メールとする。';
    const text = first + second;
    const start = text.indexOf('若しくは');
    const sentences = [createSentence(first, 0, []), createSentence(second, first.length, [])];

    expect(rule.check([], createContext(text, sentences, true))).toMatchObject([{
      code: 'matawa-wakushikuwa',
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + '若しくは'.length } },
      suggestions: ['「又は」に変更する']
    }]);
  });

  it('本文が括弧内の句点の後に続く場合だけ前後の接続を調べる', () => {
    const first = '本店若しくは支店（国内に限る。';
    for (const [tail, count] of [['）に届け出るか、又は郵送する。', 0],
      ['）に届け出る。', 1], ['）電話又はメールで連絡する。', 1]] as const) {
      const sentences = [createSentence(first), createSentence(tail, first.length)];
      expect(rule.check([], createContext(first + tail, sentences))).toHaveLength(count);
    }
  });

  it('名詞の「また」と助詞の「は」が続く用法には提案を出さない', () => {
    const text = '動物のまたは胴体の下部にある。';
    const start = text.indexOf('また');
    const tokens = [createToken('また', '名詞', start), createToken('は', '助詞', start + 'また'.length)];

    expect(rule.check(tokens, createContext(text, [createSentence(text, 0, tokens)], true))).toHaveLength(0);
  });

  it.each([
    ['申請者若しくは代理人（資格を要する。以下同じ。）又は法人が届け出る。', 0],
    ['現金若しくは小切手（銀行（国内に限る。）が発行するもの。次項も同様。）又は振込とする。', 0],
    ['本人若しくは家族（住所又は連絡先を記す。以下同じ。）に限る。', 1],
    ['所有者若しくは管理者（登記を要する。以下同じ。）代理人又は事業者が確認する。', 1],
  ] as const)('複数文の注記について本文の接続だけを確認する %s', (text, count) => {
    let start = 0;
    const sentences = text.split(/(?<=。)/u).map(part => {
      const sentence = createSentence(part, start);
      start += part.length;
      return sentence;
    });
    expect(rule.check([], createContext(text, sentences))).toHaveLength(count);
  });

  it('本文と注記の候補を混同せず原文の順に返す', () => {
    const text = '郵送もしくは持参（本店もしくは支店）または電子申請で受け付ける。';
    const found = rule.check([], createContext(text, [createSentence(text)], true));
    expect(found.map(d => d.range.start.character)).toEqual([
      text.indexOf('もしくは'), text.lastIndexOf('もしくは'), text.indexOf('または'),
    ]);
    expect(found.map(d => d.suggestions)).toEqual([
      ['「若しくは」に変更する'], ['「又は」に変更する'], ['「又は」に変更する'],
    ]);
  });
});
