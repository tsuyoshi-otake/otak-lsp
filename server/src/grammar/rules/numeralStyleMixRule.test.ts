/**
 * Numeral Style Mix Rule Test
 * 数字表記混在バリデーターのテスト
 * Feature: remaining-grammar-rules
 * Task: 19.1 - 19.4
 */

import { NumeralStyleMixRule } from './numeralStyleMixRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import * as fc from 'fast-check';
import { MeCabAnalyzer } from '../../mecab/analyzer';

describe('NumeralStyleMixRule', () => {
  let rule: NumeralStyleMixRule;

  beforeEach(() => {
    rule = new NumeralStyleMixRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('numeral-style-mix');
      expect(rule.description).toContain('数字');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of numeral style mix', () => {
    it.each([
      '三原空港で3人に会った。', '北九州の五島飛行場へ2回行く。',
      '二輪小型自動車を3台展示する。', '大型四輪と小型二輪を3台積む。',
      'その八郷へ引っ越して3年になる。', '「城跡三号史跡」内で12枚の写真を撮る。',
    ])('施設・地名・車種の識別に使う漢数字を数量と比較しない %s', async text => {
      const numbers = rule.findNumerals(text, await new MeCabAnalyzer().analyze(text));
      expect(numbers.kanji).toEqual([]);
      expect(numbers.arabic).toHaveLength(1);
    });

    it.each([
      '三輪の菊を2鉢買った。', '二十歳以上の参加者が3人いる。', 'この三池を2年間で整備する。',
      '今日は二時間駅で待ってから3人と会った。', '「市内黒川保存地区」内で二十人と8台の車を確認した。',
    ])('類似した表記でも実際の数量を残す %s', async text => {
      const numbers = rule.findNumerals(text, await new MeCabAnalyzer().analyze(text));
      expect(numbers.kanji).toHaveLength(1);
      expect(numbers.arabic).toHaveLength(1);
    });

    it.each([
      '温度の第２四分位数と四分位範囲を2回測った。',
      '第90百分位点を3回調べた。',
      '距離の二乗和と二乗平均を4回求めた。',
      '別紙第三、四及び五の標本を21件調べた。',
      '第十二、十三又は十四項の図面を2枚用意した。',
      '野外活動安全七則のうち2項目を改めた。',
      '七ツ原城跡の調査は3回目です。',
      '四ツ谷遺跡で2件を発掘した。',
      '北陸三大民謡を2曲聴いた。',
      '条例（昭和十九年県総企第三十三号）を2部所蔵する。',
    ])('項目番号や地名の一部を数量の混在とはしない %s', async text => {
      const numbers = rule.findNumerals(text, await new MeCabAnalyzer().analyze(text));
      expect(numbers.kanji).toEqual([]);
      expect(numbers.arabic).toHaveLength(1);
    });

    it.each(['第一、二百個の荷物を3便で送る。', '四ツの資料を2枚ずつ配る。', '作業手順七則を二十部と図面3枚を渡す。',
      '第2四分位数を二十回、平均を4回調べた。'])(
      '列挙や名称に似ていても通常の個数を残す %s', async text => {
        const numbers = rule.findNumerals(text, await new MeCabAnalyzer().analyze(text));
        expect(numbers.kanji).toHaveLength(1);
        expect(numbers.arabic).toHaveLength(1);
      });
    it('「一定」が数詞と名詞に分かれても数量だけを比較する', async () => {
      const analyzer = new MeCabAnalyzer();
      const text = '一定量を定め、当該一定量を超えると一定数を除く。一件につき12枚とする。';
      const tokens = await analyzer.analyze(text);
      const start = text.indexOf('一件');
      expect(rule.findNumerals(text, tokens).kanji).toEqual([{ value: '一', index: start }]);
      expect(rule.check(tokens, createContext(text))).toMatchObject([{
        range: { start: { character: start }, end: { character: start + 1 } },
        suggestions: ['アラビア数字「1」に変更して統一する']
      }]);
    });

    it('基数変換で比較する値を数量に混ぜず、同じ文章中の数量は引き続き検査する', async () => {
      const analyzer = new MeCabAnalyzer();
      for (const text of [
        '十進数の二十五を二進数で表すと11001になる。',
        '十六進法の値を確認する。二十三を2進数に変換すると10111だ。',
        '八進数の十を十進法に直すと8となる。'
      ]) {
        expect(rule.check(await analyzer.analyze(text), createContext(text))).toEqual([]);
      }
      const text = '十進数の二十問を3日で解く。';
      expect(rule.check(await analyzer.analyze(text), createContext(text))).toHaveLength(1);
    });

    // **Property 49: Numeral style mix detection**
    // Test: Task 19.2

    it('should detect kanji and arabic numeral mix', () => {
      // Using multi-character kanji numerals to pass the filter
      const text = '二十人で5本の飲料を買った';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect mixed year notation', () => {
      const text = '二〇二五年に20件受注';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Unified notation non-detection', () => {
    // **Property 50: Unified numeral style non-detection**
    // Test: Task 19.3

    it('should not flag all arabic numerals', () => {
      const text = '3人で5本の飲料を買った';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });

    it('should not flag all kanji numerals', () => {
      const text = '三人で五本の飲料を買った';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBe(0);
    });
  });

  describe('算用数字に付く位取り', () => {
    const analyzer = new MeCabAnalyzer();

    it.each(['別記、五の３に従い12件を調べる。', '２　法第十七条第三項を準用する。',
      '第三条第二項（二）（５）計算式の分母は百とする。',
      '令和十一年に別表第二十二（７）を改正する。', '十人のうち二人は（（5）の欄に限る。）参加できる。',
      '当該（２）から（５）までに定める額の三分の一を交付する。',
      '第四十二条第二号イ（３）で定める。'])('本文の数量と項や枝番号を区別する %s', async text => {
      expect(rule.check(await analyzer.analyze(text), createContext(text))).toHaveLength(0);
    });

    it('表の参照番号を除いても本文の数量は比較する', async () => {
      const text = '様式第三十（７）の定員は二十名、予備は（５）名とする。';
      const found = rule.findNumerals(text, await analyzer.analyze(text));
      expect(found.arabic).toEqual([{ value: '５', index: text.indexOf('５') }]);
      expect(found.kanji).toEqual([{ value: '二十', index: text.indexOf('二十') }]);
    });

    it.each(['平均一日供給量', '推定一日蒸散量', '基準一回投与量', '設備一台稼働率'])(
      '基準を示す複合名詞の内部を数字の揺れに含めない %s', async name => {
        const text = name + 'は月に12回調査します。';
        expect(rule.findNumerals(text, await analyzer.analyze(text)).kanji).toEqual([]);
      }
    );

    it.each([
      '予算はおよそ30万円です。',
      '総額は２．５億円です。',
      '費用は5百万円です。',
      '残高は１億2,500万円です。'
    ])('%s では位取りを独立した漢数字に数えない', async text => {
      const diagnostics = rule.check(await analyzer.analyze(text), createContext(text));

      expect(diagnostics).toHaveLength(0);
    });

    it('位取りを除外したうえで、別の漢数字の混在と数値を保つ候補は示す', async () => {
      const text = '十五人で30万円を用意し、6件に配分した。';
      const diagnostics = rule.check(await analyzer.analyze(text), createContext(text));

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'numeral-style-mix',
        suggestions: ['アラビア数字「15」に変更して統一する'],
        range: { start: { line: 0, character: 0 }, end: { line: 0, character: 2 } }
      });
    });

    it('位取りを伴う算用数字を誤った漢数字に変更する候補を出さない', async () => {
      const text = '初年度は三千万円で、翌年度は30万円だった。';
      const diagnostics = rule.check(await analyzer.analyze(text), createContext(text));
      const start = text.indexOf('30');

      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        code: 'numeral-style-mix',
        suggestions: [],
        range: { start: { line: 0, character: start }, end: { line: 0, character: start + 2 } }
      });
    });
  });

  describe('Unification suggestions', () => {
    it.each([
      ['十五', '15'], ['二十', '20'], ['三百', '300'], ['一万', '10000'],
      ['二〇二四', '2024'], ['一億二千三百四十五万六千七百八十九', '123456789'],
    ])('%sの数値を保って%sに変換する', (input, expected) => {
      expect(rule.kanjiToArabic(input)).toBe(expected);
    });

    it('アラビア数字を通常の桁数字に変換し、先頭のゼロも維持する', () => {
      expect(rule.arabicToKanji('2024')).toBe('二〇二四');
      expect(rule.arabicToKanji('０１２')).toBe('〇一二');
    });

    it.each(['十百', '一二十', '一万万', '一〇万', '百零五'])('曖昧または不正な位取り %s に変換候補を出さない', input => {
      expect(rule.kanjiToArabic(input)).toBeNull();
      const diagnostics = rule.check([], createContext(`${input}個と123456件`));
      expect(diagnostics.some(d => d.suggestions.length > 0)).toBe(false);
    });

    it('生成した百・十・一の位を独立した算術値へ変換する', () => {
      const digits = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
      fc.assert(fc.property(fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 }), (hundreds, tens, ones) => {
        const written = `${digits[hundreds - 1]}百${digits[tens - 1]}十${digits[ones - 1]}`;
        expect(rule.kanjiToArabic(written)).toBe(String(hundreds * 100 + tens * 10 + ones));
      }), { numRuns: 30, seed: 20261027 });
    });

    it('生成した桁数字を通常の漢数字にし、先頭のゼロを含めて元に戻す', () => {
      const expectedDigits = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
      fc.assert(fc.property(fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 1, maxLength: 20 }), digits => {
        const source = digits.join('');
        const written = rule.arabicToKanji(source);
        expect(written).toBe(digits.map(digit => expectedDigits[digit]).join(''));
        expect(rule.kanjiToArabic(written!)).toBe(source);
      }), { numRuns: 30, seed: 20261027 });
    });

    // **Property 51: Numeral style mix unification suggestion**
    // Test: Task 19.4

    it('should suggest unified format', () => {
      // Using multi-character kanji numerals to pass the filter
      const text = '二十人で5本';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.suggestions && d.suggestions.length > 0)).toBe(true);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty text', () => {
      const context = createContext('');
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without numerals', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle single numeral type', () => {
      const text = '今日は25日です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should allow fixed expressions with kanji numerals', () => {
      // Common expressions like "一人", "一つ" are often written in kanji
      const text = '一人で参加する';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      // Single kanji numeral should not be flagged
      expect(diagnostics.length).toBe(0);
    });
  });
});
