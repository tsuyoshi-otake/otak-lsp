import { Token } from '../../../../shared/src/types';

interface Example {
  token: Token;
  count: number;
}

// 「装置を発送する」「図面の寸法を確認する」のように、同じ格関係で繰り返される
// 表現を使う。単に読みの出現数だけを比較すると、異なる意味の正用を混同する。
function caseKey(tokens: readonly Token[], i: number, text: string): string | undefined {
  const token = tokens[i];
  const left = tokens[i - 2];
  const particle = tokens[i - 1];
  const right = tokens[i + 1];
  if (left?.pos !== '名詞' || left.posDetail1 === '固有名詞' || left.surface.length < 2 ||
      particle?.pos !== '助詞' || !right || right.end - left.start > 48) return;

  // 複合語の末尾だけが同じ「発送用装置」と「検査用装置」等は分ける。
  let first = i - 2;
  while (first > 0 && tokens[first - 1].end === tokens[first].start && tokens[first - 1].pos === '名詞') {
    if (i - first >= 5 || right.end - tokens[first - 1].start > 48) return;
    first--;
  }
  let verb = right;
  let relation: string;
  if (particle.surface === 'を' && right.pos === '動詞' && right.baseForm === 'する') {
    relation = 'を…する';
  } else if (particle.surface === 'の' && right.pos === '助詞' && /^[をがにで]$/u.test(right.surface)) {
    const next = tokens[i + 2];
    if (!next || next.end - tokens[first].start > 48) return;
    if (next.pos === '動詞' && next.baseForm !== '*' && next.baseForm !== 'する') {
      verb = next;
    } else if (next.pos === '名詞' && next.posDetail1 === 'サ変接続' &&
        tokens[i + 3]?.baseForm === 'する' && next.end === tokens[i + 3].start) {
      verb = next;
    } else return;
    relation = 'の…' + right.surface + verb.baseForm;
  } else return;

  // 除外範囲や改行をまたぐ入力、原文と異なるトークン列は学習に使わない。
  const last = verb === right ? i + 1 : i + 2;
  for (let j = first; j <= last; j++) {
    const current = tokens[j];
    if ((j > first && current.start !== tokens[j - 1].end) ||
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
    const key = caseKey(tokens, i, text);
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
