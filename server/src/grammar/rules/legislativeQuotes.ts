// 読替規定の引用内には用語の定義などで「…」が並ぶことがある。
// 内側は一段の閉じた引用だけを許し、改行や外側の閉じかぎ括弧を越えない。
const QUOTE = /「([^「」\r\n]*(?:「[^「」\r\n]*」[^「」\r\n]*)*)」/u;
const PAIR = new RegExp(`${QUOTE.source}とある(?:のは|のを|を)[、 　]*${QUOTE.source}`, 'gu');

// 改正文は引用を対にして元の文言を示す。単に二語を引用して並べた説明には適用しない。
const REVISION = new RegExp(QUOTE.source + 'を[、， 　]*' + QUOTE.source +
  '(?=(?:と|に)(?:改め|改正|変更|置き換え|読み替え|改定|修正))', 'gu');
const QUOTED_WORDING = new RegExp(PAIR.source + '|' + REVISION.source, 'gu');

export function legislativeQuotes(text: string) {
  return text.matchAll(QUOTED_WORDING);
}

// 引用が原文の注記の途中から始まる場合だけ、先頭側に閉じ括弧が余る。
function unmatchedClose(fragment: string): number {
  let depth = 0;
  for (let i = 0; i < fragment.length; i++) {
    if (fragment[i] === '（') depth++;
    if (fragment[i] === '）') {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
}

// 元の句が注記の後まで続く場合は、両側で注記の末尾と後続の句が一致することを確かめる。
function continuation(fragment: string, close: number): string {
  if (fragment[close - 1] !== '。') return '';
  return fragment.slice(close + 1).split(/[、。（）「」]/u, 1)[0].trim();
}

// 引用の両方に同じく残る、元の条文の閉じ括弧だけを外す。片方だけの誤りや
// 引用外の括弧は通常どおり調べる。置換は同じ幅の空白に限る。
export function maskSharedClosingBrackets(text: string): string {
  if (!text.includes('」とある')) return text;
  return text.replace(PAIR, (pair: string, from: string, to: string) => {
    const before = unmatchedClose(from);
    const after = unmatchedClose(to);
    if (before < 0 || after < 0) return pair;
    if (before !== from.length - 1 || !to.startsWith(from)) {
      const clause = continuation(from, before);
      if (!clause || clause !== continuation(to, after)) return pair;
    }
    const a = 1 + before;
    const b = pair.length - 1 - to.length + after;
    return pair.slice(0, a) + ' ' + pair.slice(a + 1, b) + ' ' + pair.slice(b + 1);
  });
}
