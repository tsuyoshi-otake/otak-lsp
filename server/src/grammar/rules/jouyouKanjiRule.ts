/**
 * JouyouKanji Rule
 * 常用漢字表にない漢字を検出する
 * Feature: official-document-rules
 * 要件: 3.1, 3.2, 3.3, 3.4, 5.1, 5.2, 5.3, 5.4, 5.5
 *
 * Performance optimizations:
 * - 事前検索: 姓・地名パターンを解析サイクル開始時に一括検索
 * - キャッシュ: 除外判定結果を位置ベースでキャッシュ
 */

import { Token, DiagnosticSeverity } from '../../../../shared/src/types';
import { inCulturalName } from '../documentReferences';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic
} from '../../../../shared/src/advancedTypes';
import {
  isJouyouKanji,
  isKanji,
  getAlternative,
  NonJouyouAlternative
} from '../../../../shared/src/jouyouKanjiData';
import { getJouyouFormOfOldKanji } from '../../../../shared/src/oldKanjiData';
import {
  isJinmeiKanji,
  isKyujitai,
  getShinjitai,
  matchesSurnamePattern,
  isLikelyName,
  KYUJITAI_SURNAME_PATTERNS
} from '../../../../shared/src/jinmeiKanjiData';
import {
  isChimeiKanji,
  isChimeiKyujitai,
  getChimeiShinjitai,
  matchesFamousPlaceName,
  isLikelyPlaceName,
  isAddressContext,
  FAMOUS_PLACE_NAMES
} from '../../../../shared/src/chimeiKanjiData';

/**
 * 除外理由
 */
type ExclusionReason = 'proper_noun' | 'jinmei_kanji' | 'surname' | 'place_name' | 'address' | null;

/**
 * 固有名詞の種別
 */
type ProperNounType = 'person' | 'place' | 'organization' | null;

// 年号に続けて西暦を併記する場合もある。「三年分」「年間支給額」などの数量表現は含めない。
const HISTORICAL_DATE = /^(?:年間(?!\p{Script=Han})|(?:元|[0-9０-９一二三四五六七八九十]{1,3})(?:\([0-9０-９]{4}\)|（[0-9０-９]{4}）)?年(?!間|分|目|度))/u;

// 施設名や古い元号は、辞書では一般名詞や未知の一文字に分かれる。
// 手掛かりにした「開園」や「年間」の前にある名称の範囲だけを保護する。
function isHistoricalName(text: string, position: number): boolean {
  const from = Math.max(0, position - 10);
  const fragment = text.slice(from, position + 16);
  if (!/[園館年]/u.test(fragment)) return false;
  const names = /(?<![\p{Script=Han}々])(?:[\p{Script=Han}々]{2,5}[園館](?<record>記碑?|誌|碑)?(?!\p{Script=Han})|(?<era>\p{Script=Han}{2}))/gu;
  for (const match of fragment.matchAll(names)) {
    const start = from + match.index!;
    const end = start + match[0].length;
    if (start > position || position >= end) continue;
    if (match.groups?.record) return true;
    const after = text.slice(end, end + 72);
    if (match.groups?.era) {
      if (HISTORICAL_DATE.test(after)) return true;
      // 「西暦（元号＋年数）年」とする併記では閉じ括弧の外に「年」がある。
      const date = /[0-9０-９]{3,4}([（(])$/u.exec(text.slice(Math.max(0, start - 5), start));
      const ordinal = /^(?:元|[0-9０-９一二三四五六七八九十]{1,3})([）)])年/u.exec(after);
      return !!date && ordinal?.[1] === (date[1] === '（' ? '）' : ')');
    }
    return /^(?:の(?:語源|由来|名称|開[園館])|を(?:訪れ|訪ね|訪問|見学)|[ではがも][^。！？\r\n]{0,60}(?:開園|開館|施設|史跡|名勝|庭園|文化財))/u.test(after);
  }
  return false;
}

// 碑文などからの直接の引用では表記も原文の一部。会話や単なる強調、対応しない括弧は含めない。
function isSourceQuotation(text: string, position: number): boolean {
  const opening = /(?:記|誌|録|碑|書|文|集|典|歌|詩)(?:に(?:記された|書かれた|刻まれた|詠まれた)|から(?:引用|抜粋)した)([「『])[^「」『』。\r\n]*$/u
    .exec(text.slice(Math.max(0, position - 96), position));
  if (!opening) return false;
  const closing = /^[^「」『』。\r\n]*([」』])/u.exec(text.slice(position, position + 96));
  return closing?.[1] === (opening[1] === '「' ? '」' : '』');
}

// 「村役場」「市議会」が一語になったり、「○市」の一部だけが地域名になったりする。
// 直後に官署・例規・住民などの手掛かりを要求し、その手前の地名だけを照合する。
const MUNICIPALITY = new RegExp(
  '(?<![\\p{Script=Han}々ヶ])[\\p{Script=Han}々ヶ]{1,10}(?:[府県区町村]|市(?!場|販|街|価))' +
  '(?=役所|役場|議会|庁舎|教育委員会|立[\\p{Script=Han}々ヶァ-ヺー]{0,12}(?:学校|大学|館|病院|研究所|学園|センター)|' +
  '\\p{Script=Han}{1,10}(?:課|局|本部|委員会)(?:[のではがにへとを、。]|から|より|$)|' +
  '(?:規則|条例|告示|訓令|公告)第[0-9０-９〇一二三四五六七八九十百千]{1,8}[号条]|' +
  'の(?:住民|住民票|議会|条例|職員|広報誌)|に(?:住[むんみ]|在住|転入|転居|移住))', 'gu'
);

// 設置者と機関の種別がそろった名称だけを対象にする。説明や所蔵品は含めない。
const INSTITUTION = /(?:[国公都道府県市区町村]立|(?:公益|一般)(?:社団|財団)法人|(?:学校|医療|独立行政)法人)[\p{Script=Han}々ヶァ-ヺー]{1,12}?(?:学校|大学|学園|図書館|博物館|美術館|公民館|病院|研究所|協会|機構|センター)/gu;
// 地形や城郭を示す末尾と、由来、別名、所在地、読みのいずれかがそろう範囲。
const HISTORICAL_SITE = /(?<![一-龯々ヶ])[一-龯々ヶ]{1,9}(?:城跡?|山|峠|川|湖|池|沼|島|寺|神社)(?=の(?:名前|名称|由来|別名|跡地|遺構|歴史)|を(?:築|攻め|包囲|治め)|（(?:[ぁ-ゖァ-ヶー]{2,18}）|[一-龯々ヶ]{1,10}(?:川|山|城|湖|沼|県|市|町|村|区)[、，:：）])|\((?:[ぁ-ゖァ-ヶー]{2,18}\)|[一-龯々ヶ]{1,10}(?:川|山|城|湖|沼|県|市|町|村|区)[、，:：)]))/gu;
const GEOGRAPHIC_LIST = /[一-龯々ヶ]{1,8}[川山湖沼島][や・][一-龯々ヶ]{1,8}[川山湖沼島](?=(?:等|など)?の(?:河川|山々|山地|湖沼|島々|諸島|水系|流域))/gu;
// 証明書の表題をそのまま使って発行・交付等の手続を案内する場合。
const CERTIFICATE = /[\p{Script=Han}々]{1,10}(?:証明書|許可証|認定証)(?=[のを](?:(?:郵送|窓口|オンライン)で)?(?:発行|交付|申請|再発行|再交付|取得|提出|添付|提示|写し|請求)|に(?:記載|印字|訂正|汚れ|破損|誤記|誤り|不備))/gu;

function inNameSpan(text: string, position: number, pattern: RegExp): boolean {
  const from = Math.max(0, position - 28);
  const fragment = text.slice(from, position + 36);
  for (const match of fragment.matchAll(pattern)) {
    const start = from + match.index!;
    if (start <= position && position < start + match[0].length) return true;
  }
  return false;
}

// 辞書にない地名でも、地形や行政区画の接尾辞に対象区域が続く場合は
// 地名の範囲だけを保護する。事業の名称や後続の一般名詞まで除外しない。
function isRegionalName(text: string, position: number): boolean {
  if (inNameSpan(text, position, HISTORICAL_SITE) || inNameSpan(text, position, GEOGRAPHIC_LIST)) return true;
  const names = /(?<![一-龯々ヶ])[一-龯々ヶ]{1,6}(?:(?:が丘|ヶ丘|台|丘|浦|浜|沢|谷|川|島|洲|坂|町|村|郷)(?=地区|地域|学区|流域|沿岸|周辺|一帯|団地|自治会|町内会|小学校|中学校)|(?:諸島|列島|群島|半島)(?=[をはにものがでへと、。]|及び|周辺|沖|近海)|洲(?=(?:で|において)(?:開催|開[かく]|行わ|実施)))/gu;
  return inNameSpan(text, position, names) || inNameSpan(text, position, MUNICIPALITY);
}

/**
 * 事前検索されたコンテキスト（パフォーマンス最適化用）
 * 解析サイクルごとに1回だけ構築し、各文字の除外判定で再利用
 */
interface PreprocessedContext {
  /** 姓パターンにマッチした位置（位置 -> true） */
  surnamePatternPositions: Set<number>;
  /** 有名地名にマッチした位置（位置 -> true） */
  famousPlacePositions: Set<number>;
  /** 住所コンテキストの位置（位置 -> true） */
  addressContextPositions: Set<number>;
  /** 人名らしき位置（姓の後の名前部分） */
  likelyNamePositions: Set<number>;
  /** 地名接尾辞の位置 */
  placeNameSuffixPositions: Set<number>;
}

/**
 * トークンの除外判定用ヒント
 */
interface TokenExclusionContext {
  isProperNoun: boolean;
  isPlaceName: boolean;
}

/**
 * 常用漢字外の漢字検出結果
 */
interface NonJouyouKanjiMatch {
  kanji: string;
  position: number;
  isProperNoun: boolean;
  isJinmeiKanji: boolean;
  isSurname: boolean;
  isPlaceName: boolean;
  exclusionReason: ExclusionReason;
  suggestion?: NonJouyouAlternative;
  shinjitaiSuggestion?: string;
  wordReading?: WordReading;
}

interface WordReading {
  start: number;
  word: string;
  replacement: string;
  alternatives?: readonly string[];
}

const WORD_READINGS: ReadonlyMap<string, string> = new Map([
  ['腑', 'ふ'],
  ['浚渫', 'しゅんせつ'],
  ['屡々', 'しばしば'],
  ['抽籤', '抽選'], ['罹患', 'り患'], ['脆弱', 'ぜい弱'],
  ['濾過', 'ろ過'], ['梱包', 'こん包'], ['蝿', 'ハエ'], ['碍子', 'がい子'],
  ['黴', 'カビ'], ['水溜まり', '水たまり'], ['灌水', 'かん水'],
  ['檻', 'おり'], ['梯子', 'はしご'], ['箒', 'ほうき'],
  ['忌憚', 'きたん'], ['悉く', 'ことごとく'], ['煤', 'すす'],
  ['錆', 'さび'], ['鑿', 'のみ'], ['蝋', 'ろう'], ['窪み', 'くぼみ'],
  ['堰', 'せき'], ['樋', 'とい'], ['庇', 'ひさし'], ['鉤', 'かぎ']
]);

// 連濁する複合語は、独立した語とは別の読みで提案する。
const COMPOUND_READINGS: ReadonlyMap<string, string> = new Map([
  ['取水堰', '取水ぜき'], ['固定堰', '固定ぜき'], ['可動堰', '可動ぜき'],
  ['雨樋', '雨どい'], ['軒樋', '軒どい'], ['縦樋', '縦どい'], ['竪樋', '縦どい'],
  ['鉤括弧', 'かぎ括弧'], ['螺子', 'ねじ'], ['蔓延', 'まん延']
]);

// 一般語の平仮名表記と、標準和名としても使われる片仮名表記。
const SPECIES_NAMES: ReadonlyMap<string, readonly [string, string]> = new Map([
  ['蟻', ['アリ', 'あり']], ['鰹', ['カツオ', 'かつお']], ['鮭', ['サケ', 'さけ']],
  ['鯉', ['コイ', 'こい']], ['狸', ['タヌキ', 'たぬき']],
  ['榎', ['エノキ', 'えのき']], ['椿', ['ツバキ', 'つばき']]
]);

const VERB_INITIAL_READINGS: ReadonlyMap<string, string> = new Map([
  ['濡れる', 'ぬ'],
  ['濡らす', 'ぬ'],
  ['窪む', 'くぼ'],
  ['庇う', 'かば'],
  ['貰う', 'もら'],
  ['纏める', 'まと']
]);

function hasVariationSelectorAt(text: string, position: number): boolean {
  const codePoint = text.codePointAt(position);
  return codePoint !== undefined &&
    ((codePoint >= 0xFE00 && codePoint <= 0xFE0F) || (codePoint >= 0xE0100 && codePoint <= 0xE01EF));
}

function getTokenWordReading(text: string, token: Token, previousToken?: Token, nextToken?: Token): WordReading | undefined {
  if (token.posDetail1 === '固有名詞') return undefined;
  let start = token.start;
  let word = token.surface;
  const compound = COMPOUND_READINGS.get(word);
  let replacement = compound ?? WORD_READINGS.get(word);
  let alternatives: readonly string[] | undefined;
  // 辞書によって「取水」「堰」、「鉤」「括弧」のように分割されることがある。
  const precedingCompound = previousToken?.end === token.start && previousToken.posDetail1 !== '固有名詞'
    ? COMPOUND_READINGS.get(previousToken.surface + word)
    : undefined;
  const followingCompound = nextToken?.start === token.end && nextToken.posDetail1 !== '固有名詞'
    ? COMPOUND_READINGS.get(word + nextToken.surface)
    : undefined;
  if (precedingCompound && previousToken) {
    start = previousToken.start;
    word = previousToken.surface + word;
    replacement = precedingCompound;
  } else if (followingCompound && nextToken) {
    word += nextToken.surface;
    replacement = followingCompound;
  } else if (token.pos === '名詞') {
    const species = SPECIES_NAMES.get(word);
    if (species && (token.reading === species[0] || token.reading === '*')) {
      replacement = species[0];
      alternatives = [species[1]];
    } else if (word === '雁' && ['カリ', 'ガン', '*'].includes(token.reading)) {
      replacement = 'ガン';
      alternatives = token.reading === 'カリ' ? ['かり'] : ['がん'];
    } else if (word === '歪み' && ['ユガミ', 'ヒズミ', '*'].includes(token.reading)) {
      const strain = token.reading === 'ヒズミ';
      replacement = strain ? 'ひずみ' : 'ゆがみ';
      alternatives = [strain ? 'ゆがみ' : 'ひずみ'];
    } else if (word === '鉤' && /(?:安全帯|命綱|胴[ベべ]ルト|ハーネス|ロープ|チェーン|つり具|吊り具)の$/u
      .test(text.slice(Math.max(0, start - 8), start))) {
      replacement = 'フック';
      alternatives = ['かぎ'];
    }
  }
  if (token.pos === '動詞' && token.baseForm === '取り纏める' && word.startsWith('取り纏')) {
    replacement = word.replace('纏', 'まと');
  }
  if (word === '灌' && nextToken?.surface === '水' && token.end === nextToken.start &&
      nextToken.posDetail1 !== '固有名詞') {
    word += nextToken.surface;
    replacement = WORD_READINGS.get(word);
  }
  let initialReading = token.pos === '動詞' ? VERB_INITIAL_READINGS.get(token.baseForm) : undefined;
  if (token.pos === '動詞' && token.baseForm === '滲む') {
    if (token.reading.startsWith('ニジ')) initialReading = 'にじ';
    if (token.reading.startsWith('シ')) initialReading = 'し';
  }
  if (token.pos === '動詞' && token.baseForm === '歪む') {
    if (token.reading.startsWith('ユガ')) initialReading = 'ゆが';
    if (token.reading.startsWith('ヒズ')) initialReading = 'ひず';
  }
  // 辞書の括弧は送り仮名の説明。原形と実際の読みを照合してから、活用した語尾を残す。
  // 個別の語に対して既に決めた置換範囲（「貰っ」など）は変更しない。
  let fromAnnotation = false;
  if (!initialReading && !replacement && /^(?:動詞|形容詞|副詞)$/u.test(token.pos) &&
      /^\p{Script=Han}[ぁ-ゖ]+$/u.test(word)) {
    const annotated = /^([ぁ-ゖ]+)（([ぁ-ゖ]+)）$/u.exec(getAlternative(word[0])?.hiragana ?? '');
    if (annotated && token.baseForm === word[0] + annotated[2]) {
      const reading = token.reading.replace(/[ァ-ヶ]/gu, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
      if (reading === annotated[1] + word.slice(1)) {
        initialReading = annotated[1];
        fromAnnotation = true;
      }
    }
  }
  if (initialReading && word[0] === token.baseForm[0] && /^[ぁ-ゖ]+$/u.test(word.slice(1))) {
    // 活用語尾は表層形を残し、隣接する「ます」は「まとめます」のように候補へ含める。
    if (nextToken?.pos === '助動詞' && token.end === nextToken.start &&
        ((token.baseForm === '纏める' && nextToken.surface === 'ます') ||
         (['滲む', '歪む', '窪む', '庇う'].includes(token.baseForm) && nextToken.baseForm === 'た'))) {
      word += nextToken.surface;
    } else if (fromAnnotation && nextToken?.start === token.end && /[っんい]$/u.test(word) &&
        /^(?:た|だ|て|で|たり|だり)$/u.test(nextToken.surface) &&
        (nextToken.pos === '助動詞' || nextToken.posDetail1 === '接続助詞' || nextToken.posDetail1 === '並立助詞')) {
      word += nextToken.surface;
    }
    replacement = `${initialReading}${word.slice(1)}`;
  }
  if (!replacement || !text.startsWith(word, start) || hasVariationSelectorAt(text, start + word.length)) {
    return undefined;
  }
  return { start, word, replacement, alternatives };
}

/** 読みが文脈で決まる場合は、置換候補と同じ範囲を返す。 */
function getContextualWordReading(text: string, { kanji, position }: NonJouyouKanjiMatch): WordReading | undefined {
  if (kanji === '摺' && text.startsWith('摺り見本', position) && !hasVariationSelectorAt(text, position + 4)) {
    return { start: position, word: '摺り見本', replacement: '印刷見本' };
  }
  if (kanji === '斡' && text.startsWith('斡旋', position) &&
      !hasVariationSelectorAt(text, position + 2)) {
    return { start: position, word: '斡旋', replacement: 'あっせん' };
  }
  if (kanji === '竄' && text[position - 1] === '改') {
    return { start: position - 1, word: '改竄', replacement: '改ざん' };
  }
  // 「篩骨」などの熟語や動詞「篩う」に、道具の読みを当てない。
  if (kanji === '篩' && !/\p{Script=Han}/u.test(text[position - 1] ?? '') &&
      /^(?:[にはをがでも、。]|$)/u.test(text.slice(position + 1, position + 2))) {
    return { start: position, word: '篩', replacement: 'ふるい' };
  }
  return undefined;
}

/**
 * 住所関連キーワード
 */
const ADDRESS_KEYWORDS = [
  '〒', '住所', '所在地', '居所', '本籍', '現住所',
  '送付先', '届出先', '連絡先', '勤務先', '配送先', '届け先',
];

/**
 * 常用漢字表にない漢字を検出するルール
 *
 * 根拠: 常用漢字表（平成22年内閣告示第2号）
 * - 2136字の常用漢字を基準
 * - 固有名詞は除外オプションあり
 * - 人名用漢字・旧字体姓・地名は除外オプションあり
 *
 * 公文書では常用漢字表にない漢字の使用を避け、
 * ひらがな表記または代替漢字を使用することが推奨される。
 */
export class JouyouKanjiRule implements AdvancedGrammarRule {
  // 固有名詞として解析されなかった場合も、名称であると判断できる範囲だけを除く。
  private isNameInContext(text: string, position: number): boolean {
    if (inCulturalName(text, position, position + 1)) return true;
    if (inNameSpan(text, position, /(?<![一-龯々])[一-龯々]{1,9}(?:神社|大社|神宮|八幡宮|天満宮|寺院|寺)(?=の(?:参詣|参拝|由来|本殿|境内|祭礼|門前|社殿|歴史)|[にへ](?:参詣|参拝|奉納|お参り))/gu)) return true;
    // 説明文の主題が「銘菓」「特産品」等であると明示される場合。材料・製法に登場する別の漢字は保護しない。
    const start = Math.max(0, position - 16);
    const subject = /(?:^|[。！？\n「『])([一-龯々ァ-ヶー]{1,6}の[一-龯々ァ-ヶー]{1,6})[」』]?は/u.exec(text.slice(start, position + 18));
    if (subject && (start === 0 || /^[。！？\n「『]/u.test(subject[0]))) {
      const left = start + subject.index + subject[0].indexOf(subject[1]);
      const end = left + subject[1].length;
      if (position >= left && position < end &&
          /^[」』]?は[^。！？\n]{1,80}(?:銘菓|銘酒|特産品|名産品|郷土菓子)(?:です|だ|で[あす]|として)/u.test(text.slice(end, end + 96))) return true;
    }
    if (inNameSpan(text, position, CERTIFICATE)) return true;
    // 遺構名を列挙して史跡を説明しているときは、現地で使う分類名をそのまま残す。
    if (inNameSpan(text, position, /(?:竪|横|空|障子|畝状竪)堀|竪穴(?:式)?(?:住居|建物)|(?:物見|隅|門)櫓/gu) &&
        /^(?:[^。、\r\n]{0,20})(?:等|など)の(?:遺構|遺跡|史跡|文化財)/u.test(text.slice(position, position + 28))) return true;
    if (inNameSpan(text, position, INSTITUTION) || isHistoricalName(text, position) || isSourceQuotation(text, position)) return true;
    // 条項の見出しと、履行の対象となる責任の正式名称の内側だけに適用する。
    const before = text.slice(Math.max(0, position - 40), position);
    const after = text.slice(position, position + 28);
    // 「甲館・乙館の二つの建物」など、列挙した名称を施設の種別と数で受ける場合。
    if (/[\p{Script=Han}ァ-ヺー]・[\p{Script=Han}ァ-ヺー]*$/u.test(before) ||
        /^[\p{Script=Han}ァ-ヺー]+・/u.test(after)) {
      if (/^[\p{Script=Han}ァ-ヺー・]+の[0-9０-９一二三四五六七八九十]+(?:つ|か所|箇所|棟)の(?:建物|建造物|施設|文化財|史跡|名所)/u.test(after)) return true;
    }
    if (/第[零〇一二三四五六七八九十百千0-9０-９]{1,10}[条項号](?:ただし書|本文|[前後]段)?[（(]\p{Script=Han}{0,15}$/u.test(before) &&
        /^\p{Script=Han}{1,16}[）)]/u.test(after)) return true;
    if (/(?:特定|指定|法定)\p{Script=Han}{0,16}$/u.test(before) &&
        /^\p{Script=Han}{1,16}(?:担保|賠償|保証)責任(?:の履行|を負う|を履行)/u.test(after)) return true;
    if (text.startsWith('弘法', position) &&
        /^(?:大師|も[^、。！？\s]{1,6}の(?:誤り|あやまり)|筆を選ば)/u.test(text.slice(position + 2, position + 15))) return true;
    // 「…化」だけでは普通名詞の可能性もある。計画の名称や施策の対象として
    // 使われたときに限り、その名称の一字だけを仮名に置き換えない。
    return /\p{Script=Han}{2}$/u.test(text.slice(Math.max(0, position - 2), position)) &&
      /^\p{Script=Han}{1,3}化(?:(?:推進|基本)(?:計画|方針|法|本部)|に関(?:する|し)[^。！？、，\s]{0,16}(?:施策|基本計画|基本方針|条例|法律))/u.test(
        text.slice(position, position + 32));
  }

  name = 'jouyou-kanji';
  description = '常用漢字表にない漢字を検出します';

  /** 除外判定キャッシュ（解析サイクルごとにクリア） */
  private exclusionCache: Map<number, ExclusionReason> = new Map();

  /**
   * トークンが固有名詞（人名・地名・組織）かどうかを判定
   */
  getProperNounType(token: Token): ProperNounType {
    const posDetail1 = token.posDetail1 ?? '';
    const posDetail2 = token.posDetail2 ?? '';
    const posDetail3 = token.posDetail3 ?? '';
    const details = [posDetail1, posDetail2, posDetail3];

    if (details.includes('人名')) {
      return 'person';
    }

    if (details.includes('地名') || details.includes('地域')) {
      return 'place';
    }

    if (details.includes('組織')) {
      return 'organization';
    }

    return null;
  }

  /**
   * トークンが固有名詞（人名・地名・組織）かどうかを判定
   */
  isProperNoun(token: Token): boolean {
    return this.getProperNounType(token) !== null;
  }

  /**
   * 事前検索コンテキストを構築（パフォーマンス最適化）
   * 解析サイクル開始時に1回だけ実行し、全パターンを一括検索
   */
  buildPreprocessedContext(text: string): PreprocessedContext {
    const surnamePatternPositions = new Set<number>();
    const famousPlacePositions = new Set<number>();
    const addressContextPositions = new Set<number>();
    const likelyNamePositions = new Set<number>();
    const placeNameSuffixPositions = new Set<number>();

    // 1. 姓パターンを一括検索
    for (const [_kyujitai, surnames] of KYUJITAI_SURNAME_PATTERNS) {
      for (const surname of surnames) {
        let idx = text.indexOf(surname);
        while (idx >= 0) {
          // 姓の各文字位置をマーク
          for (let i = 0; i < surname.length; i++) {
            surnamePatternPositions.add(idx + i);
          }
          // 姓の後に続く名前部分（最大4文字）もマーク
          for (let i = 1; i <= 4; i++) {
            likelyNamePositions.add(idx + surname.length + i);
            // スペースを考慮
            if (text[idx + surname.length] === ' ' || text[idx + surname.length] === '　') {
              likelyNamePositions.add(idx + surname.length + 1 + i);
            }
          }
          idx = text.indexOf(surname, idx + 1);
        }
      }
    }

    // 2. 有名地名を一括検索
    for (const placeName of FAMOUS_PLACE_NAMES) {
      let idx = text.indexOf(placeName);
      while (idx >= 0) {
        // 地名の各文字位置をマーク
        for (let i = 0; i < placeName.length; i++) {
          famousPlacePositions.add(idx + i);
        }
        idx = text.indexOf(placeName, idx + 1);
      }
    }

    // 3. 住所キーワードを検索し、後続100文字をマーク
    for (const keyword of ADDRESS_KEYWORDS) {
      let idx = text.indexOf(keyword);
      while (idx >= 0) {
        const rangeEnd = Math.min(idx + keyword.length + 100, text.length);
        for (let i = idx; i < rangeEnd; i++) {
          addressContextPositions.add(i);
        }
        idx = text.indexOf(keyword, idx + 1);
      }
    }

    // Note: ステップ4-5（敬称パターン・地名接尾辞の全位置走査）は
    // O(N × パターン数) で高コストのため削除。
    // これらは getExclusionReasonOptimized 内で必要時のみ
    // 従来ロジック（isLikelyName, isLikelyPlaceName）を使用する。

    return {
      surnamePatternPositions,
      famousPlacePositions,
      addressContextPositions,
      likelyNamePositions,
      placeNameSuffixPositions
    };
  }

  /**
   * 文字の除外理由を判定（最適化版）
   * PreprocessedContext を使用してO(1)で判定し、必要時のみフォールバック
   */
  getExclusionReasonOptimized(
    text: string,
    position: number,
    tokenContext: TokenExclusionContext,
    config: {
      excludeProperNouns: boolean;
      excludeJinmeiKanji: boolean;
      excludePlaceNames: boolean;
    },
    ctx: PreprocessedContext
  ): ExclusionReason {
    // キャッシュチェック
    const cached = this.exclusionCache.get(position);
    if (cached !== undefined) {
      return cached;
    }

    let reason: ExclusionReason = null;

    // 1. 固有名詞除外（形態素解析ベース）
    if (config.excludeProperNouns && (tokenContext.isProperNoun || this.isNameInContext(text, position))) {
      reason = 'proper_noun';
    }

    // 2. 人名用漢字・旧字体姓の除外
    if (reason === null && config.excludeJinmeiKanji) {
      // 事前検索で見つかった姓パターン（O(1)）
      if (ctx.surnamePatternPositions.has(position)) {
        reason = 'surname';
      }
      // フォールバック: 敬称付き名前パターン（必要時のみ実行）
      else if (isLikelyName(text, position)) {
        reason = 'surname';
      }
    }

    // 3. 地名の除外
    if (reason === null && config.excludePlaceNames) {
      const char = text[position];
      const isPlaceNameCandidate = isChimeiKanji(char) || isChimeiKyujitai(char);

      if (tokenContext.isPlaceName) {
        reason = 'place_name';
      }
      // 事前検索で見つかった有名地名（O(1)）
      else if (ctx.famousPlacePositions.has(position)) {
        reason = 'place_name';
      }
      // 事前検索で見つかった住所コンテキスト（O(1)）
      else if (ctx.addressContextPositions.has(position)) {
        reason = 'address';
      }
      // フォールバック: 地名接尾辞パターン（必要時のみ実行）
      else if ((isPlaceNameCandidate && isLikelyPlaceName(text, position)) || isRegionalName(text, position)) {
        reason = 'place_name';
      }
    }

    // キャッシュに保存
    this.exclusionCache.set(position, reason);

    return reason;
  }

  /**
   * 文字の除外理由を判定（フォールバック版 - 互換性維持）
   */
  getExclusionReason(
    char: string,
    text: string,
    position: number,
    isTokenProperNoun: boolean,
    config: {
      excludeProperNouns: boolean;
      excludeJinmeiKanji: boolean;
      excludePlaceNames: boolean;
    }
  ): ExclusionReason {
    // 1. 固有名詞除外（形態素解析ベース）
    if (config.excludeProperNouns && (isTokenProperNoun || this.isNameInContext(text, position))) {
      return 'proper_noun';
    }

    // 2. 人名用漢字・旧字体姓の除外
    // ※人名用漢字は「名前コンテキスト」でのみ除外する
    // 　（噂話、斡旋など一般語に含まれる人名用漢字は検出する）
    if (config.excludeJinmeiKanji) {
      // 旧字体姓パターンにマッチ
      if (matchesSurnamePattern(text, position)) {
        return 'surname';
      }
      // 敬称付きの名前パターン
      if (isLikelyName(text, position)) {
        return 'surname';
      }
      // 注: isJinmeiKanji(char) による無条件除外は誤検知を招くため削除
    }

    // 3. 地名の除外
    if (config.excludePlaceNames) {
      // 有名な地名にマッチ
      if (matchesFamousPlaceName(text, position)) {
        return 'place_name';
      }
      // 住所文脈
      if (isAddressContext(text, position)) {
        return 'address';
      }

      const isPlaceNameCandidate = isChimeiKanji(char) || isChimeiKyujitai(char);

      // 地名パターンにマッチ
      if ((isPlaceNameCandidate && isLikelyPlaceName(text, position)) || isRegionalName(text, position)) {
        return 'place_name';
      }
    }

    return null;
  }

  /**
   * テキスト中の常用漢字外の漢字を検出（最適化版）
   * 事前検索コンテキストを使用してO(1)で除外判定を行う
   */
  findNonJouyouKanji(
    text: string,
    tokens: Token[],
    config: {
      excludeProperNouns: boolean;
      excludeJinmeiKanji: boolean;
      excludePlaceNames: boolean;
    }
  ): NonJouyouKanjiMatch[] {
    const matches: NonJouyouKanjiMatch[] = [];

    // キャッシュをクリア（解析サイクルの開始）
    this.exclusionCache.clear();

    // 事前検索コンテキストを構築（1回のみ）
    const ctx = this.buildPreprocessedContext(text);

    // 地名などで始まり、名称全体に読みが明記された複合語を一まとまりとして扱う。
    // 名称の末尾だけが普通名詞に分割されても、別の場所の同じ普通名詞には影響させない。
    let namedUntil = 0;
    for (const [index, token] of tokens.entries()) {
      const surface = token.surface ?? '';
      const tokenStart = token.start;
      if (config.excludeProperNouns && tokenStart >= namedUntil && this.isProperNoun(token)) {
        const name = /^[\p{Script=Han}々ヶァ-ヺー]{2,36}(?=(?:（[ぁ-ゖァ-ヺー]{2,64}）|\([ぁ-ゖァ-ヺー]{2,64}\)))/u
          .exec(text.slice(tokenStart, tokenStart + 104));
        if (name) namedUntil = tokenStart + name[0].length;
      }
      let wordReading: WordReading | null | undefined;

      const properNounType = this.getProperNounType(token);
      // 未登録の自治体名は末尾の「市」などだけが地域接尾辞になることがある。
      const suffix = tokens[index + 1];
      const tokenContext: TokenExclusionContext = {
        isProperNoun: properNounType !== null,
        isPlaceName: properNounType === 'place' || (suffix?.posDetail1 === '接尾' && suffix.posDetail2 === '地域' &&
          suffix.start === token.end && /^[市区町村]$/u.test(suffix.surface) && token.pos === '名詞')
      };

      // トークン内の各文字をチェック
      for (let i = 0; i < surface.length; i++) {
        const char = surface[i];

        // 漢字かどうかをチェック
        if (!isKanji(char)) {
          continue;
        }

        // 常用漢字かどうかをチェック
        if (isJouyouKanji(char)) {
          continue;
        }

        const position = tokenStart + i;
        if (position < namedUntil) continue;

        // 除外理由を判定（最適化版 - 事前検索結果はO(1)、フォールバックは必要時のみ）
        const exclusionReason = this.getExclusionReasonOptimized(
          text,
          position,
          tokenContext,
          config,
          ctx
        );

        // 除外対象の場合はスキップ
        if (exclusionReason !== null) {
          continue;
        }

        // 指摘対象の字がある語についてだけ、前後を含む読みを一度求める。
        if (wordReading === undefined) {
          wordReading = getTokenWordReading(text, token, tokens[index - 1], tokens[index + 1]) ?? null;
        }
        // 常用漢字外の漢字を検出
        // 単字の訓読みを熟語の音読みに当てはめない。熟語全体の既知の読みは優先する。
        const alternative = getAlternative(char);
        const suggestion = alternative && !wordReading && (alternative.hiragana.includes('（') ||
          /\p{Script=Han}{2}/u.test(token.surface) && token.reading && token.reading !== '*' &&
          !token.reading.includes(alternative.hiragana.replace(/[ぁ-ゖ]/gu, c => String.fromCharCode(c.charCodeAt(0) + 0x60))))
          ? undefined : alternative;

        // 旧字体の場合は新字体も提案
        let shinjitaiSuggestion: string | undefined;
        if (isKyujitai(char)) {
          shinjitaiSuggestion = getShinjitai(char);
        } else if (isChimeiKyujitai(char)) {
          shinjitaiSuggestion = getChimeiShinjitai(char);
        }

        matches.push({
          kanji: char,
          position,
          isProperNoun: tokenContext.isProperNoun,
          isJinmeiKanji: isJinmeiKanji(char),
          isSurname: ctx.surnamePatternPositions.has(position),
          isPlaceName: tokenContext.isPlaceName
            || ctx.famousPlacePositions.has(position)
            || ctx.placeNameSuffixPositions.has(position),
          exclusionReason: null,
          suggestion,
          shinjitaiSuggestion,
          wordReading: wordReading ?? undefined
        });
      }
    }

    return matches;
  }


  /**
   * 診断メッセージを生成
   */
  createDiagnosticMessage(match: NonJouyouKanjiMatch): string {
    const { kanji, suggestion, shinjitaiSuggestion } = match;

    let message = `「${kanji}」は常用漢字表にありません。`;

    // 旧字体の場合は新字体を優先的に提案
    if (shinjitaiSuggestion) {
      message += `新字体「${shinjitaiSuggestion}」への書き換えを検討してください。`;
    } else if (suggestion) {
      if (suggestion.alternative) {
        message += `「${suggestion.alternative}」または「${suggestion.hiragana}」への書き換えを検討してください。`;
      } else {
        message += `「${suggestion.hiragana}」への書き換えを検討してください。`;
      }
    } else {
      message += 'ひらがな表記への書き換えを検討してください。';
    }

    message += '（根拠: 常用漢字表 平成22年内閣告示第2号）';

    return message;
  }

  /**
   * 修正提案を生成
   */
  createSuggestions(match: NonJouyouKanjiMatch): string[] {
    const suggestions: string[] = [];
    const { suggestion, shinjitaiSuggestion } = match;

    // 旧字体の場合は新字体を優先
    if (shinjitaiSuggestion) {
      suggestions.push(`「${shinjitaiSuggestion}」に変更する（新字体）`);
    }

    if (suggestion) {
      if (suggestion.alternative && suggestion.alternative !== shinjitaiSuggestion) {
        suggestions.push(`「${suggestion.alternative}」に変更する`);
      }
      suggestions.push(`「${suggestion.hiragana}」に変更する`);
    } else if (!shinjitaiSuggestion) {
      suggestions.push('ひらがな表記に変更する');
    }

    return suggestions;
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const reportedWordStarts = new Set<number>();

    const config = {
      excludeProperNouns: context.config.excludeProperNounsFromJouyouKanji,
      excludeJinmeiKanji: context.config.excludeJinmeiKanji ?? true,
      excludePlaceNames: context.config.excludePlaceNames ?? true
    };

    // 常用漢字外の漢字を検出
    const matches = this.findNonJouyouKanji(
      context.documentText,
      tokens,
      config
    );

    // 各検出結果に対して診断を生成
    for (const match of matches) {
      const jouyouForm = context.config.proofreadingOldKanjiSuggestions
        ? getJouyouFormOfOldKanji(match.kanji)
        : undefined;
      if (context.config.proofreadingOldKanjiOnly && !jouyouForm) {
        continue;
      }
      const hasVariationSelector = hasVariationSelectorAt(context.documentText, match.position + match.kanji.length);
      const reading = hasVariationSelector || jouyouForm
        ? undefined
        : match.wordReading ?? getContextualWordReading(context.documentText, match);
      if (reading && reportedWordStarts.has(reading.start)) {
        continue;
      }
      const start = reading?.start ?? match.position;
      let message: string;
      let suggestions: string[];
      if (hasVariationSelector) {
        message = `「${match.kanji}」には異体字セレクターが付いています。字体を確認してください。`;
        suggestions = [];
      } else if (jouyouForm) {
        message = `「${match.kanji}」は常用漢字表の索引で「${jouyouForm}」の参考字体として併記されています。固有名詞などの表記に注意して変更を検討してください。`;
        suggestions = [`「${jouyouForm}」に変更する（常用漢字表の字体）`];
      } else if (reading) {
        reportedWordStarts.add(reading.start);
        const replacements = [reading.replacement, ...(reading.alternatives ?? [])];
        const forms = replacements.map(replacement => `「${replacement}」`);
        message = `「${match.kanji}」は常用漢字表にありません。「${reading.word}」は${forms.join('または')}と書くことを検討してください。`;
        suggestions = forms.map(form => `${form}に変更する`);
      } else {
        message = this.createDiagnosticMessage(match);
        suggestions = this.createSuggestions(match);
      }

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: start },
          end: { line: 0, character: start + (reading?.word ?? match.kanji).length }
        },
        message,
        code: 'jouyou-kanji',
        ruleName: this.name,
        suggestions,
        severity: DiagnosticSeverity.Information
      }));
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableJouyouKanji;
  }
}
