import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

const CASE = /^(?:を|が|に|で|へ|から|と)$/u;
const MAX_LETTERS = 16;
const MAX_NOUN_TOKENS = 6;

interface Noun {
  first: number;
  word: string;
  proper: boolean;
  unknown: boolean;
  repeated: boolean;
}

interface Occurrence {
  noun: Noun;
  particle: number;
  count: number;
}

// 「旗を掲げる」「旗をそっと掲げた」「旗を高く掲げない」は同じ格と原形。
// 副詞または連用修飾一つを越える。別の格や節を飛び越して動詞を探さない。
function predicate(tokens: readonly Token[], particle: number): number | undefined {
  let i = particle + 1;
  const first = tokens[i];
  if (!first) return;
  if (first.isAdverb()) {
    i++;
    if (tokens[i]?.surface === 'と' && tokens[i].posDetail1 === '副詞化') i++;
  } else if (first.isAdjective() && first.conjugationForm === '連用テ接続' && first.surface.endsWith('く')) {
    i++;
  } else if (first.posDetail1 === '形容動詞語幹' && tokens[i + 1]?.surface === 'に') {
    i += 2;
  }
  const verb = tokens[i];
  if (!verb?.isVerb() || verb.posDetail1 === '非自立' || verb.baseForm === '*' ||
      verb.baseForm.length > MAX_LETTERS || /^(?:する|ある|いる|なる|できる)$/u.test(verb.baseForm)) return;
  const next = tokens[i + 1];
  if (next?.start === verb.end && next.isVerb() && next.posDetail1 === '接尾') return;
  return i;
}

// 名詞の一部だけが一致する場合や、数量・人名・既知の独立語の取り違えを避ける。
function nounBefore(tokens: readonly Token[], end: number): Noun | undefined {
  let i = end;
  let word = '';
  let unknown = false;
  let repeated = false;
  let proper = false;
  while (i > 0 && tokens[i - 1].isNoun() && tokens[i - 1].end === tokens[i].start) {
    const t = tokens[--i];
    if (end - i > MAX_NOUN_TOKENS || word.length + t.surface.length > MAX_LETTERS ||
        t.posDetail1 === '数' || !/^[\p{Script=Han}々ぁ-ゖァ-ヶー]+$/u.test(t.surface)) return;
    word = t.surface + word;
    if (t.baseForm === '*') unknown = true;
    // 「研究会／会長」の「会」は接尾辞。独立した一字が隣の語に重なる場合だけを見る。
    if (t.surface.length === 1 && t.posDetail1 === '一般' &&
        ((i + 1 < end && tokens[i + 1].surface.startsWith(t.surface)) ||
         tokens[i - 1]?.surface.endsWith(t.surface))) repeated = true;
    if (t.posDetail1 === '固有名詞' && t.baseForm !== '*') proper = true;
  }
  if (!word || tokens[i - 1]?.pos === '接頭詞') return;
  return { first: i, word, proper, unknown, repeated };
}

// 数量・送り仮名の省略や名称の接頭辞・接尾辞と区別できない脱落は補わない。
// 編集は名詞内の一か所だけ。配列にして、補助漢字のサロゲート対を分割しない。
function* variants(word: string) {
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const left = chars.slice(0, i).join('');
    const right = chars.slice(i + 1).join('');
    const letter = chars[i];
    yield left + letter + letter + right;
    if (i > 0 && right && !(/[ぁ-ゖ]/u.test(letter) && /\p{Script=Han}/u.test(word))) yield left + right;
    if (right && letter !== chars[i + 1]) yield left + chars[i + 1] + letter + chars.slice(i + 2).join('');
  }
}

/** 同じ文書内で二度以上使われた言い回しと、一度だけ出る異形を照合する。 */
export function checkIdiomDocumentEvidence(
  ctx: ProofreadingRuleContext, tokens: readonly Token[]
): ProofreadingDiagnostic[] {
  const groups = new Map<string, Map<string, Occurrence>>();
  function record(key: string, noun: Noun, particle: number) {
    if (noun.word.length < 3 || noun.proper) return;
    let terms = groups.get(key);
    if (!terms) {
      terms = new Map();
      groups.set(key, terms);
    }
    const found = terms.get(noun.word);
    if (found) found.count++;
    else terms.set(noun.word, { noun, particle, count: 1 });
  }

  // 両方の列は開始位置順。名詞から述語までの一部でも除外された場合は根拠にも使わない。
  const excluded = new Set<number>();
  if (!ctx.checkInBrackets && ctx.bracketRanges.length) {
    let bracket = 0;
    let excludedUntil = -1;
    for (let i = 0; i < tokens.length; i++) {
      while (bracket < ctx.bracketRanges.length && ctx.bracketRanges[bracket].start < tokens[i].end) {
        excludedUntil = Math.max(excludedUntil, ctx.bracketRanges[bracket++].end);
      }
      if (tokens[i].start < excludedUntil) excluded.add(i);
    }
  }
  for (let i = 1; i < tokens.length - 1; i++) {
    const particle = tokens[i];
    if (!particle.isParticle() || !CASE.test(particle.surface) || particle.posDetail1 === '副詞化') continue;
    const verb = predicate(tokens, i);
    if (verb === undefined) continue;
    const head = nounBefore(tokens, i);
    if (!head) continue;
    const link = tokens[head.first - 1];
    const modifier = link?.surface === 'の' && link.isParticle() ? nounBefore(tokens, head.first - 1) : undefined;
    if (link?.surface === 'の' && !modifier) continue;
    const start = modifier?.first ?? head.first;
    let contiguous = true;
    for (let j = start; j <= verb; j++) {
      const t = tokens[j];
      if (excluded.has(j) || (j > start && tokens[j - 1].end !== t.start) || t.end - t.start > MAX_LETTERS ||
          ctx.text.slice(t.start, t.end) !== t.surface || /\s/u.test(t.surface)) {
        contiguous = false;
        break;
      }
    }
    if (!contiguous) continue;
    const key = particle.surface + '/' + tokens[verb].baseForm;
    if (modifier) {
      record(key + '/の/' + modifier.word, head, i);
      record(key + '/修飾/' + head.word, modifier, i);
    } else {
      record(key, head, i);
    }
  }

  // 語長と修飾の探索幅は定数。語の全組合せを作らず、反復した語からだけ候補を引く。
  const choices = new Map<number, { noun: Noun; preferred: string } | null>();
  for (const terms of groups.values()) {
    if (terms.size < 2) continue;
    for (const [preferred, source] of terms) {
      if (source.count < 2 || preferred.length < 4) continue;
      for (const variant of variants(preferred)) {
        const target = terms.get(variant);
        if (!target || target.count !== 1) continue;
        // 「理事会長」と「理事長」のように構成語だけで意味が通る場合は補完しない。
        // 辞書語同士の境界では、一文字の断片を伴う明示的な二度打ちだけを扱う。
        if (!target.noun.unknown && !(target.noun.repeated && variant.length > preferred.length)) continue;
        const existing = choices.get(target.particle);
        if (existing === undefined) choices.set(target.particle, { noun: target.noun, preferred });
        else if (existing && (existing.preferred !== preferred || existing.noun !== target.noun)) {
          choices.set(target.particle, null);
        }
      }
    }
  }
  const result: ProofreadingDiagnostic[] = [];
  for (const choice of choices.values()) {
    if (!choice) continue;
    const start = tokens[choice.noun.first].start;
    result.push({
      code: 'idiom-usage', severity: DiagnosticSeverity.Information,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(start + choice.noun.word.length) },
      suggestions: [choice.preferred],
      message: `この原稿では同じ助詞・動詞とともに「${choice.preferred}」が複数回使われています。表記を確認してください。`,
    });
  }
  return result;
}
