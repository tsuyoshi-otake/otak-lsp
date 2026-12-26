import { Diagnostic, DiagnosticSeverity, Token } from '../../../shared/src/types';
import { BracketRangeDetector } from '../proofreading/bracketRangeDetector';
import { overlapsDocumentNumber } from '../grammar/documentReferences';
import { offsetToLineAndCharacter } from '../utils/lineStarts';
import { anyRangeOverlaps, buildMaskedTextByMaskRanges, normalizeRanges } from '../utils/rangeSweep';
import type { NounSentence, NounService, NounSuggestion } from './types';

// モデル側のトークン上限とは別に、極端に長い文はワーカーに転送しない。
const MAX_SENTENCE_LENGTH = 1024;
const MAX_SENTENCES = 32;
const KANJI = /^[\p{Script=Han}々]+$/u;
const READING = /^[ァ-ヺー]+$/u;

// 表記から親の兄弟姉妹の年齢関係までは推定できない。関係が明記された場合だけ候補を残す。
const RELATIVES = new Set(['叔父', '叔母', '伯父', '伯母']);
const HUMAN_MARKER = /^(?:[はがとにもの]|さん|様|たち|達)/u;
const PERSON_ACTION = /^(?:と|が|は|も)[^。]{0,14}(?:調べ|確認|確かめ|選[ぶびん]|比べ|話[すし]|聞[くい]|見[るたて]|伝え|判断|説明|講義|指導|申請|担当|注文|同行|向か|受け|立[つちっ]|学[ぶびん]|決め|教え|述べ|知[るりっ]|報告|移動|通[ういっ]|尋ね)/u;

// 同音でも原語の用法を裏付ける修飾・述語がある場合、その用法と両立しない
// 候補だけを取り除く。根拠は推論と同じマスク済みの文の、同じ節から取る。
function conflictsWithUsage(sentence: string, a: number, b: number, original: string, word: string): boolean {
  const before = sentence.slice(Math.max(0, a - 32), a).split(/[、，\s「」『』（）]/u).pop() ?? '';
  const after = sentence.slice(b, b + 32).split(/[、，\s「」『』（）]/u)[0];
  if (RELATIVES.has(original) && HUMAN_MARKER.test(after)) {
    if (RELATIVES.has(word)) {
      const relation = /(?:父親?|母親?|両親)の(兄|姉|弟|妹)(?:である|にあたる|に当たる|の)?$/u.exec(before);
      return !relation || word !== ({ 兄: '伯父', 姉: '伯母', 弟: '叔父', 妹: '叔母' } as Record<string, string>)[relation[1]];
    }
    if (/^小[父母]$/u.test(word)) return !/(?:近所|向かい|隣|店|見知らぬ人)の$/u.test(before) || !after.startsWith('さん');
  }
  switch (original) {
    case '当初':
      // 「当初に決めた」「開設当初から」など、時点を示す用法を場所に置き換えない。
      return word === '当所' && (/^(?:から|より|は|の(?:予定|計画|見込|予算|目標|段階)|に(?:[一-鿿]{2,8}され|[一-鿿]{2,8}した|決め|定め))/u.test(after)
        || /(?:発足|当選|開設|創業|契約|設立|入社|開始|導入|年度|計画)$/u.test(before));
    case '弊社':
    case '当社':
    case '貴社':
      return /^(?:兵舎|平射|透写|謄写|投射|汽車|記者|帰社)$/u.test(word) &&
        /^の(?:[一-龠]{0,8}(?:長|員|担当者|責任者|代表|事業|製品|商品|サービス|取引先|営業所|支店|本社))/u.test(after);
    case '講師':
    case '所長':
    case '館長':
    case '後輩':
    case '祖父':
    case '父':
      // 「所長」と「署長」はいずれも役職。所属先を判断できないときは入れ替えない。
      if (original === '所長' && word === '署長') return HUMAN_MARKER.test(after) && !/(?:警察|消防|税務|労働基準監督)署?の?$/u.test(before);
      if (original === '講師' && /^(?:紅紫|公子)$/u.test(word)) {
        return PERSON_ACTION.test(after) && !/(?:王|皇帝|貴族|王族|王宮|世継ぎ|紫色|赤紫|色名|染料)/u.test(before);
      }
      return /^(?:光子|格子|初潮|官庁|管長|降灰|粗布|遅々)$/u.test(word) &&
        (PERSON_ACTION.test(after) || /^[はが][^。]{0,14}(?:上の理由で|制限|禁止|計算|求め|とどめを刺)/u.test(after));
    case '通行':
      return word === '通交' && /^(?:面|止め?|許可|禁止|規制|区分|料金|量|帯|路|人|車両)/u.test(after) ||
        word === '通航' && /^(?:面|人|車両|帯)/u.test(after) && !/(?:船|海峡|航路|運河)/u.test(before);
    case '収集':
      return word === '修習' && /^(?:所|場所|車|日|時間|区域|対象|袋|容器|運搬)/u.test(after);
    case '復元':
    case '復原':
      return /^(?:復原|復元)$/u.test(word) && /^(?:抽出|力|処理|手順|方法|作業)/u.test(after);
    case '委譲':
      return /^(?:以上|異常|移乗|移譲)$/u.test(word) &&
        (/(?:権限|業務|責任|処理|操作|オブジェクト|依頼)/u.test(before) ||
         /^(?:の(?:手順|方法|仕組み|利点|欠点|例|導入|解説|基本|実施例|具体例|評価項目|適用例|実装)|を(?:実施|採用|適用|試|学|検討|行う)|と(?:いう|呼|して紹介|して説明)|が適し)/u.test(after));
    case '町':
      return word === '待' && /^の(?:申込|申請|予約|手続|案内|窓口|広報|役場)/u.test(after);
    case '検討':
      return word === '軒灯' && /^に(?:必要|要する|使う|用いる)/u.test(after);
    case '解説':
      return word === '回折' && /^の(?:直後|直前|すぐ下|すぐ上|末尾|冒頭)/u.test(after);
    case '天':
    case '地':
      // 組版でいう「天」「地」は紙面の上端・下端に対応している。
      return /^(?:点|池|値|知)$/u.test(word) && /(?:組版|誌面|紙面|書籍|ページ)/u.test(before + after) &&
        (original === '天' ? /上端|上部/u : /下端|下部/u).test(before + after);
    case '会場':
      return /^(?:回状|開城)$/u.test(word) && /^(?:を(?:お知らせ|案内|ご案内|変更|予約|確保)|が(?:よい|いい|良い|広い))/u.test(after);
    case '支所':
      return /^(?:支署|司書)$/u.test(word) && /(?:市内|県内|区内|町内|村内|市役所|町役場|役場)の$/u.test(before) &&
        /^(?:で|に)[^。]{0,15}(?:届|交付|配布|受理|申請|証明書)/u.test(after);
    case '兄弟':
      return word === '鏡台' && /^で(?:一緒に|協力して|[^。]{0,14}を(?:する|し[たてま]))/u.test(after);
    case '八方':
      return word === '発砲' && /^奔走/u.test(after);
    case '課題':
      return word === '花台' && /^で(?:使[ういっ]|用い|必要)/u.test(after) && !/(?:植木|園芸|花壇|鉢|花屋|生け花)/u.test(before);
    case '申請':
      return /^(?:真性|真正|神性|親政|新生|新星)$/u.test(word) &&
        /^を(?:思い立|行[ういっ]|提出|受け付け|取り下げ|却下|承認|審査|許可|検討|準備|済ま)/u.test(after);
    case '表題':
    case '標題':
      return /^(?:表題|標題)$/u.test(word) && /(?:節|章|本|項目|記事|論文|図|表|文書|ページ)の$/u.test(before);
    case '科学':
      return /^(?:化学|歌学|家学)$/u.test(word) && /^を(?:学[ぶびん]|研究|教え|専攻)/u.test(after) &&
        !/(?:実験|化合物|物質|分子|反応|有機|無機|物理|分析)/u.test(before + after);
    case '商品':
      return word === '小品' && /^(?:ページ|名|情報|一覧|番号|コード|価格|代金|券|カタログ|説明)/u.test(after);
    case '給水':
      return word === '汲水' && /^(?:計画|設備|管|区域|施設|車|所|制限)/u.test(after);
    case '高原':
      return /^(?:光源|広原|抗原)$/u.test(word) && /^の(?:観測点|気温|標高|気候|牧場|風景|植物|空気|湿度)/u.test(after);
    case '昨日':
      return word === '帰納' && /^(?:見せ|訪れ|買[ういっ]|始め|終え|行[くきっ]|使[ういっ]|送[るりっ]|から|まで)/u.test(after);
    case '市場':
      return /^(?:私情|紙上|誌上)$/u.test(word) && /^(?:通り|価格|規模|調査|動向|価値|経済|占有率|取引)/u.test(after);
    case '清算':
      return /^(?:成算|生産)$/u.test(word) && /^が(?:無事に|すでに|全て)?(?:済[むみん]|完了|終了)/u.test(after);
    case '資料':
      return word === '試料' && /^にまとめ/u.test(after);
    case '故障':
      // 不運に別の災難が重なったことを嘆く用法。天候や地形の語だけでは絞らない。
      return word === '湖沼' && (
        /(?:車両|機器|装置|部品|機械|エンジン|パソコン)の$/u.test(before) ||
        (/(?:の上に|のうえに|に加え(?:て)?|に続いて|に重ねて)$/u.test(before) &&
         /^(?:とは|まで|も|が)[^。]{0,10}(?:災難|不運|困[るっ]|泣きっ?面|踏んだり|散々)/u.test(after))
      );
    case '忠告':
      return word === '中国' && (
        /^を(?:聞き入れ|聞き流|受け入れ)/u.test(after) ||
        (/(?:同じ|再三の|度重なる|何度もの|繰り返しの)$/u.test(before) &&
         /^(?:ばかり|を|も|で|は)[^。]{0,12}(?:うんざり|聞き飽き|耳に(?:たこ|タコ|胼胝)|言われ)/u.test(after))
      );
    case '交渉':
      return word === '校章' && (/(?:長引く|難航する|行き詰まった|(?:先|先行き|終わり|出口|決着|着地点)[がの]見えない)$/u.test(before) ||
        /^(?:が|は)(?:長引|難航|決裂|妥結|暗礁に乗り上げ)/u.test(after));
    case '生地':
      // 記事の題名にもなる比喩だけでは、布・食品と判断できない。
      return word === '記事' && (/(?:綿|麻|絹|木綿|毛織物|パン|クッキー|ケーキ)の$/u.test(before) &&
        /^を(?:裁断|裁つ|縫[ういっ]|こね|練[るっ]|焼[くい]|発酵)/u.test(after));
    default:
      return false;
  }
}

/** 本文と位置順の形態素を一度ずつたどる。文中の位置も文書と同じ UTF-16 単位。 */
function nounSentences(text: string, tokens: readonly Token[]): NounSentence[] {
  const sentences: NounSentence[] = [];
  let index = 0;
  for (const match of text.matchAll(/[^\r\n。！？]+[。！？]?/gu)) {
    const sentence = match[0];
    if (sentence.length > MAX_SENTENCE_LENGTH) continue;
    const start = match.index!;
    const end = start + sentence.length;
    const nouns: NounSentence['nouns'] = [];
    while (index < tokens.length && tokens[index].start < end) {
      const token = tokens[index++];
      if (token.start < start || token.end > end || token.pos !== '名詞' || token.posDetail1 === '固有名詞' ||
          !KANJI.test(token.surface) || !READING.test(token.reading) ||
          text.slice(token.start, token.end) !== token.surface ||
          overlapsDocumentNumber(sentence, token.start - start, token.end - start)) continue;
      nouns.push({ a: token.start - start, b: token.end - start, reading: token.reading });
    }
    if (nouns.length) sentences.push({ start, text: sentence, nouns });
    if (sentences.length === MAX_SENTENCES) break;
  }
  return sentences;
}

export async function analyzeNouns(
  service: NounService, uri: string, text: string, tokens: readonly Token[], checkInBrackets: boolean
): Promise<NounSuggestion[]> {
  if (!checkInBrackets) {
    // 括弧内の語は前後の名詞を判定する根拠にも使わない。
    const brackets = new BracketRangeDetector().detect(text);
    if (brackets.length) text = buildMaskedTextByMaskRanges(text, brackets);
  }
  const sentences = nounSentences(text, tokens);
  if (!sentences.length) return [];
  const results = await service.check(uri, sentences);
  if (!results.length) return [];

  // 推論に渡した名詞の範囲と一致する候補だけを、文書の位置順に採用する。
  const byStart = new Map(results.map(result => [result.a, result]));
  const accepted: NounSuggestion[] = [];
  for (const { start, text: sentence, nouns } of sentences) {
    for (const noun of nouns) {
      const a = start + noun.a;
      const b = start + noun.b;
      const result = byStart.get(a);
      if (!result || result.b !== b || !Array.isArray(result.suggestions)) continue;
      const original = text.slice(a, b);
      const suggestions = [...new Set(result.suggestions.filter(word =>
        typeof word === 'string' && word.trim().length > 0 && word !== original &&
        !conflictsWithUsage(sentence, noun.a, noun.b, original, word)
      ))].slice(0, 3);
      if (suggestions.length) accepted.push({ a, b, suggestions });
    }
  }
  return accepted;
}

/** 基本・高度・校正・辞書のどの診断とも重ならない箇所だけに候補を示す。 */
export function nounDiagnostics(
  results: readonly NounSuggestion[], text: string, lineStarts: number[], existing: readonly Pick<Diagnostic, 'range'>[]
): Diagnostic[] {
  const occupied = normalizeRanges(existing.map(({ range: { start, end } }) => ({
    start: lineStarts[start.line] + start.character,
    end: lineStarts[end.line] + end.character,
  })));
  const diagnostics: Diagnostic[] = [];
  for (const { a, b, suggestions } of results) {
    if (anyRangeOverlaps(occupied, a, b)) continue;
    diagnostics.push({
      code: 'homophone', source: 'otak-lsp-proofreading', severity: DiagnosticSeverity.Information,
      range: { start: offsetToLineAndCharacter(lineStarts, a), end: offsetToLineAndCharacter(lineStarts, b) },
      message: `「${text.slice(a, b)}」の変換を確認してください。文脈からは「${suggestions.join('」「')}」も考えられます。`,
      suggestions,
    });
  }
  return diagnostics;
}
