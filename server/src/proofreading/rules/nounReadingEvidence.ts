import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { documentNounFrames, Noun, NounFrame } from './nounReadingEvidenceFrames';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Example {
  noun: Noun;
  frame: NounFrame;
  count: number;
}

const KANJI = /^[\p{Script=Han}々]+$/u;
const READING = /^[ァ-ヺー]{1,24}$/u;

// 未解析の構成語に読みを補う場合も、同じ原稿中で読みが二度以上確定した語だけにする。
// 読みの異なる用例が一つでもあれば、その語については補わない。
function localReadings(tokens: readonly Token[], frames: readonly NounFrame[]) {
  const readings = new Map<string, { sound: string; count: number } | null>();
  for (const { head, modifier } of frames) {
    for (const noun of [head, modifier]) {
      if (!noun || noun.proper) continue;
      for (let i = noun.first; i < noun.end; i++) {
        const t = tokens[i];
        if (t.surface.length < 2 || !KANJI.test(t.surface) || !READING.test(t.reading) ||
            t.posDetail1 === '固有名詞') continue;
        const current = readings.get(t.surface);
        if (current === undefined) readings.set(t.surface, { sound: t.reading, count: 1 });
        else if (current?.sound === t.reading) current.count++;
        else readings.set(t.surface, null);
      }
    }
  }
  return readings;
}

// 「客席／数」と「客／積／数」のように、認識した単語数が違っても両側の
// 共通部分を形態素単位で取り除く。語中の漢字一字だけを切り出さない。
function difference(tokens: readonly Token[], target: Example, source: Example) {
  const a = target.noun;
  const b = source.noun;
  let i = a.first, j = b.first, end = a.end, otherEnd = b.end;
  while (i < end && j < otherEnd && tokens[i].surface === tokens[j].surface) { i++; j++; }
  while (i < end && j < otherEnd && tokens[end - 1].surface === tokens[otherEnd - 1].surface) {
    end--;
    otherEnd--;
  }
  if (i === end || j === otherEnd) return;
  const left = i > a.first ? tokens[i - 1] : undefined;
  const right = end < a.end ? tokens[end] : undefined;
  const direct = end - i === 1 && otherEnd - j === 1;
  const modifier = target.frame.modifier;
  // 「移動」「異動」など、単独の名詞同士は出現頻度だけで選ばない。
  if (!left && !right && (direct || !modifier)) return;
  if (direct) {
    // 二字以上の隣接名詞、または「名詞の〇〇を動詞」の単語単位の照合は文法側で扱う。
    if ((left && left.surface.length >= 2) || (right && right.surface.length >= 2) ||
        (modifier && a === target.frame.head && !left && modifier.word.length >= 2)) return;
  }
  const start = tokens[i].start;
  const finish = tokens[end - 1].end;
  const preferred = tokens.slice(j, otherEnd).map(t => t.surface).join('');
  // 一字の接尾辞だけが違う表記や、別の語を追加・省略した表記を混ぜない。
  if (finish - start !== preferred.length || Array.from(preferred).length < 2) return;
  return { start, finish, preferred, original: a.word };
}

// 見出しや体言止めなど、述語を持たない用例にも同じ表記があれば単発と判断しない。
// 対象語ごとに原稿を再検索せず、名詞列を一度だけ走査する。
function repeatedInText(ctx: ProofreadingRuleContext, tokens: readonly Token[], candidates: Set<string>) {
  const repeated = new Set<string>();
  if (!candidates.size) return repeated;
  const seen = new Set<string>();
  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i].isNoun()) continue;
    const start = tokens[i].start;
    while (tokens[i + 1]?.isNoun() && tokens[i].end === tokens[i + 1].start) i++;
    const word = ctx.text.slice(start, tokens[i].end);
    if (!candidates.has(word) || (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges))) continue;
    if (seen.has(word)) repeated.add(word);
    seen.add(word);
  }
  return repeated;
}

/** 同じ格・述語・修飾関係で複数回現れた複合語を、原稿内の孤立した同音表記と照合する。 */
export function checkNounReadingEvidence(
  ctx: ProofreadingRuleContext, tokens: readonly Token[], frames: readonly NounFrame[] = documentNounFrames(ctx, tokens)
): ProofreadingDiagnostic[] {
  if (frames.length < 3) return [];
  let readings: ReturnType<typeof localReadings> | undefined;
  const groups = new Map<string, Map<string, Example>>();
  function record(noun: Noun, frame: NounFrame, relation: string) {
    if (noun.proper || !KANJI.test(noun.word) || noun.word.length < 2) return;
    let sound = '';
    for (let i = noun.first; i < noun.end; i++) {
      const token = tokens[i];
      if (!/^(?:一般|サ変接続|接尾|形容動詞語幹)$/u.test(token.posDetail1)) return;
      if (READING.test(token.reading)) {
        sound += token.reading;
      } else {
        readings ??= localReadings(tokens, frames);
        const other = readings.get(token.surface);
        if (!other || other.count < 2) return;
        sound += other.sound;
      }
    }
    if (sound.length < 4) return;
    const key = [frame.key, relation, sound].join('/');
    const examples = groups.get(key) ?? new Map<string, Example>();
    const known = examples.get(noun.word);
    if (known) known.count++;
    else examples.set(noun.word, { noun, frame, count: 1 });
    groups.set(key, examples);
  }

  for (const frame of frames) {
    const { head, modifier } = frame;
    if (head.proper || modifier?.proper) continue;
    record(head, frame, modifier ? 'の/' + modifier.word : '');
    if (modifier) record(modifier, frame, '修飾/' + head.word);
  }

  // 両方の名詞に修正候補があるときは、別の表現として保留する。
  const choices = new Map<number, ReturnType<typeof difference>>();
  const candidates = new Set<string>();
  for (const examples of groups.values()) {
    if (examples.size !== 2) continue;
    const [a, b] = examples.values();
    const [target, source] = a.count < b.count ? [a, b] : [b, a];
    if (source.count < 2 || target.count !== 1) continue;
    const change = difference(tokens, target, source);
    if (!change) continue;
    const key = target.frame.particle;
    choices.set(key, choices.has(key) ? undefined : change);
    candidates.add(change.original);
  }
  const diagnostics: ProofreadingDiagnostic[] = [];
  const repeated = repeatedInText(ctx, tokens, candidates);
  for (const change of choices.values()) {
    if (!change || repeated.has(change.original)) continue;
    diagnostics.push({
      code: 'homophone', severity: DiagnosticSeverity.Information,
      range: { start: ctx.offsetToPosition(change.start), end: ctx.offsetToPosition(change.finish) },
      suggestions: [change.preferred],
      message: `この原稿の同じ言い回しでは、同じ読みの「${change.preferred}」が複数回使われています。変換を確認してください。`,
    });
  }
  return diagnostics;
}
