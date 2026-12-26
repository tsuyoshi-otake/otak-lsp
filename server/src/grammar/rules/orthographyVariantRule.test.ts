/**
 * Orthography Variant Rule Test
 * 表記ゆれ検出器のテスト
 * Feature: remaining-grammar-rules
 * Task: 15.1 - 15.4
 */

import { OrthographyVariantRule } from './orthographyVariantRule';
import { KanjiOpeningRule } from './kanjiOpeningRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';

describe('OrthographyVariantRule', () => {
  let rule: OrthographyVariantRule;

  beforeEach(() => {
    rule = new OrthographyVariantRule();
  });

  const createContext = (text: string): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: DEFAULT_ADVANCED_RULES_CONFIG
  });

  const createNoun = (text: string, surface: string, posDetail1: string): Token => {
    const start = text.indexOf(surface);
    return new Token({
      surface,
      pos: '名詞',
      posDetail1,
      posDetail2: '*',
      posDetail3: '*',
      conjugation: '*',
      conjugationForm: '*',
      baseForm: surface,
      reading: '*',
      pronunciation: '*',
      start,
      end: start + surface.length
    });
  };

  it.each(['揚げ物', '贈り物', '落とし物', '食べ物'])('複合名詞「%s」の物を開かない', (surface) => {
    const text = `ここで${surface}を見つけた。`;
    const tokens = [createNoun(text, surface, '一般')];

    expect(rule.check(tokens, createContext(text))).toHaveLength(0);
  });

  it('形態素が分かれていても、接尾語の物を開かない', () => {
    const text = '落とし物を見つけた。';
    const tokens = [createNoun(text, '落とし', '一般'), createNoun(text, '物', '接尾')];

    expect(rule.check(tokens, createContext(text))).toHaveLength(0);
  });

  it('命名した表記と複合語内の「事」を残し、通常の「有り」は指摘する', () => {
    const text = '宿を「有り明け」と名づけた。考え事も有り。';
    const tokens = [createNoun(text, '考え事', '一般')];
    const hits = rule.check(tokens, createContext(text));
    expect(hits.map(hit => hit.range.start.character)).toEqual([text.lastIndexOf('有り')]);
  });

  it('独立した形式名詞の物には表記を提案する', () => {
    const text = '結果は本人に通知する物とする。';
    const token = createNoun(text, '物', '非自立');

    expect(rule.check([token], createContext(text))).toMatchObject([{
      range: { start: { line: 0, character: token.start }, end: { line: 0, character: token.end } },
      severity: DiagnosticSeverity.Information,
      suggestions: ['「もの」に変更する']
    }]);
  });

  it('持参する具体物には漢字を残す', () => {
    const text = '必要な物を持参する。';

    expect(rule.check([createNoun(text, '物', '非自立')], createContext(text))).toHaveLength(0);
  });

  it.each([
    '製造された物をいう。',
    '新たに購入した資材のうち、不要になった物を除く。',
    '毒性を有する物に限る。',
    '対象は特定の成分を含有する物をいう。',
    '保管物とは、施設に搬入された物をいい、次の各号に掲げる。',
  ])('定義で扱う具体物を両ルールから保護する %s', text => {
    const object = createNoun(text, '物', '非自立');
    object.start = text.lastIndexOf('物');
    object.end = object.start + 1;
    object.reading = 'モノ';
    const context = createContext(text);
    expect(rule.check([object], context)).toEqual([]);
    expect(new KanjiOpeningRule().check([object], context)).toEqual([]);
  });

  it('置き場所が明示された具体物には両ルールで漢字を残す', () => {
    const text = '壊れやすい物を専用の棚に載せてください。';
    const object = createNoun(text, '物', '非自立');
    object.reading = 'モノ';
    const context = createContext(text);
    expect(rule.check([object], context)).toHaveLength(0);
    expect(new KanjiOpeningRule().check([object], context)).toHaveLength(0);
  });

  it('敬称の「様」と形式名詞の「様」を読みで区別する', () => {
    const text = 'あおい様へ、忘れない様ご案内ください。';
    const title = createNoun(text, '様', '接尾');
    title.reading = 'サマ';
    const formalNoun = createNoun(text, '様', '非自立');
    formalNoun.reading = 'ヨウ';
    formalNoun.start = text.lastIndexOf('様');
    formalNoun.end = formalNoun.start + 1;
    const context = createContext(text);

    for (const candidate of [rule, new KanjiOpeningRule()]) {
      expect(candidate.check([title, formalNoun], context)).toMatchObject([{
        range: { start: { line: 0, character: formalNoun.start }, end: { line: 0, character: formalNoun.end } },
        suggestions: ['「よう」に変更する']
      }]);
    }
  });

  it('接続詞と解析された「従って」でも直前の格助詞が要求する述語は開かない', () => {
    const text = '手順に従って進む。従って、案内を変更しない。';
    const particle = createNoun(text, 'に', '格助詞');
    particle.pos = '助詞';
    const verb = createNoun(text, '従って', '*');
    verb.pos = '接続詞';
    const conjunction = createNoun(text, '従って', '*');
    conjunction.pos = '接続詞';
    conjunction.start = text.lastIndexOf('従って');
    conjunction.end = conjunction.start + conjunction.surface.length;
    const context = createContext(text);

    for (const candidate of [rule, new KanjiOpeningRule()]) {
      expect(candidate.check([particle, verb, conjunction], context)).toMatchObject([{
        range: { start: { line: 0, character: conjunction.start }, end: { line: 0, character: conjunction.end } },
        suggestions: ['「したがって」に変更する']
      }]);
    }
  });

  it.each([true, false])('「如何しても」「如何に」の範囲で仮名を提案する（漢字開き %s）', (enableKanjiOpening) => {
    const text = '📄如何しても都合がつかない日は、如何に日程を変えるか検討する。';
    const ika = createNoun(text, '如何', '一般');
    ika.reading = 'イカ';
    const shi = createNoun(text, 'し', '自立');
    shi.pos = '動詞';
    shi.baseForm = 'する';
    const te = createNoun(text, 'て', '接続助詞');
    te.pos = '助詞';
    const mo = createNoun(text, 'も', '係助詞');
    mo.pos = '助詞';
    const degree = createNoun(text, '如何', '一般');
    degree.reading = 'イカ';
    degree.start = text.lastIndexOf('如何');
    degree.end = degree.start + degree.surface.length;
    const ni = createNoun(text, 'に', '格助詞');
    ni.pos = '助詞';
    const context = createContext(text);
    context.config = { ...context.config, enableKanjiOpening };
    const tokens = [ika, shi, te, mo, degree, ni];

    const diagnostics = [rule, new KanjiOpeningRule()].filter(candidate => candidate.isEnabled(context.config))
      .flatMap(candidate => candidate.check(tokens, context));
    expect(diagnostics).toMatchObject([
      {
        range: { start: { line: 0, character: ika.start }, end: { line: 0, character: mo.end } },
        suggestions: ['「どうしても」に変更する']
      },
      {
        range: { start: { line: 0, character: degree.start }, end: { line: 0, character: ni.end } },
        suggestions: ['「いかに」に変更する']
      }
    ]);
  });

  it('単独の「如何（いかん）」と古語の形容詞「若し」を開かない', () => {
    const text = '実施は結果の如何による。されど、かの者は若し。';
    const noun = createNoun(text, '如何', '一般');
    noun.reading = 'イカン';
    const particle = createNoun(text, 'に', '格助詞');
    particle.pos = '助詞';
    const adjective = createNoun(text, '若し', '自立');
    adjective.pos = '形容詞';
    adjective.reading = 'ワカシ';
    const context = createContext(text);
    expect(new KanjiOpeningRule().check([noun, particle, adjective], context)).toHaveLength(0);
  });

  it('条件節の「若し」と二形態素になった「抑も」を開く', () => {
    const text = '若し変更があったら知らせてください。抑も規則は何ですか。';
    const ifWord = createNoun(text, '若し', '自立');
    ifWord.pos = '形容詞';
    ifWord.reading = 'ワカシ';
    const conditional = createNoun(text, 'たら', '*');
    conditional.pos = '助動詞';
    conditional.conjugationForm = '仮定形';
    const origin = createNoun(text, '抑', '一般');
    origin.pos = '副詞';
    origin.reading = 'ソモソモ';
    const particle = createNoun(text, 'も', '係助詞');
    particle.pos = '助詞';
    expect(new KanjiOpeningRule().check([ifWord, conditional, origin, particle], createContext(text))).toMatchObject([
      {
        range: { start: { line: 0, character: ifWord.start }, end: { line: 0, character: ifWord.end } },
        suggestions: ['「もし」に変更する']
      },
      {
        range: { start: { line: 0, character: origin.start }, end: { line: 0, character: particle.end } },
        suggestions: ['「そもそも」に変更する']
      }
    ]);
  });

  it.each([
    ['仮令予定が早まっても開門しない。', '仮令', 'タトエ', 'たとえ'],
    ['暫く外でお待ちください。', '暫く', 'シバラク', 'しばらく'],
    ['雪が益々深くなった。', '益々', 'マスマス', 'ますます'],
    ['殊に山頂付近では風が強まる。', '殊に', 'コトニ', 'ことに'],
    ['生憎その日は休館日です。', '生憎', 'アイニク', 'あいにく'],
    ['廊下を真っ直ぐ進む。', '真っ直ぐ', 'マッスグ', 'まっすぐ']
  ])('副詞の別表記を仮名に置き換える（%s）', (text, word, reading, replacement) => {
    const token = createNoun(text, word, '一般');
    token.pos = '副詞';
    token.reading = reading;
    expect(new KanjiOpeningRule().check([token], createContext(text))).toMatchObject([{
      range: { start: { line: 0, character: token.start }, end: { line: 0, character: token.end } },
      suggestions: [`「${replacement}」に変更する`]
    }]);
  });

  it('数量の直前にある「大凡」は一般名詞と解析されても開く', () => {
    const text = '冷却には大凡十五分かかる。';
    const amount = createNoun(text, '大凡', '一般');
    amount.reading = 'オオヨソ';
    expect(new KanjiOpeningRule().check([amount, createNoun(text, '十', '数')], createContext(text))).toMatchObject([{
      range: { start: { line: 0, character: amount.start }, end: { line: 0, character: amount.end } },
      suggestions: ['「おおよそ」に変更する']
    }]);
  });

  it('「未だ」に続く状況に応じて同じ意味を持つ候補を提案する', () => {
    const text = '未だ資料が残る。未だに期限が不明だ。';
    const first = createNoun(text, '未だ', '一般');
    first.pos = '副詞';
    first.reading = 'イマダ';
    const second = createNoun(text, '未だ', '一般');
    second.pos = '副詞';
    second.reading = 'イマダ';
    second.start = text.lastIndexOf('未だ');
    second.end = second.start + second.surface.length;
    const subject = createNoun(text, 'が', '格助詞');
    subject.pos = '助詞';
    const predicate = createNoun(text, '残る', '自立');
    predicate.pos = '動詞';
    predicate.conjugationForm = '基本形';
    const ni = createNoun(text, 'に', '副詞化');
    ni.pos = '助詞';

    expect(new KanjiOpeningRule().check([first, createNoun(text, '資料', '一般'), subject, predicate, second, ni],
      createContext(text))).toMatchObject([
      { suggestions: ['「いまだ」に変更する', '「まだ」に変更する'] },
      { suggestions: ['「いまだ」に変更する'] }
    ]);
  });

  it.each(['public-text', 'public-text-honkoku', 'custom'] as const)('御記入の候補をモード %s に応じて出す', mode => {
    const text = '受付で御記入ください。';
    const prefix = createNoun(text, '御', '名詞接続');
    prefix.pos = '接頭詞';
    prefix.reading = 'ゴ';
    const request = createNoun(text, 'ください', '非自立');
    request.pos = '動詞';
    request.baseForm = 'くださる';
    const context = createContext(text);
    context.config = { ...context.config, proofreadingOkuriganaMode: mode };
    const noun = createNoun(text, '記入', 'サ変接続');
    const diagnostics = new KanjiOpeningRule().check([prefix, noun, request], context);
    expect(diagnostics).toMatchObject(mode === 'public-text' ? [{
      severity: DiagnosticSeverity.Information,
      range: { start: { line: 0, character: prefix.start }, end: { line: 0, character: noun.end } },
      suggestions: ['「ご記入」に変更する']
    }] : []);
  });

  it('数詞の接尾辞「か所」を形式名詞として扱わない', () => {
    const text = '予備の入口は2か所にある。その所に集まる。';
    const counter = createNoun(text, 'か所', '接尾');
    const noun = createNoun(text, 'その所', '非自立');
    noun.surface = '所';
    noun.start += 'その'.length;
    noun.reading = 'トコロ';
    expect(rule.check([counter, noun], createContext(text))).toMatchObject([{
      range: { start: { line: 0, character: noun.start }, end: { line: 0, character: noun.end } },
      suggestions: ['「ところ」に変更する']
    }]);
  });

  it('「から成る」の本動詞と状態の変化を表す「成る」を区別する', () => {
    const text = '組織は二つの部門から成る。報告は記録に成る。';
    const source = createNoun(text, 'から', '格助詞');
    source.pos = '助詞';
    const composition = createNoun(text, '成る', '自立');
    composition.pos = '動詞';
    const transition = createNoun(text.slice(composition.end), '成る', '自立');
    transition.start += composition.end;
    transition.end += composition.end;
    transition.pos = '動詞';
    expect(rule.check([source, composition, transition], createContext(text))).toMatchObject([{
      range: { start: { line: 0, character: transition.start }, end: { line: 0, character: transition.end } },
      suggestions: ['「なる」に変更する']
    }]);
  });

  it.each([true, false])('副詞「凡そ」の候補は漢字開き設定 %s でも1件にする', (enableKanjiOpening) => {
    const text = '式典には凡そ百人が出席した。';
    const token = createNoun(text, '凡そ', '一般');
    token.pos = '副詞';
    const context = createContext(text);
    context.config = { ...context.config, enableKanjiOpening };
    const opening = new KanjiOpeningRule();
    const diagnostics = [opening, rule].filter(candidate => candidate.isEnabled(context.config))
      .flatMap(candidate => candidate.check([token], context));

    expect(diagnostics).toMatchObject([{
      code: enableKanjiOpening ? 'kanji-opening' : 'orthography-variant',
      range: { start: { line: 0, character: token.start }, end: { line: 0, character: token.end } },
      suggestions: ['「およそ」に変更する']
    }]);
  });

  it('固有名詞の「凡そ」と語の一部の「凡そ」を開かない', () => {
    const opening = new KanjiOpeningRule();
    for (const surface of ['凡そ', '凡そ商事']) {
      const text = `${surface}について紹介する。`;
      const token = createNoun(text, surface, '固有名詞');
      const context = createContext(text);
      expect(opening.check([token], context)).toHaveLength(0);
      expect(opening.check([], context)).toHaveLength(0);
      context.config = { ...context.config, enableKanjiOpening: false };
      expect(rule.check([token], context)).toHaveLength(0);
      expect(rule.check([], context)).toHaveLength(0);
    }
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('orthography-variant');
      expect(rule.description).toContain('表記');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of orthography variants', () => {
    // **Property 37: Orthography inconsistency detection**
    // Test: Task 15.2

    it('should detect "出来る" and suggest "できる"', () => {
      const text = '出来るだけ早く対応します';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('できる'))).toBe(true);
    });

    it('should detect "下さい" and suggest "ください"', () => {
      const text = 'ご対応下さい';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('ください'))).toBe(true);
    });

    it('should detect "致します" and suggest "いたします"', () => {
      const text = 'ご連絡致します';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('いたします'))).toBe(true);
    });
  });

  describe('Unified notation non-detection', () => {
    // **Property 38: Unified notation non-detection**
    // Test: Task 15.3

    it('should not flag unified hiragana "できる"', () => {
      const text = 'できるだけ早く対応します';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForDekiru = diagnostics.filter(d =>
        d.message.includes('できる') && d.code === 'orthography-variant'
      );
      expect(errorForDekiru.length).toBe(0);
    });

    it('should not flag unified hiragana "ください"', () => {
      const text = 'ご確認ください';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForKudasai = diagnostics.filter(d =>
        d.message.includes('ください') && d.code === 'orthography-variant'
      );
      expect(errorForKudasai.length).toBe(0);
    });

    it('should not flag unified hiragana "いたします"', () => {
      const text = 'ご連絡いたします';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForItashimasu = diagnostics.filter(d =>
        d.message.includes('いたします') && d.code === 'orthography-variant'
      );
      expect(errorForItashimasu.length).toBe(0);
    });
  });

  describe('Multiple pattern unification', () => {
    // **Property 39: Multiple pattern unification prompt**
    // Test: Task 15.4

    it('should detect multiple variant patterns', () => {
      const text = '出来るだけご連絡致します';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Common variant patterns', () => {
    it('should detect "頂く" variant', () => {
      const text = 'ご確認頂く';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect "カ月" and suggest "か月"', () => {
      const text = '申請から7カ月以内に送付します';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('か月'))).toBe(true);
    });

    it('should detect "ヶ所" and suggest "か所"', () => {
      const text = '対象は3ヶ所です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('か所'))).toBe(true);
    });

    it('should detect "有る" and suggest "ある"', () => {
      const text = '問題が有る';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should detect "無い" and suggest "ない"', () => {
      const text = '問題が無い';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty text', () => {
      const context = createContext('');
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without orthography issues', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });
  });
});
