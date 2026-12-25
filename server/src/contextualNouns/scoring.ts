import { FIRST_PIECE_ID, type NounTokenizer } from './tokenizer';
import type { NounModels, NounSentence, NounSuggestion } from './types';

const BOS = 1;
const EOS = 2;
const MASK = 5;
const DETECTION_CLASSES = 9;
const VOCABULARY = 102400;
const MAX_TOKENS = 128;
const MAX_PREDICTIONS = 8;
const MIN_PROBABILITY = 0.5;
const MIN_GAIN = 2;
const MAX_RESIDUAL = 0.2;

type Encoder = Pick<NounTokenizer, 'encode'>;
type Form = { word: string; ids: number[] };

// 最大値を引いてから正規化し、語彙全体の確率配列を作らずに必要な位置だけ参照する。
function distribution(logits: Float32Array, offset: number, size: number) {
  const end = offset + size;
  let max = -Infinity;
  for (let i = offset; i < end; i++) {
    max = Math.max(max, logits[i]);
  }
  let sum = 0;
  for (let i = offset; i < end; i++) {
    sum += Math.exp(logits[i] - max);
  }
  if (!Number.isFinite(sum)) {
    throw new Error('名詞の推論結果に無効な値があります');
  }
  return { max, sum };
}

function detectionProbability(logits: Float32Array, token: number): number {
  const offset = (token + 1) * DETECTION_CLASSES; // 先頭のBOSを除く
  const { max, sum } = distribution(logits, offset, DETECTION_CLASSES);
  return (Math.exp(logits[offset + 4] - max) + Math.exp(logits[offset + 5] - max)) / sum;
}

function groupForms(original: string, variants: readonly string[], tokenizer: Encoder, available: number) {
  const groups = new Map<number, Form[]>();
  let baseline: Form | undefined;
  let count = 0;
  for (const word of new Set([original, ...variants])) {
    const ids = tokenizer.encode(word).map(t => t.id);
    // 未知の漢字がバイト列に分かれると、既知の語より不当に低い得点になり得る。
    if (!ids.length || ids.length > available || ids.some(id => id < FIRST_PIECE_ID)) {
      if (word === original) return;
      continue;
    }
    const form = { word, ids };
    if (word === original) baseline = form;
    const forms = groups.get(ids.length) ?? [];
    forms.push(form);
    groups.set(ids.length, forms);
    count++;
  }
  if (baseline && count > 1) return { baseline, groups };
}

async function scoreForms(
  baseline: Form, groups: Map<number, Form[]>, left: number[], right: number[], models: NounModels
): Promise<string[]> {
  const candidates = [];
  let originalScore = 0;
  for (const [length, forms] of groups) {
    // 同じ長さの表記には共通のマスクを使い、各マスク位置の正規化も1回に限る。
    const positions = Array.from({ length }, (_, i) => left.length + 1 + i);
    const ids = [BOS, ...left, ...positions.map(() => MASK), ...right, EOS];
    const selected = groups.size === 1;
    const width = selected ? forms.length : VOCABULARY;
    const logits = selected ? await models.predict(ids, positions, forms.map(f => f.ids))
      : await models.predict(ids, positions);
    if (logits.length !== length * width) {
      throw new Error('名詞の候補予測の出力サイズが一致しません');
    }
    const rows = selected ? [] : positions.map((_, i) => {
      const { max, sum } = distribution(logits, i * VOCABULARY, VOCABULARY);
      return { max, logSum: Math.log(sum) };
    });
    const meanLogProbability = (form: Form) => form.ids.reduce((score, id, i) =>
      score + (logits[i * VOCABULARY + id] - rows[i].max - rows[i].logSum), 0) / length;
    const sameLength = length === baseline.ids.length;
    // 原語のグループを先に処理する。異なる長さの候補との比較だけに正規化が必要。
    if (sameLength && groups.size > 1) originalScore = meanLogProbability(baseline);
    for (const [index, form] of forms.entries()) {
      if (form === baseline) continue;
      // 同じマスク数なら正規化項は相殺する。差を直接取ると閾値付近の丸め誤差も避けられる。
      const gain = sameLength
        ? form.ids.reduce((sum, id, i) => {
          // 指定行だけを返すときは先頭が原語、2列目以降が比較対象。
          const row = i * width;
          return sum + (logits[row + (selected ? index : id)] - logits[row + (selected ? 0 : baseline.ids[i])]);
        }, 0) / length
        : meanLogProbability(form) - originalScore;
      if (!Number.isFinite(gain)) throw new Error('名詞の候補の得点が無効です');
      if (gain >= MIN_GAIN) candidates.push({ word: form.word, gain });
    }
  }
  return candidates.sort((x, y) => y.gain - x.gain).slice(0, 3).map(c => c.word);
}

// 置換すると複合語の分割も変わる。候補を挿入した文を分割し直して誤変換の疑いが残るものを除く。
async function fitsContext(
  text: string, a: number, b: number, word: string, tokenizer: Encoder, models: NounModels
) {
  const tokens = tokenizer.encode(text.slice(0, a) + word + text.slice(b));
  if (!tokens.length || tokens.length + 2 > MAX_TOKENS) return false;
  const ids = [BOS, ...tokens.map(t => t.id), EOS];
  const logits = await models.detect(ids);
  if (logits.length !== ids.length * DETECTION_CLASSES) {
    throw new Error('名詞の再判定の出力サイズが一致しません');
  }
  let found = false;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].end <= a || tokens[i].start >= a + word.length) continue;
    found = true;
    if (detectionProbability(logits, i) >= MAX_RESIDUAL) return false;
  }
  return found;
}

/** 文全体を検査し、誤変換の確率が高い名詞から順に同音語を比較する。 */
export async function scoreNouns(
  sentence: NounSentence,
  tokenizer: Encoder,
  lexicon: Pick<ReadonlyMap<string, readonly string[]>, 'get'>,
  models: NounModels
): Promise<NounSuggestion[]> {
  const { text, start, nouns } = sentence;
  const targets = [];
  for (const { a, b, reading } of nouns) {
    const variants = lexicon.get(reading);
    if (!variants) {
      continue;
    }
    const original = text.slice(a, b);
    // 熟語の一文字だけを同音の別の字に置き換えない。
    if (original.length === 1 && /\p{Script=Han}/u.test(text.slice(a - 1, a) + text.slice(b, b + 1))) continue;
    if (variants.some(word => word !== original)) {
      targets.push({ a, b, original, variants, probability: 0 });
    }
  }
  if (!targets.length) {
    return [];
  }
  const tokens = tokenizer.encode(text);
  if (!tokens.length || tokens.length + 2 > MAX_TOKENS) {
    return [];
  }
  const ids = [BOS, ...tokens.map(t => t.id), EOS];
  const logits = await models.detect(ids);
  if (logits.length !== ids.length * DETECTION_CLASSES) {
    throw new Error('名詞の誤変換検出の出力サイズが一致しません');
  }

  // 文中の分割は名詞境界と一致しない。位置順の両列をたどり、重なる全トークンの最大値を使う。
  let first = 0;
  for (const target of targets) {
    while (first < tokens.length && tokens[first].end <= target.a) {
      first++;
    }
    for (let i = first; i < tokens.length && tokens[i].start < target.b; i++) {
      target.probability = Math.max(target.probability, detectionProbability(logits, i));
    }
  }
  const result: NounSuggestion[] = [];
  let remaining = MAX_PREDICTIONS;
  let checks = MAX_PREDICTIONS;
  for (const target of targets.sort((x, y) => y.probability - x.probability)) {
    if (!remaining || !checks || target.probability < MIN_PROBABILITY) {
      break;
    }
    const { a, b, original, variants } = target;
    const left = tokenizer.encode(text.slice(0, a)).map(t => t.id);
    const right = tokenizer.encode(text.slice(b)).map(t => t.id);
    const available = MAX_TOKENS - 2 - left.length - right.length;
    const forms = groupForms(original, variants, tokenizer, available);
    // 途中で予測上限に達する名詞について、一部の候補だけを比較しない。
    if (!forms || forms.groups.size > remaining) {
      continue;
    }
    remaining -= forms.groups.size;
    const choices = await scoreForms(forms.baseline, forms.groups, left, right, models);
    const suggestions: string[] = [];
    for (const word of choices) {
      if (!checks) break;
      checks--;
      if (await fitsContext(text, a, b, word, tokenizer, models)) suggestions.push(word);
    }
    if (suggestions.length) {
      result.push({ a: start + a, b: start + b, suggestions });
    }
  }
  return result.sort((x, y) => x.a - y.a);
}
