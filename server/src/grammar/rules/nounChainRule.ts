/**
 * NounChainRule
 * 名詞の連続を検出する
 * Feature: remaining-grammar-rules
 * 要件: 10.1, 10.2, 10.3
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  NounChain
} from '../../../../shared/src/advancedTypes';
import { isBlank } from '../../utils/stringUtils';
import { enclosingReference, inBranchedReference, inCulturalName, inReferencedTitle, overlapsDocumentNumber } from '../documentReferences';
import { hasMultipleProcedures, inQuantileName, isDefinedTerm, isNamedCompound, isQuantity, isQuotedPolicyTitle } from './nounChainCompounds';
import { isSplitNarabini } from './officialConjunctions';

// 算用数字と漢数字を含む日付、法令番号、発出文書の定型を扱う。
const ERA = '(?:明治|大正|昭和|平成|令和)';
const ERA_LIMIT = new RegExp('^' + ERA + '以[降前後]$', 'u');
const NUMBER = '[0-9０-９〇零一二三四五六七八九十百千万]';
const YEAR = `(?:${ERA}?(?:元|${NUMBER}{1,8})|同|翌|前|毎|本|当)年`;
const DURATION = `${NUMBER}{1,8}(?:年|[か箇ヶ]?月|日|週|時|分|秒)間?`;
const DURATION_LIMIT = new RegExp(`^${DURATION}(?:以上|以内|以下|未満)$`, 'u');
const MONTH = `${YEAR}(?:${NUMBER}{1,3}|同)月`;
const DATE = `${MONTH}${NUMBER}{1,3}日`;
const TIME = `(?:午前|午後)?${NUMBER}{1,3}時(?:半|${NUMBER}{1,3}分(?:${NUMBER}{1,3}秒)?)?(?:頃|ごろ|現在)?`;
const DATED_EXPRESSION = new RegExp(
  `^${YEAR}代(?:前半|後半|初頭|中頃|末期)?$|` +
  `^(?:${DATE}${TIME}|${TIME}|\\p{Script=Han}{2,4}後${DURATION}|${YEAR}度予算|${MONTH}末日|${YEAR}度?(?:総人口|人口|世帯数|出生数|死亡数)|` +
  `(?:${YEAR}度?|${MONTH})分[\\p{Script=Han}\\p{Script=Katakana}]{1,8}(?:料|費|金|額|税)|` +
  `${DATE}(?:\\p{Script=Han}{1,5}議会?|委員会)(?:決定|決議|了解)|` +
  `${YEAR}度(?:策定|制定|実施|公表|作成)|` +
  `(?:${YEAR}度?(?:末|初|中|当初|末日|初日)?|${MONTH}(?:末|初|中|末日|初日|[初上中下]旬)?|${DATE}|(?:${NUMBER}{1,3}|同)月${NUMBER}{1,3}日)` +
  `(?:分?以(?:前|後|降)(?:適用|最初|最後|\\p{Script=Han}{2}分)?|前後?|後|頃|ごろ|現在|時点|分|号|` +
  `付け?(?:通達|通知|告示|公告|決定)?|発行|刊行|施行|公布|改正|限り|当時|当日|翌日)?)$`, 'u'
);
// 「第」は接頭詞、「の」は助詞に分かれる一方、条項番号や別表の枝番が
// 複数続いて一つの名詞列になる辞書もある。記号の連続は単位ごとに照合する。
const CITATION_UNIT = `第${NUMBER}{1,8}[編章節款目条項号](?:の${NUMBER}{1,8}){0,3}`;
const ANNEX = `(?:別表|別紙|別記|別添|附表|付表|様式|表)(?:様式)?第?${NUMBER}{1,8}(?:号|表)?`;
const NUMBERED_REFERENCE = new RegExp(
  `^(?:(?:同法|同令|法|令|附則)?(?:(?:${CITATION_UNIT}){1,6}|${ANNEX})` +
  `(?:附則|本文|ただし書|各項|各号|[上下中]欄[ァ-ヺ]?|[前後]段|備考|別表|別記|様式|表|関係|中|[イロハニホヘトチリヌルヲ])?|` +
  `第?${NUMBER}+号施行日(?:以?[前後]|以降)?|` +
  `(?:様式第${NUMBER}+号?|第${NUMBER}+号(?:の${NUMBER}+)?様式)(?:別表|別紙|備考)?)$`, 'u'
);
const AUTHORITY = '[\\p{Script=Han}]{1,32}(?:省|庁|都|道|府|県|市|区|町|村)';
const ISSUER = `${AUTHORITY}[\\p{Script=Han}]{0,32}`;
const DATED_CREDIT = new RegExp(
  `^${DATE}(?:${AUTHORITY}(?:\\p{Script=Han}{1,16}(?:局|部|課|室|委員会))?|` +
  `[\\p{Script=Han}々ァ-ヺー]{1,24}(?:[・･][\\p{Script=Han}々ァ-ヺー]{1,16}){0,3}` +
  '(?:本部|委員会|協議会|会議|審議会|総会|議会|大臣|長官|知事|市長|町長|村長|局長|委員長))' +
  '(?:取りまとめ|とりまとめ|決定|決議|了承|公表|発表|策定|作成|調査|集計|裁定|認可|答申)$', 'u'
);
const DOCUMENT_KIND = '(?:法律|政令|勅令|(?:[\\p{Script=Han}]{1,24})?(?:省令|府令|規則|条例|告示|訓令))';
const REFERENCE_YEAR = `${ERA}(?:元|${NUMBER}{1,4})年`;
const STATUTE_REFERENCE = new RegExp(
  `^(?:[（(]?第${NUMBER}{1,8}(?:条|項|号|章)|[（(]${REFERENCE_YEAR}${DOCUMENT_KIND}第)`, 'u'
);
const DATED_NOTICE = new RegExp(
  `^(?:${REFERENCE_YEAR}${DOCUMENT_KIND}|${DATE}付け?${ISSUER}(?:長|官|知事)通知)$`, 'u'
);
// 年月だけを記した共同発表や、括弧に入れずに記した答申・決議も文書の種別まで照合する。
const DATED_SOURCE = new RegExp(
  '^' + MONTH + '(?:' + NUMBER + '{1,3}日)?(?:' +
  AUTHORITY + '(?:[・･]' + AUTHORITY + '){0,3}(?:告示|通知|通達|発表|策定|公表|作成)|' +
  '[\\p{Script=Han}ァ-ヺー]{1,28}(?:委員会|審議会|協議会|総会|会議|議会)(?:答申|決定|決議|報告|意見書))', 'u'
);
const DATED_CODE = new RegExp(
  '^' + DATE + '(?:付け?)?\\p{Script=Han}{1,8}[０-９0-9]{1,6}[-―‐－−][０-９0-9]{1,6}(?:号)?(?=[）)」』、，。])', 'u'
);
const NUMBERED_NOTICE = new RegExp(
  `(?:${DATE}(?:付け?)?[０-９0-9]{0,4}\\p{Script=Han}{1,12}|${REFERENCE_YEAR}\\p{Script=Han}{1,12}発)` +
  `[０-９0-9]{0,8}第(?:${NUMBER}|[ \\t　]){1,20}号(?:${ISSUER}(?:・\\p{Script=Han}{1,24}){0,2}(?:長|官|知事)通知)?`, 'u'
);
const ZONING_CATEGORY = new RegExp(
  `^第${NUMBER}+種(?:[低中高]+層)?(?:住居|住宅|商業|工業)(?:専用)?地域$`, 'u'
);

// 参照先の名称や発出番号の途中に助詞を挿入すると、原典と照合できなくなる。
function isFormalReference(document: string, start: number, end: number): boolean {
  const text = document.slice(start, end);
  if (text.length <= 64 && !hasMultipleProcedures(text) &&
      (inCulturalName(document, start, end) || inReferencedTitle(document, start, end) ||
       inBranchedReference(document, start, end))) return true;
  // 「第」で分かれる発出記号の前半と、番号に役職・通知が直結する後半。
  // 番号の一部と重なるだけで後ろの長い作業列を除外しない。
  if (text.length <= 48 && overlapsDocumentNumber(document, start, start + 1) && !hasMultipleProcedures(text) &&
      (overlapsDocumentNumber(document, end - 1, end) ||
       /^[0-9０-９〇一二三四五六七八九十百千万]{1,14}号\p{Script=Han}{1,24}(?:長|官|知事)通知$/u.test(text))) return true;
  // 「第」は接頭詞に分割されるため、判定時だけ名詞列の直前を含める。
  const numberedText = start > 0 && document[start - 1] === '第' ? `第${text}` : text;
  // 「第○次」と行政区画を冠する計画名。計画の後に続く作業名は含めない。
  if (/^第[0-9０-９一二三四五六七八九十百]{1,4}次[\p{Script=Han}々ヶァ-ヺー]{1,12}[都道府県市区町村][\p{Script=Han}ァ-ヺー]{0,16}(?:計画|構想|戦略|大綱)$/u.test(numberedText) &&
      !hasMultipleProcedures(text)) return true;
  if (NUMBERED_REFERENCE.test(numberedText) || ZONING_CATEGORY.test(numberedText) || DATED_NOTICE.test(text)) return true;
  // 出典の括弧書きは、日付・発出元・公表等の行為がそろう場合に限る。
  const note = enclosingReference(document, start, end, 'note');
  if (note && DATED_CREDIT.test(note.value) && !hasMultipleProcedures(note.value)) return true;
  const after = document.slice(end, end + 160);
  if (!hasMultipleProcedures(text) && text.length <= 60) {
    const source = DATED_SOURCE.exec(text + after) ?? DATED_CODE.exec(text + after);
    if (source && source[0].length >= text.length) return true;
  }
  if (/(?:規則|条例|令)別(?:記|紙)$/u.test(text) && /^第[0-9０-９一二三四五六七八九十百]+号/u.test(after)) return true;
  if (/(?:法|令|条例|規則)$/u.test(text) && /^[（(](?:次|前|本)[条項号章節]において「[^「」。\r\n]+」という/u.test(after)) return true;
  if (/(?:法|法律|令|条例|規則|基準|規程|要綱)$/u.test(text) && STATUTE_REFERENCE.test(after)) return true;
  if (/(?:法|法律|計画|基準|指針)等?$/u.test(text) &&
      /^(?:の(?:相当規定|規定|施行|改正|適用|附則|一部を改正|定めるところ)|に(?:基づ|定め|規定)|を(?:改正|公布|施行|策定))/u.test(after)) return true;
  if (/(?:法|法律|政令|条例|規則)(?:施行日(?:以?[前後]|以降)|施行細則|施行令附則)$/u.test(text)) return true;
  if (/(?:法|法律|政令|省令|府令|条例|規則|規程|条約|協定|号)附則$/u.test(text)) return true;
  if (/(?:政令|省令|府令|施行令|規則|条例|規程|勅令|年法律)(?:等|別表|(?:別紙|別記)?様式)?$/u.test(text)) return true;
  // 旧法令の片仮名の助詞・動詞まで名詞列として解析される場合がある。
  if (/ニ(?:関スル|依ル|於ケル).{0,32}(?:法律|命令|規則|条例)$/u.test(text)) return true;
  // 定義文では定義語と「という」「をいう」の両端を確認する。
  if (/^とは[、，]?[^。！？\r\n]*を(?:いう|言う)/u.test(after) ||
      /^[（(]以下(?:この(?:法律|政令|省令|条例|規則|[編章節款目条項号])において)?(?:単に)?「[^「」。\r\n]+」という/u.test(after)) return true;
  // 「〜に関する…について」と引用した通知名を保持する。
  const opening = /([「『])([^「」『』。\r\n]*)$/u.exec(document.slice(Math.max(0, start - 160), start));
  const closing = /^([^「」『』。\r\n]*)([」』])/u.exec(document.slice(end, end + 160));
  if (opening && closing && closing[2] === (opening[1] === '「' ? '」' : '』')) {
    const title = opening[2] + text + closing[1];
    // 題名の末尾まで続く名詞列だけが対象。題名の途中で切れた作業列は残す。
    if (!closing[1] && isQuotedPolicyTitle(title)) return true;
    if (/(?:条約|協定|覚書|協定書|契約書)$/u.test(title) && !hasMultipleProcedures(title) &&
        /^[」』]を(?:結[んぶび]|締結|調印|改定|更新)/u.test(after)) return true;
    // 条例名に「の」や平仮名の事業名を含むと、名詞列は題名の途中で終わる。
    if (title.length <= 64 && /^[\p{L}\p{N}々ー]{2,}(?:条例|規則|要綱|規程)$/u.test(title) &&
        !hasMultipleProcedures(title) && /^(?:を(?:制定|公布|改正|施行|廃止)|に(?:基づ|定め|規定)|の(?:施行|改正|制定|規定))/u.test(
          after.slice(closing[0].length))) return true;
    if (/^第[0-9０-９一二三四五六七八九十百]+[条項号]改正[前後].+(?:法|令|条例|規則)$/u.test(title) &&
        /^[」』]という/u.test(after)) return true;
    if (!opening[2] && !closing[1] && (/^[」』]とは[、，]?[^。！？\r\n]*をいう/u.test(after) ||
        (/以下(?:単に)?[「『]$/u.test(document.slice(Math.max(0, start - 5), start)) && /^[」』]という/u.test(after)))) return true;
    if (/(?:について|申(?:込|請)書|届(?:出)?書|証明書|報告書|調査書|計画書|規程|要領|要綱|指針|一覧表|早見表|対照表)$/u.test(title)) return true;
  }
  // 対象を限定する制度上の複合語と影響調査・調査書の名称を保持する。
  if (/^(?:\p{Script=Han}{2,}等?影響(?:評価|調査)(?:書)?|\p{Script=Han}{2,}等対象[\p{Script=Han}\p{Script=Katakana}]*サービス)$/u.test(text)) return true;
  // 漢数字や全角数字の途中で名詞列が切れる場合も、発出日と文書番号の両方を確かめる。
  const base = Math.max(0, start - 36);
  const nearby = document.slice(base, end + 80);
  const citation = NUMBERED_NOTICE.exec(nearby);
  if (citation && base + citation.index <= start && end <= base + citation.index + citation[0].length) return true;
  if (/(?:基本|保険|対策|措置|防止|管理|保護|支給|共済|組合|通則|活用|促進|復興|整備|事業|特措|福祉|機構|改正|援護)法等?$/u.test(text)) return true;
  if (/^(?:[0-9０-９一二三四五六七八九十〇]+号)?[一-龠]{1,10}(?:省|庁)[一-龠]{1,18}(?:局長|課長)(?:通知)?$/u.test(text)) return true;
  if (/(?:局長|課長)連名通知$/u.test(text)) return true;
  return /(?:保険(?:団体連合会|中央会)|診療報酬支払基金|ウイルス感染症|インフルエンザ等感染症)$/u.test(text);
}

/**
 * 具体的な分割案は、形態素列が検出条件を満たした場合に限り使用する。
 */
const NOUN_CHAIN_SUGGESTIONS: Map<string, string> = new Map([
  ['東京都渋谷区松濤一丁目住所', '「東京都渋谷区松濤一丁目の住所」のように助詞を挿入'],
  ['品質管理体制強化計画書', '「品質管理体制の強化計画書」のように分割'],
  ['情報システム管理者連絡先', '「情報システム管理者の連絡先」のように分割'],
  ['顧客満足度向上施策検討会議', '「顧客満足度向上のための施策検討会議」のように分割']
]);

/**
 * 名詞連続検出ルール
 */
export class NounChainRule implements AdvancedGrammarRule {
  name = 'noun-chain';
  description = '名詞の連続による読みにくさを検出します';

  private hasWordChars(text: string): boolean {
    // 全角英数字も名詞列に含め、日付・文書番号・分類記号の途中で分割しない。
    return /[0-9０-９A-Za-zＡ-Ｚａ-ｚ〇\u3040-\u30FF\u3400-\u9FFF]/.test(text);
  }

  private isSymbolLikeNounToken(token: Token): boolean {
    return token.isNoun() && !this.hasWordChars(token.surface);
  }

  private shouldIgnoreInMarkdownLink(text: string, startOffset: number, endOffset: number): boolean {
    const clamp = (n: number) => Math.max(0, Math.min(n, text.length));
    const start = clamp(startOffset);
    const end = clamp(endOffset);
    if (end <= start) {
      return false;
    }

    // 1行内のインラインリンク `[text](url)` / 参照リンク `[text][id]` は名詞連続の対象外とする
    const lineStart = Math.max(text.lastIndexOf('\n', start - 1), text.lastIndexOf('\r', start - 1)) + 1;
    let lineEnd = text.indexOf('\n', start);
    const crEnd = text.indexOf('\r', start);
    if (lineEnd === -1 || (crEnd !== -1 && crEnd < lineEnd)) {
      lineEnd = crEnd;
    }
    if (lineEnd === -1) {
      lineEnd = text.length;
    }

    const line = text.slice(lineStart, lineEnd);

    const inlineLinkRe = /\[[^\]\r\n]+\]\((?:\\.|[^)\r\n])+\)/g;
    const refLinkRe = /\[[^\]\r\n]+\]\[[^\]\r\n]+\]/g;

    const overlapsAny = (re: RegExp): boolean => {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(line))) {
        const mStart = lineStart + (match.index ?? 0);
        const mEnd = mStart + match[0].length;
        if (start < mEnd && end > mStart) {
          return true;
        }
      }
      return false;
    };

    return overlapsAny(inlineLinkRe) || overlapsAny(refLinkRe);
  }

  private shouldIgnoreAsLabel(text: string, startOffset: number, endOffset: number): boolean {
    const clamp = (n: number) => Math.max(0, Math.min(n, text.length));
    const start = clamp(startOffset);
    const end = clamp(endOffset);
    if (end <= start) {
      return false;
    }

    // 行頭（ブロッククォート/箇条書きマーカーを除いた先頭）に現れる「ラベル: 説明」形式は許容する
    // 例: **IPA辞書内蔵**: npm installだけですぐに使えます
    const lineStart = Math.max(
      text.lastIndexOf('\n', start - 1),
      text.lastIndexOf('\r', start - 1)
    ) + 1;
    let lineEnd = text.indexOf('\n', start);
    const crEnd = text.indexOf('\r', start);
    if (lineEnd === -1 || (crEnd !== -1 && crEnd < lineEnd)) {
      lineEnd = crEnd;
    }
    if (lineEnd === -1) {
      lineEnd = text.length;
    }

    const line = text.slice(lineStart, lineEnd);
    let contentLocalIndex = line.search(/[^\t ]/);
    if (contentLocalIndex === -1) {
      return false;
    }

    // 先頭のブロッククォート/箇条書きマーカーは除外してラベル判定する（MarkdownFilter がマーカーを保持するため）
    const listMatch =
      line.match(/^(\s*(?:>\s*)*)(\s*[-*+]\s+)/) ||
      line.match(/^(\s*(?:>\s*)*)(\s*\d+\.\s+)/);
    if (listMatch) {
      contentLocalIndex = listMatch[1].length + listMatch[2].length;
    } else {
      const blockquoteMatch = line.match(/^\s*(?:>\s*)+/);
      if (blockquoteMatch) {
        contentLocalIndex = blockquoteMatch[0].length;
      }
    }
    while (contentLocalIndex < line.length && /[ \t]/.test(line[contentLocalIndex])) {
      contentLocalIndex++;
    }

    const contentStart = lineStart + contentLocalIndex;

    // チェーンが行頭ラベルの範囲外（途中から始まっている）なら対象外
    if (start < contentStart) {
      return false;
    }

    const restOfLine = text.slice(contentStart, lineEnd);
    const colonMatch = /[:：]/.exec(restOfLine);
    if (!colonMatch || colonMatch.index === undefined) {
      return false;
    }

    const colonLocalIndex = colonMatch.index;
    if (colonLocalIndex > 40) {
      return false;
    }

    const colonOffset = contentStart + colonLocalIndex;
    if (colonOffset + 1 < end) {
      return false;
    }

    // チェーンがラベル範囲内に収まっていないなら対象外
    if (start > colonOffset + 1) {
      return false;
    }

    const label = restOfLine.slice(0, colonLocalIndex);
    if (/[ \t]/.test(label)) {
      return false;
    }

    let core = label;
    if ((core.startsWith('**') && core.endsWith('**')) || (core.startsWith('__') && core.endsWith('__'))) {
      core = core.slice(2, -2);
    }
    if (isBlank(core)) {
      return false;
    }

    return true;
  }

  /**
   * テキストから名詞連続を検出
   * @param text テキスト
   * @param tokens トークンリスト
   * @param threshold 閾値
   * @returns 検出された名詞連続のリスト
   */
  detectNounChains(text: string, tokens: Token[], threshold: number): NounChain[] {
    const results: NounChain[] = [];

    let consecutiveNouns: Token[] = [];
    const flush = () => {
      if (consecutiveNouns.length === 0) return;
      const nouns = consecutiveNouns;
      consecutiveNouns = [];
      if (nouns.length < threshold) return;
      const start = nouns[0].start;
      const end = nouns[nouns.length - 1].end;
      results.push({
        nouns,
        chainLength: nouns.length,
        range: {
          start: { line: 0, character: start },
          end: { line: 0, character: end }
        },
        suggestion: NOUN_CHAIN_SUGGESTIONS.get(text.slice(start, end))
          ?? '名詞の間に助詞を挿入して読みやすくしてください'
      });
    };

    for (const [index, token] of tokens.entries()) {
      // 列挙の「その他」や配分の「それぞれ」が名詞でも、両側の名詞列は独立して検査する。
      if (!token.isNoun() || this.isSymbolLikeNounToken(token) || token.surface === 'その他' ||
          (token.surface === '並び' && isSplitNarabini(tokens, index)) ||
          (token.surface === 'それぞれ' && token.posDetail1 === '副詞可能')) {
        flush();
        continue;
      }
      // 除外区間や空白をまたいで別の名詞列を連結しない。
      if (consecutiveNouns.length && consecutiveNouns[consecutiveNouns.length - 1].end !== token.start) flush();
      // 日付の境界で区切り、後ろに続く代名詞や作業の説明は別に数える。
      if (consecutiveNouns.length && token.posDetail1 === '代名詞' &&
          /^以[降前後]$/u.test(consecutiveNouns[consecutiveNouns.length - 1].surface) &&
          DATED_EXPRESSION.test(text.slice(consecutiveNouns[0].start, token.start))) flush();
      // 「税法上経済的な」の「上」は法令の適用範囲を示し、後ろの修飾語とは別の句になる。
      if (token.surface === '上' && token.posDetail2 === '副詞可能' &&
          /(?:法|法律|条例|政令|規則)$/u.test(consecutiveNouns[consecutiveNouns.length - 1]?.surface ?? '')) {
        flush();
        continue;
      }
      // 旧表記「行つた」「持つた」が名詞二語に分かれる場合は、被修飾語から数え直す。
      if (token.surface === 'つた' && consecutiveNouns.length === 1 &&
          /^\p{Script=Han}$/u.test(consecutiveNouns[0].surface) && tokens[index - 2]?.pos === '助詞') {
        consecutiveNouns = [];
        continue;
      }
      if (!/[・･、，]/u.test(token.surface)) {
        consecutiveNouns.push(token);
        // 年代の後に続く名詞句と、地域を続けて数える「十ヶ町四門前」の二項を分ける。
        if ((/^以[降前後]$/u.test(token.surface) && token.end - consecutiveNouns[0].start === 4 &&
             ERA_LIMIT.test(text.slice(consecutiveNouns[0].start, token.end))) ||
            (token.posDetail2 === '地域' && token.posDetail1 === '接尾' && consecutiveNouns.length >= 3 &&
             /^[か箇ヶケ]$/u.test(tokens[index - 1].surface) && tokens[index - 2].posDetail1 === '数' &&
             tokens[index + 1]?.posDetail1 === '数' && tokens[index + 1].start === token.end)) {
          flush();
          continue;
        }
        // 「三日以上機械を動かす」では期間と目的語は別の句。
        // 期間の後ろの長い名詞列は改めて閾値を判定する。
        if (/^(?:以上|以内|以下|未満)$/u.test(token.surface) &&
            token.end - consecutiveNouns[0].start <= 16 &&
            DURATION_LIMIT.test(text.slice(consecutiveNouns[0].start, token.end))) flush();
        continue;
      }

      // 未知の片仮名語では、中黒も同じ形態素に含まれ得る。左右を個別に診断する。
      let offset = 0;
      for (const part of token.surface.split(/[・･、，]/u)) {
        if (offset > 0) flush();
        const start = token.start + offset;
        if (part) consecutiveNouns.push(new Token({ ...token, surface: part, start, end: start + part.length }));
        offset += part.length + 1;
      }
    }
    flush();

    return results;
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const threshold = context.config.nounChainThreshold;
    const errors = this.detectNounChains(context.documentText, tokens, threshold);
    // 定義の出現順を守り、同じ解析インスタンスで別文書を検査しても引き継がない。
    const definedTerms = new Set<string>();

    for (const error of errors) {
      const startOffset = error.range.start.character;
      const endOffset = error.range.end.character;
      const chain = context.documentText.slice(startOffset, endOffset);
      const date = context.documentText[startOffset - 1] === 'の' ? chain.replace(/^(?:うち|内)/u, '') : chain;
      const before = context.documentText.slice(Math.max(0, startOffset - 80), startOffset);
      const after = context.documentText.slice(endOffset, endOffset + 112);
      // 「…日以後開始する」等では直後のサ変動詞の語幹も名詞として解析される。
      const last = error.nouns[error.nouns.length - 1];
      const dateWithPredicate = (last.posDetail1 === 'サ変接続' && /^(?:する|すべき|し[たてまな]|され)/u.test(after) ||
        last.posDetail1 === '形容動詞語幹' && after.startsWith('に')) &&
        DATED_EXPRESSION.test(date.slice(0, -last.surface.length));
      if (isDefinedTerm(chain, before, after)) definedTerms.add(chain);
      if (definedTerms.has(chain) || (definedTerms.size && definedTerms.has(chain.replace(/^当該/u, '').replace(/等$/u, ''))) ||
          DATED_EXPRESSION.test(date) || dateWithPredicate || isQuantity(chain, after, error.nouns) ||
          inQuantileName(context.documentText, startOffset, endOffset) ||
          isNamedCompound(error.nouns, chain, after, before) ||
          isFormalReference(context.documentText, startOffset, endOffset)) {
        continue;
      }
      if (this.shouldIgnoreAsLabel(context.documentText, startOffset, endOffset)) {
        continue;
      }
      if (this.shouldIgnoreInMarkdownLink(context.documentText, startOffset, endOffset)) {
        continue;
      }
      diagnostics.push(new AdvancedDiagnostic({
        range: error.range,
        message: `名詞が連続して読みにくくなっています。${error.suggestion}`,
        code: 'noun-chain',
        ruleName: this.name,
        suggestions: [error.suggestion]
      }));
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableNounChain;
  }
}
