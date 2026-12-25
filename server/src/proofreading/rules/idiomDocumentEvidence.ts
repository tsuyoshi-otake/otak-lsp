import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';
import { documentNounFrames, Noun, NounFrame } from './nounReadingEvidenceFrames';
import { damagedPredicate, indexPredicateRepairs, predicateAfterCase } from './idiomFragments';
import { checkRepeatedPhrases } from './idiomRepeatedPhrase';

interface Occurrence {
  noun: Noun;
  particle: number;
  count: number;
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
  ctx: ProofreadingRuleContext, tokens: readonly Token[], frames: readonly NounFrame[] = documentNounFrames(ctx, tokens)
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

  for (const { head, modifier, particle: i, key, sahen } of frames) {
    if (sahen) continue;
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
  if (frames.length >= 2) {
    result.push(...recurringPredicates(ctx, tokens, frames));
    result.push(...checkRepeatedPhrases(ctx, tokens, frames));
  }
  return result;
}

// 動詞が崩れると通常の名詞句の列に現れないため、根拠だけを正しく解析できた句から取り、
// 同じ「名詞（の名詞）＋格」の直後を再確認する。索引はこの文書を処理する間だけ保持する。
function recurringPredicates(ctx: ProofreadingRuleContext, tokens: readonly Token[], frames: readonly NounFrame[]) {
  const anchors = new Map<string, Map<string, number>>();
  for (const { particle, head, modifier, sahen, key } of frames) {
    if (sahen || head.proper || modifier?.proper || !/^[をがに]\/[一-龠ぁ-ゖ]{2,8}$/u.test(key)) continue;
    const anchor = ctx.text.slice(tokens[modifier?.first ?? head.first].start, tokens[particle].end);
    const actions = anchors.get(anchor) ?? new Map<string, number>();
    actions.set(key, (actions.get(key) ?? 0) + 1);
    anchors.set(anchor, actions);
  }
  const repeated = new Map<string, string>();
  for (const [anchor, actions] of anchors) {
    for (const [key, count] of actions) {
      if (count < 2) continue;
      if (repeated.has(anchor)) {
        repeated.delete(anchor);
        break;
      }
      repeated.set(anchor, key.replace('/', ''));
    }
  }
  if (!repeated.size) return [];
  const indexes = new Map<string, ReturnType<typeof indexPredicateRepairs>>();
  const found = new Map<string, ProofreadingDiagnostic | null>();
  for (let i = 1; i + 1 < tokens.length; i++) {
    const p = tokens[i];
    if (p.posDetail1 !== '格助詞' || p.end !== tokens[i + 1].start || !/^[をがに]$/u.test(p.surface)) continue;
    const verb = predicateAfterCase(ctx.text, tokens, i);
    if (tokens[verb].isVerb() && tokens[verb].posDetail1 === '自立') continue;
    let first = i;
    while (first > 0 && i - first < 13 && tokens[first - 1].end === tokens[first].start &&
        (tokens[first - 1].isNoun() || tokens[first - 1].surface === 'の')) first--;
    if (first === i || p.end - tokens[first].start > 34) continue;
    const anchor = ctx.text.slice(tokens[first].start, p.end);
    const key = repeated.get(anchor);
    if (!key || (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(p.start, ctx.bracketRanges))) continue;
    let index = indexes.get(key);
    if (!index) {
      index = indexPredicateRepairs([key], true);
      indexes.set(key, index);
    }
    const repair = damagedPredicate(ctx.text, tokens, i, verb, index);
    if (!repair) continue;
    const { start, end, replacement } = repair;
    const id = anchor + '/' + ctx.text.slice(start, end);
    found.set(id, found.has(id) ? null : {
      code: 'idiom-usage', severity: DiagnosticSeverity.Information,
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end) },
      suggestions: [replacement],
      message: 'この原稿で「' + anchor + '」とともに複数回使われた動詞の表記を確認してください。',
    });
  }
  return Array.from(found.values()).filter((entry): entry is ProofreadingDiagnostic => entry !== null);
}
