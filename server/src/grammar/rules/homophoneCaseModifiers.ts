import { Token } from '../../../../shared/src/types';

// 述語と格の間で意味を変えにくい修飾語。否定・引用やもう一つの格は通さない。
function adverb(token: Token): boolean {
  return token.pos === '副詞' || (token.pos === '形容詞' && token.conjugationForm.startsWith('連用'));
}

function adverbialNoun(noun: Token, particle: Token): boolean {
  if (noun.pos === '副詞' && particle.surface === 'と' && particle.posDetail1 === '副詞化') return true;
  return noun.pos === '名詞' && particle.pos === '助詞' && particle.surface === 'に' &&
    (particle.posDetail1 === '副詞化' || /^(?:急|久々|久しぶり|慎重|丁寧|大幅|正確|簡単|静か)$/u.test(noun.surface));
}

// 走査範囲は最大四形態素。除外区間と表層の連続性は呼び出し元で格全体を検査する。
export function previousCase(tokens: readonly Token[], predicate: number): number {
  let i = predicate - 1;
  while (i > 0 && predicate - i <= 4) {
    if (adverb(tokens[i])) i--;
    else if (predicate - i < 4 && adverbialNoun(tokens[i - 1], tokens[i])) i -= 2;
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
