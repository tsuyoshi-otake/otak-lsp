/**
 * Grammar Checker
 * 日本語文法エラーを検出する
 * Feature: japanese-grammar-analyzer
 * 要件: 3.1, 3.2, 3.3, 3.4, 3.5
 */

import { Token, Diagnostic, Range, GrammarError, GrammarErrorType } from '../../../shared/src/types';
import { computeLineStarts, offsetToLineAndCharacter } from '../utils/lineStarts';
import { isNotEmpty } from '../utils/arrayUtils';
import { areAdjacent, checkContextualParticle, ParticleTokenContext } from './contextualParticleRule';
import { isTransitiveIreru } from './caseParticleFrames';

/**
 * 文法ルールインターフェース
 */
interface GrammarRule {
  name: string;
  check(current: Token, next: Token, context: TokenPairContext): GrammarError | null;
}

interface TokenPairContext extends ParticleTokenContext {
  previous?: Token;
  following?: Token;
}

/**
 * 「を」との組み合わせを確認する自動詞。起点を取る「家を出る」などは対象外。
 */
const INTRANSITIVE_VERBS = new Set([
  '行く', '来る', '帰る', '走る', '歩く', '泳ぐ', '飛ぶ', '落ちる',
  'いる', 'ある', 'なる', 'できる', '起きる', '寝る', '座る', '立つ',
  '住む', '通う', '届く', '入る', '着く', '戻る'
]);

// 移動の経路・起点を表す「を」は目的語を取らない動詞でも使える。
// 「路地裏」のように複数の形態素に分かれる経路名は、連続する名詞句の末尾で判定する。
const PATH_NAMES = /(?:路地裏?|小径|小みち|石畳|路肩|坂|並木道|高架下|アーケード|遊歩道|歩道橋|山すそ|山裾|土手|堤防|トンネル|横断歩道|参道|遊歩廊|砂地|砂利道|草地|湿地|雪原|河岸|砂浜|湖畔|峠|尾根|海岸|河畔|水辺|川辺|稜線|渓谷|日陰|木陰|日なた|日向|浜辺|海辺|湖岸|河原|山腹|山麓|坂道|小道|街角|商店街|砂丘)$/u;
const PATH_VERBS = new Set(['行く', '帰る', '通う', '歩く', '走る']);
const LAND_ROUTES = /(?:道|通り|路|公園|広場|街|町|中|沿い|周り|辺り|周辺|前|横|廊下|階段|橋|線|国境|県境|境界|区間|周|山|森|浜|庭|庭園|敷地|[市区町村県都府道域園場構境館校]内|市街地|住宅街|郊外|河川敷|野原|草原|砂漠|コース|ルート|トラック|マラソン|距離|キロ|メートル|歩|ここ|そこ|あそこ)$/u;
const MOTION_ROUTES = new Map<string, RegExp>([
  ['入る', /(?:玄関|門|改札|入口|入り口|出入口|通用口|勝手口|裏口|正面口|扉|ドア|ゲート)$/u],
  ['立つ', /(?:席|座|場所|場)$/],
  ['行く', /(?:道|通り|街道|路|コース|ルート)$/],
  ['通う', /(?:道|通り|街道|路|橋|区間|沿い|ルート)$/],
  ['帰る', /(?:道|通り|街道|路|ルート)$/],
  ['歩く', LAND_ROUTES],
  ['走る', LAND_ROUTES],
  ['飛ぶ', /(?:空|空中|上|上空|中|間|距離|キロ|メートル)$/],
  ['泳ぐ', /(?:海|川|沖|湖|水中|中|海峡|湾|入江|入り江|池|沼|水路|運河|水槽|浅瀬|深み|水域|水面|海域|河口|本流|支流|潟|コース|距離|キロ|メートル)$/]
]);

const MOTION_DESTINATION = /(?:駅|空港|港|会場|目的地|終点|ホテル|病院|学校|美術館|博物館|図書館|映画館|劇場|動物園|保育園|幼稚園|研究室|会議室)$/u;
const MEETING_PLACE = /(?:店|カフェ|レストラン|広場|公園|入口|改札|改札口|待合室|ロビー|交差点|バス停|停留所|駅前|玄関|ここ|そこ|あそこ)$/u;
const MEETING_STEM = /^(?:待ち?合わ?せ|待ちあわせ|まちあわせ)$/u;
const TRANSFER_VERBS = new Set([
  '渡す', '手渡す', '届ける', '送る', '配る', '貸す', '返す', '譲る', '贈る', '預ける', '託す', '与える'
]);
const TRANSFER_ITEM = /(?:鍵|荷物|小包|郵便物|手紙|封筒|資料|書類|報告書|原稿|伝票|領収書|整理券|商品|品物)$/u;
const NOTIFICATION_CONTENT = /(?:予定|日程|日時|時刻|期限|締め切り|締切|結果|決定事項|変更点|変更内容)$/u;
const NOTIFICATION_VERBS = new Set(['知らせる', '報せる']);
const NOTIFICATION_SAHEN = new Set(['通知', '告知']);
const PASSIVE_OR_CAUSATIVE = new Set(['れる', 'られる', 'せる', 'させる']);

/**
 * 有効な助詞の組み合わせ（係助詞との組み合わせ）
 */
const VALID_PARTICLE_COMBINATIONS = new Set([
  'には', 'では', 'とは', 'からは', 'まで', 'への', 'からの', 'との'
]);

/**
 * 問題のある助詞の組み合わせ（格助詞同士）
 */
const PROBLEMATIC_PARTICLE_COMBINATIONS = new Set([
  'がを', 'をが', 'がに', 'にが', 'がで', 'でが', 'をに', 'にを', 'をで', 'でを'
]);

/**
 * 文法チェッカー
 */
export class GrammarChecker {
  private rules: GrammarRule[];
  private lineStarts: number[] = [0];

  constructor() {
    this.rules = [
      new DoubleParticleRule(this),
      new ParticleSequenceRule(this),
      new VerbParticleMismatchRule(this),
      new RedundantCopulaRule(this)
    ];
  }

  /**
   * オフセットから行と文字位置を取得
   */
  getLineAndChar(offset: number): { line: number; character: number } {
    return offsetToLineAndCharacter(this.lineStarts, offset);
  }

  /**
   * トークンリストをチェックして文法エラーを検出
   *
   * @param tokens トークンリスト
   * @param text 対象テキスト（位置変換のために使用）
   * @param precomputedLineStarts 既に算出済みの lineStarts。指定時は再計算しない
   * @param formattingGaps 画面上で隣接する語の間にある書式の開始・終了位置
   */
  check(
    tokens: Token[], text?: string, precomputedLineStarts?: number[], formattingGaps?: ReadonlyMap<number, number>
  ): Diagnostic[] {
    if (!isNotEmpty(tokens)) {
      return [];
    }

    // 行開始位置を取得（上位で算出済みなら使い回し、なければ計算）
    if (precomputedLineStarts) {
      this.lineStarts = precomputedLineStarts;
    } else if (text) {
      this.lineStarts = computeLineStarts(text);
    }

    const diagnostics: Diagnostic[] = [];

    // 基本ルールの全てに、実際に隣接する語だけを渡す。空白やコードは境界になる。
    const context: TokenPairContext = { tokens, index: 0, formattingGaps };
    for (let i = 0; i + 1 < tokens.length; i++) {
      const current = tokens[i];
      const next = tokens[i + 1];
      if (!areAdjacent(current, next, formattingGaps)) {
        context.previous = undefined;
        continue;
      }
      context.index = i;
      context.following = tokens[i + 2];
      const particle = checkContextualParticle(context);
      if (particle) {
        diagnostics.push({
          code: particle.code,
          range: { start: this.getLineAndChar(particle.start), end: this.getLineAndChar(particle.end) },
          source: 'otak-lsp',
          message: particle.message,
          severity: particle.severity,
          suggestions: [particle.suggestion],
        });
      }
      for (const rule of this.rules) {
        if (particle?.code === rule.name) {
          continue;
        }
        const error = rule.check(current, next, context);
        if (error) {
          diagnostics.push(error.toDiagnostic());
        }
      }
      context.previous = current;
    }

    return diagnostics;
  }
}

/**
 * トークン範囲からLSP Rangeを作成するヘルパー
 */
function createTokenRange(checker: GrammarChecker, start: Token, end: Token): Range {
  // 強調記号やリンク先が診断範囲に入らないよう、書式越しなら後の語だけを指す。
  const startPos = checker.getLineAndChar(start.end === end.start ? start.start : end.start);
  const endPos = checker.getLineAndChar(end.end);
  return { start: startPos, end: endPos };
}

/**
 * 二重助詞検出ルール
 * 同じ助詞が連続して出現する場合を検出
 */
class DoubleParticleRule implements GrammarRule {
  name = 'double-particle';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(current: Token, next: Token, { previous, tokens, index }: TokenPairContext): GrammarError | null {
    // 両方が助詞で、同じ表層形の場合
    if (current.isParticle() && next.isParticle() && current.surface === next.surface) {
      // 仮名の名詞が「お／とう／と」のように分割されると、語尾が副詞化の助詞になる。
      // 名詞接続の接頭詞から連続するときだけ、直後の格助詞と区別する。
      const prefix = tokens[index - 2];
      if (current.posDetail1 === '副詞化' && next.posDetail1 === '格助詞' &&
          previous?.posDetail1 === '助詞類接続' && prefix?.pos === '接頭詞' &&
          prefix.posDetail1 === '名詞接続' && prefix.end === previous.start &&
          previous.end === current.start && current.end === next.start) return null;
      const range = createTokenRange(this.checker, current, next);
      return new GrammarError({
        type: 'double-particle',
        tokens: [current, next],
        range,
        message: `二重助詞「${current.surface}${next.surface}」が検出されました。「${current.surface}」を1つにしてください。`,
        suggestion: `「${current.surface}」を1つにする`
      });
    }

    return null;
  }
}

/**
 * 助詞連続検出ルール
 * 不適切な助詞の連続を検出
 */
class ParticleSequenceRule implements GrammarRule {
  name = 'particle-sequence';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(current: Token, next: Token, { previous, following }: TokenPairContext): GrammarError | null {

    // 「から」の後で開始・再開を述べるときは、起点に「を」を重ねない。
    // 「ここからを範囲とする」のように、起点表現を目的語として扱う文は許容する。
    if (previous?.surface === 'から' && previous.isParticle() && previous.posDetail1 === '格助詞' &&
        current.surface === 'を' && current.isParticle() && this.isStartingAction(next, following)) {
      return new GrammarError({
        type: 'particle-sequence',
        tokens: [previous, current],
        range: createTokenRange(this.checker, current, current),
        message: '動作の開始時点・起点を表す「から」の後では「を」を削除してください。',
        suggestion: '「を」を削除する'
      });
    }

    // パターン1: 両方が助詞の場合
    if (current.isParticle() && next.isParticle()) {
      return this.checkParticleSequence(current, next);
    }

    // パターン2: 副詞の末尾が助詞で、次が助詞の場合
    // 例: 「本に」(副詞) + 「を」(助詞) → 「にを」の連続
    if (current.isAdverb() && next.isParticle()) {
      return this.checkAdverbParticleSequence(current, next);
    }

    return null;
  }

  private isStartingAction(verb: Token, following?: Token): boolean {
    if (verb.isVerb() && verb.baseForm === '始める') {
      // 「始める位置」の連体修飾と、「始めとする」「始めにする」の名詞用法は除く。
      if (verb.end === following?.start &&
          (following.pos === '名詞' ||
           (verb.surface === '始め' && (following.surface === 'と' || following.surface === 'に')))) {
        return false;
      }
      return true;
    }
    return verb.pos === '名詞' && (verb.surface === '開始' || verb.surface === '再開') &&
      verb.end === following?.start && following.isVerb() && following.baseForm === 'する';
  }

  /**
   * 助詞同士の連続をチェック
   */
  private checkParticleSequence(current: Token, next: Token): GrammarError | null {
    // 同じ助詞の連続は DoubleParticleRule で処理
    if (current.surface === next.surface) {
      return null;
    }

    const combination = current.surface + next.surface;

    // 有効な組み合わせは許可
    if (VALID_PARTICLE_COMBINATIONS.has(combination)) {
      return null;
    }

    // 問題のある組み合わせを検出
    if (PROBLEMATIC_PARTICLE_COMBINATIONS.has(combination)) {
      const range = createTokenRange(this.checker, current, next);
      return new GrammarError({
        type: 'particle-sequence',
        tokens: [current, next],
        range,
        message: `不適切な助詞連続「${combination}」が検出されました。文の構造を見直してください。`,
        suggestion: `助詞の使い方を見直す`
      });
    }

    return null;
  }

  /**
   * 副詞の末尾助詞と次の助詞の連続をチェック
   * 例: 「本に」(副詞) + 「を」(助詞) → 「にを」
   */
  private checkAdverbParticleSequence(adverb: Token, particle: Token): GrammarError | null {
    // 副詞の末尾が助詞かチェック
    const lastChar = adverb.surface.slice(-1);
    const particles = ['に', 'で', 'と', 'へ', 'から', 'まで', 'より'];
    
    if (!particles.includes(lastChar)) {
      return null;
    }

    const combination = lastChar + particle.surface;

    // 問題のある組み合わせを検出
    if (PROBLEMATIC_PARTICLE_COMBINATIONS.has(combination)) {
      // 副詞トークン全体と次の助詞を範囲とする
      const range = createTokenRange(this.checker, adverb, particle);
      return new GrammarError({
        type: 'particle-sequence',
        tokens: [adverb, particle],
        range,
        message: `不適切な助詞連続「${combination}」が検出されました。「${adverb.surface}${particle.surface}」の構造を見直してください。`,
        suggestion: `助詞の使い方を見直す`
      });
    }

    return null;
  }
}

/**
 * 動詞-助詞不整合検出ルール
 * 自動詞と「を」の組み合わせなど不自然な組み合わせを検出
 */
class VerbParticleMismatchRule implements GrammarRule {
  name = 'verb-particle-mismatch';
  private checker: GrammarChecker;

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(current: Token, next: Token, context: TokenPairContext): GrammarError | null {
    if (!current.isParticle()) {
      return null;
    }
    const { previous, following } = context;

    // 「に」そのものは相手・宛先にも使う。受け渡す物と判断できる名詞の直後に絞る。
    const transferObjectCase = current.surface === 'が' || (current.surface === 'に' &&
      previous?.pos === '名詞' && previous.posDetail2 !== '人名' && TRANSFER_ITEM.test(previous.surface));
    if (current.posDetail1 === '格助詞' && transferObjectCase &&
        TRANSFER_VERBS.has(next.baseForm) && this.isActiveVerb(next, following, context.formattingGaps) &&
        this.hasTransferArguments(context)) {
      return this.particleCorrection(current, next, 'を', `受け渡す物を表す場合は「${current.surface}」を「を」に変更してください。`);
    }

    // 「電話で知らせる」などの手段を拾わないよう、通知の目的語になりやすい内容に絞る。
    if (current.surface === 'で' && current.posDetail1 === '格助詞' && this.isNotification(next, context) &&
        NOTIFICATION_CONTENT.test(this.getNominalBeforeParticle(context)) &&
        context.tokens[this.findCaseBeforeNominal(context, context.index)]?.surface !== 'を') {
      return this.particleCorrection(current, next, 'を', '知らせる内容を表す場合は「で」を「を」に変更してください。');
    }

    // 「で」は手段・所要時間にも使う。到着先を表す語と「到着する」が隣接する場合だけ提案する。
    const hasDestination = previous?.pos === '名詞' && MOTION_DESTINATION.test(previous.surface);
    if (current.surface === 'で' && hasDestination &&
        next.surface === '到着' && next.end === following?.start && following.baseForm === 'する') {
      return this.particleCorrection(current, next, 'に', '到着先を表す場合は「で」を「に」に変更してください。');
    }

    if (current.surface === 'を' && this.isMeeting(next, context)) {
      const place = this.getNominalBeforeParticle(context);
      if (MEETING_PLACE.test(place) || MOTION_DESTINATION.test(place)) {
        return this.particleCorrection(current, next, 'で', '待ち合わせの場所を表す場合は「を」を「で」に変更してください。');
      }
    }

    // 「を」+ 動詞のパターンをチェック
    if (current.surface === 'を' && next.isVerb()) {
      if (isTransitiveIreru(current, next, following)) return null;
      // 「街を住みよい場所にする」「犬を走って追う」では「を」は後ろの述語に係る。
      if (following?.start === next.end && next.conjugationForm.startsWith('連用')) {
        const head = context.tokens[context.index + 3];
        if (head?.start === following.end &&
            ((head.isNoun() && /^(?:よい|良い|やすい|にくい|づらい)$/u.test(following.surface)) ||
             (following.posDetail1 === '接続助詞' && /^[てで]$/u.test(following.surface) &&
              /^(?:追う|追いかける|追い越す|捕まえる|越える|渡る|横切る|迎える|探す)$/u.test(head.baseForm)))) return null;
      }
      // 「立ち上げる」「飛び越える」の格は、前半の自動詞だけでは決まらない。
      if (next.end === following?.start && following.isVerb() && following.posDetail1 === '非自立' &&
          /^(?:立ち上げる|飛び越える|走り抜ける|歩き通す|落ち着かせる)$/u.test(next.surface + following.baseForm)) return null;
      // 使役の対象や移動中の相対位置には、自動詞であっても「を」を使う。
      if (next.end === following?.start && following.posDetail1 === '接尾' &&
          /^(?:せる|させる)$/u.test(following.baseForm) && next.conjugationForm === '未然形') return null;
      if (/^(?:歩く|走る|泳ぐ|飛ぶ)$/u.test(next.baseForm) && previous &&
          /^(?:先頭|最後尾|前方|後方|真横|前面|近く|付近|そば|脇|真下|直下|真上|上方|下方)$/u.test(previous.surface)) return null;
      // 「をできる限り～」の「できる」は副詞句の一部で、「を」の係り先は後の動詞。
      if (next.baseForm === 'できる' && next.surface === 'できる' && following?.start === next.end &&
          /^(?:限り|かぎり|だけ)$/u.test(following.surface)) return null;
      // 「いつと聞く」などが「い（いる）／つ（文語の助動詞）／と」に分割されることがある。
      if (next.surface === 'い' && next.baseForm === 'いる' && following?.surface === 'つ' &&
          following.pos === '助動詞' && next.end === following.start) return null;
      // 「行った」「行って」は「行う」と同形になる。移動先を表す名詞が直前にある場合に補う。
      if (hasDestination && next.surface === '行っ' && next.end === following?.start &&
          (following.surface === 'た' || following.surface === 'て')) {
        return this.particleCorrection(current, next, 'に', '移動先を表す場合は「を」を「に」に変更してください。');
      }

      const verb = INTRANSITIVE_VERBS.has(next.baseForm) ? next.baseForm : next.surface;
      if (previous && MOTION_ROUTES.get(verb)?.test(previous.surface)) {
        return null;
      }
      if (PATH_VERBS.has(verb) && PATH_NAMES.test(this.getNominalBeforeParticle(context))) return null;
      if (INTRANSITIVE_VERBS.has(verb)) {
        const range = createTokenRange(this.checker, current, current.end === next.start ? next : current);
        return new GrammarError({
          type: 'verb-particle-mismatch',
          tokens: [current, next],
          range,
          message: `動詞「${next.surface}」は自動詞のため、助詞「を」との組み合わせが不自然です。「に」や「へ」を使用してください。`,
          suggestion: `「を」を「に」または「へ」に変更する`
        });
      }
    }

    return null;
  }

  private isActiveVerb(verb: Token, following?: Token, formattingGaps?: ReadonlyMap<number, number>): boolean {
    if (!verb.isVerb()) {
      return false;
    }
    if (following && areAdjacent(verb, following, formattingGaps)) {
      return !PASSIVE_OR_CAUSATIVE.has(following.baseForm);
    }
    return !verb.conjugationForm.startsWith('未然');
  }

  private isNotification(verb: Token, { tokens, index, following, formattingGaps }: TokenPairContext): boolean {
    if (NOTIFICATION_VERBS.has(verb.baseForm)) {
      return this.isActiveVerb(verb, following, formattingGaps);
    }
    return verb.pos === '名詞' && NOTIFICATION_SAHEN.has(verb.surface) && following?.baseForm === 'する' &&
      areAdjacent(verb, following, formattingGaps) && this.isActiveVerb(following, tokens[index + 3], formattingGaps);
  }

  /** 同じ節で、渡し手、宛先・相手、受け渡す物の順に名詞句が続くことを確認する。 */
  private hasTransferArguments(context: TokenPairContext): boolean {
    const { tokens, index, formattingGaps } = context;
    const recipient = this.findCaseBeforeNominal(context, index);
    const recipientCase = tokens[recipient]?.surface;
    if (recipientCase !== 'に' && recipientCase !== 'へ') {
      return false;
    }
    const actor = this.findCaseBeforeNominal(context, recipient);
    const actorParticle = tokens[actor];
    const actorNoun = tokens[actor - 1];
    return actorParticle?.surface === 'が' && actorNoun?.pos === '名詞' && areAdjacent(actorNoun, actorParticle, formattingGaps);
  }

  private findCaseBeforeNominal({ tokens, formattingGaps }: TokenPairContext, end: number): number {
    if (tokens[end - 1]?.pos !== '名詞') {
      return -1;
    }
    for (let i = end - 1; i >= 0; i--) {
      const token = tokens[i];
      if (!areAdjacent(token, tokens[i + 1], formattingGaps)) {
        return -1;
      }
      if (token.pos === '名詞' || token.pos === '接頭詞' || (token.isParticle() && token.surface === 'の')) {
        continue;
      }
      return token.isParticle() && token.posDetail1 === '格助詞' ? i : -1;
    }
    return -1;
  }

  private isMeeting(verb: Token, { tokens, index, following, formattingGaps }: TokenPairContext): boolean {
    if ((verb.pos === '名詞' || verb.isVerb()) && MEETING_STEM.test(verb.surface) && following?.isVerb() &&
        following.baseForm === 'する' && areAdjacent(verb, following, formattingGaps)) {
      const afterVerb = tokens[index + 3];
      return afterVerb?.pos !== '名詞' || !areAdjacent(following, afterVerb, formattingGaps);
    }
    if (verb.isVerb() && verb.baseForm.endsWith('る') && MEETING_STEM.test(verb.baseForm.slice(0, -1))) {
      // 「店を待ち合わせる場所とする」のように、場所名が後の動詞の目的語になる形は除く。
      return following?.pos !== '名詞' || !areAdjacent(verb, following, formattingGaps);
    }
    return false;
  }

  /** 「改札／口」や「変更／点」のように形態素が分かれた複合名詞を復元する。 */
  private getNominalBeforeParticle({ tokens, index, formattingGaps }: TokenPairContext): string {
    let noun = '';
    for (let i = index - 1; i >= 0; i--) {
      const token = tokens[i];
      if (token.pos !== '名詞' || !areAdjacent(token, tokens[i + 1], formattingGaps)) {
        break;
      }
      noun = token.surface + noun;
    }
    return noun;
  }

  private particleCorrection(current: Token, next: Token, suggestion: string, message: string): GrammarError {
    return new GrammarError({
      type: 'verb-particle-mismatch',
      tokens: [current, next],
      range: createTokenRange(this.checker, current, current),
      message,
      suggestion
    });
  }
}

/**
 * 冗長な助動詞検出ルール
 * 「でです」「にます」のような不自然な組み合わせを検出
 */
class RedundantCopulaRule implements GrammarRule {
  name = 'redundant-copula';
  private checker: GrammarChecker;

  // 問題のある組み合わせパターン
  private static readonly PROBLEMATIC_PATTERNS: Array<{
    firstType: 'particle' | 'auxiliary';
    first: string;
    second: string;
    message: string;
  }> = [
    // 助詞 + 助動詞のパターン
    { firstType: 'particle', first: 'で', second: 'です', message: '「でです」は冗長です。「です」のみにしてください。' },
    { firstType: 'particle', first: 'で', second: 'ます', message: '「でます」は不自然です。文の構造を見直してください。' },
    { firstType: 'particle', first: 'に', second: 'です', message: '「にです」は不自然です。文の構造を見直してください。' },
    // 助動詞 + 助動詞のパターン（「だ」の連用形「で」+ 「です」「ます」）
    { firstType: 'auxiliary', first: 'で', second: 'です', message: '「でです」は冗長です。「です」のみにしてください。' },
    { firstType: 'auxiliary', first: 'で', second: 'ます', message: '「でます」は不自然です。文の構造を見直してください。' },
  ];

  constructor(checker: GrammarChecker) {
    this.checker = checker;
  }

  check(current: Token, next: Token): GrammarError | null {

    // 次のトークンが助動詞でない場合はスキップ
    if (next.pos !== '助動詞') {
      return null;
    }

    // パターン1: 助詞 + 助動詞
    if (current.isParticle()) {
      return this.checkPattern(current, next, 'particle');
    }

    // パターン2: 助動詞 + 助動詞（「で」+「です」「ます」）
    if (current.pos === '助動詞' && current.surface === 'で') {
      return this.checkPattern(current, next, 'auxiliary');
    }

    return null;
  }

  /**
   * パターンをチェック
   */
  private checkPattern(
    current: Token,
    next: Token,
    firstType: 'particle' | 'auxiliary'
  ): GrammarError | null {
    // 問題のあるパターンを検索
    for (const pattern of RedundantCopulaRule.PROBLEMATIC_PATTERNS) {
      if (
        pattern.firstType === firstType &&
        current.surface === pattern.first &&
        next.surface === pattern.second
      ) {
        const range = createTokenRange(this.checker, current, next);
        return new GrammarError({
          type: 'redundant-copula' as GrammarErrorType,
          tokens: [current, next],
          range,
          message: pattern.message,
          suggestion: `「${pattern.first}」を削除する`
        });
      }
    }

    return null;
  }
}
