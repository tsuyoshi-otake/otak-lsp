import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { HOMOPHONE_CONTEXT_LIMIT } from './homophoneContextPatterns';
import { modifierWidth, previousCase } from './homophoneCaseModifiers';
import { compoundStem, matchesCompoundUse } from './homophoneNounCompounds';
import { hasCommonNounReading, matchesAttribute } from './homophoneNounAttributes';
import { stemBeforeUnit } from './homophoneNounScene';
import { acceptsNounUse, extendNounGroups, inferLinkedNoun, nounSenseEvidence } from './homophoneNounFrames';
import {
  HOMOPHONE_CATEGORIES,
  HOMOPHONE_SEMANTIC_GROUPS,
  HomophoneCategory,
  HomophoneCue,
  HomophoneForm,
  HomophoneGroup,
  HomophoneRole,
  HomophoneSense
} from './homophoneSemanticLexicon';

interface CandidateOccurrence {
  word: string;
  start: number;
  group: HomophoneGroup;
  observed?: HomophoneSense;
  ending?: string;
  joinedStem?: boolean;
  region?: boolean;
  compoundOnly?: boolean;
  linkedOnly?: boolean;
}

interface ContextWindow {
  left: string;
  leftClause: string;
  right: string;
  afterCase: string;
  afterAdjunct: string;
  afterCaseObject: string;
  afterCasePredicate: string;
  afterCaseGoal: string;
  afterCaseGoalPredicate: string;
}

export interface SemanticHomophoneFinding {
  word: string;
  start: number;
  reading: string;
  suggestion: string;
  explanation: string;
  severity: DiagnosticSeverity;
}

const GODAN_RA_ENDINGS = ['る', 'らない', 'らなかった', 'らず', 'りました', 'ります', 'り', 'った', 'って', 'れば', 'れ', 'ろう'];
const WORDS = new Map<string, Omit<CandidateOccurrence, 'word' | 'start'>>();
const GROUPS = extendNounGroups(HOMOPHONE_SEMANTIC_GROUPS);
for (const group of GROUPS) {
  for (const observed of group.senses) {
    if (group.inflection === 'godanRa') {
      const stem = observed.word.slice(0, -1);
      for (const ending of GODAN_RA_ENDINGS) WORDS.set(stem + ending, { group, observed, ending });
    } else {
      // 同音の候補と近音の候補の両方を持つ語は、元の読み・反証を保持したまま統合する。
      // 読み索引には混ぜず、「決裁」の別候補が「決済」にも波及するのを避ける。
      const prior = WORDS.get(observed.word);
      if (prior && prior.group.reading !== group.reading) {
        const canonical = observed.reading && observed.reading !== group.reading ? prior : { group, observed };
        const extra = canonical === prior ? group : prior.group;
        const senses = canonical.group.senses;
        WORDS.set(observed.word, {
          ...canonical,
          group: { ...canonical.group, senses: [...senses, ...extra.senses.filter(s => !senses.some(old => old.word === s.word))] }
        });
      } else {
        WORDS.set(observed.word, { group, observed });
      }
    }
  }
}
const READINGS = new Map(GROUPS.map(group => [group.reading, group]));
const SURFACES = new RegExp([...WORDS.keys()].sort((a, b) => b.length - a.length).join('|'), 'gu');

// マスクされた領域や別の文から語義の手がかりを取らない。
const SENTENCE_BREAK = /[\s。！？!?「」『』（）()]/u;

const NOMINAL_STATE = '(?:(?:と|に)(?:な(?:った|って|る|り)|した|する|された|される)|し(?:た|て)|であ(?:った|る))';
const COMPOUND_HEAD = '(?:古い|新しい|地域の|地元の)?[\\p{Script=Han}\\p{Script=Katakana}ー]{0,12}';
const CASE_PREFIX = /^[をがはでにもへ](?:は|も)?[、，]?/u;
const CASE_OBJECT = /^([^、，を]{1,28})を(?:は|も)?[、，]?/u;
const CASE_GOAL = /^([^、，にへを]{1,24})[にへ](?:は|も)?[、，]?/u;
const NEGATED_ARGUMENT = /^[^、，を]{1,28}(?:では|で|じゃ)なく(?:て)?[、，]?/u;

const FORM_PATTERNS: Record<HomophoneForm, RegExp> = {
  action: /^(?:する|すれ|すべ|し(?:た|て|ま|な|よう|つつ|続け|始め|直[しす]|、|，|$)|さ[れせ])/u,
  nominal: /^(?:[がはをもでのにへと]|から|$)/u,
  object: /^を/u,
  subject: /^[がはも]/u,
  goal: /^[にへ]/u,
  meansOrPlace: /^で/u,
  compound: /^[\p{Script=Han}\p{Script=Katakana}]/u,
  state: new RegExp(`^${NOMINAL_STATE}`, 'u'),
  proposition: /^を/u,
  measure: /^[がはものを]/u,
  adverb: /^に/u,
  // 活用語尾は候補収集時に取り込んであるため、後続の語を要求しない。
  inflected: /^/u,
};

const ROLE_EXPRESSIONS: Partial<Record<HomophoneRole, (word: string) => string>> = {
  object: word => `${word}を`,
  subject: word => `${word}[がはも]`,
  goal: word => `${word}[にへ]`,
  comparison: word => `${word}と`,
  medium: word => `${word}(?:で|内で|中で|を使って)`,
  modifier: word => `${word}の$`,
  prefix: word => `${word}$`,
  suffix: word => `^${word}`,
  lastObject: word => `${word}(?:だけ|のみ)?(?:をも?|も)$`,
  lastGoal: word => `${word}[にへ](?:は|も)?$`,
  lastSource: word => `${word}から(?:は|も)?$`,
  afterCase: word => `^${word}`,
  afterCaseObject: word => `${word}$`,
  afterCasePredicate: word => `^${word}`,
  afterCaseGoal: word => `${word}$`,
  afterCaseGoalPredicate: word => `^${word}`,
  afterState: word => `^${NOMINAL_STATE}${COMPOUND_HEAD}${word}`,
};

const CUE_PATTERNS = new Map<HomophoneRole, Map<HomophoneCategory, RegExp>>();
for (const group of HOMOPHONE_SEMANTIC_GROUPS) {
  for (const sense of group.senses) {
    const cues = [...(sense.frames?.flatMap(frame => frame.needs) ?? []), ...(sense.counterevidence ?? [])];
    for (const [role, category] of cues) {
      const decorate = ROLE_EXPRESSIONS[role];
      if (decorate === undefined) continue;
      const rolePatterns = CUE_PATTERNS.get(role) ?? new Map<HomophoneCategory, RegExp>();
      if (!rolePatterns.has(category)) {
        rolePatterns.set(category, new RegExp(decorate(`(?:${HOMOPHONE_CATEGORIES[category].source})`), 'u'));
        CUE_PATTERNS.set(role, rolePatterns);
      }
    }
  }
}

function contextualCue([role, category]: HomophoneCue, context: ContextWindow): boolean {
  const lexical = HOMOPHONE_CATEGORIES[category];
  if (role === 'near') return lexical.test(context.left) || lexical.test(context.right);
  if (role === 'left') return lexical.test(context.left);
  if (role === 'right') return lexical.test(context.right);

  const pattern = CUE_PATTERNS.get(role)?.get(category);
  if (role === 'afterCase' || role === 'afterCaseObject' || role === 'afterCasePredicate' ||
      role === 'afterCaseGoal' || role === 'afterCaseGoalPredicate') return pattern?.test(context[role]) ?? false;
  if (role === 'suffix' || role === 'afterState') return pattern?.test(context.right) ?? false;
  return pattern?.test(context.leftClause) ?? false;
}

function skipModifiers(text: string, offset: number, start: number, tokensAt: ReadonlyMap<number, Token>): number {
  for (let count = 0; count < 3; count++) {
    const token = tokensAt.get(start + offset);
    const width = modifierWidth(text.slice(offset), token, token && tokensAt.get(token.end));
    if (width === 0) break;
    offset += width;
  }
  return offset;
}

// 「研修講師を選定」と同じ二つの根拠を「研修講師の選定」「研修で選定した講師」
// からも得る。サ変名詞に直接結び付く格や活用を確認し、後続の別の名詞までは広げない。
function nominalAction(
  left: string, right: string, start: number, end: number, tokensAt: ReadonlyMap<number, Token>
) {
  const first = tokensAt.get(start);
  const after = tokensAt.get(end);
  if (!first || first.posDetail1 === '固有名詞' || first.end > end ||
      !after || !right.startsWith(after.surface)) return;

  // 「視察の予約」「録画した抗議」のように、元の語を独立した動作としても
  // 解釈できる場合は保留する。サ変同士が直結する複合名詞は引き続き調べる。
  if (first.posDetail1 === 'サ変接続' && after.pos === '助詞') return;
  const action = after.surface === 'の' && after.posDetail1 === '連体化' ? tokensAt.get(after.end) : after;
  if (action?.pos === '名詞' && action.posDetail1 === 'サ変接続') {
    const particle = tokensAt.get(action.end);
    if (particle?.pos === '助詞' && /^(?:を|が|は|も|に|へ|の|で)$/u.test(particle.surface) &&
        right.startsWith(action.surface + particle.surface, action.start - end)) {
      return { modifier: left, action: action.surface, requirePredicate: false };
    }
  }

  if (after.pos !== '助詞' || !/^(?:を|が|は|も|に|へ|で)$/u.test(after.surface)) return;
  const clause = /(?:する|した|される|された|してい[るた]|されてい[るた])$/u.exec(left);
  if (!clause) return;
  const origin = start - left.length;
  const stemEnd = origin + clause.index;
  if (tokensAt.get(stemEnd)?.baseForm !== 'する') return;
  // 「毎日測定した」など、直前の漢字までを語幹に含めない。
  let verb: Token | undefined;
  for (let width = 2; width <= 6 && width <= clause.index; width++) {
    const token = tokensAt.get(stemEnd - width);
    if (token?.end === stemEnd && token.surface === left.slice(clause.index - width, clause.index)) {
      verb = token;
      break;
    }
  }
  if (verb?.pos !== '名詞' || verb.posDetail1 !== 'サ変接続') return;

  // 助詞と動作の間は短い修飾語だけに限る。目的語や独立した述語を越えない。
  const head = verb.start - origin;
  const limit = Math.max(0, head - 16);
  const prefix = left.slice(limit, head);
  for (const marker of prefix.matchAll(/のために|向けに|から|で/gu)) {
    const offset = limit + marker.index!;
    const particle = tokensAt.get(origin + offset + (marker[0] === 'から' ? 0 : marker[0].length - 1));
    if (particle?.posDetail1 === '格助詞' && skipModifiers(left, offset + marker[0].length, origin, tokensAt) === head) {
      // 独立した名詞なら「研修で紹介した格子を組み立てる」も正用。後続の述語にも同じ語義を求める。
      return { modifier: left.slice(0, offset), action: verb.surface, requirePredicate: first.pos === '名詞' && first.end === end };
    }
  }
  return;
}

function afterCaseArgument(right: string, start: number, tokensAt: ReadonlyMap<number, Token>) {
  const context = { afterCase: '', afterAdjunct: '', afterCaseObject: '', afterCasePredicate: '', afterCaseGoal: '', afterCaseGoalPredicate: '' };
  const marker = CASE_PREFIX.exec(right);
  if (!marker) return context;

  const head = skipModifiers(right, marker[0].length, start, tokensAt);
  context.afterCase = right.slice(head);
  // 「資金を地元の銀行から調達」のような出所・場所・手段を一つだけ読み飛ばす。
  // 新しい主語・目的語や助動詞の「で」は節の切れ目になり得るので越えない。
  let cursor = head;
  for (let count = 0; count < 8; count++) {
    const token = tokensAt.get(start + cursor);
    if (!token || !token.surface || !right.startsWith(token.surface, cursor)) break;
    cursor += token.surface.length;
    if (token.pos === '名詞' || token.pos === '接頭詞') continue;
    if (count === 0 || token.pos !== '助詞') break;
    if (token.surface === 'の') continue;
    if (token.posDetail1 === '格助詞' && /^(?:で|から|に|へ)$/u.test(token.surface)) {
      context.afterAdjunct = right.slice(skipModifiers(right, cursor, start, tokensAt));
    }
    break;
  }
  if (marker[0].startsWith('を')) {
    const goal = CASE_GOAL.exec(context.afterCase);
    // 文字列だけで「〜に」を探すと「資料を読んで別の人に…」の独立した述語を
    // 飛び越える。形態素がある場合は相手を表す名詞句の境界も必要。
    if (goal && (!tokensAt.has(start + head) || cursor === head + goal[0].replace(/[はも、，]+$/u, '').length)) {
      context.afterCaseGoal = goal[1];
      context.afterCaseGoalPredicate = right.slice(skipModifiers(right, head + goal[0].length, start, tokensAt));
    }
  }

  // 「Aではなく、Bを」のように目的語が言い直された場合は B と述語を結び付ける。
  const negated = NEGATED_ARGUMENT.exec(context.afterCase)?.[0].length ?? 0;
  const objectHead = negated === 0 ? head : skipModifiers(right, head + negated, start, tokensAt);
  const object = CASE_OBJECT.exec(right.slice(objectHead));
  if (object) {
    context.afterCaseObject = object[1];
    context.afterCasePredicate = right.slice(skipModifiers(right, objectHead + object[0].length, start, tokensAt));
  }
  return context;
}

function supportedSense(sense: HomophoneSense, context: ContextWindow): number {
  if (sense.counterevidence?.some(cue => contextualCue(cue, context))) return 0;

  let best = 0;
  for (const frame of sense.frames ?? []) {
    if (!FORM_PATTERNS[frame.form].test(context.right)) continue;
    if (frame.form === 'proposition' && !/(?:という|との|とする|とした|といった)$/u.test(context.leftClause)) continue;
    if (!frame.needs.every(cue => contextualCue(cue, context))) continue;
    best = Math.max(best, frame.needs.length);
  }
  return best;
}

function normalizeReading(reading: string): string {
  return reading.replace(/[ぁ-ゖ]/gu, character => String.fromCharCode(character.charCodeAt(0) + 0x60));
}

// 一字だけ未知語として切り出されると読みに「*」が入る。複合名詞の一部でだけ
// 音読みを補い、単独の漢字、指定済みの別読み、固有名詞はそのままにする。
const COMPOUND_SOUNDS = new Map<string, string>();
for (const [sound, letters] of [
  ['コウ', '構講校鉱航功効工光考高稿郊交厚香向候攻'],
  ['ショウ', '証照章賞商唱招傷承症勝省消昇象障奨昭'],
  ['セイ', '制性製成政精勢整清生姓聖声正星静'],
  ['ケン', '研建検権健験件券県見険堅憲賢'],
  ['シン', '針診進信新心真震審深神身親伸'],
  ['カン', '感観館関管官漢環監完換刊勘幹'],
  ['セン', '選線船戦専宣先千泉鮮洗'],
  ['シ', '市師誌紙史資私指支視詞試子士'],
  ['キ', '機器期記規基気季帰企奇紀'],
  ['カ', '科化課貨価加果可家火花歌過'],
  ['キョウ', '教協京強鏡共競境響'],
  ['チョウ', '調庁長町帳頂朝超鳥腸'],
  ['サイ', '再最祭災採裁才歳菜細'],
  ['ホウ', '法報方放包宝訪砲'],
  ['タイ', '体対帯隊態待退'],
  ['テイ', '定低停廷程庭底提訂'],
]) {
  for (const letter of letters) COMPOUND_SOUNDS.set(letter, sound);
}

// 読みが「*」の一字を、既存の語義辞書の二字熟語から補う。
// もう一方の音が既知で、異なる二語以上の切り分け結果が一致する場合だけ。
// 新しく得た音を連鎖的に根拠にしない。異読や固有名詞の形態素は上書きしない。
const soundsByLetter = new Map<string, Map<string, Set<string>>>();
for (const [word, { group, observed }] of WORDS) {
  if (!/^[一-龯]{2}$/u.test(word) || group.inflection || observed?.reading) continue;
  for (const i of [0, 1]) {
    const other = COMPOUND_SOUNDS.get(word[1 - i]);
    if (!other || COMPOUND_SOUNDS.has(word[i])) continue;
    if (i ? !group.reading.startsWith(other) : !group.reading.endsWith(other)) continue;
    const sound = i ? group.reading.slice(other.length) : group.reading.slice(0, -other.length);
    if (!/^[ァ-ヺ]{1,3}$/u.test(sound)) continue;
    const alternatives = soundsByLetter.get(word[i]) ?? new Map<string, Set<string>>();
    const words = alternatives.get(sound) ?? new Set<string>();
    words.add(word);
    alternatives.set(sound, words);
    soundsByLetter.set(word[i], alternatives);
  }
}
for (const [letter, alternatives] of soundsByLetter) {
  if (alternatives.size !== 1) continue;
  const [sound, examples] = [...alternatives][0];
  if (examples.size >= 2) COMPOUND_SOUNDS.set(letter, sound);
}
soundsByLetter.clear();

// 末尾の名詞が直前の文字と一緒に切り出される場合は、複合語全体の読みと
// 共通する表記を確認して語幹だけを復元する。既知の語や活用語は上書きしない。
function joinedNoun(surface: string, reading: string, start: number): CandidateOccurrence | undefined {
  const stem = compoundStem(surface, reading) ?? stemBeforeUnit(surface, reading);
  if (!stem || WORDS.has(stem.word)) return;
  const group = READINGS.get(stem.reading);
  if (!group || group.inflection) return;
  return { start, word: stem.word, group, joinedStem: true };
}

// 辞書にない複合語は「名詞／名詞」「名詞／接尾」のように分割される。
// 隣り合う漢字だけを最大4字まで調べ、短い部分列や固有名詞だけの読みに反応しない。
function splitNounOccurrence(
  text: string, tokens: readonly Token[], i: number, firstReading: string
): CandidateOccurrence | undefined {
  const first = tokens[i];
  if (first.surface.length > 3 || !/^\p{Script=Han}+$/u.test(first.surface) ||
      first.posDetail1 === '固有名詞') return;
  const prefixed = tokens[i - 1]?.pos === '名詞' && tokens[i - 1].end === first.start;
  let reading = !firstReading || firstReading === '*' ? COMPOUND_SOUNDS.get(first.surface) ?? '' : firstReading;
  if (!/^[ァ-ヺー]{1,8}$/u.test(reading)) return;
  let end = first.end;
  for (let j = i + 1; j < tokens.length && j <= i + 3; j++) {
    const part = tokens[j];
    if (part.pos !== '名詞' || part.start !== end || part.end - first.start > 4 ||
        part.posDetail1 === '固有名詞' || !/^\p{Script=Han}+$/u.test(part.surface) ||
        text.slice(part.start, part.end) !== part.surface) break;
    const sound = !part.reading || part.reading === '*' ? COMPOUND_SOUNDS.get(part.surface) ?? '' : normalizeReading(part.reading);
    if (!/^[ァ-ヺー]{1,8}$/u.test(sound)) break;
    reading += sound;
    end = part.end;
    const word = text.slice(first.start, end);
    const joined = joinedNoun(word, reading, first.start);
    if (joined) return joined;
    if (tokens[j + 1]?.pos === '名詞' && tokens[j + 1].start === end) {
      // 複合語の途中で切る場合は、前側の分野・後側の用途と名詞・述語が
      // 一致した場合だけ候補にする。より長い読みの探索を不用意に打ち切らない。
      const middle = READINGS.get(reading);
      if (middle && !middle.inflection && !WORDS.has(word)) {
        const right = text.slice(end, end + HOMOPHONE_CONTEXT_LIMIT);
        const left = text.slice(Math.max(0, first.start - HOMOPHONE_CONTEXT_LIMIT), first.start);
        if (middle.senses.some(s => matchesCompoundUse(s.word, left, right))) {
          return { group: middle, start: first.start, word, compoundOnly: true };
        }
      }
      continue;
    }
    if (first.posDetail1 === '接尾') return;
    const group = READINGS.get(reading);
    if (!group || group.inflection) return;
    if (group.senses.some(sense => sense.word === word)) return;
    // 接頭詞＋名詞・長い複合名詞の末尾は通常の語としても成立する。
    // 分野と直接の係り先を形態素で確認する場合に限り追加検査する。
    const linkedOnly = prefixed || first.pos === '接頭詞';
    if (linkedOnly && (word.length !== 2 || part.posDetail1 === '接尾')) return;
    return { group, start: first.start, word, linkedOnly };
  }
  return;
}

function collectOccurrences(text: string, tokens: readonly Token[]): CandidateOccurrence[] {
  const found = new Map<number, CandidateOccurrence>();
  for (const match of text.matchAll(SURFACES)) {
    const word = match[0];
    const detail = WORDS.get(word);
    if (detail !== undefined) found.set(match.index!, { word, start: match.index!, ...detail });
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (text.slice(token.start, token.end) !== token.surface) continue;
    const existing = found.get(token.start);
    const reading = normalizeReading(token.reading ?? '');
    if (existing?.ending !== undefined) {
      // 「図っ／た」のような分割は許容し、活用語と異なる原形が確認できる場合は除く。
      if (token.posDetail1 === '固有名詞' || (token.pos === '動詞' && token.baseForm !== '*' && token.baseForm !== existing.observed?.word)) {
        found.delete(token.start);
      }
      continue;
    }
    if (existing !== undefined && existing.word === token.surface) {
      // 辞書が異なる読みや固有名詞を示す位置は、文字列だけで置き換えない。
      const expectedReading = existing.observed?.reading ?? existing.group.reading;
      if (token.posDetail1 === '固有名詞' &&
          ((token.posDetail2 === '地域' && reading === expectedReading) ||
            hasCommonNounReading(token.surface, reading, expectedReading))) {
        // 地名と普通名詞の両用が明示された語は、部品と動作の照合だけに限定する。
        existing.region = true;
        continue;
      }
      if (token.posDetail1 === '固有名詞' || (reading !== '' && reading !== '*' && reading !== expectedReading)) {
        found.delete(token.start);
        continue;
      }
    }

    // 「消化」が登録済みでも「消化機」全体の読みを先に確かめる。
    // 長い表層形の一部を短い候補で上書きせず、未登録語には別途二つの根拠を求める。
    // 「省／明器／具」のような接頭詞・接尾辞から始まる分割は、
    // 末尾の表記まで確認できる複合語に限定する。
    const prefix = token.pos === '接頭詞' && token.posDetail1 === '名詞接続';
    if (!prefix && (token.pos !== '名詞' || !/^(?:一般|サ変接続|副詞可能|形容動詞語幹|接尾)$/u.test(token.posDetail1))) continue;
    if (tokens[i + 1]?.pos === '名詞' && tokens[i + 1].start === token.end) {
      const split = splitNounOccurrence(text, tokens, i, reading);
      if (split && split.word.length > (existing?.word.length ?? 0)) {
        if (split.linkedOnly && existing) continue;
        // 読みを結合した長い候補にも同じ接尾辞が付く場合、語幹の規則には
        // 後続の単位や料金を判定する根拠がある。未知の一語で上書きしない。
        if (existing && compoundStem(split.word, split.group.reading)?.word === existing.word) continue;
        found.set(token.start, split);
        continue;
      }
    }
    if (prefix || token.posDetail1 === '接尾' || (existing && existing.word.length >= token.surface.length)) continue;
    if (!/^[\p{Script=Han}]{1,4}$/u.test(token.surface)) continue;
    // 未登録の一字は普通名詞の独立した読みだけを使う。「花見」「河川」の
    // 一部や助数詞を拾わない。候補も同じ読みの生活語がある組に限る。
    if (token.surface.length === 1 && (token.posDetail1 !== '一般' ||
        !READINGS.get(reading)?.senses.some(s => s.word.length === 1) ||
        /\p{Script=Han}/u.test(text.charAt(token.start - 1) + text.charAt(token.end)))) continue;
    const joined = joinedNoun(token.surface, reading, token.start);
    if (joined && !existing) {
      found.set(token.start, joined);
      continue;
    }
    if (token.surface.length > 3) continue;
    const group = READINGS.get(reading);
    if (group !== undefined && group.inflection === undefined) {
      // 「法人口座」の「人口」が先に表層一致しても、形態素「口座」は既知の語。
      // 読みから拾い直した語にも元の語義を残し、同じ表記を修正候補にしない。
      const observed = group.senses.find(sense => sense.word === token.surface);
      found.set(token.start, { word: token.surface, start: token.start, group, observed });
    }
  }
  return [...found.values()];
}

// 「費用を新しい端末で精算」のように、対象と動作の間に手段や修飾が入る。
// 本文と連続する名詞句だけを戻り、別の主語・目的語、読点、述語を境に止める。
function precedingCase(
  tokens: readonly Token[], index: number, clause: string, particles: string, head: RegExp
): boolean {
  if (index <= 0) return false;
  const offset = tokens[index].start - clause.length;
  let cursor = index;
  for (let count = 0; count < 3 && cursor > 0; count++) {
    const marker = previousCase(tokens, cursor);
    const token = tokens[marker];
    if (!token || token.start <= offset || token.pos !== '助詞') break;
    const phrase = clause.slice(0, token.start - offset);
    if (particles.includes(token.surface)) return head.test(phrase);
    if (!/^(?:に|で|へ|から|まで)$/u.test(token.surface) || token.posDetail1 !== '格助詞') break;
    cursor = marker;
    while (cursor > 0 && index - cursor < 14) {
      const t = tokens[cursor - 1];
      if (t.start < offset || t.end !== tokens[cursor].start ||
          !(t.pos === '名詞' || t.pos === '連体詞' || t.pos === '接頭詞' ||
            t.pos === '形容詞' && t.conjugationForm === '基本形' || t.surface === 'の')) break;
      cursor--;
    }
    if (cursor === marker) break;
  }
  return false;
}

export function detectSemanticHomophones(text: string, tokens: readonly Token[]): SemanticHomophoneFinding[] {
  const findings: SemanticHomophoneFinding[] = [];
  const tokensAt = new Map(tokens.map(token => [token.start, token]));
  const indices = new Map(tokens.map((token, index) => [token.start, index]));
  for (const occurrence of collectOccurrences(text, tokens)) {
    const { word, start, group, observed, ending } = occurrence;
    if (word.length === 1 && tokens.length > 0 && tokensAt.get(start)?.surface !== word) continue;
    const end = start + word.length;
    const left = text.slice(Math.max(0, start - HOMOPHONE_CONTEXT_LIMIT), start).split(SENTENCE_BREAK).pop() ?? '';
    const right = text.slice(end, end + HOMOPHONE_CONTEXT_LIMIT).split(SENTENCE_BREAK, 1)[0];
    const leftClause = left.slice(Math.max(left.lastIndexOf('、'), left.lastIndexOf('，')) + 1);
    const head = tokensAt.get(start);
    // 漢字二字のサ変名詞が動詞語幹と名詞に割れた場合だけ、辞書の
    // 完全一致で名詞の境界を復元する。固有名詞や送り仮名は対象外。
    const splitVerb = !!observed && /^[一-龯]{2}$/u.test(word) && head?.pos === '動詞' &&
      head.end === start + 1 && tokensAt.get(head.end)?.posDetail1 === '一般';
    const context = {
      surface: word,
      nominal: (splitVerb || head?.pos === '名詞' && head.posDetail1 !== '固有名詞') &&
        (tokensAt.has(end) || end === text.length || !!observed && /^[一-龯][のをがにでへ]/u.test(right)),
      preceding: (particles: string, head: RegExp) =>
        precedingCase(tokens, indices.get(start) ?? -1, leftClause, particles, head),
      left,
      leftClause,
      right,
      joinedStem: occurrence.joinedStem,
      nominalAction: observed && !ending ? nominalAction(leftClause, right, start, end, tokensAt) : undefined,
      ...afterCaseArgument(right, end, tokensAt),
    };

    if (acceptsNounUse(word, context)) continue;
    if (observed && (supportedSense(observed, context) > 0 || nounSenseEvidence(observed.word, context) > 0 ||
        matchesAttribute(observed.word, context) || matchesCompoundUse(observed.word, leftClause, right))) continue;

    // 以前の反証語は同じ分野にあるだけでも一致する。単なる近接では判断せず、
    // 「耐震＋改修＋工事」のように別の手がかりが二つ以上そろう場合に限る。
    const guarded = observed?.counterevidence?.some(cue => contextualCue(cue, context));
    let score = occurrence.joinedStem ? 2 : observed === undefined || guarded ? 1 : 0;
    let suggestion: HomophoneSense | undefined;
    let inferred = false;
    for (const sense of occurrence.linkedOnly ? [] : group.senses) {
      if (sense === observed) continue;
      const attribute = matchesAttribute(sense.word, context, occurrence.region ? word : undefined);
      if (occurrence.region && !attribute) continue;
      const compound = matchesCompoundUse(sense.word, leftClause, right);
      if (occurrence.compoundOnly && !compound) continue;
      const regular = guarded || occurrence.region || occurrence.compoundOnly ? 0 : supportedSense(sense, context);
      const strength = Math.max(regular, nounSenseEvidence(sense.word, context), attribute || compound ? 3 : 0);
      if (strength > score) {
        suggestion = sense;
        inferred = regular === 0;
        score = strength;
      } else if (strength === score) {
        suggestion = undefined;
      }
    }
    // 既存の格・語義・反証を優先し、強い候補同士の同点を解消するためには使わない。
    if (!suggestion && !guarded && !ending && !occurrence.region && !occurrence.compoundOnly &&
        !occurrence.joinedStem && score === (observed ? 0 : 1)) {
      const linked = inferLinkedNoun(group.senses, { word, start, known: !!observed, tokens: tokensAt, context });
      if (linked && !linked.counterevidence?.some(cue => contextualCue(cue, context))) {
        suggestion = linked;
        inferred = true;
      }
    }
    if (suggestion === undefined) continue;
    const replacement = ending === undefined ? suggestion.word : suggestion.word.slice(0, -1) + ending;
    findings.push({
      word, start, reading: ending === undefined ? group.reading : group.reading.slice(0, -1) + normalizeReading(ending),
      suggestion: replacement,
      explanation: `${suggestion.meaning}であれば「${replacement}」を検討してください。`,
      severity: observed === undefined || inferred || suggestion.uncertain ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning
    });
  }
  return findings;
}
