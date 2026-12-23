import { Token } from '../../../../shared/src/types';

interface Spelling {
  token: Token;
  count: number;
}

// 文書内で繰り返し現れた複合語を、同音語辞書にない表記の手掛かりにする。
// 読みが同じでも隣の語が異なる例や、人名・地名・記号・未解析語は混ぜない。
export function* repeatedCompoundReadings(
  tokens: readonly Token[], text: string, excluded: (start: number) => boolean
): Iterable<{ token: Token; preferred: string }> {
  const groups = new Map<string, Map<string, Spelling>>();
  const noun = (t: Token | undefined): t is Token =>
    t?.pos === '名詞' && t.posDetail1 !== '固有名詞' &&
    /^[\u3400-\u9fff々]{2,8}$/u.test(t.surface) && /^[ァ-ヺー]{3,20}$/u.test(t.reading ?? '');

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!noun(token)) continue;
    const left = tokens[i - 1];
    const right = tokens[i + 1];
    const before = noun(left) && left.end === token.start ? left.surface : '';
    const after = noun(right) && right.start === token.end ? right.surface : '';
    if ((!before && !after) || excluded(token.start)) continue;
    if (text.slice(token.start - before.length, token.end + after.length) !== before + token.surface + after) continue;
    const key = [before, token.reading, after, token.surface.length].join('/');
    const spellings = groups.get(key) ?? new Map<string, Spelling>();
    const found = spellings.get(token.surface);
    if (found) found.count++;
    else spellings.set(token.surface, { token, count: 1 });
    groups.set(key, spellings);
  }
  for (const spellings of groups.values()) {
    if (spellings.size !== 2) continue;
    const [first, second] = spellings.values();
    const [rare, common] = first.count < second.count ? [first, second] : [second, first];
    if (rare.count !== 1 || common.count < 2) continue;
    yield { token: rare.token, preferred: common.token.surface };
  }
}
