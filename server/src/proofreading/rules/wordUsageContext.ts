import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface ContextSuggestion {
  replacement: string;
  message: string;
}

const DURATION: ContextSuggestion = {
  replacement: 'まで',
  message: 'ある状態になるまで動作を続ける意味なら「まで」を使います。',
};
const DESTINATION: ContextSuggestion = {
  replacement: 'へ',
  message: '向かう先を表す助詞は「へ」と書きます。',
};
const TOPIC: ContextSuggestion = {
  replacement: 'は',
  message: '話題を示す助詞は「は」と書きます。',
};
const OBJECT: ContextSuggestion = {
  replacement: 'を',
  message: '動作の対象を表す助詞は「を」と書きます。',
};

const HEATING_METHOD = /^(?:弱火|中火|強火|とろ火|余熱|低温|高温|常温|流水|湯|水|蒸気|鍋|フライパン|オーブン|電子レンジ|冷蔵庫|冷凍庫)$/u;
const HEATING_ACTION = /^(?:煮|焼|蒸|加熱|温め|冷や|冷ま|ゆで|茹で|乾か|炊|炒め|揚げ|寝か|漬|保)/u;
const WAITING_ACTION = /^(?:待つ|待機|待ち合わせ|待ち受ける|待ち続ける|待ちぼうけ|雨宿り|休む|休憩|休息|避難|とどまる|留まる|佇む|たたずむ)$/u;
const LOCATION_END = /(?:受付|窓口|会場|入口|玄関|学校|室|駅|口|所|庁|館|門|屋|場|公園|本社|自宅|こちら|そちら|海外)$/u;
const MOTION_VERB = /^(?:持つ|越す|越える|行く|来る|進む|戻る|帰る|集まる|向かう|送る|運ぶ|届ける|入る|着く|立ち寄る)$/u;
const TIME_TOPIC = /^(?:今年|来年|昨年|本年|本日|今日|明日|昨日|今朝|今夜|今度|今週|来週|先週|今月|来月|先月|来春|今春|今回)$/u;
const OBJECT_VERB = /^(?:作る|描く|書く|読む|置く|取る|運ぶ|出す|入れる|付ける|開ける|閉める|見る|探す|受け取る)$/u;

// トークンのなかった経路では、頻出の語と直後の表層形を限定して同じ役割を推定する。
const FALLBACK_PATTERNS = [
  { pattern: /(?<=染み込む|しみ込む|火が通る|柔らかくなる|冷える|温まる|溶ける|乾く|煮える)で(?=(?:弱火|中火|強火|とろ火|余熱|流水|冷蔵庫)で(?:煮|焼|蒸|加熱|温め|冷や|冷ま|乾か|寝か|保))/gu, suggestion: DURATION },
  { pattern: /(?<=受付|窓口|玄関|会場|入口|学校|駅|自宅|こちら|そちら)え(?=お(?:持ち|越し|進み|戻り|入り)|向か|運[ぶびん]|送[るりっ]|戻[るりっ]|進[むみん]|行[くきっ]|来|届け|立ち寄)/gu, suggestion: DESTINATION },
  { pattern: /(?<=今年|来年|昨年|本日|今日|明日|昨日|今朝|今夜|今週|来週|先週|今月|来月|先月|今回)わ(?=\p{Script=Han})/gu, suggestion: TOPIC },
  { pattern: /(?<=絵|字|本|名前|写真|資料|文|紙|書類|地図|荷物|鍵|番号|部品)お(?=(?:作|描|書|読|置|取|運|出|入|付|開|閉)(?:[くるうつすむぶ]|っ[たて]|[いたしん][たて]|[いきりみしち]ま))/gu, suggestion: OBJECT },
];

function adjacent(text: string, left: Token | undefined, right: Token | undefined): right is Token {
  return left !== undefined && right !== undefined && left.end === right.start &&
    text.slice(left.start, left.end) === left.surface && text.slice(right.start, right.end) === right.surface;
}

/** 待ち時間の上限は「名詞（＋の＋名詞）で＋待機の動作」が続く場合に推定する。 */
function followedByWaiting(text: string, tokens: readonly Token[], start: number): boolean {
  let place = tokens[start];
  if (place?.pos !== '名詞') return false;

  for (let index = start + 1; index <= start + 4; index++) {
    const next = tokens[index];
    if (!adjacent(text, place, next)) return false;
    if (next.surface === 'で' && next.pos === '助詞' && place.pos === '名詞') {
      let actionIndex = index + 1;
      let action = tokens[actionIndex];
      if (!adjacent(text, next, action)) return false;
      if (action.pos === '副詞' && adjacent(text, action, tokens[actionIndex + 1])) action = tokens[++actionIndex];
      if (!WAITING_ACTION.test(action.baseForm)) return false;
      const lightVerb = tokens[actionIndex + 1];
      return action.pos === '動詞' || (action.pos === '名詞' && adjacent(text, action, lightVerb) && lightVerb.baseForm === 'する');
    }
    if (next.pos !== '名詞' && !(next.surface === 'の' && next.pos === '助詞')) return false;
    place = next;
  }
  return false;
}

// 「お読み」「お買い」は敬語を作るが、音便形の「読ん」「買っ」には付かない。
// 語彙を限定せずに調べる場合は、五段動詞・音便・過去の助動詞をすべて確かめる。
function followsObjectInPast(text: string, previous: Token, verb: Token, past: Token | undefined): boolean {
  // 「本」は接頭詞、「米」は国名と解析される場合がある。時を示す名詞や人名は広げない。
  const objectHead = previous.posDetail1 === '接尾' && previous.posDetail2 === '一般' ||
    previous.posDetail1 === '副詞可能' && !TIME_TOPIC.test(previous.surface) &&
      /^(?:結果|内容|原因|経緯|詳細|事実|事情|理由|方針|目的|現状|方法|経過)$/u.test(previous.surface) ||
    previous.posDetail2 === '地域' && previous.surface.length === 1 &&
      /^(?:買う|選ぶ|売る|洗う|炊く|研ぐ|運ぶ|配る)$/u.test(verb.baseForm);
  if (!(previous.isNoun() && (/^(?:一般|サ変接続)$/u.test(previous.posDetail1) ||
        objectHead || previous.baseForm === '*' && /^[ァ-ヶー]{3,}$/u.test(previous.surface)) ||
        previous.pos === '接頭詞' && previous.surface === '本')) return false;
  // 「待ったをかける」の名詞と、伝聞・時点を伴う動詞の過去形が同じ表層になる。
  if (verb.isNoun() && verb.surface === '待った' && adjacent(text, verb, past)) {
    return past.posDetail1 === '接尾' && /^(?:そう|時|際|後)$/u.test(past.surface);
  }
  if (!verb.isVerb() || verb.posDetail1 !== '自立' || !verb.conjugation.startsWith('五段') ||
      verb.conjugationForm !== '連用タ接続' || !/^\p{Script=Han}.*[っんい]$/u.test(verb.surface) ||
      !adjacent(text, verb, past) || past.pos !== '助動詞') return false;
  if (/^(?:着く|降る|止む|会う|鳴る|咲く|終わる|始まる|来る|死ぬ|眠る|立つ|帰る)$/u.test(verb.baseForm)) return false;
  return /[むぶぐ]$/u.test(verb.baseForm) ? past.baseForm === 'だ' : past.baseForm === 'た';
}

function candidate(text: string, tokens: readonly Token[], index: number): ContextSuggestion | undefined {
  const current = tokens[index];
  const previous = tokens[index - 1];
  const next = tokens[index + 1];
  if (!previous || !adjacent(text, previous, current) || !adjacent(text, current, next)) return undefined;

  if (current.surface === 'で' && current.pos === '助詞' && previous.pos === '動詞' && previous.baseForm === previous.surface) {
    if (followedByWaiting(text, tokens, index + 1)) return DURATION;
    const caseParticle = tokens[index + 2];
    const action = tokens[index + 3];
    if (HEATING_METHOD.test(next.surface) && adjacent(text, next, caseParticle) && caseParticle.surface === 'で' &&
        adjacent(text, caseParticle, action) && HEATING_ACTION.test(action.surface)) {
      return DURATION;
    }
  }

  if (current.surface === 'お' && followsObjectInPast(text, previous, next, tokens[index + 2])) return OBJECT;
  if (previous.pos !== '名詞') return undefined;

  if (current.surface === 'え' && LOCATION_END.test(previous.surface)) {
    const possibleVerb = next.surface === 'お' && adjacent(text, next, tokens[index + 2]) ? tokens[index + 2] : next;
    if (possibleVerb.pos === '動詞' && MOTION_VERB.test(possibleVerb.baseForm)) return DESTINATION;
  }

  if (current.surface === 'わ' && TIME_TOPIC.test(previous.surface) && /^\p{Script=Han}/u.test(next.surface)) return TOPIC;

  if (current.surface === 'お' && next.pos === '動詞' && OBJECT_VERB.test(next.baseForm)) {
    const following = tokens[index + 2];
    // 「写真お撮りになった」のように、直後の「お」が敬語を作っている場合は保護する。
    if (next.conjugationForm === '連用形' && (!adjacent(text, next, following) ||
        !(following.pos === '助動詞' && /^(?:た|たい|ます)$/u.test(following.baseForm) ||
          following.posDetail1 === '接続助詞' && following.surface === 'て'))) return undefined;
    return OBJECT;
  }

  return undefined;
}

export function checkWordUsageContext(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  const emit = (start: number, length: number, suggestion: ContextSuggestion) => {
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) return;
    diagnostics.push({
      code: 'kana-usage',
      severity: DiagnosticSeverity.Information,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + length) },
      message: suggestion.message,
      suggestions: [suggestion.replacement],
    });
  };

  if (tokens.length === 0) {
    for (const { pattern, suggestion } of FALLBACK_PATTERNS) {
      for (const match of ctx.text.matchAll(pattern)) emit(match.index, match[0].length, suggestion);
    }
    return diagnostics;
  }

  for (const [index, token] of tokens.entries()) {
    if (token.surface !== 'で' && token.surface !== 'え' && token.surface !== 'わ' && token.surface !== 'お') continue;
    const suggestion = candidate(ctx.text, tokens, index);
    if (suggestion) emit(token.start, token.end - token.start, suggestion);
  }
  return diagnostics;
}
