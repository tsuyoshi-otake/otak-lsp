import { Token } from '../../../../shared/src/types';

const GODAN_CONTINUATIVE: Readonly<Record<string, string>> = {
  う: 'い', く: 'き', ぐ: 'ぎ', す: 'し', つ: 'ち', ぬ: 'に', ぶ: 'び', む: 'み', る: 'り'
};

/** 音便形でも、原形から敬語や「そうだ」の接続に使える連用形を得る。 */
export function verbContinuative(verb: Token): string | undefined {
  if (verb.pos !== '動詞') return undefined;
  const word = verb.baseForm;
  if (verb.conjugation.startsWith('カ変')) return word === '来る' ? '来' : word === 'くる' ? 'き' : undefined;
  if (verb.conjugation.startsWith('一段') && word.endsWith('る')) return word.slice(0, -1);
  if (verb.conjugation.startsWith('サ変') && word.endsWith('する')) return word.slice(0, -2) + 'し';
  if (!verb.conjugation.startsWith('五段')) return undefined;
  const ending = verb.conjugation.includes('特殊') && word.endsWith('る') ? 'い' : GODAN_CONTINUATIVE[word.slice(-1)];
  return ending && word.slice(0, -1) + ending;
}
