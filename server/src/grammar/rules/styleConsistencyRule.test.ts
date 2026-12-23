/**
 * Style Consistency Ruleのユニットテスト
 * Feature: advanced-grammar-rules
 * 要件: 1.1, 1.2, 1.3, 1.5
 */

import { StyleConsistencyRule } from './styleConsistencyRule';
import { Sentence, DEFAULT_ADVANCED_RULES_CONFIG, RuleContext } from '../../../../shared/src/advancedTypes';
import { Token } from '../../../../shared/src/types';
import { MarkdownFilter } from '../../parser/markdownFilter';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { SentenceParser } from '../sentenceParser';

describe('StyleConsistencyRule', () => {
  let rule: StyleConsistencyRule;
  const analyzer = new MeCabAnalyzer();

  beforeEach(() => {
    rule = new StyleConsistencyRule();
  });

  const createContext = (text: string, sentences: Sentence[]): RuleContext => ({
    documentText: text,
    sentences,
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  const verbToken = (text: string, surface: string, conjugationForm = '基本形'): Token => {
    const start = text.indexOf(surface);
    return new Token({
      surface, start, end: start + surface.length, pos: '動詞', baseForm: surface,
      posDetail1: '自立', posDetail2: '*', posDetail3: '*', conjugation: '*', conjugationForm,
      reading: '*', pronunciation: '*'
    });
  };

  describe('detectStyle', () => {
    it('should detect keigo style for desu ending', () => {
      const sentence = new Sentence({
        text: 'これはテストです',
        tokens: [],
        start: 0,
        end: 8
      });
      expect(rule.detectStyle(sentence)).toBe('keigo');
    });

    it('should detect keigo style for masu ending', () => {
      const sentence = new Sentence({
        text: 'テストします',
        tokens: [],
        start: 0,
        end: 6
      });
      expect(rule.detectStyle(sentence)).toBe('keigo');
    });

    it('should detect joutai style for dearu ending', () => {
      const sentence = new Sentence({
        text: 'これはテストである',
        tokens: [],
        start: 0,
        end: 9
      });
      expect(rule.detectStyle(sentence)).toBe('joutai');
    });

    it('should detect joutai style for da ending', () => {
      // 「だ」は日本語文法上、常体（plain form copula）に分類される
      const sentence = new Sentence({
        text: 'これはテストだ',
        tokens: [],
        start: 0,
        end: 7
      });
      expect(rule.detectStyle(sentence)).toBe('joutai');
    });

    it('should detect neutral style for verb ending', () => {
      const sentence = new Sentence({
        text: '私は行く',
        tokens: [],
        start: 0,
        end: 4
      });
      expect(rule.detectStyle(sentence)).toBe('neutral');
    });

    it('should handle sentence with period', () => {
      const sentence = new Sentence({
        text: 'これはテストです。',
        tokens: [],
        start: 0,
        end: 9
      });
      expect(rule.detectStyle(sentence)).toBe('keigo');
    });
  });

  describe('check', () => {
    it.each([
      ['この回は定員に達したため、追加の募集はない。', 'ない', 'ありません'],
      ['本日は午後の連絡便がない。', 'ない', 'ありません'],
      ['昨日は代わりの便もなかった。', 'なかった', 'ありませんでした'],
      ['予約自体は無効にならない。', 'ならない', 'なりません']
    ])('%s の存在と動作の否定を区別して敬体にする', async (text, target, suggestion) => {
      const checkPublic = async (input: string) => {
        const tokens = await analyzer.analyze(input);
        const context = createContext(input, SentenceParser.parseSentences(input, tokens));
        context.config = { ...context.config, proofreadingPreferPolite: true };
        return rule.check(tokens, context);
      };
      const start = text.lastIndexOf(target);
      const diagnostics = await checkPublic(text);
      expect(diagnostics).toMatchObject([{
        code: 'style-inconsistency', suggestions: [suggestion],
        range: { start: { line: 0, character: start }, end: { line: 0, character: start + target.length } }
      }]);
      const diagnostic = diagnostics[0];
      const corrected = text.slice(0, diagnostic.range.start.character) + diagnostic.suggestions[0] +
        text.slice(diagnostic.range.end.character);
      expect(await checkPublic(corrected)).toHaveLength(0);
    });

    it.each([
      ['色見本を並べた。色の番号は裏に書いてあります。', '並べた', '並べました'],
      ['予約自体は無効にならない。順番は前後します。', 'ならない', 'なりません'],
      ['事故の記録はなかった。状況は確認しました。', 'なかった', 'ありませんでした'],
      ['料金は安い。内容をご確認ください。', '安い', '安いです'],
      ['苗は前日に届いた。芽はまだ出ていない。枯れた葉は取り除きました。', '取り除きました', '取り除いた'],
      ['午前は舗装を直した。夕方は作業を止める。道は工事中でした。', 'でした', 'だった'],
    ])('「%s」の文体だけを変えて時制と極性を保つ', async (text, target, suggestion) => {
      const tokens = await analyzer.analyze(text);
      const diagnostics = rule.check(tokens, createContext(text, SentenceParser.parseSentences(text, tokens)));
      expect(diagnostics).toHaveLength(1);
      const [{ range, suggestions }] = diagnostics;
      expect(text.slice(range.start.character, range.end.character)).toBe(target);
      expect(suggestions).toEqual([suggestion]);

      const corrected = text.slice(0, range.start.character) + suggestion + text.slice(range.end.character);
      const correctedTokens = await analyzer.analyze(corrected);
      expect(rule.check(correctedTokens, createContext(corrected, SentenceParser.parseSentences(corrected, correctedTokens)))).toEqual([]);
    });

    it('敬体の否定の過去形と丁寧な依頼を常体や中立として扱わない', async () => {
      const text = '窓は開きませんでした。玄関をお使いください。';
      const tokens = await analyzer.analyze(text);
      const sentences = SentenceParser.parseSentences(text, tokens);
      expect(sentences.map(sentence => rule.detectStyle(sentence))).toEqual(['keigo', 'keigo']);
      expect(rule.check(tokens, createContext(text, sentences))).toEqual([]);
    });

    it.each([
      { plain: '朝の便は七時に出発する。', verb: 'する', polite: '乗り場は駅の東口です。' },
      { plain: '係員が会場を案内する。', verb: 'する', polite: '受付でお待ちします。' },
      { plain: '来月から別の会場で開く。', verb: '開く', polite: '開催日は木曜日です。' },
    ])('「$plain」と「$polite」の文体混在を検出する', ({ plain, verb, polite }) => {
      const text = plain + polite;
      const tokens = [verbToken(text, verb)];
      const diagnostics = rule.check(tokens, createContext(text, SentenceParser.parseSentences(text, tokens)));
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'style-inconsistency',
        range: { start: { line: 0, character: 0 }, end: { line: 0, character: plain.length } }
      });
      expect(diagnostics[0].message).toContain('常体');
    });

    it('動詞の連体修飾、終端記号のない断片と命令形を常体の文末に数えない', () => {
      const text = '本を読む人。\n案内を確かめる\n前に進め。会場は別館です。';
      const tokens = [verbToken(text, '読む'), verbToken(text, '確かめる'), verbToken(text, '進め', '命令ｅ')];
      const sentences = SentenceParser.parseSentences(text, tokens, undefined, 'strict');
      expect(rule.check(tokens, createContext(text, sentences))).toEqual([]);
    });

    it.each([
      { text: '「今から作業する。結果は後で伝える。」受付は別館です。', verbs: ['する', '伝える'] },
      { text: '「作業は来週です。連絡は午後です。」ここで資料を配る。', verbs: ['配る'] },
      { text: '> ここで資料を配る。\n\n受付は別館です。', verbs: ['配る'] },
    ])('引用を本文の文体の集計に含めない', ({ text, verbs }) => {
      const tokens = verbs.map(verb => verbToken(text, verb));
      const sentences = SentenceParser.parseSentences(text, tokens);
      expect(rule.check(tokens, createContext(text, sentences))).toEqual([]);
    });

    it('見出しや箇条書きの動詞終止形を本文の文体の集計に含めない', () => {
      const markdown = '# 手順を確かめる。\n\n- 予備資料を読む。\n1. 配布場所を決める。\n\n受付は別館です。';
      const { filteredText, excludedRanges } = new MarkdownFilter().filter(markdown);
      const tokens = ['確かめる', '読む', '決める'].map(verb => verbToken(filteredText, verb));
      const sentences = SentenceParser.parseSentences(filteredText, tokens, excludedRanges);
      expect(rule.check(tokens, createContext(filteredText, sentences))).toEqual([]);
    });

    it('should detect style inconsistency when keigo and joutai are mixed', () => {
      const sentences = [
        new Sentence({ text: 'これはテストです。', tokens: [], start: 0, end: 9 }),
        new Sentence({ text: 'これはテストである。', tokens: [], start: 9, end: 19 })
      ];
      const context = createContext('これはテストです。これはテストである。', sentences);

      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].code).toBe('style-inconsistency');
    });

    it('should not detect inconsistency when only keigo is used', () => {
      const sentences = [
        new Sentence({ text: 'これはテストです。', tokens: [], start: 0, end: 9 }),
        new Sentence({ text: 'これもテストです。', tokens: [], start: 9, end: 18 })
      ];
      const context = createContext('これはテストです。これもテストです。', sentences);

      const diagnostics = rule.check([], context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should not detect inconsistency when only joutai is used', () => {
      const sentences = [
        new Sentence({ text: 'これはテストである。', tokens: [], start: 0, end: 10 }),
        new Sentence({ text: 'これもテストである。', tokens: [], start: 10, end: 20 })
      ];
      const context = createContext('これはテストである。これもテストである。', sentences);

      const diagnostics = rule.check([], context);

      expect(diagnostics).toHaveLength(0);
    });

    it('should flag da ending as joutai mixed with keigo', () => {
      const sentences = [
        new Sentence({ text: 'これはテストです。', tokens: [], start: 0, end: 9 }),
        new Sentence({ text: 'これはテストだ。', tokens: [], start: 9, end: 17 })
      ];
      const context = createContext('これはテストです。これはテストだ。', sentences);

      const diagnostics = rule.check([], context);

      // 「だ」は常体なので、敬体との混在を検出する
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0].message).toContain('常体');
    });

    it('should include suggestion in diagnostic', () => {
      const sentences = [
        new Sentence({ text: 'これはテストです。', tokens: [], start: 0, end: 9 }),
        new Sentence({ text: 'これはテストである。', tokens: [], start: 9, end: 19 })
      ];
      const context = createContext('これはテストです。これはテストである。', sentences);

      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('isEnabled', () => {
    it('should return true when enabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableStyleConsistency: true };
      expect(rule.isEnabled(config)).toBe(true);
    });

    it('should return false when disabled in config', () => {
      const config = { ...DEFAULT_ADVANCED_RULES_CONFIG, enableStyleConsistency: false };
      expect(rule.isEnabled(config)).toBe(false);
    });
  });

  describe('getDominantStyle', () => {
    it('should return keigo when more keigo sentences exist', () => {
      const sentences = [
        new Sentence({ text: 'これはテストです。', tokens: [], start: 0, end: 9 }),
        new Sentence({ text: 'これもテストです。', tokens: [], start: 9, end: 18 }),
        new Sentence({ text: 'これはテストである。', tokens: [], start: 18, end: 28 })
      ];

      const dominantStyle = rule.getDominantStyle(sentences);
      expect(dominantStyle).toBe('keigo');
    });

    it('should return joutai when more joutai sentences exist', () => {
      const sentences = [
        new Sentence({ text: 'これはテストである。', tokens: [], start: 0, end: 10 }),
        new Sentence({ text: 'これもテストである。', tokens: [], start: 10, end: 20 }),
        new Sentence({ text: 'これはテストです。', tokens: [], start: 20, end: 29 })
      ];

      const dominantStyle = rule.getDominantStyle(sentences);
      expect(dominantStyle).toBe('joutai');
    });
  });
});
