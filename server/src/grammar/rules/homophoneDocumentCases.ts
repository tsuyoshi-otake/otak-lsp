import { Token } from '../../../../shared/src/types';
import { followingPredicate, previousCase } from './homophoneCaseModifiers';

interface Example {
  token: Token;
  count: number;
}

// 「装置を発送する」「図面の寸法を確認する」のように、同じ格関係で繰り返される
// 表現を使う。単に読みの出現数だけを比較すると、異なる意味の正用を混同する。
function caseKey(
  tokens: readonly Token[], i: number, text: string, excluded: (start: number) => boolean
): string | undefined {
  const token = tokens[i];
  const marker = previousCase(tokens, i);
  const left = tokens[marker - 1];
  const particle = tokens[marker];
  if (left?.pos !== '名詞' || particle?.pos !== '助詞') return;

  // 複合語の末尾だけが同じ「発送用装置」と「検査用装置」等は分ける。
  let first = marker - 1;
  while (first > 0 && tokens[first - 1].end === tokens[first].start && /^(?:名詞|接頭詞)$/u.test(tokens[first - 1].pos)) {
    if (marker - first >= 4) return;
    first--;
  }
  if (left.end - tokens[first].start < 2) return;

  let last = i + 1;
  let relation: string;
  if (particle.surface === 'を' && tokens[last]?.pos === '動詞' && tokens[last].baseForm === 'する') {
    relation = 'を…する';
  } else if (particle.surface === 'の' && marker === i - 1) {
    // 「機器の○○率を測る」「機器の○○率を正確に測った」のように
    // 後続の接尾辞・格助詞・述語まで一致する複合語は同じ用例とする。
    while (tokens[last]?.pos === '名詞' && last - i <= 3) last++;
    const right = tokens[last];
    if (right?.pos !== '助詞' || !/^[をがにで]$/u.test(right.surface) ||
        right.end - tokens[first].start > 48) return;
    const suffix = text.slice(token.end, right.end);
    last = followingPredicate(tokens, last);
    const verb = tokens[last];
    if (!verb || verb.baseForm === '*' || verb.baseForm === 'する') return;
    if (verb.pos === '名詞' && verb.posDetail1 === 'サ変接続' && tokens[last + 1]?.baseForm === 'する') {
      last++;
    } else if (verb.pos !== '動詞') return;
    relation = 'の…' + suffix + verb.baseForm;
  } else return;

  // 除外範囲や改行をまたぐ入力、原文と異なるトークン列は学習に使わない。
  if (tokens[last].end - tokens[first].start > 48) return;
  for (let j = first; j <= last; j++) {
    const current = tokens[j];
    if ((j > first && current.start !== tokens[j - 1].end) ||
        current.posDetail1 === '固有名詞' || excluded(current.start) || /[\r\n]/u.test(current.surface) ||
        text.slice(current.start, current.end) !== current.surface) return;
  }
  return text.slice(tokens[first].start, left.end) + '/' + relation + '/' + token.reading;
}

/** 読みと格関係が一致し、一方が孤立した表記である場合だけ参考候補を返す。 */
export function* documentCaseHomophones(
  tokens: readonly Token[], text: string, excluded: (start: number) => boolean
) {
  const examples = new Map<string, Map<string, Example>>();
  const occurrences = new Map<string, number>();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.pos !== '名詞' || !/^(?:サ変接続|一般|形容動詞語幹)$/u.test(token.posDetail1) ||
        !/^[\p{Script=Han}々]{2,6}$/u.test(token.surface) || !/^[ァ-ヺー]{3,18}$/u.test(token.reading) ||
        excluded(token.start)) continue;
    occurrences.set(token.surface, (occurrences.get(token.surface) ?? 0) + 1);
    const key = caseKey(tokens, i, text, excluded);
    if (!key) continue;
    const group = examples.get(key) ?? new Map<string, Example>();
    const item = group.get(token.surface);
    if (item) item.count++;
    else group.set(token.surface, { token, count: 1 });
    examples.set(key, group);
  }

  for (const group of examples.values()) {
    if (group.size !== 2) continue;
    const [a, b] = group.values();
    const [rare, frequent] = a.count < b.count ? [a, b] : [b, a];
    if (occurrences.get(rare.token.surface) !== 1 || frequent.count < 2) continue;
    yield { token: rare.token, preferred: frequent.token.surface };
  }
}
