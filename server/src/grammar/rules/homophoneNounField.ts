import { Clue, NounContext, NounEntry, noun } from './homophoneNounClues';

// 同じ場面に現れる物・人・動作を分野ごとに共有する。入力側の誤変換語は
// 登録不要で、形態素の読みから他の語義と同時に引く。分野だけ、あるいは
// 「選ぶ」「調べる」等の動作だけでは訂正しない。
type Member = readonly [
  word: string, reading: string, relation: RegExp, except?: RegExp, compound?: RegExp,
];

// 分野を示す語と、その名詞の使い方を示す語を別々の箇所から取る。
// 「乗車」が分野語と動作の両方にある場合でも、一度では根拠を二つに数えない。
// 読点は、主題を補足する隣の節、または格助詞直後の挿入に限って扱う。
function supports(context: NounContext, field: RegExp, relation: RegExp): boolean {
  const { left, leftClause, right } = context;
  const before = leftClause.slice(-22);
  const after = right.split(/[、，]|(?:[ただ](?:後|あと|時|とき)|ところで|のに|てから|ために|ので|けれど)/u, 1)[0].slice(0, 22);
  const adjacent = before + ' ' + after;
  // 格を残した読点は、後続の同じ節の述語を取れる。ただし独立した
  // 文脈をつながないため、その場合は前の節からは手掛かりを取らない。
  const continuation = /^(?:[にはがをでもへ]|から|まで)(?:は|も)?[、，]/u.test(right);
  const adjoining = /^(?:の[一-龯ァ-ヺー]{1,7}[にはで]|[一-龯]{1,2}に|の向こうに|を終え|を経て)(?:は|も)?[、，]/u.test(right);
  if (!continuation && !field.test(adjacent) && !relation.test(adjacent)) return false;
  const previous = left.length === leftClause.length ? '' :
    left.slice(0, left.length - leftClause.length - 1).split(/[、，]/u).pop() ?? '';
  const following = continuation || adjoining ? right.slice(after.length + 1).split(/[、，]/u, 1)[0] : '';
  const area = (following ? '' : previous.slice(-22)) + ' ' + adjacent + ' ' + following.slice(0, 22);
  const cue = relation.exec(area);
  if (!cue) return false;
  // 漢字一字がより長い分野語の一部になっていても、同じ証拠の再利用はしない。
  if (field.test(area.slice(0, cue.index)) || field.test(area.slice(cue.index + cue[0].length))) return true;
  const other = field.exec(area);
  return !!other && relation.test(area.slice(other.index + other[0].length));
}

export function fieldNouns(
  meaning: string, field: RegExp, members: readonly Member[]
): NounEntry[] {
  return members.map(([word, reading, relation, except, compound]) => {
    const ending = compound && new RegExp('^(?:' + compound.source + ')(?=[のにがをはもでへと、，]|から|まで|$)', 'u');
    const occurrence: Clue = context => {
      if (!context.nominal || !context.surface) return false;
      const { leftClause, right } = context;
      // 連結された用語の途中から始まる場合や、後続の名詞が別の意味の
      // 中心語となる場合はここで推定せず、既存の複合語規則に委ねる。
      if (!/^(?:[のにがをはもでへとやだ、，]|から|まで|より|ごと|だけ|しか|です|でした|$)/u.test(right) && !ending?.test(right)) return false;
      return !except || (!except.test(leftClause) && !except.test(right));
    };
    return noun(reading, '', word, meaning, [occurrence, context => supports(context, field, relation)]);
  });
}
