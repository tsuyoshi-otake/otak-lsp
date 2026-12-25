import { Token } from '../../../../shared/src/types';

// 「どう／やっ／て」など内部に動詞や助詞を含む様態表現は全体で一つの修飾語。
// 一般の「〜して」や「〜のように」は独立した動作や比較の対象になり得る。
const MANNER = /^(?:どうやって|どうにかして|何とかして|なんとかして|いかにして|どの(?:よう|様)に|どんな(?:ふう|風)に|少しずつ|一つずつ|ひとつずつ|まとめて|順を追って|可能な限り|できる限り|出来る限り)/u;
const MODIFIER = /^(?:もう一度|さらに|もっと|いっそう|少し|すぐに|順に|慎重に|丁寧に|一時的に|十分に|念入りに|漏れなく|一斉に|一度に|(?:再来|来|今|先|翌)[年月春夏秋冬週日朝晩](?:に|から|まで)?|(?:半|[0-9０-９一二三四五六七八九十百]+)(?:日間?|週間?|か月|ヶ月|時間?|分間?|秒間?|回|件|人|個|枚|本|冊|台)(?:ずつ|ほど|だけ|後に|前に|以内に|に)?)/u;

// 述語と格の間で意味を変えにくい修飾語。否定・引用やもう一つの格は通さない。
function adverb(token: Token): boolean {
  return token.pos === '副詞' || (token.pos === '形容詞' && token.conjugationForm.startsWith('連用')) ||
    (token.posDetail1 === '副詞可能' && /^(?:毎年|毎月|毎週|毎日|毎朝|毎晩|毎回|毎年度)$/u.test(token.surface));
}

function adverbialNoun(noun: Token, particle: Token): boolean {
  if (noun.pos === '副詞' && particle.surface === 'と' && particle.posDetail1 === '副詞化') return true;
  // 「今でも」「今年も」などの時点を主語・目的語として扱わない。
  if (noun.posDetail1 === '副詞可能' && /^(?:今|今度|今日|明日|昨日|当日|当時|来期|次回|今年|先月|今月|来月|今週|来週|来年|昨年|翌年|毎年|毎月|毎日|毎回)$/u.test(noun.surface) &&
      particle.pos === '助詞' && /^(?:でも|も|こそ|に|から|まで)$/u.test(particle.surface)) return true;
  return noun.pos === '名詞' && particle.pos === '助詞' && particle.surface === 'に' &&
    (particle.posDetail1 === '副詞化' || /^(?:急|久々|久しぶり|慎重|丁寧|大幅|正確|簡単|静か)$/u.test(noun.surface));
}

// 名詞から右の述語を探すとき、複数形態素の定型表現と品詞で分かる修飾語の長い方を採る。
// 本文は呼び出し側で文境界とマスクの手前に限定する。
export function modifierWidth(source: string, first?: Token, next?: Token): number {
  const fixed = MANNER.exec(source)?.[0].length ?? MODIFIER.exec(source)?.[0].length ?? 0;
  if (!first || !source.startsWith(first.surface)) return fixed;
  // 「調子が悪くて」の形容詞はそれ自体が述語。「早く調べる」の修飾とは別。
  if (first.pos === '形容詞' && /^(?:て|な[いかくるっりれ]|し[たてま]|す[るれ])/u.test(source.slice(first.surface.length))) return fixed;
  if (next && first.end === next.start && adverbialNoun(first, next) &&
      source.startsWith(next.surface, first.surface.length)) {
    return Math.max(fixed, first.surface.length + next.surface.length);
  }
  return adverb(first) ? Math.max(fixed, first.surface.length) : fixed;
}

// 連用形の「て」や格の「に」を単独で消費する前に、直前の連続した定型表現を確かめる。
function mannerStart(tokens: readonly Token[], end: number): number {
  if (!/^(?:て|に|ずつ|限り)$/u.test(tokens[end - 1].surface)) return end;
  let phrase = '';
  for (let i = end - 1; i >= 0 && end - i <= 5; i--) {
    const token = tokens[i];
    if (token.surface.length > 8 || (i < end - 1 && token.end !== tokens[i + 1].start)) break;
    phrase = token.surface + phrase;
    if (MANNER.exec(phrase)?.[0] === phrase) return i;
  }
  return end;
}

// 除外区間と表層の連続性は呼び出し元で格全体を検査する。
export function previousCase(tokens: readonly Token[], predicate: number): number {
  let i = predicate - 1;
  while (i > 0 && predicate - i <= 8) {
    const start = mannerStart(tokens, i + 1);
    if (start <= i) i = start - 1;
    else if (adverb(tokens[i])) i--;
    else if (adverbialNoun(tokens[i - 1], tokens[i])) i -= 2;
    else break;
  }
  return i;
}

export function followingPredicate(tokens: readonly Token[], particle: number): number {
  let i = particle + 1;
  while (i < tokens.length && i - particle <= 4) {
    if (adverb(tokens[i])) i++;
    else if (i - particle < 4 && i + 1 < tokens.length && adverbialNoun(tokens[i], tokens[i + 1])) i += 2;
    else break;
  }
  return i;
}
