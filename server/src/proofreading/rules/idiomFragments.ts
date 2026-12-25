import { Token } from '../../../../shared/src/types';
import { predicateForms } from './idiomVerbForms';

interface Repair {
  start: number;
  end: number;
  replacement: string;
}

interface Variant {
  replacement: string;
  after?: RegExp;
  other?: Variant;
}

const CASE = /^[をがに]$/u;
const KANJI = /^\p{Script=Han}$/u;
const VERB = /^\p{Script=Han}[ぁ-ゖ]/u;
const BOUNDARY = /^(?:$|[。、，．！？!?「」『』（）()\s]|の|が|と|ため|ので|から|こと|よう|けれど|ところ|はず|そう|らしい|ま[しすせ]|い[るたてなま]|お[りくい]|く[れだ]|しま|もら|み[るたて])/u;

// 格助詞に続く副詞か連用修飾語を一つだけ越える。空白・マスク・別の格は越えない。
export function predicateAfterCase(text: string, tokens: readonly Token[], particle: number): number {
  const next = particle + 1;
  const first = tokens[next];
  if (!first || first.start !== tokens[particle].end || first.surface.length > 10) return next;
  let i = next;
  if (first.isAdverb()) {
    i++;
    if (tokens[i]?.surface === 'と' && tokens[i].posDetail1 === '副詞化') i++;
  } else if (first.isAdjective() && first.surface.endsWith('く') && first.conjugationForm.startsWith('連用')) {
    i++;
  } else if (first.posDetail1 === '形容動詞語幹' && tokens[i + 1]?.surface === 'に') {
    i += 2;
  } else if (first.posDetail1 === 'ナイ形容詞語幹' && tokens[i + 1]?.surface === 'なく') {
    i += 2;
  }
  if (i === next || !tokens[i]) return next;
  for (let j = next; j < i; j++) {
    const t = tokens[j];
    if (t.end !== tokens[j + 1].start || text.slice(t.start, t.end) !== t.surface) return next;
  }
  return i;
}

// 句の組み合わせは記憶せず、格と動詞だけを引く。名詞が未登録でも同じ活用を使える。
// 「持帰る」のような送り仮名の省略・別の活用として成立する短縮形は登録しない。
export function indexPredicateRepairs(expressions: Iterable<string>, repeatedInDocument = false) {
  const seen = new Set<string>();
  const valid = new Set<string>();
  const heads = new Map<string, Set<string>>();
  // 同じ活用から生成した異形は訂正先のオブジェクトを共有し、衝突時だけ候補を連ねる。
  const variants = new Map<string, Variant>();
  function add(key: string, value: Variant) {
    const other = variants.get(key);
    if (other && other.replacement === value.replacement && other.after === value.after) return;
    variants.set(key, other ? { ...value, other } : value);
  }
  for (const phrase of expressions) {
    const match = repeatedInDocument
      ? /^([をがに])([ぁ-ゖ一-龠]{1,7}[うくぐすつぶむる])$/u.exec(phrase)
      : /([をがに])([一-龠][ぁ-ゖ一-龠]{0,6}[うくぐすつぶむる])$/u.exec(phrase);
    if (!match || /する$/u.test(match[2])) continue;
    const [, particle, verb] = match;
    if (!repeatedInDocument) {
      // 「～の名詞＋格」の直前の名詞までを根拠とする。同一の動詞を複数の
      // 名詞で使えることがあるため、動詞の重複を除く前に対応を記録する。
      const noun = /(?:^|の)([一-龠ぁ-ゖ]{1,8})$/u.exec(phrase.slice(0, match.index))?.[1];
      if (noun && !/[がにをは]/u.test(noun)) {
        const group = heads.get(verb) ?? new Set<string>();
        group.add(noun + particle);
        heads.set(verb, group);
      }
    }
    if (seen.has(match[0])) continue;
    seen.add(match[0]);
    for (const { surface, after } of predicateForms(verb)) {
      valid.add(particle + surface);
      if (surface.length < 2) continue;
      const target = { replacement: particle + surface, after };
      // 一文字目の脱落後に前項の送り仮名と後項の漢字が残る複合動詞を照合する。
      // 活用語尾しか残らない場合はこの原稿内で同じ名詞・格の二例が必要。
      if (/^[一-龠][いきぎしちびみり][一-龠]/u.test(surface) ||
          (repeatedInDocument && /^[一-龠][ぁ-ゖ]/u.test(surface) && surface.length >= 3)) {
        add(particle + surface.slice(1), target);
      }
      // 「紐結をんだ」のように、格助詞の左に動詞の一字目が残った形。
      add(surface[0] + particle + surface.slice(1), target);
      for (let i = 0; i < surface.length - 1; i++) {
        const left = surface.slice(0, i);
        const letter = surface[i];
        const right = surface.slice(i + 1);
        if (letter !== right[0]) {
          add(particle + left + right[0] + letter + right.slice(1), target);
        }
        // 複合動詞の前項が残り、後項の漢字だけが落ちた場合も音便まで照合する。
        const compound = i >= 2 && KANJI.test(letter) && /^[一-龠][ぁ-ゖ]+$/u.test(left)
          && /^(?:っ[たて]|ん[だで]|い[たてだで]|[けげめべせしちび]る|[けげめべせしちび][たて])/u.test(right);
        if (compound || (i > 0 && !KANJI.test(letter) && !KANJI.test(right[0]) && surface.length >= 3)) {
          add(particle + left + right, target);
        }
        if (i > 0) add(particle + left + letter + letter + right, target);
      }
    }
  }
  for (const key of valid) variants.delete(key);
  // 「った」「んだ」だけでは動詞を選べない。同じ名詞・格でこの語尾に
  // 活用する述語が一つに絞れた場合にだけ、欠けた語頭を補う。
  const initials = new Map<string, string | null>();
  for (const [verb, anchors] of heads) {
    for (const { surface } of predicateForms(verb)) {
      const residue = surface.slice(1);
      if (!/^(?:っ[たて]|ん[だで]|い[たてだで]|[けげめべせれびち][たてる])$/u.test(residue)) continue;
      for (const anchor of anchors) {
        const key = anchor + residue;
        const previous = initials.get(key);
        initials.set(key, previous === undefined || previous === surface ? surface : null);
      }
    }
  }
  return { variants, initials };
}

type PredicateIndex = ReturnType<typeof indexPredicateRepairs>;

// 活用形として成立する語には手を入れない。意味の通る別の動詞や名詞の一部も変更しない。
export function damagedPredicate(text: string, tokens: readonly Token[], particle: number, verb: number,
                                 index: PredicateIndex, displaced = false): Repair | undefined {
  const t = tokens[verb], p = tokens[particle];
  // 「遠くから」「近くの」など、場所・時刻を表す副詞可能名詞を動詞に引き延ばさない。
  if (t.posDetail1 === '副詞可能' || t.isAdverb()) return;
  const partial = t.isVerb() && t.posDetail1 === '自立' && t.baseForm !== '*' &&
    !(displaced && p.surface === 'を' && t.baseForm === 'いる' && t.surface === 'い');
  const inverted = partial && /^[ぁ-ゖ]$/u.test(t.surface) && KANJI.test(text[t.end] ?? '');
  if (partial && !inverted && (displaced || t.conjugationForm !== '連用形' || !VERB.test(t.surface) ||
      !/^(?:っ[たて]|ん[だで]|い[たてだで]|[けげめべせしちび][たてる])/u.test(text.slice(t.end, t.end + 2)))) return;
  // 「固／た」のように、形容詞の語幹に直接「た」「て」は接続しない。
  if (t.isAdjective() && (!KANJI.test(t.surface) || !/^[たて]$/u.test(text[t.end] ?? ''))) return;
  if (t.posDetail1 === '固有名詞' && t.surface.length > 1) return;
  const start = displaced ? p.start - 1 : t.start;
  const prefix = displaced ? '' : p.surface;
  let result: Repair | undefined;
  for (let i = verb; i < tokens.length && i < verb + 6; i++) {
    const part = tokens[i];
    if (part.end - start > 10 || (i !== verb && tokens[i - 1].end !== part.start) ||
        !/^[一-龠ぁ-ゖ]+$/u.test(part.surface) || text.slice(part.start, part.end) !== part.surface) break;
    const first = index.variants.get(prefix + text.slice(start, part.end));
    if (!first) continue;
    const tail = text.slice(part.end, part.end + 6);
    for (let choice: Variant | undefined = first; choice; choice = choice.other) {
      if (choice.after && !choice.after.test(tail)) continue;
      // 未然・連用以外では次の語との境界を確かめ、別の名詞の途中で区切らない。
      if (!BOUNDARY.test(tail) && (!choice.after || choice.after.test(''))) continue;
      const replacement = choice.replacement.slice(prefix.length);
      if (inverted) {
        if (displaced || replacement !== text[t.end] + t.surface + text.slice(t.end + 1, part.end)) continue;
      } else if (partial && (!replacement.startsWith(t.surface) || !KANJI.test(replacement[t.surface.length] ?? ''))) continue;
      if (result && (result.end !== part.end || result.replacement !== replacement)) return;
      result = { start, end: part.end, replacement };
    }
  }
  return result;
}

function missingInitial(text: string, tokens: readonly Token[], start: number, particle: number,
                        action: Token, index: PredicateIndex): Repair | undefined {
  const residue = text.slice(action.start, action.start + 2);
  if (residue.length !== 2 || !BOUNDARY.test(text.slice(action.start + 2, action.start + 8))) return;
  const p = tokens[particle];
  if (action.isVerb() && action.posDetail1 === '自立' &&
      !(p.surface === 'を' && action.baseForm === 'いる' && action.surface === 'い')) return;
  if (action.isNoun() && action.posDetail1 !== '非自立') return;
  const anchor = text.slice(tokens[start].start, p.end);
  let replacement = index.initials.get(anchor + residue);
  // 左右・両方を表す接頭辞で名詞が一語にまとまることがある。
  if (replacement === undefined && /^[右左両片][一-龠][がをに]$/u.test(anchor)) {
    replacement = index.initials.get(anchor.slice(1) + residue);
  }
  if (replacement) return { start: action.start, end: action.start + 2, replacement };
}

function verbRepair(text: string, tokens: readonly Token[], i: number): Repair | undefined {
  const first = tokens[i], extra = tokens[i + 1], last = tokens[i + 2];
  if (!extra || first.end !== extra.start || text.slice(first.start, extra.end) !== first.surface + extra.surface) return;
  // 名詞扱いの一文字を挟んで「支／支える」になった場合は原形を持つ後半を採る。
  if (first.surface.length === 1 && first.surface === extra.surface[0] && VERB.test(extra.surface)
      && extra.isVerb() && extra.posDetail1 === '自立' && extra.baseForm !== '*') {
    return { start: first.start, end: extra.end, replacement: extra.surface };
  }
  if (!first.isVerb() || first.posDetail1 !== '自立' || first.baseForm === '*') return;
  // 「建て／て／売る」のような連用形と接続助詞の並びは重複ではない。
  if (extra.posDetail1 === '接続助詞' && /^[てで]$/u.test(extra.surface) &&
      first.conjugationForm.startsWith('連用') && last?.isVerb() && last.posDetail1 === '自立') return;
  // 動詞の末尾を二度打ちすると、二文字目が「いる」「する」や次の名詞に吸収される。
  // 原形から生成した活用のうち、その一文字を外したときだけ接続できる形に限る。
  const final = first.surface.slice(-1);
  if (extra.surface[0] === final && /^[ぁ-ゖ]$/u.test(final) && first.surface.length >= 2 &&
      !(extra.posDetail1 === '接尾' && /^(?:れる|られる)$/u.test(extra.baseForm)) &&
      /^(?:た|て|だ|で|る|ま[しすせ]|な[いくかけ]|っ[たて])/u.test(text.slice(extra.start + 1, extra.start + 4))) {
    const restored = first.surface + text.slice(extra.start + 1, extra.start + 9);
    if (predicateForms(first.baseForm).some(({ surface, after }) =>
      restored.startsWith(surface) && surface.length >= first.surface.length &&
      (!after || after.test(restored.slice(surface.length))) &&
      (surface.length !== first.surface.length || (after && !after.test(''))))) {
      return { start: first.start, end: extra.start + 1, replacement: first.surface };
    }
  }
  // 体言接続形のまま「た・て」に続けない。解析された原形から同じ動詞の音便を復元する。
  if (first.conjugationForm === '体言接続特殊２' && first.conjugation.startsWith('五段・ラ行') &&
      first.baseForm === first.surface + 'る' && /^[たて]$/u.test(extra.surface)) {
    return { start: first.start, end: first.end, replacement: first.surface + 'っ' };
  }
  // 「切り／り／開く」「切り／開／開く」の孤立した一字だけを除く。
  if (first.conjugationForm !== '連用形' || !VERB.test(first.surface) || extra.surface.length !== 1 ||
      !last?.isVerb() || last.posDetail1 !== '自立' || last.baseForm === '*' || !VERB.test(last.surface) ||
      extra.end !== last.start || text.slice(last.start, last.end) !== last.surface ||
      (!first.surface.endsWith(extra.surface) && !last.surface.startsWith(extra.surface))) return;
  return { start: first.start, end: last.end, replacement: first.surface + last.surface };
}

function doubledNoun(first: Token, second: Token): Repair | undefined {
  if (first.posDetail1 === '固有名詞' || second.posDetail1 === '固有名詞') return;
  const extra = first.surface.length === 1 ? first : second;
  const noun = extra === first ? second : first;
  if (extra.posDetail1 !== '一般' || !KANJI.test(extra.surface) || noun.baseForm === '*' ||
      !/^(?:一般|サ変接続)$/u.test(noun.posDetail1)) return;
  if (noun.surface.length === 1 && /[人日月年時代方国山川木村島家神色様所々]/u.test(noun.surface)) return;
  if (!first.surface.endsWith(second.surface[0]) || first.surface.slice(-1) !== extra.surface) return;
  return { start: first.start, end: second.end, replacement: noun.surface };
}

/** 句全体の正用を知らない場合に、名詞・格・動詞の境界にある一度の編集を照合する。 */
export function matchIdiomFragments(text: string, tokens: readonly Token[], start: number,
                                    index: PredicateIndex): Repair | undefined {
  const first = tokens[start];
  if (!first?.isNoun() || first.posDetail1 === '数' || first.posDetail1 === '非自立') return;
  let i = start + 1;
  while (i < tokens.length && i <= start + 4 && tokens[i].isNoun()) i++;
  // 転置した一字目が名詞とは限らない。
  if (tokens[i] && KANJI.test(tokens[i].surface) && tokens[i + 1]?.isParticle()) i++;
  const particle = tokens[i];
  if (!particle || i > start + 4 || !CASE.test(particle.surface) || particle.posDetail1 !== '格助詞' ||
      particle.end - first.start > 16 || particle.end !== tokens[i + 1]?.start) return;
  for (let j = start; j <= i; j++) {
    const t = tokens[j];
    if ((j > start && t.start !== tokens[j - 1].end) || t.surface !== text.slice(t.start, t.end)) return;
  }
  const verb = predicateAfterCase(text, tokens, i);
  const action = tokens[verb];
  if (action.surface.length > 12 || text.slice(action.start, action.end) !== action.surface) return;
  // 「ににじむ」「ががら空き」ではなく、独立した格助詞が二つ続く場合だけ。
  if (verb === i + 1 && action.surface === particle.surface && action.isParticle() &&
      action.end === tokens[verb + 1]?.start && tokens[verb + 1].isVerb() &&
      tokens[verb + 1].posDetail1 === '自立' && VERB.test(tokens[verb + 1].surface)) {
    return { start: particle.start, end: action.end, replacement: particle.surface };
  }
  if (i === start + 2 && action.isVerb() && action.posDetail1 === '自立' && VERB.test(action.surface)) {
    const noun = doubledNoun(first, tokens[start + 1]);
    if (noun) return noun;
  }
  const direct = verbRepair(text, tokens, verb);
  if (direct) return direct;
  if (verb === i + 1 && i > start + 1 && KANJI.test(tokens[i - 1].surface)) {
    const swap = damagedPredicate(text, tokens, i, verb, index, true);
    if (swap) return swap;
    // 格助詞の直前の一字が未知語で、直後に独立できない音便だけが残った場合は、
    // 未登録の動詞でも「噛／を／ん／だ」から助詞と語頭を入れ替えられる。
    if (particle.surface === 'を' && tokens[i - 1].baseForm === '*' &&
        action.posDetail1 === '非自立' && /^(?:っ[たて]|ん[だで])/u.test(text.slice(action.start, action.start + 2))) {
      return { start: particle.start - 1, end: particle.end, replacement: 'を' + tokens[i - 1].surface };
    }
  }
  return damagedPredicate(text, tokens, i, verb, index) ??
    missingInitial(text, tokens, start, i, action, index);
}
