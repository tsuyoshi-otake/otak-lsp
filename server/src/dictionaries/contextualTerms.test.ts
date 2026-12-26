import * as fc from 'fast-check';
import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../shared/src/advancedTypes';
import { TermNotationRule } from '../grammar/rules/termNotationRule';
import { contextualTerms } from './contextualTerms';
import { MeaningSearch } from './meaningSearch';

const detect = (text: string) => Array.from(contextualTerms(text, () => false));
const definitions = '「山吹」とは岩石の水分を高圧で蒸発させる装置である。「若葉」とは木材の繊維を低温で固定する装置である。';
const usage = '岩石の水分を高圧で蒸発させるために若葉を使う。';

describe('用語の定義から訂正候補を探す', () => {
  it('辞書に登録していない呼称を、同じ文書の別の言い回しから推定する', () => {
    const text = definitions + usage;
    const start = text.lastIndexOf('若葉');
    expect(detect(text)).toEqual([{ start, end: start + 2, replacement: '山吹' }]);
    expect(detect(usage)).toEqual([]);
    expect(detect(definitions + usage.replace('若葉', '山吹'))).toEqual([]);
    expect(detect(definitions + definitions + usage)).toEqual([]);
  });

  it('語を入れ替えても意味に一致するラベルを提案し、UTF-16位置を保つ', () => {
    fc.assert(fc.property(fc.integer({ min: 100, max: 99999 }), id => {
      const label = '試作機' + id;
      const text = '🌸。' + definitions.replace('山吹', label) + usage;
      const start = text.lastIndexOf('若葉');
      expect(detect(text)).toEqual([{ start, end: start + 2, replacement: label }]);
    }), { numRuns: 30 });
  });

  it('原語、別名、競合候補と同じ尺度で比べ、語義が確定しない場合は控える', () => {
    const a = { term: '熱処理', description: '鉄粉を加熱して結晶の強度を向上させる。', aliases: ['加熱処理'] };
    const b = { term: '光処理', description: '木材に光線を当てて表面の模様を変える。' };
    const context = '結晶の強度を向上させるため、鉄粉を加熱した。';
    const search = new MeaningSearch([b, a]);
    expect(search.rank('光処理', context, false)[0]?.term).toBe('熱処理');
    expect(search.rank('加熱処理', context, false)).toEqual([]);
    expect(search.rank('光処理', '鉄粉を選んだ。', false)).toEqual([]);
    for (const group of [[a, b], [b, a]]) {
      const tied = new MeaningSearch([...group, { ...a, term: '別処理' }]);
      expect(tied.rank('光処理', context, false)).toEqual([]);
    }
  });

  it('始点と終点が逆の変換を区別する', () => {
    const entries = [
      { term: '順変換', description: '温度から電圧へ変換' },
      { term: '逆変換', description: '電圧から温度へ変換' }
    ];
    const search = new MeaningSearch(entries);
    expect(search.rank('順変換', '電圧から温度へ変換', false)[0]?.term).toBe('逆変換');
    expect(search.rank('逆変換', '電圧から温度へ変換', false)).toEqual([]);
  });

  it('未知の構成語の端点だけを置換し、否定・比較では変えない', () => {
    const t = '水槽で観測した最も小さい値を渦流揺動の最大測定値と呼ぶ。';
    expect(detect(t)).toContainEqual({ start: t.indexOf('最大'), end: t.indexOf('最大') + 2, replacement: '最小' });
    expect(detect(t.replace('最大', '最小'))).toEqual([]);
    expect(detect(t.replace('と呼ぶ', 'と呼ぶのは誤りだ'))).toEqual([]);
    expect(detect('最も大きい値と最も小さい値を比較して下限を定める。')).toEqual([]);
  });

  it('除外範囲の定義は根拠にしない。辞書設定が無効のときは提案しない', () => {
    const rule = new TermNotationRule();
    const inspect = (documentText: string, enableWebTechDictionary: boolean) =>
      rule.check([], { documentText, sentences: [], config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableWebTechDictionary } });
    expect(inspect(definitions + usage, true).map(d => d.suggestions)).toContainEqual(['山吹']);
    expect(inspect(definitions + usage, false)).toEqual([]);
    expect(inspect('`' + definitions + '`。' + usage, true)).toEqual([]);
    expect(inspect(definitions + '`' + usage + '`', true)).toEqual([]);
  });
});
