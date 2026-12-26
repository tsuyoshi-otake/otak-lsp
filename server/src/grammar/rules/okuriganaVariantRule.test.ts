/**
 * Okurigana Variant Rule Test
 * 送り仮名揺れチェッカーのテスト
 * Feature: remaining-grammar-rules
 * Task: 14.1 - 14.4
 */

import { OkuriganaVariantRule } from './okuriganaVariantRule';
import { RuleContext, Sentence, DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';

describe('OkuriganaVariantRule', () => {
  let rule: OkuriganaVariantRule;

  beforeEach(() => {
    rule = new OkuriganaVariantRule();
  });

  const createContext = (
    text: string,
    proofreadingOkuriganaMode?: RuleContext['config']['proofreadingOkuriganaMode']
  ): RuleContext => ({
    documentText: text,
    sentences: [new Sentence({ text, tokens: [], start: 0, end: text.length })],
    config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingOkuriganaMode }
  });

  const createToken = (surface: string, pos: string, start: number, baseForm = surface): Token => new Token({
    surface, pos, baseForm, start, end: start + surface.length,
    posDetail1: '*', posDetail2: '*', posDetail3: '*',
    conjugation: '*', conjugationForm: '*', reading: '*', pronunciation: '*'
  });

  describe('Basic functionality', () => {
    it('should have correct name and description', () => {
      expect(rule.name).toBe('okurigana-variant');
      expect(rule.description).toContain('送り仮名');
    });

    it('should be enabled by default', () => {
      expect(rule.isEnabled(DEFAULT_ADVANCED_RULES_CONFIG)).toBe(true);
    });
  });

  describe('Detection of okurigana variants', () => {
    // **Property 34: Okurigana error detection**
    // Test: Task 14.2

    it('should detect "表わす" and suggest "表す"', () => {
      const text = '愛でる心を表わす';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('表す'))).toBe(true);
    });

    it('should detect "現わす" and suggest "現す"', () => {
      const text = '結果を現わす';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('現す'))).toBe(true);
    });

    it('should detect "行なう" and suggest "行う"', () => {
      const text = '作業を行なう';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('行う'))).toBe(true);
    });

    it('should detect "おこなう" variant forms', () => {
      const text = '作業をおこなう';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });
  });

  describe('Standard form non-detection', () => {
    // **Property 35: Standard okurigana non-detection**
    // Test: Task 14.3

    it('should not flag standard "表す"', () => {
      const text = '結果を表す';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForArawasu = diagnostics.filter(d =>
        d.message.includes('表') && d.message.includes('送り仮名')
      );
      expect(errorForArawasu.length).toBe(0);
    });

    it('should not flag standard "行う"', () => {
      const text = '作業を行う';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForOkonau = diagnostics.filter(d =>
        d.message.includes('行') && d.message.includes('送り仮名')
      );
      expect(errorForOkonau.length).toBe(0);
    });

    it('should not flag standard "現す"', () => {
      const text = '気持ちを現す';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForArawasu = diagnostics.filter(d =>
        d.message.includes('現') && d.message.includes('送り仮名')
      );
      expect(errorForArawasu.length).toBe(0);
    });
  });

  describe('Auxiliary verb okurigana', () => {
    // **Property 36: Auxiliary verb okurigana validation**
    // Test: Task 14.4

    it('should detect "戴く" and suggest "いただく"', () => {
      const text = '感じて戴きたい';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics.some(d => d.message.includes('いただ'))).toBe(true);
    });

    it('should detect "下さい" variant and suggest standard form', () => {
      const text = 'ご確認下さい';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThan(0);
    });

    it('should not flag standard auxiliary forms', () => {
      const text = '確認してください';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      const errorForKudasai = diagnostics.filter(d =>
        d.message.includes('ください') && d.message.includes('送り仮名')
      );
      expect(errorForKudasai.length).toBe(0);
    });
  });

  describe('Multiple variants in one text', () => {
    it('should detect multiple okurigana variants', () => {
      const text = '結果を表わし、行なう予定です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);

      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });

    it('重複する候補で長い表記を採用し、後続の候補も残す', () => {
      expect(rule.detectVariants('届出る。届出。')).toEqual([
        { variant: '届出る', standard: '届け出る', index: 0 },
        { variant: '届出', standard: '届け出', index: 4 }
      ]);
    });
  });

  describe('送り仮名の表記方針', () => {
    const analyzer = new MeCabAnalyzer();

    it.each([
      '電話でお問い合わせください。',
      '先週お問い合わせいただいた件です。',
      '詳細は事務局にお問い合わせ願います。',
      'お申し込みいただけます。',
      '青い車両にお乗り換えになりました。',
      '期限までにお届け出ください。',
      '申込先に問い合わせてください。',
    ])('告示でも敬語の動作に名詞の省略形を提案しない %s', async text => {
      expect(rule.check(await analyzer.analyze(text), createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it.each([
      ['お問い合わせ先を記入する。', '問合せ'],
      ['お問い合わせを受け付ける。', '問合せ'],
      ['お問い合わせに対して回答する。', '問合せ'],
      ['お申し込みをお願いします。', '申込み'],
      ['お飲み物ください。', '飲物'],
      ['御問い合わせ下さい。', 'ください'],
    ])('名詞と補助動詞自身の表記は検査する %s', async (text, replacement) => {
      const hits = rule.check(await analyzer.analyze(text), createContext(text, 'public-text-honkoku'));
      expect(hits.map(d => d.suggestions)).toEqual([['「' + replacement + '」に変更する']]);
    });

    it('解説では動詞の「お問い合わせ」を名詞の表記揺れの根拠にしない', async () => {
      const text = '問合せの際は窓口にお問い合わせください。';
      expect(rule.check(await analyzer.analyze(text), createContext(text, 'public-text'))).toEqual([]);
    });

    it('サ変名詞の最後の「落」と、独立した動詞・複合動詞の「落し」を区別する', async () => {
      const text = '記号が脱落する。作業が一段落した。鍵を落した。誤記を見落した。';
      const hits = rule.check(await analyzer.analyze(text), createContext(text));
      expect(hits.map(d => d.range.start.character)).toEqual([text.indexOf('落した', text.indexOf('鍵')), text.lastIndexOf('落した')]);
      expect(hits.map(d => d.suggestions)).toEqual([['「落とし」に変更する'], ['「落とし」に変更する']]);
    });

    it('公用文（解説・広報）では対象の送り仮名を両方許容し、他の許容形への情報診断は残す', () => {
      const text = '申込み・申し込み・取扱い・取り扱い・売上げ・贈物・買物・届出・行なう';
      const diagnostics = rule.check([], createContext(text, 'public-text'));
      expect(diagnostics.map(({ suggestions, severity }) => ({ suggestions, severity }))).toEqual([
        { suggestions: ['「行う」に変更する'], severity: DiagnosticSeverity.Information }
      ]);
    });

    it.each(['custom', undefined] as const)('汎用方針（%s）では省略形を許容と説明して統一候補を示す', mode => {
      const text = '申込み・申し込み・取扱い・取り扱い';
      const diagnostics = rule.check([], createContext(text, mode));
      expect(diagnostics.map(d => d.suggestions)).toEqual([
        ['「申し込み」に変更する'], ['「取り扱い」に変更する']
      ]);
      for (const diagnostic of diagnostics) {
        expect(diagnostic.severity).toBe(DiagnosticSeverity.Information);
        expect(diagnostic.message).toContain('許容');
      }
    });

    it.each([
      ['申し込み', '申込み', '申し込む'],
      ['取り扱い', '取扱い', '取り扱う'],
      ['届け出', '届出', '届け出る'],
      ['問い合わせ', '問合せ', '問い合わせる'],
      ['締め切り', '締切り', '締め切る'],
      ['切り替え', '切替え', '切り替える'],
      ['取り消し', '取消し', '取り消す'],
      ['引き換え', '引換え', '引き換える'],
      ['引き継ぎ', '引継ぎ', '引き継ぐ'],
      ['呼び出し', '呼出し', '呼び出す'],
    ])(
      '告示・通知では名詞「%s」だけに省略形「%s」を提案する', (full, shortened, verb) => {
        const text = `😀${full}。${shortened}。${full}ます。`;
        const nounStart = text.indexOf(full);
        const tokens = [
          createToken(full, '名詞', nounStart),
          createToken(shortened, '名詞', text.indexOf(shortened)),
          createToken(full, '動詞', text.lastIndexOf(full), verb)
        ];
        const diagnostics = rule.check(tokens, createContext(text, 'public-text-honkoku'));
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0]).toMatchObject({
          severity: DiagnosticSeverity.Information,
          suggestions: [`「${shortened}」に変更する`],
          range: {
            start: { line: 0, character: nounStart },
            end: { line: 0, character: nounStart + full.length }
          }
        });
      }
    );

    it.each([
      ['預かり金', '預り金'],
      ['入れ替え', '入替え'],
      ['受け入れ', '受入れ'],
      ['打ち合わせ', '打合せ'],
      ['売れ行き', '売行き'],
      ['書き換え', '書換え'],
      ['期限付き', '期限付'],
      ['切り替え', '切替え'],
      ['組み合わせ', '組合せ'],
      ['差し押さえ', '差押え'],
      ['差し戻し', '差戻し'],
      ['締め切り', '締切り'],
      ['仕分け', '仕分'],
      ['座り込み', '座込み'],
      ['手続き', '手続'],
      ['問い合わせ', '問合せ'],
      ['取り消し', '取消し'],
      ['取り締まり', '取締り'],
      ['払い戻し', '払戻し'],
      ['引き換え', '引換え'],
      ['引き継ぎ', '引継ぎ'],
      ['歩留まり', '歩留り'],
      ['見積もり', '見積り'],
      ['申し出', '申出'],
      ['雇い主', '雇主'],
      ['割り戻し', '割戻し'],
    ])('「%s」から「%s」への追加候補は告示・通知の設定だけで示す', (full, shortened) => {
      const text = `${full}・${shortened}`;
      const tokens = [createToken(full, '名詞', 0), createToken(shortened, '名詞', full.length + 1)];
      const diagnostics = rule.check(tokens, createContext(text, 'public-text-honkoku'));
      expect(diagnostics.map(d => d.suggestions)).toEqual([[`「${shortened}」に変更する`]]);
      expect(rule.check(tokens, createContext(text, 'public-text'))).toEqual([]);
      expect(rule.check(tokens, createContext(text, 'custom'))).toEqual([]);
      expect(rule.check(tokens, createContext(text))).toEqual([]);
    });

    it('告示・通知では書式・検査の名称全体を選び、動詞の活用を保つ', async () => {
      const analyzer = new MeCabAnalyzer();
      for (const [text, expected] of [
        ['乗船体験の申込み書を返送する。', '乗船体験の申込書を返送する。'],
        ['年間登録申し込み書を受理する。', '年間登録申込書を受理する。'],
        ['機材の見積もり書を取得する。', '機材の見積書を取得する。'],
        ['研究室への立入り検査を予告する。', '研究室への立入検査を予告する。'],
        ['水路の立ち入り調査を実施する。', '水路の立入調査を実施する。'],
        ['特例として取扱う。', '特例として取り扱う。'],
        ['冷凍品を取扱わない。', '冷凍品を取り扱わない。'],
        ['標本を取扱います。', '標本を取り扱います。'],
        ['改築に伴なう制限を設ける。', '改築に伴う制限を設ける。'],
        ['出費を伴なった。', '出費を伴った。']
      ]) {
        const tokens = await analyzer.analyze(text);
        const diagnostics = rule.check(tokens, createContext(text, 'public-text-honkoku'));
        expect(diagnostics).toHaveLength(1);
        const { range, suggestions } = diagnostics[0];
        const replacement = suggestions?.[0].match(/「(.+)」/u)?.[1];
        expect(text.slice(0, range.start.character) + replacement + text.slice(range.end.character)).toBe(expected);
        expect(rule.check(tokens, createContext(text, 'public-text'))).toEqual([]);
      }
    });

    it('告示・通知でも名詞単独や支払いに行く動作には省略を強制しない', async () => {
      const analyzer = new MeCabAnalyzer();
      for (const text of [
        '研修の申込みと施設への立入りを許可する。',
        '帳票の取扱いは別途定める。',
        '保管庫に立ち入り検査を行う。',
        '前払金の支払いは翌日とする。',
        '代金を支払いに行く。支払を記録する。',
        '光熱費の支払を記録する。代金の支払いを受ける。',
        '支払の前に手付金を支払い、残金を支払います。'
      ]) {
        expect(rule.check(await analyzer.analyze(text), createContext(text, 'public-text-honkoku'))).toEqual([]);
      }
      const text = '給与の支払を毎月行い、賞与の支払いを年末に行う。';
      const tokens = await analyzer.analyze(text);
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toMatchObject([
        { severity: DiagnosticSeverity.Information, suggestions: ['「支払」に変更する'] }
      ]);
      expect(rule.check(tokens, createContext(text, 'public-text'))).toEqual([]);
    });

    it('告示・通知の提案は名詞トークン全体が対象の表記と一致するときだけ出す', () => {
      const text = '申し込み書・取り扱い';
      const tokens = [createToken('申し込み書', '名詞', 0)];
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it('表にない名詞や固有名詞に送り仮名を省いた表記を提案しない', () => {
      const text = '受け取り・引き換え';
      const name = createToken('引き換え', '名詞', text.indexOf('引き換え'));
      name.posDetail1 = '固有名詞';
      const tokens = [createToken('受け取り', '名詞', 0), name];
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it.each([
      { parts: ['打ち合わせ', '会'], firstPos: '名詞', shortened: '打合せ会' },
      { parts: ['申し合わせ', '事項'], firstPos: '名詞', shortened: '申合せ事項' },
      { parts: ['魚釣り', '用具'], firstPos: '名詞', shortened: '魚釣用具' },
      { parts: ['払い', '渡し', '済み'], firstPos: '動詞', shortened: '払渡済み' },
    ])('形態素が分割されても複合名詞全体に「$shortened」を提案する', ({ parts, firstPos, shortened }) => {
      const full = parts.join('');
      const text = `😀${full}`;
      const start = text.indexOf(full);
      let offset = start;
      const tokens = parts.map((surface, i) => {
        const token = createToken(surface, i === 0 ? firstPos : '名詞', offset);
        offset = token.end;
        return token;
      });
      const diagnostics = rule.check(tokens, createContext(text, 'public-text-honkoku'));
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        suggestions: [`「${shortened}」に変更する`],
        range: { start: { line: 0, character: start }, end: { line: 0, character: text.length } }
      });
    });

    it.each([
      { parts: ['売り払い'], particle: 'を', tail: '確認する。', shortened: '売払い' },
      { parts: ['買い', '受け'], particle: 'の', tail: '条件を確認する。', shortened: '買受け' },
      { parts: ['買い換え'], particle: 'が', tail: '必要です。', shortened: '買換え' },
      { parts: ['読み', '替え'], particle: 'を', tail: '認める。', shortened: '読替え' },
    ])('末尾を動詞と解析しても名詞用法に「$shortened」を提案する', ({ parts, particle, tail, shortened }) => {
      const full = parts.join('');
      const text = `😀${full}${particle}${tail}`;
      const start = text.indexOf(full);
      let offset = start;
      const tokens = parts.map(surface => {
        const token = createToken(surface, '動詞', offset);
        offset = token.end;
        return token;
      });
      tokens.push(createToken(particle, '助詞', offset));
      const diagnostics = rule.check(tokens, createContext(text, 'public-text-honkoku'));
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toMatchObject({
        suggestions: [`「${shortened}」に変更する`],
        range: { start: { line: 0, character: start }, end: { line: 0, character: offset } }
      });
    });

    it.each([
      { tail: 'ました。', surface: 'まし', pos: '助動詞', gap: 0 },
      { tail: 'に行く。', surface: 'に', pos: '助詞', gap: 0 },
      { tail: '、支払う。', surface: '、', pos: '記号', gap: 0 },
      { tail: '　を確認する。', surface: 'を', pos: '助詞', gap: 1 },
    ])('動詞に続く「$tail」を名詞用法の根拠にしない', ({ tail, surface, pos, gap }) => {
      const full = '引き換え';
      const text = full + tail;
      const tokens = [createToken(full, '動詞', 0, '引き換える'), createToken(surface, pos, full.length + gap)];
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it.each([
      { word: '譲り渡し', base: '譲り渡す', particle: 'は', following: '承認', expected: '譲渡し' },
      { word: '読み替え', base: '読み替える', particle: 'も', following: '対象', expected: '読替え' }
    ])('「$word$particle」を名詞の用法と認める', ({ word, base, particle, following, expected }) => {
      const text = `📄${word}${particle}${following}の後になる。`;
      const start = text.indexOf(word);
      const verb = createToken(word, '動詞', start, base);
      const topic = createToken(particle, '助詞', verb.end);
      const head = createToken(following, '名詞', topic.end);
      expect(rule.check([verb, topic, head], createContext(text, 'public-text-honkoku'))).toMatchObject([{
        range: { start: { line: 0, character: start }, end: { line: 0, character: verb.end } },
        suggestions: [`「${expected}」に変更する`]
      }]);
    });

    it.each(['は', 'も'])('動詞の連用形を取り立てる「%s」には省略形を提案しない', (particle) => {
      const prefix = '譲り渡し';
      const text = `${prefix}${particle}する。`;
      const verb = createToken(prefix, '動詞', 0, '譲り渡す');
      const topic = createToken(particle, '助詞', verb.end);
      const head = createToken('する', '動詞', topic.end);
      expect(rule.check([verb, topic, head], createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it('空白を挟む別々の語や動詞の連用形を複合名詞として扱わない', () => {
      const text = '魚釣り 用具。払い渡しました。';
      const tokens = [
        createToken('魚釣り', '名詞', 0),
        createToken('用具', '名詞', text.indexOf('用具')),
        createToken('払い', '動詞', text.indexOf('払い'), '払う'),
        createToken('渡し', '動詞', text.indexOf('渡し'), '渡す'),
        createToken('まし', '助動詞', text.indexOf('まし'), 'ます')
      ];
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it.each([
      '使用料を引き上げ又は据え置く。',
      '新しい価格を引き下げ若しくは変更する。',
    ])('並列先に動詞が続く場合に用言の表記を保つ %s', async text => {
      const tokens = await new MeCabAnalyzer().analyze(text);
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku'))).toEqual([]);
    });

    it('並列された名詞には本則の省略形を提案する', async () => {
      const text = '予算の引き上げ又は引き下げを決める。';
      const tokens = await new MeCabAnalyzer().analyze(text);
      expect(rule.check(tokens, createContext(text, 'public-text-honkoku')).map(d => d.suggestions))
        .toEqual([['「引上げ」に変更する'], ['「引下げ」に変更する']]);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty text', () => {
      const context = createContext('');
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });

    it('should handle text without okurigana issues', () => {
      const text = '今日は良い天気です';
      const context = createContext(text);
      const diagnostics = rule.check([], context);
      expect(diagnostics.length).toBe(0);
    });
  });
});
