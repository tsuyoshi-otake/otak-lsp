/**
 * Okurigana Variant Rule
 * 送り仮名揺れチェッカー
 * Feature: remaining-grammar-rules
 * Task: 14. 送り仮名揺れチェッカーの実装
 * 要件: 12.1, 12.2, 12.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';

// 汎用の表記統一でも候補を示してきた名詞。
const GENERIC_NOUN_FORMS = [
  ['申し込み', '申込み'],
  ['取り扱い', '取扱い'],
  ['売り上げ', '売上げ'],
  ['贈り物', '贈物'],
  ['買い物', '買物'],
  ['届け出', '届出'],
] as const;

// 「公用文作成の考え方」Ⅰ-2 イに掲載された186の複合名詞。
// https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/93651301_01.pdf#page=25
const HONKOKU_NOUN_FORMS = new Map<string, string>([
  ...GENERIC_NOUN_FORMS,
  ['明け渡し', '明渡し'],
  ['預かり金', '預り金'],
  ['言い渡し', '言渡し'],
  ['入れ替え', '入替え'],
  ['植え付け', '植付け'],
  ['魚釣り用具', '魚釣用具'],
  ['受け入れ', '受入れ'],
  ['受け皿', '受皿'],
  ['受け持ち', '受持ち'],
  ['受け渡し', '受渡し'],
  ['渦巻き', '渦巻'],
  ['打ち合わせ', '打合せ'],
  ['打ち合わせ会', '打合せ会'],
  ['打ち切り', '打切り'],
  ['内払い', '内払'],
  ['移し替え', '移替え'],
  ['埋め立て', '埋立て'],
  ['売り惜しみ', '売惜しみ'],
  ['売り出し', '売出し'],
  ['売り場', '売場'],
  ['売り払い', '売払い'],
  ['売り渡し', '売渡し'],
  ['売れ行き', '売行き'],
  ['縁組み', '縁組'],
  ['追い越し', '追越し'],
  ['置き場', '置場'],
  ['帯留め', '帯留'],
  ['折り詰め', '折詰'],
  ['買い上げ', '買上げ'],
  ['買い入れ', '買入れ'],
  ['買い受け', '買受け'],
  ['買い換え', '買換え'],
  ['買い占め', '買占め'],
  ['買い取り', '買取り'],
  ['買い戻し', '買戻し'],
  ['書き換え', '書換え'],
  ['格付け', '格付'],
  ['掛け金', '掛金'],
  ['貸し切り', '貸切り'],
  ['貸し金', '貸金'],
  ['貸し越し', '貸越し'],
  ['貸し倒れ', '貸倒れ'],
  ['貸し出し', '貸出し'],
  ['貸し付け', '貸付け'],
  ['借り入れ', '借入れ'],
  ['借り受け', '借受け'],
  ['借り換え', '借換え'],
  ['刈り取り', '刈取り'],
  ['缶切り', '缶切'],
  ['期限付き', '期限付'],
  ['切り上げ', '切上げ'],
  ['切り替え', '切替え'],
  ['切り下げ', '切下げ'],
  ['切り捨て', '切捨て'],
  ['切り土', '切土'],
  ['切り取り', '切取り'],
  ['切り離し', '切離し'],
  ['靴下留め', '靴下留'],
  ['組み合わせ', '組合せ'],
  ['組み入れ', '組入れ'],
  ['組み替え', '組替え'],
  ['組み立て', '組立て'],
  ['くみ取り便所', 'くみ取便所'],
  ['繰り上げ', '繰上げ'],
  ['繰り入れ', '繰入れ'],
  ['繰り替え', '繰替え'],
  ['繰り越し', '繰越し'],
  ['繰り下げ', '繰下げ'],
  ['繰り延べ', '繰延べ'],
  ['繰り戻し', '繰戻し'],
  ['差し押さえ', '差押え'],
  ['差し止め', '差止め'],
  ['差し引き', '差引き'],
  ['差し戻し', '差戻し'],
  ['砂糖漬け', '砂糖漬'],
  ['下請け', '下請'],
  ['締め切り', '締切り'],
  ['条件付き', '条件付'],
  ['仕分け', '仕分'],
  ['据え置き', '据置き'],
  ['据え付け', '据付け'],
  ['捨て場', '捨場'],
  ['座り込み', '座込み'],
  ['栓抜き', '栓抜'],
  ['備え置き', '備置き'],
  ['備え付け', '備付け'],
  ['染め物', '染物'],
  ['田植え', '田植'],
  ['立ち会い', '立会い'],
  ['立ち入り', '立入り'],
  ['立て替え', '立替え'],
  ['立て札', '立札'],
  ['月掛け', '月掛'],
  ['付き添い', '付添い'],
  ['月払い', '月払'],
  ['積み卸し', '積卸し'],
  ['積み替え', '積替え'],
  ['積み込み', '積込み'],
  ['積み出し', '積出し'],
  ['積み立て', '積立て'],
  ['積み付け', '積付け'],
  ['釣り合い', '釣合い'],
  ['釣り鐘', '釣鐘'],
  ['釣り銭', '釣銭'],
  ['釣り針', '釣針'],
  ['手続き', '手続'],
  ['問い合わせ', '問合せ'],
  ['取り上げ', '取上げ'],
  ['取り卸し', '取卸し'],
  ['取り替え', '取替え'],
  ['取り決め', '取決め'],
  ['取り崩し', '取崩し'],
  ['取り消し', '取消し'],
  ['取り壊し', '取壊し'],
  ['取り下げ', '取下げ'],
  ['取り締まり', '取締り'],
  ['取り調べ', '取調べ'],
  ['取り立て', '取立て'],
  ['取り次ぎ', '取次ぎ'],
  ['取り付け', '取付け'],
  ['取り戻し', '取戻し'],
  ['投げ売り', '投売り'],
  ['抜き取り', '抜取り'],
  ['飲み物', '飲物'],
  ['乗り換え', '乗換え'],
  ['乗り組み', '乗組み'],
  ['話し合い', '話合い'],
  ['払い込み', '払込み'],
  ['払い下げ', '払下げ'],
  ['払い出し', '払出し'],
  ['払い戻し', '払戻し'],
  ['払い渡し', '払渡し'],
  ['払い渡し済み', '払渡済み'],
  ['貼り付け', '貼付け'],
  ['引き上げ', '引上げ'],
  ['引き揚げ', '引揚げ'],
  ['引き受け', '引受け'],
  ['引き起こし', '引起し'],
  ['引き換え', '引換え'],
  ['引き込み', '引込み'],
  ['引き下げ', '引下げ'],
  ['引き締め', '引締め'],
  ['引き継ぎ', '引継ぎ'],
  ['引き取り', '引取り'],
  ['引き渡し', '引渡し'],
  ['日雇い', '日雇'],
  ['歩留まり', '歩留り'],
  ['船着き場', '船着場'],
  ['不払い', '不払'],
  ['賦払い', '賦払'],
  ['振り出し', '振出し'],
  ['前払い', '前払'],
  ['巻き付け', '巻付け'],
  ['巻き取り', '巻取り'],
  ['見合わせ', '見合せ'],
  ['見積もり', '見積り'],
  ['見習い', '見習'],
  ['未払い', '未払'],
  ['申し合わせ', '申合せ'],
  ['申し合わせ事項', '申合せ事項'],
  ['申し入れ', '申入れ'],
  ['申し立て', '申立て'],
  ['申し出', '申出'],
  ['持ち家', '持家'],
  ['持ち込み', '持込み'],
  ['持ち分', '持分'],
  ['元請け', '元請'],
  ['戻し入れ', '戻入れ'],
  ['催し物', '催物'],
  ['盛り土', '盛土'],
  ['焼き付け', '焼付け'],
  ['雇い入れ', '雇入れ'],
  ['雇い主', '雇主'],
  ['譲り受け', '譲受け'],
  ['譲り渡し', '譲渡し'],
  ['呼び出し', '呼出し'],
  ['読み替え', '読替え'],
  ['割り当て', '割当て'],
  ['割り増し', '割増し'],
  ['割り戻し', '割戻し'],
]);
// 単独の「申込み」「立入り」等と、書式名・検査名で慣用のある省略形を分ける。
// 「公用文作成の考え方」Ⅰ-2 ウに従い、任意の後続名詞に省略を広げない。
const NOTICE_COMPOUNDS = new Map<string, string>([
  ['申し込み書', '申込書'], ['申込み書', '申込書'],
  ['見積もり書', '見積書'], ['見積り書', '見積書'],
  ['立ち入り検査', '立入検査'], ['立入り検査', '立入検査'],
  ['立ち入り調査', '立入調査'], ['立入り調査', '立入調査'],
]);
const HONKOKU_NOUN_PREFIXES = new Set<string>();
for (const spelling of [...HONKOKU_NOUN_FORMS.keys(), ...NOTICE_COMPOUNDS.keys()]) {
  for (let length = 1; length < spelling.length; length++) {
    HONKOKU_NOUN_PREFIXES.add(spelling.slice(0, length));
  }
}

type OkuriganaVariant = { variant: string; standard: string; index: number };

// 「に」は「引き換えに行く」のように動詞の連用形にも続く。
const NOMINAL_PARTICLES = new Set(['を', 'の', 'が']);
const TOPIC_PARTICLES = new Set(['は', 'も']);

function hasNominalParticle(tokens: readonly Token[], position: number, end: number): boolean {
  const particle = tokens[position + 1];
  if (particle?.start !== end || particle.pos !== '助詞') return false;
  if (NOMINAL_PARTICLES.has(particle.surface)) return true;
  if (!TOPIC_PARTICLES.has(particle.surface)) return false;

  // 「譲り渡しは承認後に行う」は名詞。「譲り渡しはする」は動詞の連用形。
  const next = tokens[position + 2];
  const head = next?.surface === '、' ? tokens[position + 3] : next;
  return !!head && head.pos !== '記号' && head.pos !== '助動詞' &&
    !(head.pos === '動詞' && (head.baseForm === 'する' || head.baseForm === 'できる'));
}

// 「費用を引き上げ又は据え置く」の前半は名詞と解析される場合がある。
// 並列先が述語のときだけ連用形とし、「引き上げ又は引き下げを」などの名詞列を残す。
function precedesCoordinatedVerb(tokens: readonly Token[], position: number): boolean {
  let index = position + 1;
  const adjacent = () => tokens[index]?.start === tokens[index - 1].end;
  if (adjacent() && /^[、，]$/u.test(tokens[index].surface)) index++;
  if (!adjacent() || !/^(?:又は|若しくは|及び|並びに|または|もしくは|および|ならびに)$/u.test(tokens[index].surface)) return false;
  index++;
  if (!adjacent()) return false;
  if (tokens[index].posDetail1 === 'サ変接続' && tokens[index + 1]?.baseForm === 'する') index++;
  const head = tokens[index];
  return adjacent() && head.pos === '動詞' && !hasNominalParticle(tokens, index, head.end);
}

// 「お＋連用形＋ください」などでは、辞書が連用形を名詞と解析する場合がある。
// 「お問い合わせ先」「お問い合わせを」や、物を求める「お飲み物ください」と区別する。
function isHonorificAction(tokens: readonly Token[], start: number, last: number, spelling: string): boolean {
  const prefix = tokens[start - 1];
  const next = tokens[last + 1];
  if (prefix?.end !== tokens[start].start || prefix.pos !== '接頭詞' || !/^[お御]$/u.test(prefix.surface) ||
      next?.start !== tokens[last].end || !/[いきぎしじちにびみりえけげせぜてでねべめれ出]$/u.test(spelling)) return false;
  if (next.isVerb()) {
    return /^(?:くださる|下さる|いただく|いただける|頂く|頂ける|願う|なさる|いたす|致す|する)$/u.test(next.baseForm);
  }
  const verb = tokens[last + 2];
  return next.isParticle() && next.surface === 'に' && verb?.start === next.end &&
    verb.isVerb() && verb.baseForm === 'なる';
}

function detectHonkokuNouns(text: string, tokens: readonly Token[], includeCompounds = false): OkuriganaVariant[] {
  const results: OkuriganaVariant[] = [];
  for (let start = 0; start < tokens.length; start++) {
    const index = tokens[start].start;
    const prev = tokens[start - 1];
    // 「保管庫に立ち入り検査を行う」では、場所から続く「立ち入り」が動詞の可能性もある。
    if (prev?.end === index && /^(?:に|へ)$/u.test(prev.surface) && /^立ち?入り/u.test(tokens[start].surface)) continue;
    let end = index;
    let spelling = '';
    let match: OkuriganaVariant | undefined;
    let matchEnd = start;
    // 「払い／渡し／済み」のように、原典の語が複数トークンに分かれることがある。
    for (let position = start; position < tokens.length; position++) {
      const token = tokens[position];
      if (token.start !== end || token.posDetail1 === '固有名詞' ||
          (token.pos !== '名詞' && token.pos !== '動詞')) break;
      spelling += token.surface;
      end = token.end;
      // 接尾の「書」等が独立した形態素のときだけ、前の名詞を含む最長の候補を選ぶ。
      const standard = HONKOKU_NOUN_FORMS.get(spelling) ??
        (includeCompounds && start < position && token.pos === '名詞' ? NOTICE_COMPOUNDS.get(spelling) : undefined);
      if (standard) {
        // 表の語を辞書が動詞と解析しても、直後の助詞から名詞用法を判定する。
        if ((token.pos === '名詞' && !precedesCoordinatedVerb(tokens, position) &&
             !isHonorificAction(tokens, start, position, spelling)) ||
            hasNominalParticle(tokens, position, end)) {
          match = { variant: spelling, standard, index };
          matchEnd = position;
        }
      }
      // 一覧で見込みのある表記だけを追い、重なる場合は最長の項目を採用する。
      if (!HONKOKU_NOUN_PREFIXES.has(spelling)) break;
    }
    if (match && text.startsWith(match.variant, index)) {
      results.push(match);
      start = matchEnd;
    }
  }
  return results;
}

// 「取扱い」の名詞と、送り仮名を省かない動詞「取り扱います」を区別し、活用形はそのまま残す。
function detectNoticeVerbs(text: string, tokens: readonly Token[]): OkuriganaVariant[] {
  const results: OkuriganaVariant[] = [];
  for (const [index, token] of tokens.entries()) {
    if (token.pos === '動詞' && token.baseForm === '取扱う' && token.surface.startsWith('取扱') &&
        text.startsWith(token.surface, token.start)) {
      results.push({ variant: token.surface, standard: token.surface.replace('取扱', '取り扱'), index: token.start });
    }
    // 「伴なう」は「伴／なう」と誤分割される。人名などを避け、直前の格も確かめる。
    if (token.surface !== '伴' || tokens[index - 1]?.end !== token.start ||
        !/^(?:に|を)$/u.test(tokens[index - 1].surface)) continue;
    const variant = text.slice(token.start, token.start + 3);
    if (/^伴な[うわいえおっ]$/u.test(variant)) {
      results.push({ variant, standard: variant.replace('伴な', '伴'), index: token.start });
    }
  }
  return results;
}

// 「支払い」は省略対象の186語には含まれない。同じ文に名詞の「支払」もある場合だけ統一候補を出す。
function mixedPaymentNouns(text: string, tokens: readonly Token[]): OkuriganaVariant[] {
  if (!text.includes('支払い')) return [];
  const results: OkuriganaVariant[] = [];
  let short = false;
  let pending: OkuriganaVariant[] = [];
  for (const [index, token] of tokens.entries()) {
    if (/[。！？\r\n]/u.test(text.slice(tokens[index - 1]?.end ?? 0, token.end))) {
      short = false;
      pending = [];
    }
    if (token.pos !== '名詞' || token.posDetail1 === '固有名詞' || !/^支払い?$/u.test(token.surface) ||
        !hasNominalParticle(tokens, index, token.end) || tokens[index - 1]?.surface === 'を') continue;
    if (token.surface === '支払') {
      short = true;
      for (const item of pending) results.push(item);
      pending = [];
    } else {
      (short ? results : pending).push({ variant: token.surface, standard: '支払', index: token.start });
    }
  }
  return results;
}

/** モードに共通する送り仮名の表記と推奨形。 */
const COMMON_VARIANTS = new Map<string, string>([
  // 動詞系
  ['表わす', '表す'],
  ['表わし', '表し'],
  ['表わせ', '表せ'],
  ['表わそ', '表そ'],
  ['現わす', '現す'],
  ['現わし', '現し'],
  ['現わせ', '現せ'],
  ['現わそ', '現そ'],
  ['行なう', '行う'],
  ['行ない', '行い'],
  ['行なえ', '行え'],
  ['行なお', '行お'],
  ['行なわ', '行わ'],
  ['行なっ', '行っ'],
  ['おこなう', '行う'],
  ['おこない', '行い'],
  ['おこなえ', '行え'],
  ['おこなっ', '行っ'],
  ['著わす', '著す'],
  ['著わし', '著し'],
  ['断わる', '断る'],
  ['断わり', '断り'],
  ['断わっ', '断っ'],
  ['当る', '当たる'],
  ['当り', '当たり'],
  ['当れ', '当たれ'],
  ['落す', '落とす'],
  ['落し', '落とし'],
  ['果す', '果たす'],
  ['果し', '果たし'],
  ['起る', '起こる'],
  ['起り', '起こり'],
  ['終る', '終わる'],
  ['終り', '終わり'],
  ['終れ', '終われ'],
  ['変る', '変わる'],
  ['変り', '変わり'],
  ['変れ', '変われ'],
  ['代る', '代わる'],
  ['代り', '代わり'],
  ['生れる', '生まれる'],
  ['生れ', '生まれ'],
  ['答る', '答える'],
  ['捕える', '捕らえる'],
  ['捕え', '捕らえ'],

  // 補助動詞系（漢字表記は本来「ひらがな」推奨）
  ['戴く', 'いただく'],
  ['戴き', 'いただき'],
  ['戴け', 'いただけ'],
  ['戴い', 'いただい'],
  ['頂く', 'いただく'],
  ['頂き', 'いただき'],
  ['頂け', 'いただけ'],
  ['頂い', 'いただい'],
  ['下さい', 'ください'],
  ['下さる', 'くださる'],
  ['下され', 'くだされ'],
  ['下さっ', 'くださっ'],
  ['致す', 'いたす'],
  ['致し', 'いたし'],
  ['致せ', 'いたせ'],
  ['致そ', 'いたそ'],

  // 形容詞系
  ['著るしい', '著しい'],
  ['著るしく', '著しく'],
  ['危い', '危ない'],
  ['危く', '危なく'],
  ['少い', '少ない'],
  ['少く', '少なく'],

  // 名詞系（送り仮名の揺れ）
  ['受付け', '受け付け'],
  ['引越し', '引っ越し'],
  ['読物', '読み物'],
  ['届出る', '届け出る'],
]);

const GENERIC_VARIANTS = new Map<string, string>([
  ...COMMON_VARIANTS,
  ...GENERIC_NOUN_FORMS.map(([full, shortened]) => [shortened, full] as const),
]);

// 文化庁「送り仮名の付け方」の許容形、または公用文で認められる省略形。
// https://www.bunka.go.jp/tokei_hakusho_shuppan/hakusho_nenjihokokusho/archive/pdf/r1402577_01.pdf
// https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/okurikana/honbun06.html
// https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/sanko/koyobun/pdf/kunrei.pdf
const ACCEPTED_FORMS = new Set([
  '表わす', '表わし', '表わせ', '表わそ',
  '現わす', '現わし', '現わせ', '現わそ',
  '行なう', '行ない', '行なえ', '行なお', '行なわ', '行なっ',
  ...GENERIC_NOUN_FORMS.map(([, shortened]) => shortened),
]);

/**
 * 送り仮名揺れチェッカー
 */
export class OkuriganaVariantRule implements AdvancedGrammarRule {
  name = 'okurigana-variant';
  description = '送り仮名の揺れを検出し、標準形を提案します';

  /**
   * 標準形を取得
   */
  getStandardForm(variant: string): string | null {
    return GENERIC_VARIANTS.get(variant) ?? null;
  }

  /**
   * テキスト内の送り仮名の揺れを検出
   */
  detectVariants(
    text: string,
    patterns: ReadonlyMap<string, string> = GENERIC_VARIANTS
  ): OkuriganaVariant[] {
    const results: OkuriganaVariant[] = [];

    for (const [variant, standard] of patterns) {
      let index = text.indexOf(variant);
      while (index !== -1) {
        results.push({ variant, standard, index });
        index = text.indexOf(variant, index + 1);
      }
    }

    // インデックス順にソート
    results.sort((a, b) => a.index - b.index);

    // 開始位置順で採用範囲は重ならないため、最後の候補だけを比較する。
    const filtered: OkuriganaVariant[] = [];
    for (const item of results) {
      const last = filtered[filtered.length - 1];
      if (!last || item.index >= last.index + last.variant.length) {
        filtered.push(item);
      } else if (item.variant.length > last.variant.length) {
        filtered[filtered.length - 1] = item;
      }
    }

    return filtered;
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const mode = context.config.proofreadingOkuriganaMode;
    const honkoku = mode === 'public-text-honkoku';
    const patterns = honkoku || mode === 'public-text' ? COMMON_VARIANTS : GENERIC_VARIANTS;
    const variants = this.detectVariants(context.documentText, patterns);
    const tokensByStart = new Map(tokens.map(token => [token.start, token]));

    // 解説・広報は両形を許容する。同じ一文の近くで同じ名詞の表記が揺れる場合だけ参考情報を出す。
    const mixed = new Map<number, OkuriganaVariant>();
    if (mode === 'public-text') {
      const text = context.documentText;
      const ends = new Set(tokens.filter(t => t.pos === '名詞').map(t => t.end));
      for (const { variant: full, standard: short, index: anchor } of detectHonkokuNouns(text, tokens)) {
        const start = Math.max(0, anchor - 80);
        const window = text.slice(start, anchor + 80);
        for (let i = window.indexOf(short); i >= 0; i = window.indexOf(short, i + short.length)) {
          const index = start + i;
          const token = tokensByStart.get(index);
          if (token?.pos !== '名詞' || token.posDetail1 === '固有名詞' || !ends.has(index + short.length)) continue;
          const gap = index < anchor ? text.slice(index + short.length, anchor) : text.slice(anchor + full.length, index);
          if (!gap || /[。！？\r\n]/u.test(gap) || /^[・、／\s]+$/u.test(gap)) continue;
          if ((mixed.get(index)?.variant.length ?? 0) < short.length) {
            mixed.set(index, { index, variant: short, standard: full });
          }
        }
      }
      for (const item of mixed.values()) variants.push(item);
    }
    if (honkoku) {
      for (const variant of detectHonkokuNouns(context.documentText, tokens, true)) {
        variants.push(variant);
      }
      for (const variant of detectNoticeVerbs(context.documentText, tokens)) {
        variants.push(variant);
      }
      for (const variant of mixedPaymentNouns(context.documentText, tokens)) {
        mixed.set(variant.index, variant);
        variants.push(variant);
      }
      variants.sort((a, b) => a.index - b.index);
    }

    for (const item of variants) {
      const token = tokensByStart.get(item.index);
      // 「一致し」の一部を補助動詞「致し」として置換しない。
      if (item.variant.startsWith('致') && tokens.length > 0 &&
          token?.baseForm !== '致す') continue;
      // 「一段落／し」「脱落／する」で語境界をまたぐ。複合動詞の「見落した」は残す。
      if (/^落[すし]$/u.test(item.variant) && tokensByStart.get(item.index + 1)?.baseForm === 'する') continue;
      const isHonkokuNoun = honkoku && HONKOKU_NOUN_FORMS.has(item.variant);
      const isAcceptedForm = mixed.get(item.index) === item ||
        (ACCEPTED_FORMS.has(item.variant) && !(honkoku && token?.baseForm === '取扱う')) ||
        (honkoku && NOTICE_COMPOUNDS.has(item.variant));
      const message = isHonkokuNoun
        ? `告示・通知などの名詞表記では「${item.standard}」を用います。`
        : isAcceptedForm
          ? `「${item.variant}」は許容される表記です。文書の表記方針に応じて「${item.standard}」への統一を検討できます。`
          : `送り仮名「${item.variant}」は「${item.standard}」が標準的な表記です。`;
      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: item.index },
          end: { line: 0, character: item.index + item.variant.length }
        },
        message,
        code: 'okurigana-variant',
        ruleName: this.name,
        severity: isHonkokuNoun || isAcceptedForm ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning,
        suggestions: [`「${item.standard}」に変更する`]
      }));
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableOkuriganaVariant;
  }
}
