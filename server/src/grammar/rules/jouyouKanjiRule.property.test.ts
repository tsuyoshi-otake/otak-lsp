/**
 * JouyouKanjiRuleのプロパティベーステスト
 * Feature: official-document-rules
 * Property 3: 常用漢字判定の正確性
 * Property 4: 固有名詞除外オプションの動作
 * 検証: 要件 3.1, 3.2, 3.4
 */

import * as fc from 'fast-check';
import { JouyouKanjiRule } from './jouyouKanjiRule';
import { Token } from '../../../../shared/src/types';
import {
  DEFAULT_ADVANCED_RULES_CONFIG,
  RuleContext,
  Sentence,
  AdvancedRulesConfig
} from '../../../../shared/src/advancedTypes';
import {
  JOUYOU_KANJI_SET,
  isJouyouKanji,
  isKanji
} from '../../../../shared/src/jouyouKanjiData';

describe('Property-Based Tests: JouyouKanjiRule', () => {
  const rule = new JouyouKanjiRule();

  // 常用漢字のサンプル（テスト用）
  const SAMPLE_JOUYOU_KANJI = ['日', '本', '語', '文', '字', '学', '校', '生', '先', '人'];
  
  // 常用漢字外のサンプル（テスト用）
  // 注意: 「鬱」は2010年の改定で常用漢字に追加されたため除外
  const SAMPLE_NON_JOUYOU_KANJI = ['繋', '嘘', '噂', '麹', '齧', '鰯', '鯛', '鷹', '鸚', '靄'];

  const createToken = (
    surface: string,
    pos: string,
    posDetail1: string,
    start: number,
    posDetail2: string = '*',
    posDetail3: string = '*'
  ): Token => {
    return new Token({
      surface,
      pos,
      posDetail1,
      posDetail2,
      posDetail3,
      conjugation: '*',
      conjugationForm: '*',
      baseForm: surface,
      reading: surface,
      pronunciation: surface,
      start,
      end: start + surface.length
    });
  };


  const createSentence = (text: string, start: number): Sentence => {
    return new Sentence({
      text,
      tokens: [createToken(text, '名詞', '一般', start)],
      start,
      end: start + text.length
    });
  };

  const createContext = (
    text: string,
    sentences: Sentence[],
    configOverrides: Partial<AdvancedRulesConfig> = {}
  ): RuleContext => ({
    documentText: text,
    sentences,
    config: {
      ...DEFAULT_ADVANCED_RULES_CONFIG,
      enableJouyouKanji: true,
      // テスト用にデフォルトで除外オプションを無効化
      excludeJinmeiKanji: false,
      excludePlaceNames: false,
      ...configOverrides
    }
  });

  describe('語の読みの提案', () => {
    it.each(['第十二条後段（瑕疵）を準用する。', '指定建築物瑕疵担保責任の履行を求める。'])(
      '条項の見出しと責任名の中だけ固有名詞設定を適用する %s', title => {
        const text = title + '資料に瑕疵がある。';
        const tokens = [text.indexOf('瑕疵'), text.lastIndexOf('瑕疵')].map(start => createToken('瑕疵', '名詞', '一般', start));
        const positions = (excludeProperNouns: boolean) => rule.findNonJouyouKanji(
          text, tokens, { excludeProperNouns, excludePlaceNames: false, excludeJinmeiKanji: false }
        ).map(m => m.position);
        expect(positions(true)).toEqual([text.lastIndexOf('瑕'), text.lastIndexOf('疵')]);
        expect(positions(false)).toHaveLength(4);
      }
    );
    it('地名の地域接尾辞を手掛かりに、隣接する名詞と普通名詞を分ける', () => {
      const text = '西蓮市の蓮';
      const tokens = [createToken('蓮', '名詞', '一般', 1), createToken('市', '名詞', '接尾', 2, '地域'),
        createToken('蓮', '名詞', '一般', 4)];
      const positions = (excludePlaceNames: boolean) => rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns: false, excludePlaceNames, excludeJinmeiKanji: false }
      ).map(m => m.position);
      expect(positions(true)).toEqual([4]);
      expect(positions(false)).toEqual([1, 4]);
    });
    it.each(['地域強靱化基本計画を策定する。', '物流網強靱化に関する施策を公表する。'])(
      '施策名の一部と通常の表現を固有名詞設定に従って分ける %s', title => {
        const text = '📄' + title + '素材の強靱化を試みる。';
        const tokens = [text.indexOf('強靱'), text.lastIndexOf('強靱')].map(start =>
          createToken('強靱', '名詞', '一般', start));
        const positions = (excludeProperNouns: boolean) => rule.findNonJouyouKanji(
          text, tokens, { excludeProperNouns, excludePlaceNames: false, excludeJinmeiKanji: false }
        ).filter(match => match.kanji === '靱').map(match => match.position);
        expect(positions(true)).toEqual([text.lastIndexOf('靱')]);
        expect(positions(false)).toEqual([text.indexOf('靱'), text.lastIndexOf('靱')]);
      }
    );
    it.each(['蓮見谷学区', '蓮華が丘自治会', '蓮沼川流域', '蓮台地区'])('未知の地名「%s」と周囲の一般語を分ける', name => {
      const text = '😀' + name + 'の蓮と蓮台を調べる。';
      const tokens = [createToken(name, '名詞', '一般', 2),
        createToken('蓮', '名詞', '一般', text.indexOf('の蓮') + 1),
        createToken('蓮台', '名詞', '一般', text.lastIndexOf('蓮'))];
      const locations = (excludePlaceNames: boolean) => rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns: false, excludePlaceNames, excludeJinmeiKanji: false }
      ).filter(m => m.kanji === '蓮').map(m => m.position);
      expect(locations(true)).toEqual([text.indexOf('の蓮') + 1, text.lastIndexOf('蓮')]);
      expect(locations(false)).toEqual([2, text.indexOf('の蓮') + 1, text.lastIndexOf('蓮')]);
    });
    it.each(['海風', '北星', '月峰'])('読み付きの複合名「%s」の範囲だけを固有名詞として保護する', prefix => {
      const text = '😀' + prefix + '春咲蓮（はるざきはす）と蓮';
      const tokens = [
        createToken(prefix, '名詞', '固有名詞', 2, '地域'),
        createToken('春咲', '名詞', '一般', 4),
        createToken('蓮', '名詞', '一般', 6),
        createToken('蓮', '名詞', '一般', text.lastIndexOf('蓮'))
      ];
      const positions = (excludeProperNouns: boolean) => rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns, excludePlaceNames: false, excludeJinmeiKanji: false }
      ).filter(m => m.kanji === '蓮').map(m => m.position);
      expect(positions(true)).toEqual([text.lastIndexOf('蓮')]);
      expect(positions(false)).toEqual([6, text.lastIndexOf('蓮')]);
    });

    it.each([
      { sentence: '説明を聞いて腑に落ちた。', word: '腑', pos: '名詞', baseForm: '腑', kana: 'ふ' },
      { sentence: '濡れた上着を干す。', word: '濡れ', pos: '動詞', baseForm: '濡れる', kana: 'ぬれ' },
      { sentence: '上着が濡れている。', word: '濡れ', pos: '動詞', baseForm: '濡れる', kana: 'ぬれ' },
      { sentence: '敷物を濡らした。', word: '濡らし', pos: '動詞', baseForm: '濡らす', kana: 'ぬらし' },
      { sentence: '内容を纏めた。', word: '纏め', pos: '動詞', baseForm: '纏める', kana: 'まとめ' },
      { sentence: '側溝の浚渫を実施する。', word: '浚渫', pos: '名詞', baseForm: '浚渫', kana: 'しゅんせつ' },
      { sentence: 'ごみの投棄が屡々見られる。', word: '屡々', pos: '副詞', baseForm: '屡々', kana: 'しばしば' },
      { sentence: '忌憚のない意見を寄せてください。', word: '忌憚', pos: '名詞', baseForm: '忌憚', kana: 'きたん' },
      { sentence: '応募者は悉く条件を満たした。', word: '悉く', pos: '副詞', baseForm: '悉く', kana: 'ことごとく' },
      { sentence: '雪の日は庇の下に入らないでください。', word: '庇', pos: '名詞', baseForm: '庇', kana: 'ひさし' },
      { sentence: '小さな窪みを土で埋める。', word: '窪み', pos: '名詞', baseForm: '窪み', kana: 'くぼみ' },
      { sentence: '窓に付いた煤を落とす。', word: '煤', pos: '名詞', baseForm: '煤', kana: 'すす' }
    ])('「$sentence」の「$word」を自然な読みで置き換えられる', ({ sentence, word, pos, baseForm, kana }) => {
      const text = `📄${sentence}`;
      const start = text.indexOf(word);
      const token = createToken(word, pos, '一般', start);
      token.baseForm = baseForm;
      const diagnostics = rule.check([token], createContext(text, [createSentence(text, 0)]));

      expect(diagnostics).toMatchObject([{
        code: 'jouyou-kanji',
        range: { start: { line: 0, character: start }, end: { line: 0, character: start + word.length } },
        suggestions: [`「${kana}」に変更する`]
      }]);
    });

    it.each([
      ['可動', '堰', '可動ぜき'],
      ['軒', '樋', '軒どい'],
      ['螺', '子', 'ねじ'],
      ['鉤', '括弧', 'かぎ括弧']
    ])('分割された「%s%s」を語全体の範囲で置換する', (first, second, replacement) => {
      const word = first + second;
      const text = `📄${word}を確認する。`;
      const start = text.indexOf(word);
      const tokens = [createToken(first, '名詞', '一般', start), createToken(second, '名詞', '一般', start + first.length)];
      expect(rule.check(tokens, createContext(text, [createSentence(text, 0)]))).toMatchObject([{
        range: { start: { line: 0, character: start }, end: { line: 0, character: start + word.length } },
        suggestions: [`「${replacement}」に変更する`]
      }]);
    });

    it.each([
      ['滲ん', '滲む', 'ニジン', 'にじんだ'],
      ['歪ん', '歪む', 'ヒズン', 'ひずんだ']
    ])('読みが分かる「%s」は過去形の助動詞を含めて置換する', (surface, baseForm, reading, replacement) => {
      const text = `線が${surface}だ。`;
      const start = text.indexOf(surface);
      const verb = createToken(surface, '動詞', '自立', start);
      verb.baseForm = baseForm;
      verb.reading = reading;
      const auxiliary = createToken('だ', '助動詞', '*', verb.end);
      auxiliary.baseForm = 'た';
      expect(rule.check([verb, auxiliary], createContext(text, [createSentence(text, 0)]))).toMatchObject([{
        range: { start: { line: 0, character: start }, end: { line: 0, character: auxiliary.end } },
        suggestions: [`「${replacement}」に変更する`]
      }]);
    });

    it.each([
      ['命綱の鉤を確認する。', '鉤', '*', ['フック', 'かぎ']],
      ['暖炉の鉤を外す。', '鉤', '*', ['かぎ']],
      ['噴水に鯉が集まる。', '鯉', 'コイ', ['コイ', 'こい']],
      ['庭の椿は春に咲く。', '椿', 'ツバキ', ['ツバキ', 'つばき']],
      ['湖で雁を観察する。', '雁', 'カリ', ['ガン', 'かり']],
      ['板の歪みを測る。', '歪み', 'ヒズミ', ['ひずみ', 'ゆがみ']]
    ] as const)('「%s」の読みや文脈に応じた候補を出す', (text, word, reading, expected) => {
      const start = text.indexOf(word);
      const token = createToken(word, '名詞', '一般', start);
      token.reading = reading;
      expect(rule.check([token], createContext(text, [createSentence(text, 0)]))).toMatchObject([{
        range: { start: { line: 0, character: start }, end: { line: 0, character: token.end } },
        suggestions: expected.map(candidate => `「${candidate}」に変更する`)
      }]);
    });

    it('固有名詞と解析した「椿」には植物名の候補を出さない', () => {
      const text = '担当の椿さんに電話する。';
      const surname = createToken('椿', '名詞', '固有名詞', text.indexOf('椿'), '人名', '姓');
      const context = createContext(text, [createSentence(text, 0)], { excludeProperNounsFromJouyouKanji: true });
      expect(rule.check([surname], context)).toHaveLength(0);
    });

    it('直後の助動詞を含め「纏めます」に「まとめます」を1件だけ提案する', () => {
      const text = '📄複数の申請窓口を一箇所に纏めます。';
      const start = text.indexOf('纏めます');
      const verb = createToken('纏め', '動詞', '自立', start);
      verb.baseForm = '纏める';
      const auxiliary = createToken('ます', '助動詞', '*', verb.end);
      const diagnostics = rule.check([verb, auxiliary], createContext(text, [createSentence(text, 0)]));

      expect(diagnostics).toMatchObject([{
        code: 'jouyou-kanji',
        range: { start: { line: 0, character: start }, end: { line: 0, character: auxiliary.end } },
        suggestions: ['「まとめます」に変更する']
      }]);
    });

    it('動詞「纏う」や固有名詞には「まとめる」の読みを当てない', () => {
      const text = '衣装を纏う。纏め株式会社。';
      const verb = createToken('纏う', '動詞', '自立', text.indexOf('纏う'));
      const properNoun = createToken('纏め株式会社', '名詞', '固有名詞', text.indexOf('纏め'), '組織');
      const diagnostics = rule.check([verb, properNoun], createContext(text, [createSentence(text, 0)]));

      expect(diagnostics).toMatchObject([{
        code: 'jouyou-kanji',
        range: { start: { line: 0, character: verb.start }, end: { line: 0, character: verb.start + 1 } },
        suggestions: ['ひらがな表記に変更する']
      }]);
    });

    it('同じ表外字を含む複数の語をそれぞれ1件として指摘する', () => {
      const text = '浚渫の計画と浚渫の実施。';
      const starts = [text.indexOf('浚渫'), text.lastIndexOf('浚渫')];
      const tokens = starts.map(start => createToken('浚渫', '名詞', 'サ変接続', start));
      const diagnostics = rule.check(tokens, createContext(text, [createSentence(text, 0)]));

      expect(diagnostics.map(diagnostic => diagnostic.range.start.character)).toEqual(starts);
    });

    it('異体字セレクターの付いた語に語全体の置換を提案しない', () => {
      const text = '浚渫\u{E0100}の計画。';
      const token = createToken('浚渫', '名詞', 'サ変接続', 0);
      const diagnostics = rule.check([token], createContext(text, [createSentence(text, 0)]));

      expect(diagnostics.map(diagnostic => diagnostic.range.start.character)).toEqual([0, 1]);
      expect(diagnostics[0].suggestions).not.toContain('「しゅんせつ」に変更する');
      expect(diagnostics[1].suggestions).toEqual([]);
    });
  });

  /**
   * Feature: official-document-rules, Property 3: 常用漢字判定の正確性
   * 常用漢字表（2136字）に含まれる漢字は警告されず、
   * 含まれない漢字は警告される。
   *
   * 検証: 要件 3.1, 3.2
   */
  describe('Property 3: 常用漢字判定の正確性', () => {
    it('常用漢字のみを含むテキストでは警告が出力されない', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom(...SAMPLE_JOUYOU_KANJI), { minLength: 1, maxLength: 5 }),
          (kanjiArray) => {
            const text = kanjiArray.join('');
            const token = createToken(text, '名詞', '一般', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: false
            });

            const diagnostics = rule.check([token], context);

            expect(diagnostics).toHaveLength(0);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('常用漢字外の漢字を含むテキストでは警告が出力される', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI), { minLength: 1, maxLength: 3 }),
          (kanjiArray) => {
            const text = kanjiArray.join('');
            const token = createToken(text, '名詞', '一般', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: false
            });

            const diagnostics = rule.check([token], context);

            // 常用漢字外の漢字の数だけ警告が出る
            expect(diagnostics.length).toBe(kanjiArray.length);
            diagnostics.forEach(d => {
              expect(d.code).toBe('jouyou-kanji');
              expect(d.message).toContain('常用漢字表にありません');
            });
          }
        ),
        { numRuns: 30 }
      );
    });


    it('常用漢字と常用漢字外が混在するテキストでは、常用漢字外のみ警告される', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom(...SAMPLE_JOUYOU_KANJI), { minLength: 1, maxLength: 3 }),
          fc.array(fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI), { minLength: 1, maxLength: 2 }),
          (jouyouArray, nonJouyouArray) => {
            // 常用漢字と常用漢字外を交互に配置
            const chars: string[] = [];
            const maxLen = Math.max(jouyouArray.length, nonJouyouArray.length);
            for (let i = 0; i < maxLen; i++) {
              if (i < jouyouArray.length) chars.push(jouyouArray[i]);
              if (i < nonJouyouArray.length) chars.push(nonJouyouArray[i]);
            }
            const text = chars.join('');
            const token = createToken(text, '名詞', '一般', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: false
            });

            const diagnostics = rule.check([token], context);

            // 常用漢字外の漢字の数だけ警告が出る
            expect(diagnostics.length).toBe(nonJouyouArray.length);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('isJouyouKanji関数は常用漢字セットと一致する判定を行う', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...Array.from(JOUYOU_KANJI_SET).slice(0, 100)),
          (kanji) => {
            expect(isJouyouKanji(kanji)).toBe(true);
            expect(JOUYOU_KANJI_SET.has(kanji)).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('isKanji関数は漢字を正しく判定する', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_JOUYOU_KANJI, ...SAMPLE_NON_JOUYOU_KANJI),
          (char) => {
            expect(isKanji(char)).toBe(true);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('ひらがな・カタカナは漢字として判定されない', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('あ', 'い', 'う', 'え', 'お', 'ア', 'イ', 'ウ', 'エ', 'オ'),
          (char) => {
            expect(isKanji(char)).toBe(false);
          }
        ),
        { numRuns: 30 }
      );
    });
  });


  /**
   * Feature: official-document-rules, Property 4: 固有名詞除外オプションの動作
   * 固有名詞（人名・地名・組織名）に含まれる常用漢字外の漢字について、
   * 除外オプションが有効な場合は警告が抑制される。
   *
   * 検証: 要件 3.4
   */
  describe('Property 4: 固有名詞除外オプションの動作', () => {
    it('固有名詞除外オプションが有効な場合、固有名詞の常用漢字外は警告されない', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI),
          (kanji) => {
            const text = kanji;
            // 固有名詞として設定
            const token = createToken(text, '名詞', '固有名詞', 0, '組織');
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: true
            });

            const diagnostics = rule.check([token], context);

            // 固有名詞は除外されるため警告なし
            expect(diagnostics).toHaveLength(0);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('固有名詞除外オプションが無効な場合、固有名詞の常用漢字外も警告される', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI),
          (kanji) => {
            const text = kanji;
            // 固有名詞として設定
            const token = createToken(text, '名詞', '固有名詞', 0, '組織');
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: false
            });

            const diagnostics = rule.check([token], context);

            // 固有名詞除外が無効なので警告あり
            expect(diagnostics.length).toBe(1);
            expect(diagnostics[0].code).toBe('jouyou-kanji');
          }
        ),
        { numRuns: 30 }
      );
    });


    it('人名品詞の常用漢字外は除外オプション有効時に警告されない', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI),
          (kanji) => {
            const text = kanji;
            // 人名として設定
            const token = createToken(text, '名詞', '人名', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: true
            });

            const diagnostics = rule.check([token], context);

            expect(diagnostics).toHaveLength(0);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('地名品詞の常用漢字外は除外オプション有効時に警告されない', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI),
          (kanji) => {
            const text = kanji;
            // 地名として設定
            const token = createToken(text, '名詞', '地名', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: true
            });

            const diagnostics = rule.check([token], context);

            expect(diagnostics).toHaveLength(0);
          }
        ),
        { numRuns: 30 }
      );
    });

    it('一般名詞の常用漢字外は除外オプションに関係なく警告される', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SAMPLE_NON_JOUYOU_KANJI),
          fc.boolean(),
          (kanji, excludeProperNouns) => {
            const text = kanji;
            // 一般名詞として設定
            const token = createToken(text, '名詞', '一般', 0);
            const sentence = createSentence(text, 0);
            const context = createContext(text, [sentence], {
              excludeProperNounsFromJouyouKanji: excludeProperNouns
            });

            const diagnostics = rule.check([token], context);

            // 一般名詞は除外対象外なので常に警告
            expect(diagnostics.length).toBe(1);
          }
        ),
        { numRuns: 30 }
      );
    });

    it.each(['榊島諸島の近海で調査する。', '緑洲で開催される展示会。'])('島の呼称や開催地の地名を保護する %s', text => {
      const check = (excludePlaceNames: boolean) => rule.check([createToken(text, '名詞', '一般', 0)],
        createContext(text, [createSentence(text, 0)], { excludePlaceNames, excludeJinmeiKanji: false }));
      expect(check(true)).toEqual([]);
      expect(check(false).length).toBeGreaterThan(0);
    });

    it('航路の名称に含まれる地名を保護する', () => {
      const text = '備讃瀬戸南航路を通航する。';
      const check = (excludePlaceNames: boolean) => rule.check([createToken(text, '名詞', '一般', 0)],
        createContext(text, [createSentence(text, 0)], { excludePlaceNames, excludeJinmeiKanji: false }));
      expect(check(true)).toEqual([]);
      expect(check(false).some(d => d.message.includes('讃'))).toBe(true);
    });

    it('支局の地名を保護し、同じ字への新字体変換を出さない', () => {
      const text = '萩支局及び椋川出張所に届ける。';
      const check = (excludePlaceNames: boolean) => rule.check([createToken(text, '名詞', '一般', 0)],
        createContext(text, [createSentence(text, 0)], { excludePlaceNames, excludeJinmeiKanji: false }));
      expect(check(true)).toEqual([]);
      const found = check(false);
      expect(found.length).toBeGreaterThan(0);
      expect(found.some(d => d.message.includes('新字体「萩」'))).toBe(false);
    });

    it('地名接尾辞があっても地名漢字でない場合は除外しない', () => {
      const text = '鑛山で働く';
      const token = createToken(text, '名詞', '一般', 0);
      const sentence = createSentence(text, 0);
      const context = createContext(text, [sentence], {
        excludeProperNounsFromJouyouKanji: true,
        excludeJinmeiKanji: true,
        excludePlaceNames: true
      });

      const diagnostics = rule.check([token], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.code === 'jouyou-kanji')).toBe(true);
    });

    it('固有名詞/一般は除外対象にしない', () => {
      const text = '鐵道会社';
      const token = createToken(text, '名詞', '固有名詞', 0, '一般');
      const sentence = createSentence(text, 0);
      const context = createContext(text, [sentence], {
        excludeProperNounsFromJouyouKanji: true,
        excludeJinmeiKanji: true,
        excludePlaceNames: true
      });

      const diagnostics = rule.check([token], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.code === 'jouyou-kanji')).toBe(true);
    });
  });
});
