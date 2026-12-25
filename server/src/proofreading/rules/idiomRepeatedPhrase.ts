import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { predicateForms } from './idiomVerbForms';
import { predicateAfterCase } from './idiomFragments';
import { NounFrame } from './nounReadingEvidenceFrames';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Source {
  prefix: string;
  head: number;
  verb: string;
  positions: number[];
}

// 格を含む名詞句と動詞原形の組を数える。正用の例で副詞や活用が異なってもよい。
// 同じ先頭二字で候補が多過ぎる区間は照合せず、原稿の全用例同士は比較しない。
function repeatedSources(ctx: ProofreadingRuleContext, tokens: readonly Token[], frames: readonly NounFrame[]) {
  const sources = new Map<string, Source>();
  for (const { head, modifier, particle, key, sahen } of frames) {
    if (head.proper || modifier?.proper || sahen || !/^[にをが]\/[一-龠ぁ-ゖ]{2,8}$/u.test(key)) continue;
    const start = tokens[modifier?.first ?? head.first].start;
    const prefix = ctx.text.slice(start, tokens[particle].end);
    const verb = key.slice(2);
    if (prefix.length < 2 || prefix.length > 18 ||
        !/^[一-龠々ぁ-ゖァ-ヶー]+$/u.test(prefix)) continue;
    const id = prefix + '/' + verb;
    const source = sources.get(id);
    if (source) source.positions.push(start);
    else sources.set(id, { prefix, head: tokens[head.first].start - start, verb, positions: [start] });
  }
  const buckets = new Map<string, Source[]>();
  const confirmed = new Set<number>();
  for (const source of sources.values()) {
    if (source.positions.length < 2) continue;
    for (const position of source.positions) confirmed.add(position);
    // 短い句では転置・重複が先頭二字を壊す。先頭の取り得る形だけを定数個索引に加える。
    const [a, b, c] = source.prefix + source.verb;
    for (const first of new Set([a + b, b + a, a + c, a + a])) {
      const bucket = buckets.get(first) ?? [];
      if (bucket.length <= 12) bucket.push(source);
      buckets.set(first, bucket);
    }
  }
  return { buckets, confirmed };
}

function edit(expected: string, observed: string) {
  let i = 0;
  while (i < expected.length && expected[i] === observed[i]) i++;
  if (expected.length === observed.length) {
    if (i === expected.length) return;
    if (expected.slice(i + 1) === observed.slice(i + 1)) return { i, kind: '置換' };
    if (expected[i] === observed[i + 1] && expected[i + 1] === observed[i] &&
        expected.slice(i + 2) === observed.slice(i + 2)) return { i, kind: '転置' };
  } else if (observed.length < expected.length) {
    if (expected.slice(i + 1) === observed.slice(i)) return { i, kind: '脱字' };
  } else if (i > 0 && observed[i] === observed[i - 1] && expected.slice(i) === observed.slice(i + 1)) {
    return { i: i - 1, kind: '重複' };
  }
}

// 先頭の二字と動詞が一致する箇所だけを照合する。格助詞を含む部分は
// 誤記で名詞句の分割自体が壊れ得るため、元の表層と文字位置で調べる。
function match(ctx: ProofreadingRuleContext, tokens: readonly Token[], first: number, source: Source, delta: number) {
  const { prefix, head, verb } = source;
  const start = tokens[first].start;
  const end = start + prefix.length + delta;
  const observed = ctx.text.slice(start, end);
  const mark = prefix.length - 1;
  const change = edit(prefix, observed);
  if (!change || change.i < head || !/^[一-龠々ぁ-ゖァ-ヶー]+$/u.test(observed)) return;
  let j = first;
  let damaged = false;
  while (j < tokens.length && tokens[j].start < end) {
    const t = tokens[j];
    if (t.end > end || (j > first && tokens[j - 1].end !== t.start) ||
        t.surface !== ctx.text.slice(t.start, t.end) || t.posDetail1 === '数' ||
        (t.posDetail1 === '固有名詞' && t.baseForm !== '*')) return;
    if (t.start <= start + change.i && start + change.i < t.end &&
        (t.baseForm === '*' || !t.isNoun())) damaged = true;
    j++;
  }
  if (tokens[j]?.start !== end) return;
  const { i, kind } = change;
  const swapVerb = i === mark && kind === '置換' && observed[i] === verb[0] && ctx.text[end] === prefix[mark];
  if (swapVerb) {
    if (!predicateForms(verb).some(({ surface, after }) => surface.length >= 2 &&
        ctx.text.startsWith(surface.slice(1), end + 1) &&
        (!after || after.test(ctx.text.slice(end + surface.length, end + surface.length + 5))))) return;
    return { start: end - 1, end: end + 1, replacement: prefix[mark] + verb[0] };
  }
  const predicate = tokens[j - 1].isParticle() ? predicateAfterCase(ctx.text, tokens, j - 1) : j;
  const action = tokens[predicate];
  if (!action.isVerb() || action.baseForm !== verb || action.posDetail1 !== '自立' ||
      ctx.text.slice(action.start, action.end) !== action.surface ||
      (tokens[predicate + 1]?.isVerb() && tokens[predicate + 1].posDetail1 === '接尾')) return;
  if (i === mark) {
    // 通る別の格・係助詞や口語での省略を尊重する。「お待ちする」などは原形が一致しない。
    if (kind === '置換' && !/^(?:を[おヲ]|が[かガカ]|に[二ニ])$/u.test(prefix[i] + observed[i])) return;
    if (kind === '脱字' && (prefix.length < 4 ||
        !/^(?:ます|まし|ませ|[てで]ください)/u.test(ctx.text.slice(action.end, action.end + 5)))) return;
    return { start: start + head, end, replacement: prefix.slice(head) };
  }
  if (kind === '転置' && i === mark - 1) {
    if (tokens[j - 1].isVerb() || tokens[j - 1].posDetail1 === '接尾') return;
    return { start: start + head, end, replacement: prefix.slice(head) };
  }
  // 短い名詞は文字を補うと別の語になりやすい。独立した一字を残した転置と
  // 二度打ちだけを扱い、一語として解析された別の名詞には手を入れない。
  if (mark - head <= 3 && (kind === '転置' || kind === '重複') && i < mark) {
    for (let k = first; k < j - 1; k++) {
      const token = tokens[k];
      if (token.start >= start + head && token.start >= start + i && token.start <= start + i + 1 &&
          token.surface.length === 1 && token.posDetail1 === '一般' && token.isNoun()) {
        return { start: start + head, end: end - 1, replacement: prefix.slice(head, mark) };
      }
    }
  }
  // 名詞内部の読み取れない一字、または助詞等に誤分割された断片だけを候補にする。
  // 既存の名詞句照合で扱う通常の脱字・重複・転置とは重ねない。
  if (!damaged || i <= head || i >= mark - 1 || mark - head < 4) return;
  if (kind !== '置換') {
    for (let k = first; k < j - 1; k++) {
      if (tokens[k].start >= start + head && !tokens[k].isNoun()) {
        return { start: start + head, end: end - 1, replacement: prefix.slice(head, mark) };
      }
    }
    return;
  }
  return { start: start + head, end: end - 1, replacement: prefix.slice(head, mark) };
}

export function checkRepeatedPhrases(ctx: ProofreadingRuleContext, tokens: readonly Token[], frames: readonly NounFrame[]) {
  const { buckets, confirmed } = repeatedSources(ctx, tokens, frames);
  if (!buckets.size) return [];
  const found = new Map<string, ProofreadingDiagnostic | null>();
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i];
    if ((!first.isNoun() && !(first.isParticle() && /^[をがに]$/u.test(first.surface) &&
        tokens[i - 1]?.isParticle())) || confirmed.has(first.start) ||
        (i > 0 && tokens[i - 1].isNoun() && tokens[i - 1].end === first.start)) continue;
    const choices = buckets.get(ctx.text.slice(first.start, first.start + 2));
    if (!choices || choices.length > 12 ||
        (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(first.start, ctx.bracketRanges))) continue;
    let hit: ReturnType<typeof match>;
    let ambiguous = false;
    for (const source of choices) {
      for (let delta = -1; delta <= 1; delta++) {
        const candidate = match(ctx, tokens, i, source, delta);
        if (!candidate) continue;
        if (hit && (hit.replacement !== candidate.replacement || hit.end !== candidate.end)) ambiguous = true;
        hit = candidate;
      }
    }
    if (!hit || ambiguous) continue;
    const { start, end, replacement } = hit;
    const id = ctx.text.slice(first.start, end) + '/' + replacement;
    found.set(id, found.has(id) ? null : {
      code: 'idiom-usage', severity: DiagnosticSeverity.Information,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end) },
      suggestions: [replacement], message: '同じ原稿に複数回現れる言い回しと表記が異なります。格助詞と名詞を確認してください。',
    });
  }
  return Array.from(found.values()).filter((entry): entry is ProofreadingDiagnostic => entry !== null);
}
