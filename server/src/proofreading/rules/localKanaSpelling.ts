import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { kanaSpellingAt, typingVariants, voicingVariants } from './kanaSpellingIndex';
import { katakanaSpellings } from './katakanaSpelling';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 「を…た」「の…を」など、前後の助詞や活用語尾が同じ箇所どうしを照合する。
// 長さを固定し、文書中の全単語の組合せを総当たりしない。
const MAX_LENGTH = 14;
const LEFT_PARTICLE = /^(?:を|が|は|も|に|の|へ|で|から|まで|と)$/u;
const RIGHT_AUXILIARY = /^(?:た|だ|たら|たり|ます|まし|ませ|ない|なかっ|たい|です)$/u;
const KANA = /^[ぁ-ゖー]+$/u;

interface Spelling {
  start: number;
  count: number;
  inDictionary: boolean;
}

// 副詞は動作や状態を修飾する位置に限る。辞書で別の語として成立する形には適用しない。
const adverbs = [
  'あっさり', 'あらかじめ', 'いきなり', 'いつのまにか', 'うっかり', 'うっとり', 'おそらく',
  'おもいきり', 'おもわず', 'かならず', 'がっかり', 'きちんと', 'きっちり', 'ぐっすり',
  'こっそり', 'さっそく', 'しっかり', 'しばらく', 'じっくり', 'すっかり', 'すっきり',
  'せっかく', 'ぞくぞく', 'たっぷり', 'たとえば', 'ちょうど', 'ちゃんと', 'とうとう',
  'ときどき', 'なかなか', 'なるべく', 'はっきり', 'びっくり', 'ぴったり', 'ふたたび',
  'ほとんど', 'ますます', 'まっすぐ', 'もうすぐ', 'ゆっくり', 'ようやく', 'わざわざ',
];

function adverbSpellings(): ReadonlyMap<string, string | null> {
  const forms = new Map<string, string | null>(adverbs.map(word => [word, null]));
  for (const word of adverbs) {
    for (const variant of typingVariants(word)) {
      if (variant.length < 3) continue;
      const previous = forms.get(variant);
      forms.set(variant, previous === undefined || previous === word ? word : null);
    }
  }
  return forms;
}
const ADVERB_VARIANTS = adverbSpellings();

// 一文字の混入は全ての仮名を見出しに挿入せず、入力側から一字引いて照合する。
// 語中の余分な字と、語末に続く別の動詞や助詞とは区別する。
const particles = /^(?:に|が|を|の|で|は|も|だ|な|です|から|まで)/u;
const insertedWord = new Map<string, RegExp>();
const adverbTail = /^(?:\p{Script=Han}|[がはをのもしすだないおよ]|でき|[、。])/u;
for (const word of [...adverbs, 'あまり', 'まもなく', 'どうして', 'たしかに', 'とても', 'すぐに', 'いちどに']) {
  insertedWord.set(word, adverbTail);
}
for (const word of ['ありがとう', 'おはよう', 'おめでとう', 'こんにちは', 'こんばんは', 'さようなら']) {
  insertedWord.set(word, /^(?:$|[、。！？「」『』とねよの]|ござ)/u);
}
for (const word of ['ところ', 'いっしょ', 'はじめ', 'おわり', 'つもり', 'かたち', 'おかげ']) {
  insertedWord.set(word, particles);
}
insertedWord.set('ために', /^(?:\p{Script=Han}|[はもこそあどおごひすまよ])/u);
const intrusionLengths = new Map<string, Set<number>>();
for (const word of insertedWord.keys()) {
  const lengths = intrusionLengths.get(word[0]) ?? new Set<number>();
  lengths.add(word.length + 1);
  intrusionLengths.set(word[0], lengths);
}

function removeIntrusion(text: string, first: Token, starts: ReadonlyMap<number, Token>): ReturnType<typeof kanaSpellingAt> {
  const start = first.start;
  // 余計な母音が後続語と別の名詞を作る場合がある。「いいうちに」「甘いうに」は除く。
  if (first.pos === '形容詞' && first.conjugationForm === '基本形' && first.surface.endsWith('い') &&
      /^う(?:におい|かおり|あじ|ひびき|おと|いろ|にがみ|あまみ|しょっかん)(?:が|の|を|に|で|は|だ|も|[。！？])/u.test(text.slice(first.end, first.end + 9))) {
    return { input: first.surface + 'う', word: first.surface };
  }
  const lengths = intrusionLengths.get(text[start]);
  if (!lengths || first.posDetail1 === '固有名詞' ||
      /[A-Za-z0-9_・]/u.test(text[start - 1] ?? '')) return;
  let suggestion: { input: string; word: string } | undefined;
  for (const length of lengths) {
    const end = start + length;
    if (first.end > end || first.end === end && first.baseForm !== '*' ||
        end > text.length || end !== text.length && !starts.has(end)) continue;
    const input = text.slice(start, end);
    if (!KANA.test(input) || insertedWord.has(input) || /^(?:あんまり|どうしても)$/u.test(input)) continue;
    const tail = text.slice(end, end + 8);
    if (/^(?:さん|くん|ちゃん|さま|君|氏|様|社長|選手)/u.test(tail)) continue;
    for (let i = 1; i < length; i++) {
      const word = input.slice(0, i) + input.slice(i + 1);
      const after = insertedWord.get(word);
      if (!after?.test(tail)) continue;
      // 「が／すっかり」や「と／し／て／も」を一語の誤記とみなさない。
      if (first.isParticle() && word !== 'ところ') continue;
      let name = false;
      for (let p = first.end; p < end; p++) {
        if (starts.get(p)?.posDetail1 === '固有名詞') name = true;
      }
      if (name) continue;
      // 既知の先頭語の後には語末に接続しない助動詞や孤立した連用形だけを許す。
      if (i === length - 1) {
        const extra = starts.get(end - 1);
        if (first.surface !== word || !extra ||
            !(extra.pos === '助動詞' && /^(?:ぬ|り|き)$/u.test(extra.surface) ||
              after === particles && extra.isVerb() && extra.conjugationForm === '連用形' && /^[にだな]/u.test(tail))) continue;
      } else {
        if (first.surface === word || starts.get(start + i)?.isParticle()) continue;
        // 「仕事のために」などの助詞は保ち、目的表現・形式名詞は修飾語があるものに限る。
        if ((word === 'ために' || word === 'ところ') &&
            !/[のたるうくむすぶぐつぬいな]$/u.test(text.slice(Math.max(0, start - 1), start))) continue;
      }
      if (suggestion && (suggestion.word !== word || suggestion.input !== input)) return;
      suggestion = { input, word };
    }
  }
  return suggestion;
}

// 「歩き」のように連用形が名詞と解析されることもある。
function isVerbStem(token: Token): boolean {
  return token.isVerb() && token.conjugationForm === '連用形' ||
    token.isNoun() && token.posDetail1 !== '固有名詞' && /^\p{Script=Han}+[いきぎしちびみり]$/u.test(token.surface);
}

// 複合動詞の後半は、前半が未登録でも同じ活用でつながる。
// 「読み終わった」と「読み終えた」など一字で復元できない形には補わない。
const compoundStems = new Map<string, string>();
for (const stem of ['始め', '終え', '続け', '進め', '忘れ', '入れ', '寄せ', '集め', '揃え', '付け', '直し',
  '返し', '出し', '戻し', '合っ', '取っ', '切っ', '終わっ', '込ん', '残し', '上げ', '下げ', '替え', '比べ',
  '換え', '抜い', '合わせ', '替わっ', '上がっ', '下がっ', '外し', '着い', '重ね', '渡し', '運ん']) {
  compoundStems.set(stem.slice(0, -1), stem);
}

function verbLink(text: string, first: Token, next: Token): { input: string; replacement: string } | undefined {
  const tail = text.slice(first.end, first.end + 12);
  // 「〜を調整した」「〜を調整します」のように、サ変名詞に続く動詞の語頭だけが消えた場合。
  // 「ました」単独は活用の可能性があるため、前後に動作の目的語・文末を要求する。
  if (first.posDetail1 === 'サ変接続' && first.surface.length >= 2 &&
      text[first.start - 1] === 'を' && /^(?:たし|た|ま(?:した|す|せん))[。．]/u.test(tail)) {
    const input = tail.slice(0, tail.search(/[。．]/u));
    return { input, replacement: input === 'たし' ? 'した' : 'し' + input };
  }
  if (first.posDetail1 === 'サ変接続' && /^たし[。．]/u.test(tail) &&
      /[かにでて]$/u.test(text.slice(Math.max(0, first.start - 1), first.start)) && /^\p{Script=Han}{2,}$/u.test(first.surface)) {
    return { input: 'たし', replacement: 'した' };
  }
  if (first.posDetail1 !== '固有名詞' && first.isNoun() && first.surface.length >= 2 &&
      /^たった[。．]/u.test(tail) && /[はがも]/u.test(text[first.start - 1] ?? '') &&
      (first.posDetail1 === '形容動詞語幹' || /^[一-龯]+$/u.test(first.surface))) {
    return { input: 'たった', replacement: 'だった' };
  }
  if (first.isVerb()) {
    if (first.conjugationForm === '未然形' && first.conjugation.startsWith('五段・サ行') &&
        first.baseForm === first.surface + 'す' && /^[たて](?:[。．、]|から|い[たるま]|お[いく]|くださ|しま|もら)/u.test(tail)) {
      return { input: tail[0], replacement: 'し' + tail[0] };
    }
    if (first.conjugationForm === '未然ウ接続' && /^とう(?:し|す|思|考|決|言)/u.test(tail)) {
      return { input: 'とう', replacement: 'うと' };
    }
    if (first.conjugationForm === '連用タ接続' && /^(?:もら[いうっえ]|お[いくき]|いただ[いきくけ]|しま[いうっ]|くださ[いるっ])/u.test(tail)) {
      return { input: next.surface, replacement: (/[ぐぶむぬ]$/u.test(first.baseForm) ? 'で' : 'て') + next.surface };
    }
    // 「づに」と文末の「づ」は wordUsageRule の打ち消しの表記に任せる。
    if ((first.conjugationForm === '未然形' || first.conjugation.startsWith('一段') && first.conjugationForm === '連用形') &&
        /^(?:すに|づ\p{Script=Han})/u.test(tail)) return { input: tail[0], replacement: 'ず' };
    if (first.conjugationForm === '連用形' && first.conjugation.startsWith('一段') && /^で(?:ください|下さ|いただ|もら)/u.test(tail)) {
      return { input: 'で', replacement: 'て' };
    }
    if (first.conjugationForm === '連用形' && first.conjugation.startsWith('一段') && /^った[。．]/u.test(tail) &&
        first.surface.length > 1 && !first.surface.endsWith('れ')) {
      return { input: 'った', replacement: 'た' };
    }
    if (first.conjugationForm.startsWith('体言接続') && first.conjugation.startsWith('五段') &&
        /^(?:やす|にく)(?:い|く|けれ|かっ|さ)/u.test(tail)) {
      const row = 'うくぐすつぬぶむる'.indexOf(first.baseForm.slice(-1));
      if (row >= 0) return { input: tail.slice(0, 2), replacement: 'いきぎしちにびみり'[row] + tail.slice(0, 2) };
    }
  }
  if (!isVerbStem(first)) return;
  const corrected = compoundStems.get(next.surface);
  if (corrected && (corrected.endsWith('ん') ? /^[でだ]/u : /^[てた]/u).test(tail.slice(next.surface.length)) &&
      /^(?:$|[。！？、]|から|けれど|ので|のに|い[るたてま]|しま|み[てたる]|くださ|欲し|くれ|もら)/u.test(tail.slice(next.surface.length + 1))) {
    return { input: next.surface, replacement: corrected };
  }
  return;
}

function leftContext(previous: Token | undefined): string | undefined {
  if (!previous || previous.pos === '記号') return '';
  if (previous.pos === '助詞' && LEFT_PARTICLE.test(previous.surface)) return previous.surface;
  return undefined;
}

function rightContext(next: Token): string | undefined {
  if (next.pos === '助詞' && (LEFT_PARTICLE.test(next.surface) || next.surface === 'て')) return next.surface;
  if (next.pos === '助動詞' && RIGHT_AUXILIARY.test(next.surface)) return next.surface;
  if (next.pos === '動詞' || next.pos === '形容詞') return '用言';
  return undefined;
}

/** 解析中の原稿だけを参照し、書き手が使った語形を同じ位置に戻す候補を探す。 */
export function checkLocalKanaSpelling(
  ctx: ProofreadingRuleContext, tokens: readonly Token[], diagnosed: ReadonlySet<number>
): ProofreadingDiagnostic[] {
  const groups = new Map<string, Map<string, Spelling>>();
  function record(key: string, word: string, start: number, inDictionary: boolean) {
    let entries = groups.get(key);
    if (!entries) {
      entries = new Map();
      groups.set(key, entries);
    }
    const seen = entries.get(word);
    if (seen) {
      seen.count++;
      seen.inDictionary ||= inDictionary;
    } else {
      entries.set(word, { start, count: 1, inDictionary });
    }
  }

  const proposals = new Map<number, { word: string; preferred: string; reason: string; alternative?: string } | null>();
  function propose(start: number, word: string, preferred: string, reason: string, alternative?: string) {
    if (diagnosed.has(start)) return;
    const existing = proposals.get(start);
    if (existing === undefined) proposals.set(start, { word, preferred, reason, alternative });
    else if (existing && (existing.preferred !== preferred || existing.word !== word)) proposals.set(start, null);
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    const first = tokens[i];
    const previous = tokens[i - 1];
    // 「申し込ます」のように、連用形の送り仮名を落とすと体言接続形で解析される。
    const following = tokens[i + 1];
    if ((following.baseForm === 'ます' || following.surface === 'いす') && first.end === following.start &&
        ctx.text.startsWith(first.surface + following.surface, first.start) &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges))) {
      if (first.isVerb() && first.conjugation.startsWith('五段') && first.conjugationForm.startsWith('体言接続') &&
          following.baseForm === 'ます' && first.baseForm.slice(0, -1) === first.surface) {
        const pos = 'うくぐすつぬぶむる'.indexOf(first.baseForm.slice(-1));
        if (pos >= 0) propose(first.start, first.surface, first.surface + 'いきぎしちにびみり'[pos],
          '丁寧な語尾の前に、動詞の連用形の送り仮名が必要です。');
      }
      if (previous?.isVerb() && previous.end === first.start && first.posDetail1 === '接続助詞' &&
          /^[てで]$/u.test(first.surface) && following.surface === 'いす' &&
          /^[。．]$/u.test(ctx.text[following.end] ?? '')) {
        propose(following.start, following.surface, 'います', '継続を表す丁寧な文末の仮名を確認してください。');
      }
    }
    if ((first.surface === 'な' || first.surface === 'でし') && previous?.end === first.start &&
        ctx.text.startsWith(previous.surface + first.surface, previous.start) &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges))) {
      const next = tokens[i + 1];
      // 連用形「でし」のまま句点に達している。名詞・否定の後に限り過去の「た」を補う。
      if (first.baseForm === 'です' && first.conjugationForm === '連用形' && first.surface === 'でし' &&
          next.start === first.end && /^[。．]$/u.test(next.surface) &&
          (previous.isNoun() || previous.pos === '助動詞' && previous.baseForm === 'ん')) {
        propose(first.start, first.surface, first.surface + 'た', '丁寧な文末の語尾が抜けていないか確認してください。');
      }
      // 同時動作の「ながら」が「な／が」と切れ、直後に別の内容語が続く。
      if (first.surface === 'な' && (first.baseForm === 'だ' || first.posDetail1 === '終助詞') &&
          next.surface === 'が' && next.isParticle() &&
          first.end === next.start && tokens[i + 2]?.start === next.end &&
          (tokens[i + 2].isNoun() || tokens[i + 2].isVerb()) &&
          isVerbStem(previous)) {
        propose(first.start, first.surface + next.surface, 'ながら', '同時に行う動作を表す場合は「ながら」と書きます。');
      }
    }
    if (first.end === following.start && ctx.text.startsWith(first.surface + following.surface, first.start) &&
        (ctx.checkInBrackets || !ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges))) {
      const link = verbLink(ctx.text, first, following);
      if (link) propose(first.end, link.input, link.replacement, '動詞の送り仮名や後ろに続く語とのつながりを確認してください。');
      if (first.isVerb() && first.conjugationForm === '連用形' && following.surface === 'だ' &&
          /^[。．]/u.test(ctx.text.slice(following.end, following.end + 1)) && previous?.end === first.start &&
          (first.baseForm === 'する' && previous.posDetail1 === 'サ変接続' ||
            /^(?:て|で)$/u.test(previous.surface) && /^(?:みる|いる|みせる|くれる)$/u.test(first.baseForm) ||
            first.posDetail1 === '接尾' && previous.isVerb() && previous.conjugationForm === '未然形')) {
        propose(following.start, 'だ', 'た', '動作の過去を表す「た」の濁点を確認してください。');
      }
      if ((first.surface === '人' && previous?.posDetail1 === '数' || first.surface === '範囲') &&
          following.surface === 'て' && tokens[i + 2]?.start === following.end &&
          (tokens[i + 2].isVerb() || tokens[i + 2].posDetail1 === 'サ変接続')) {
        propose(following.start, 'て', 'で', '人数や範囲を示す助詞「で」の濁点を確認してください。');
      }
      if (first.posDetail1 === '形容動詞語幹' && /^いに\p{Script=Han}/u.test(ctx.text.slice(first.end, first.end + 4))) {
        propose(first.end, 'いに', 'に', '動作を修飾する形容動詞の語尾を確認してください。');
      }
      // 連用形に付く表現は直前の動詞を限定せず、接続と後ろの活用で切り分ける。
      if (isVerbStem(first)) {
        const tail = ctx.text.slice(first.end, first.end + 9);
        if (/^まし[らり][、，]/u.test(tail) && following.baseForm === 'ます') {
          propose(first.end, tail.slice(0, 3), 'ました' + tail[2], '丁寧な語尾に「た」が抜けていないか確認してください。');
        } else if (/^やず(?:い(?!ぶん)|く|かっ|けれ|さ)/u.test(tail)) {
          propose(first.end, 'やず', 'やす', '動作のしやすさを表す「やすい」の濁点を確認してください。');
        } else if (/^(?:がなら|ならが)(?:[、，]|\p{Script=Han})/u.test(tail)) {
          propose(first.end, tail.slice(0, 3), 'ながら', '同時に行う動作を表す「ながら」の字順を確認してください。');
        } else if (/^した[。．]/u.test(tail) && previous?.surface === 'が' && previous.end === first.start &&
                   first.conjugation.startsWith('五段') && /^\p{Script=Han}[ぁ-ゖ]+り$/u.test(first.surface)) {
          propose(first.end, 'した', 'ました', '丁寧な文末の「ま」が抜けていないか確認してください。');
        } else if (tail.startsWith('たてての') && following.surface === 'たて') {
          propose(first.end, 'たてて', 'たて', '動作の直後を表す「たて」に「て」を重ねていないか確認してください。');
        }
      }
      if (first.surface === 'こ' && following.posDetail1 === 'サ変接続' &&
          /^(?:ください|願い|いただ)/u.test(ctx.text.slice(following.end, following.end + 4)) &&
          (!previous || previous.isParticle() || previous.pos === '記号')) {
        propose(first.start, 'こ', 'ご', '依頼に用いる接頭語「ご」の濁点を確認してください。');
      }
      if (/^[きぎしじちぴひびみり][ゃゅょ]っりと$/u.test(first.surface) && following.isVerb()) {
        propose(first.start, first.surface, first.surface.slice(0, -2) + 'と', '動作を表す擬態語に「り」が余っていないか確認してください。');
      }
    }
    const left = leftContext(previous);
    if (left === undefined || (previous && previous.end !== first.start) || first.surface.length > MAX_LENGTH) continue;
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges)) continue;
    if (!KANA.test(first.surface)) {
      // 「慰めた」のように、漢字で書かれた動詞の読みも同じ活用のひらがなに利用する。
      // 原形をあて推量せず、当該位置で辞書が返した読みだけを参照する。
      const end = tokens[i + 1];
      if (first.isVerb() && first.conjugationForm.startsWith('連用') &&
          first.end === end.start && (end.pos === '助動詞' || end.posDetail1 === '接続助詞') &&
          /^[ァ-ヶ]{4,14}$/u.test(first.reading) && ctx.text.startsWith(first.surface, first.start)) {
        const right = rightContext(end);
        if (right) {
          const reading = first.reading.replace(/[ァ-ヶ]/gu, letter => String.fromCharCode(letter.charCodeAt(0) - 0x60));
          record(left + '/' + right, reading, first.start, true);
        }
      }
      continue;
    }
    let proper = false;
    for (let j = i + 1; j < tokens.length && j <= i + MAX_LENGTH; j++) {
      const current = tokens[j - 1];
      const next = tokens[j];
      const length = next.start - first.start;
      if (length > MAX_LENGTH || current.end !== next.start || !KANA.test(current.surface) ||
          !ctx.text.startsWith(current.surface, current.start)) break;
      proper ||= current.posDetail1 === '固有名詞' && current.baseForm !== '*';
      // 「語を選ぶ」で「語」と「語を」の両方を候補にすると置換範囲を特定できない。
      if (j > i + 1 && current.pos === '助詞' && LEFT_PARTICLE.test(current.surface)) break;
      const right = rightContext(next);
      if (length < 3 || right === undefined) continue;
      const word = ctx.text.slice(first.start, next.start);
      const inDictionary = j === i + 1 && first.baseForm !== '*';
      if (right === '用言' && !inDictionary && !proper) {
        const adverb = ADVERB_VARIANTS.get(word);
        // 「にも／もうすぐ」「には／はっきり」の係助詞は次の副詞の二度打ちではない。
        if (adverb && !(left && first.isParticle() && first.surface + adverb === word)) {
          propose(first.start, word, adverb, '動作や状態を表す語の前の仮名を確認してください。');
        }
      }
      if (!proper) record(left + '/' + right, word, first.start, inDictionary);
    }
  }

  for (const entries of groups.values()) {
    if (entries.size < 2) continue;
    for (const [preferred, source] of entries) {
      // 一字混入の照合は長い方から一字ずつ引く。元の表記が二度現れ、
      // 余分な字を含む表記が原稿で一度だけ、かつ辞書語でないときに限る。
      if (source.count === 1 && !source.inDictionary && preferred.length >= 6) {
        for (let i = 1; i < preferred.length - 1; i++) {
          const shorter = preferred.slice(0, i) + preferred.slice(i + 1);
          if ((entries.get(shorter)?.count ?? 0) < 2) continue;
          propose(source.start, preferred, shorter, '同じ文書で前後の語の使い方が似ています。余分な仮名がないか確認してください。');
        }
      }
      // 短い断片や、一度しか現れない未登録語を正解と見なさない。
      if (preferred.length < 4 || (!source.inDictionary && (source.count < 2 || preferred.length < 5))) continue;
      for (const variant of typingVariants(preferred)) {
        const target = entries.get(variant);
        if (!target || target.count !== 1 || target.inDictionary) continue;
        propose(target.start, variant, preferred, '同じ文書で前後の語の使い方が似ています。仮名の順序や過不足を確認してください。');
      }
      // 清濁だけが違う別語もあるため、辞書語でも原稿内の複数の用例を求める。
      if (source.count < 2) continue;
      for (const variant of voicingVariants(preferred)) {
        const target = entries.get(variant);
        if (!target || target.count !== 1 || target.inDictionary) continue;
        propose(target.start, variant, preferred, '同じ文書の用例と比べて、濁点・半濁点を確認してください。');
      }
    }
  }

  // 辞書で誤字の箇所が別の語尾と結合する場合もある。既存の活用・文書内照合を優先する。
  const starts = new Map(tokens.map(token => [token.start, token]));
  if (tokens.length) {
    for (const { start, word, preferred } of katakanaSpellings(ctx, starts)) {
      propose(start, word, preferred, 'カタカナ語の文字の過不足や順序、大小を確認してください。');
    }
    for (let start = 0; start < ctx.text.length; start++) {
      if (diagnosed.has(start) || proposals.has(start)) continue;
      const first = starts.get(start);
      const suggestion = kanaSpellingAt(ctx.text, start, starts) ??
        (first && removeIntrusion(ctx.text, first, starts));
      if (!suggestion) continue;
      // 複合動詞の後半に既に同じ訂正があれば、語全体への候補を重ねない。
      let duplicate = false;
      for (let offset = 1; offset < suggestion.input.length; offset++) {
        const existing = proposals.get(start + offset);
        if (existing && suggestion.input.endsWith(existing.word) && existing.word.length + offset === suggestion.input.length &&
            suggestion.word === suggestion.input.slice(0, offset) + existing.preferred) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) continue;
      if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
      propose(start, suggestion.input, suggestion.word, '仮名や送り仮名の過不足・順序・表記を確認してください。', suggestion.alternative);
      start += suggestion.input.length - 1;
    }
  }

  const result: ProofreadingDiagnostic[] = [];
  for (const [start, candidate] of proposals) {
    if (!candidate) continue;
    result.push({
      code: 'kana-usage', severity: DiagnosticSeverity.Information,
      message: candidate.reason,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + candidate.word.length) },
      suggestions: candidate.alternative ? [candidate.preferred, candidate.alternative] : [candidate.preferred],
    });
  }
  return result;
}
