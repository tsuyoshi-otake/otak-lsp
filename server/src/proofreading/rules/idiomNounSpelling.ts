import { Token } from '../../../../shared/src/types';
import { NOUN_READINGS } from './idiomReading';
import { predicateAfterCase } from './idiomFragments';

interface Correction {
  start: number;
  end: number;
  replacement: string;
}

const HAN = /^[一-龠]{1,5}$/u;
const ONE_HAN = /^[一-龠]$/u;

function isAction(token: Token | undefined): boolean {
  return !!token?.isVerb() && token.posDetail1 === '自立' && token.baseForm !== '*' &&
    !/^(?:する|いる|ある|なる|できる)$/u.test(token.baseForm) && /^[一-龠]/u.test(token.surface);
}

// 見出しにある名詞部分だけを再利用する。名詞と述語の全組み合わせは生成しない。
// 別の語として一語で認識できる場合や、数字・固有名詞にまたがる場合は除く。
export function createNounFragmentMatcher(expressions: Iterable<string>) {
  const nouns = new Set(Object.keys(NOUN_READINGS));
  for (const phrase of expressions) {
    for (const match of phrase.matchAll(/[一-龠]{2,5}(?=[がをにのもはで])/gu)) nouns.add(match[0]);
  }
  const readings = new Map<string, string[]>();
  for (const [word, sound] of Object.entries(NOUN_READINGS)) {
    const list = readings.get(sound) ?? [];
    list.push(word);
    readings.set(sound, list);
  }

  return (text: string, tokens: readonly Token[], first: number): Correction | undefined => {
    const start = tokens[first].start;
    let end = start;
    let reading = '';
    let i = first;
    while (i < tokens.length && i < first + 4 && tokens[i].isNoun()) {
      const t = tokens[i];
      if (t.start !== end || t.end - start > 5 || !HAN.test(t.surface) || text.slice(t.start, t.end) !== t.surface ||
          /^(?:固有名詞|数|副詞可能|非自立|代名詞)$/u.test(t.posDetail1)) return;
      reading += t.reading;
      end = t.end;
      i++;
    }
    const p = tokens[i];
    if (i === first || !p || p.start !== end || p.posDetail1 !== '格助詞' || !/^[をがに]$/u.test(p.surface) ||
        text.slice(p.start, p.end) !== p.surface || tokens[i + 1]?.start !== p.end) return;
    const word = text.slice(start, end);
    const action = predicateAfterCase(text, tokens, i);
    const t = tokens[action];
    if (text.slice(t.start, t.end) !== t.surface) return;

    // 「名詞の一部／格助詞／残り一字／動詞」。一字が副詞や接頭詞として
    // 動詞を修飾し得る場合は提案しない。元の名詞が未知語なら「を」に限定する。
    if (action === i + 1 && t.isNoun() && ONE_HAN.test(t.surface) && /^(?:一般|サ変接続)$/u.test(t.posDetail1)
        && tokens[action + 1]?.start === t.end && isAction(tokens[action + 1])
        && (nouns.has(word + t.surface) || (p.surface === 'を' && tokens[first].baseForm === '*'))
        && !/^[手先今早直再全半大小高長短強弱初新別倍]$/u.test(t.surface)) {
      return { start, end: t.end, replacement: word + t.surface + p.surface };
    }

    if (i === first + 1 || !isAction(t) || nouns.has(word)) return;
    // 語中が二つ以上の形態素に崩れたものに限る。読みが同じでも、一字の
    // 断片がない複合名詞や、語の大半を置き換える候補は推測しない。
    const isolated = new Set<number>();
    for (let j = first; j < i; j++) {
      if (tokens[j].surface.length === 1) isolated.add(tokens[j].start - start);
    }
    if (isolated.size === 0) return;
    const choices = new Set<string>();
    for (const noun of readings.get(reading) ?? []) {
      if (noun.length !== word.length) continue;
      for (const pos of isolated) {
        if (word.slice(0, pos) + noun[pos] + word.slice(pos + 1) === noun) choices.add(noun);
      }
    }
    for (let j = 0; j + 1 < word.length; j++) {
      if (word[j] === word[j + 1] || (!isolated.has(j) && !isolated.has(j + 1))) continue;
      const reversed = word.slice(0, j) + word[j + 1] + word[j] + word.slice(j + 2);
      if (nouns.has(reversed) && !/^[一二三四五六七八九十百千]/u.test(reversed)) choices.add(reversed);
    }
    if (choices.size === 1) return { start, end, replacement: Array.from(choices)[0] };
  };
}
