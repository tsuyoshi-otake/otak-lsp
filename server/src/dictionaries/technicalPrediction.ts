import { collectEvidence, describeSubject, TechnicalContext } from './technicalContextFeatures';
import { locateTechnicalSubject } from './technicalLocation';
import { inferRelationalName } from './technicalRelationsGenerator';
import { inferAttribute } from './technicalAttributes';
import { inferComposedName } from './technicalComposition';
import { inferDimension } from './technicalDimensions';
import { TermContextWeights, TechnicalModels, termContextWeights } from './termContextWeights';

export interface Prediction { start: number; end: number; replacement: string }

// 長い複合語の既知の核だけを編集し、原稿固有の接頭部・接尾部を保つ。
function stem(name: string, model: TermContextWeights) {
  const exact = model.lookup(name);
  if (exact >= 0) return { id: exact, root: name, prefix: '', suffix: '' };
  const kana = /[ァ-ヺー]{2}/u;
  for (let n = Math.min(14, name.length - 1); n >= 2; n--) {
    const left = model.lookup(name.slice(0, n)), right = model.lookup(name.slice(-n));
    if (right >= 0 && left >= 0) break;
    if (right >= 0 && !kana.test(name.slice(-n - 1, -n + 1)))
      return { id: right, root: name.slice(-n), prefix: name.slice(0, -n), suffix: '' };
    if (left >= 0 && !kana.test(name.slice(n - 1, n + 1)))
      return { id: left, root: name.slice(0, n), prefix: '', suffix: name.slice(n) };
  }
  return { id: -1, root: name, prefix: '', suffix: '' };
}

// 一字の脱落と挿入は長さが違っても扱う。短い略号の類似は裏付けにしない。
function near(a: string, b: string) {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  // 同じ漢字の語幹を持つ別概念（上三角行列と単三角行列等）を誤記とみなさない。
  if (!/^[ァ-ヺー]+$/u.test(a) || !/^[ァ-ヺー]+$/u.test(b)) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length >= b.length)) === b.slice(i + Number(b.length >= a.length));
}

function fromUsage(c: TechnicalContext, { usage, corpus }: TechnicalModels) {
  const name = c.subject.name;
  const { id, root, prefix, suffix } = stem(name, usage);
  if (/^[0-9A-Za-z一二三四五六七八九十]+$/u.test(prefix + suffix)) return;
  const scores = collectEvidence(usage, c);
  const original = scores.get(id)?.score ?? 0;
  if (original >= 350) return;
  const ranked: { word: string; score: number }[] = [];
  for (const [k, { score, groups }] of scores) {
    if (k === id || groups < 3 || score < Math.max(370, original * 1.55 + 130)) continue;
    const word = usage.word(k);
    if (c.description.includes(word) || name.includes(word) || word.includes(name)) continue;
    const shared = word.startsWith(root[0]) || word.endsWith(root.slice(-1));
    if (id < 0 && !near(word, root)) continue;
    // 修飾語の後ろで用語の末尾まで変えると、説明に出た手段を対象名と取り違えやすい。
    if (prefix && !word.endsWith(root.slice(-1)) && groups < 4) continue;
    // 同じ概念に別の一般名詞を付けた表現同士では優劣を決められない。
    if (root.slice(0, -1) === word.slice(0, -1) && /[図表]$/u.test(root) && /[図表]$/u.test(word)) continue;
    if (!shared && (prefix || suffix || score < 480 || groups < 4)) continue;
    if (prefix && word.startsWith(prefix) || suffix && word.endsWith(suffix)) continue;
    ranked.push({ word, score: score + (shared ? 60 : 0) });
  }
  const [first, next] = ranked.sort((a, b) => b.score - a.score);
  if (!first || next && next.score >= first.score * .85) return;
  // 同じ説明でも正用例と公開記事が別の語を支持する場合がある。二つの
  // 索引の点数は足し合わせず、独立した根拠が原語を支持するときは保留する。
  const source = corpus.lookup(root);
  if (source >= 0) {
    const evidence = collectEvidence(corpus, c);
    const prior = evidence.get(source);
    if (prior && prior.groups >= 2 && prior.score >= 220 &&
        prior.score > (evidence.get(corpus.lookup(first.word))?.score ?? 0)) return;
  }
  return prefix + first.word + suffix;
}

// 共起は同じ分野を示すだけのことも多い。単独の根拠にせず、語形と原語の
// 記事分野も照合する。誤記は一字の差があり説明も一致するときだけ扱う。
function fromArticles(c: TechnicalContext, model: TermContextWeights) {
  const { name, role } = c.subject;
  if (name.length < 4 || role !== 'definition' && !/^[ァ-ヺー]{5,}$/u.test(name)) return;
  const id = model.lookup(name);
  if (id < 0 && !/^[ァ-ヺー]{5,}$/u.test(name)) return;
  const scores = collectEvidence(model, c);
  const prior = scores.get(id)?.score ?? 0;
  const ranked: { word: string; score: number }[] = [];
  for (const [k, { score, groups }] of scores) {
    if (groups < 2 || k === id || score < Math.max(220, prior * 2 + 90)) continue;
    const word = model.word(k);
    if (c.description.includes(word) || name.includes(word) || word.includes(name)) continue;
    const spelling = near(word, name);
    if (!spelling) {
      if (role !== 'definition' || groups < 3 || score < 340 || !model.primary(k) || !model.related(id, k)) continue;
      if (!word.endsWith(name.slice(-2)) || word[0] !== name[0]) continue;
    }
    ranked.push({ word, score: score + (spelling ? 120 : 0) });
  }
  const [first, next] = ranked.sort((a, b) => b.score - a.score);
  if (first && (!next || first.score - next.score > Math.max(55, first.score * .18))) return first.word;
}

// 原語と候補を同じ説明で比較する。訂正位置を変えて弱い候補を探し直すことはしない。
function predictFromContext(context: TechnicalContext, getWeights: typeof termContextWeights) {
  if (context.clues.length < 2 || context.clues.length > 26) return;
  const models = getWeights();
  if (!models) return;
  if (context.subject.role === 'spelling') return fromArticles(context, models.corpus);
  const specific = fromUsage(context, models);
  if (specific) return specific;
  return fromArticles(context, models.corpus);
}

function suggest(text: string, getWeights: typeof termContextWeights, quantitiesOnly: boolean): Prediction | undefined {
  const dimension = inferDimension(text);
  if (quantitiesOnly) return dimension;
  const composed = inferComposedName(text);
  // 量・略称・方向のように、説明の内部で対象の範囲まで特定できる場合を優先する。
  if (dimension && composed) return;
  if (dimension || composed) return dimension ?? composed;
  const subject = locateTechnicalSubject(text);
  const context = subject && describeSubject(text, subject);
  if (!context) return;
  const meaning = subject.role === 'spelling' ? undefined : inferRelationalName(text, subject) ?? inferAttribute(context);
  const replacement = meaning ?? predictFromContext(context, getWeights);
  if (replacement) return { start: subject.start, end: subject.end, replacement };
}

// 入れ替えた仮想文は一度だけ評価する。再訂正を要する案や、変更箇所が
// 定まらない案を表示しない。原文上の位置だけを診断に渡す。
export function inferTechnicalTerm(text: string, getWeights = termContextWeights, quantitiesOnly = false): Prediction | undefined {
  if (text.length < 9 || text.length > 240) return;
  const candidate = suggest(text, getWeights, quantitiesOnly);
  if (!candidate) return;
  const { start, end, replacement } = candidate;
  if (start < 0 || start >= end || end > text.length || !replacement || replacement === text.slice(start, end)) return;
  const revised = text.slice(0, start) + replacement + text.slice(end);
  if (revised.length <= 240 && !suggest(revised, getWeights, quantitiesOnly)) return candidate;
}
