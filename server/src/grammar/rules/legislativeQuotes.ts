// 読替規定は原文の一部分だけを対にして引用する。改行や入れ子の引用は越えない。
const PAIR = /「([^「」\r\n]*)」とある(?:のは|のを|を)[、 　]*「([^「」\r\n]*)」/gu;

export function legislativeQuotes(text: string) {
  return text.matchAll(PAIR);
}

// 引用の両方に同じく残る、元の条文の閉じ括弧だけを外す。片方だけの誤りや
// 引用外の括弧は通常どおり調べる。置換は同じ幅の空白に限る。
export function maskSharedClosingBrackets(text: string): string {
  if (!text.includes('」とある')) return text;
  return text.replace(PAIR, (pair: string, from: string, to: string) => {
    if (!from.endsWith('）') || !to.startsWith(from)) return pair;
    let depth = 0;
    for (const c of from.slice(0, -1)) {
      if (c === '（') depth++;
      if (c === '）' && --depth < 0) return pair;
    }
    if (depth !== 0) return pair;
    const a = from.length;
    const b = pair.length - 1 - to.length + from.length - 1;
    return pair.slice(0, a) + ' ' + pair.slice(a + 1, b) + ' ' + pair.slice(b + 1);
  });
}
