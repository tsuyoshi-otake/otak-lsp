// 対象名を辞書に登録せず、複合語の性質を担う部分だけを再構成する。
// 方向・端点・順序の手掛かりが別の操作を説明している場合は見送る。
interface Axis {
  labels: readonly [string, string];
  evidence: readonly [RegExp, RegExp];
}
const axes: readonly Axis[] = [
  { labels: ['昇順', '降順'], evidence: [
    /(?:小さ(?:い|な)|少ない|低い|古い)(?:もの|方|数値|値|順|データ)?から(?:大き|多い|高い|新しい|順|並)|小さい順に/u,
    /(?:大き(?:い|な)|多い|高い|新しい)(?:もの|方|数値|値|順|データ)?から(?:小さ|少ない|低い|古い|順|並)|大きい順に/u
  ] },
  { labels: ['最大', '最小'], evidence: [
    /(?:最も|もっとも|いちばん|一番)(?:大き|高い|長い|多い|広い)|全体の最大値/u,
    /(?:最も|もっとも|いちばん|一番)(?:小さ|低い|短い|少ない|狭い)|全体の最小値/u
  ] },
  { labels: ['上限', '下限'], evidence: [
    /(?:超えてはならない|超えないようにする|これ以上は許容しない|許容できる最大)/u,
    /(?:下回ってはならない|下回らないようにする|これ以下は許容しない|許容できる最小)/u
  ] },
  { labels: ['入力', '出力'], evidence: [
    /(?:外部から|前段から|装置に|回路に|機器に).{0,12}(?:取り込|受け取|供給され|入ってく)/u,
    /(?:外部へ|外部に|次段へ|後段に|装置から|回路から).{0,12}(?:取り出|送り出|出てい|供給す)/u
  ] },
  { labels: ['送信', '受信'], evidence: [
    /(?:宛先|相手|外部|端末|局)(?:へ|に).{0,12}(?:送る|送った|送り出)/u,
    /(?:送信元|相手|外部|端末|局)から.{0,12}(?:受け取|受けた|届いた)/u
  ] },
  { labels: ['水平', '垂直'], evidence: [
    /(?:地面|地平線|水面)(?:と|に)平行|左右方向|横方向/u, /(?:地面|地平線|水面)(?:と|に)直交|上下方向|縦方向/u
  ] },
  { labels: ['直列', '並列'], evidence: [
    /一列に(?:つな|繋|接続)|同じ電流が順に流/u, /両端に同じ電圧|枝分かれして(?:流れ|接続)|端子同士をそれぞれ結/u
  ] },
  { labels: ['直流', '交流'], evidence: [
    /(?:電流|電圧).{0,10}(?:一定方向|一方向|向きが変わら)/u,
    /(?:電流|電圧).{0,15}(?:周期的に.{0,5}(?:反転|入れ替|変わ)|向きが交互)/u
  ] }
];

const modifier = new RegExp(axes.flatMap(a => a.labels).join('|'), 'gu');
const byLabel = new Map(axes.flatMap(axis => axis.labels.map(label => [label, axis] as const)));

export function* inferModifiers(sentence: string, offset: number) {
  for (const match of sentence.matchAll(modifier)) {
    const label = match[0];
    const start = match.index!;
    const end = start + label.length;
    const right = sentence.slice(end);
    const left = sentence.slice(0, start);
    if (/[a-zA-Z0-9_./]$/u.test(left) || /^(?:に|を|し|す|で|から|時|側|元|先|後|する|中に)/u.test(right)) continue;
    const boundary = /[、，；;]|(?:した後|してから|した上で|その後|一方|に対して|次に|続いて|とは別に|ようにして)/u;
    const before = left.split(boundary).pop() ?? '';
    const after = right.split(boundary)[0];
    const tail = /^(?:[\p{Script=Han}ァ-ヺーa-zA-Z0-9]{0,20})」?(?:とは|の意味は|の定義は|は|と(?:呼|称|定義|い[うい])|です|だ|である|を示す)/u.exec(after);
    if (!tail || /(?:にとっての|のための|に対する|に使う|を使う|に応じた|代わりに)$/u.test(before)) continue;
    // 単独の方向語は既存の関係判定で扱い、ここでは複合語だけを再構成する。
    if (!/[\p{Script=Han}ァ-ヺー]$/u.test(left) && !/^[\p{Script=Han}ァ-ヺー]/u.test(right)) continue;
    const axis = byLabel.get(label)!;
    const current = axis.labels.indexOf(label);
    const alternative = 1 - current;
    const explanation = before + ' ' + after.slice(tail[0].length);
    if (axis.labels.some(t => explanation.includes(t)) || axis.evidence[current].test(explanation) ||
        !axis.evidence[alternative].test(explanation)) continue;
    yield { start: offset + start, end: offset + end, replacement: axis.labels[alternative] };
  }
}
