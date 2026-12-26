/**
 * JouyouKanjiRuleのプロパティベーステスト
 * Feature: official-document-rules
 * Property 3: 常用漢字判定の正確性
 * Property 4: 固有名詞除外オプションの動作
 * 検証: 要件 3.1, 3.2, 3.4
 */

import * as fc from 'fast-check';
import { JouyouKanjiRule } from './jouyouKanjiRule';
import { MeCabAnalyzer } from '../../mecab/analyzer';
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
    it.each([
      ['三峯城（北野市）を見た。', '峯'],
      ['東峯山（ひがしみねやま）に登る。', '峯'],
      ['蓮川や霞川などの河川がある。', '蓮'],
      ['旧蓮湖（新田川）を眺める。', '蓮'],
    ])('地域の説明に使う地名の内側だけを保つ %s', (title, char) => {
      const text = '🚶' + title + char;
      const tokens = [text.indexOf(char), text.lastIndexOf(char)].map(start => createToken(char, '名詞', '一般', start));
      const check = (excludePlaceNames: boolean) => rule.findNonJouyouKanji(text, tokens, {
        excludePlaceNames, excludeProperNouns: false, excludeJinmeiKanji: false
      }).map(match => match.position);
      expect(check(true)).toEqual([text.length - 1]);
      expect(check(false)).toHaveLength(2);
    });

    it.each([
      ['1689（元禄二）年に始まった。', '禄'],
      ['1689(元禄2)年の資料。', '禄'],
      ['罹患証明書の提出を求める。', '罹'],
      ['土塁や竪堀などの遺構が残る。', '竪'],
    ])('由来を示す年次、公式の証書、遺構の名称を保つ %s', (text, char) => {
      const tokens = [createToken(char, '名詞', '一般', text.indexOf(char))];
      const check = (excludeProperNouns: boolean) => rule.findNonJouyouKanji(text, tokens, {
        excludeProperNouns, excludePlaceNames: false, excludeJinmeiKanji: false
      });
      expect(check(true)).toEqual([]);
      expect(check(false)).toHaveLength(1);
    });
    it.each([
      '🏮青葉神社麹祭りの展示で麹を見た。', '🏮『月見麹音頭』の展示で麹を見た。', '🏮北国三大麹祭りの展示で麹を見た。',
      '花麹神社の参詣客に麹を贈る。', '雪の麹は古くから親しまれている銘菓です。麹を買う。',
    ])('祭礼、社寺、銘菓を示す名称の内側だけを固有名詞として扱う %s', text => {
        const tokens = [text.indexOf('麹'), text.lastIndexOf('麹')].map(start => createToken('麹', '名詞', '一般', start));
        const find = (excludeProperNouns: boolean) => rule.findNonJouyouKanji(text, tokens, {
          excludeProperNouns, excludeJinmeiKanji: false, excludePlaceNames: false
        }).map(m => m.position);
        expect(find(true)).toEqual([text.lastIndexOf('麹')]);
        expect(find(false)).toHaveLength(2);
      });

    it.each([
      ['水が溜まった。', '溜まった', 'たまった'],
      ['水が溜まったり流れたりする。', '溜まったり', 'たまったり'],
      ['手すりを掴んで歩く。', '掴んで', 'つかんで'],
      ['紙を繋ぐ。', '繋ぐ', 'つなぐ'],
    ])('読みの注記を入れず活用を保つ %s', async (text, word, kana) => {
      const tokens = await new MeCabAnalyzer().analyze(text);
      const result = rule.check(tokens, createContext(text, []));
      expect(result).toHaveLength(1);
      expect(result[0].suggestions).toEqual(['「' + kana + '」に変更する']);
      const { start, end } = result[0].range;
      expect(text.slice(start.character, end.character)).toBe(word);
    });

    it('送り仮名と読みを確定できない単字には括弧付きの候補を出さない', () => {
      const text = '溜';
      const [hit] = rule.check([createToken(text, '名詞', '一般', 0)], createContext(text, []));
      expect(hit.suggestions).toEqual(['ひらがな表記に変更する']);
      expect(hit.message).not.toContain('た（まる）');
    });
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
    it.each([
      '月杜村役場では申請を受け付ける。',
      '北汐野市規則第12号を改める。',
      '南蓮郷町条例第十七条に定める。',
      '神奈川県南蓮郷町役場に相談する。',
      '東汐丘町防災対策本部が発表した。',
      '西蓮丘村教育委員会から届いた。',
      '北汐野市産業振興課に相談する。',
      '東汐野町の住民に聞く。',
      '北汐野市に住んでいる。'
    ])('役場や規則と地名の一部が一語になっても、自治体名の範囲だけを守る %s', async title => {
      const text = title + '📄汐と蓮を調べる。';
      const tokens = await new MeCabAnalyzer().analyze(text);
      const positions = (excludePlaceNames: boolean) => rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns: false, excludePlaceNames, excludeJinmeiKanji: false }
      ).map(match => match.position);
      const ordinary = [text.lastIndexOf('汐'), text.lastIndexOf('蓮')];
      expect(positions(false)).toEqual([title.search(/[杜汐蓮]/u), ...ordinary]);
      expect(positions(true)).toEqual(ordinary);
    });

    it('機関の設置者と種別を確認し、自治体名と機関名の設定を独立して扱う', async () => {
      const text = '北汐野市立月杜小学校で噂を聞いた。';
      const tokens = await new MeCabAnalyzer().analyze(text);
      const found = (excludePlaceNames: boolean, excludeProperNouns: boolean) => rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns, excludePlaceNames, excludeJinmeiKanji: false }
      ).map(match => match.kanji).join('');
      expect(found(false, false)).toBe('汐杜噂');
      expect(found(true, false)).toBe('杜噂');
      expect(found(false, true)).toBe('汐噂');
      expect(found(true, true)).toBe('噂');
    });

    it.each([
      ['市立汐波図書館に行く。', ''],
      ['公益財団法人月杜文化協会と契約する。', ''],
      ['府立北蓮中学校に蓮を届けた。', '蓮'],
      ['公園の麹工業研究所に相談する。', '麹'],
      ['海外麹市場調査課で調べる。', '麹'],
      ['麹市場の取引規則第十二条を調べる。', '麹'],
      ['北汐野市役所の杜撰な管理。', '杜撰'],
    ])('機関名と市を含む一般語を区別する %s', async (text, expected) => {
      const tokens = await new MeCabAnalyzer().analyze(text);
      const found = rule.findNonJouyouKanji(
        text, tokens, { excludeProperNouns: true, excludePlaceNames: true, excludeJinmeiKanji: false }
      );
      expect(found.map(match => match.kanji).join('')).toBe(expected);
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
    it.each([
      ['偕楽園は、天保13年に開園した庭園です。', '偕'],
      ['弘道館は修業の場、偕楽園は休養の場という対の施設です。', '弘偕'],
      ['趣旨は、石碑である偕楽園記碑(天保10年建碑)に記されています。', '偕'],
      ['偕楽園の語源は、偕楽園記に記された「衆と偕に楽しむ」に求められる。', '偕偕偕'],
      ['偕楽園記には、庭園の理念が記されています。', '偕'],
      ['春蓮館の由来は、春蓮館誌から引用した『蓮の花』にある。', '蓮蓮蓮'],
      ['元禄年間から文政年間にかけての記録。', '禄'],
      ['慶應元年から慶應三年にかけての記録。', '應應'],
      ['慶應4(1868)年に出版した。', '應']
    ])('名称・元号・出典のある引用だけを固有名詞の設定に従って保護する %s', async (title, chars) => {
      const text = title + '📜噂話をする。';
      const tokens = await new MeCabAnalyzer().analyze(text);
      const positions = (excludeProperNounsFromJouyouKanji: boolean) =>
        rule.check(tokens, createContext(text, [], { excludeProperNounsFromJouyouKanji }))
          .map(({ range }) => range.start.character);
      expect(positions(false).map(i => text[i]).join('')).toBe(chars + '噂');
      expect(positions(true)).toEqual([text.indexOf('噂')]);
    });

    it.each([
      '庭園で蓮が咲いた。',
      '庭園記に記された「花」を眺めて噂話をした。',
      '庭園記に記された「噂話』を読む。',
      '「噂話をしない」と決める。',
      '年間の俸禄を調べる。',
      '俸禄三年分を調べる。',
      '俸禄年間支給額を示す。',
      '過去三年間に俸禄を受けた。'
    ])('名称や引用の外にある表外字には警告を残す %s', async text => {
      const tokens = await new MeCabAnalyzer().analyze(text);
      const found = rule.check(tokens, createContext(text, [], { excludeProperNounsFromJouyouKanji: true }));
      expect(found.map(({ range }) => text[range.start.character])).toEqual([text.match(/[蓮噂禄]/u)![0]]);
    });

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
