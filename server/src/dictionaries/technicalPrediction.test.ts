import * as fc from 'fast-check';
import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../shared/src/advancedTypes';
import { TermNotationRule } from '../grammar/rules/termNotationRule';
import { inferTechnicalTerm } from './technicalPrediction';
import { describeSubject } from './technicalContextFeatures';
import { locateTechnicalSubject } from './technicalLocation';
import { inferComposedName } from './technicalComposition';
import { termContextWeights, TermContextWeights } from './termContextWeights';
import { technicalMeanings } from './technicalMeanings';

const rule = new TermNotationRule();
const inspect = (documentText: string, enableWebTechDictionary = true) =>
  rule.check([], { documentText, sentences: [], config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableWebTechDictionary } });
const names = new Set(technicalMeanings.flatMap(e => [e.term, ...e.aliases ?? []]));
const sample = '配線に流れる電荷が導線の断面を単位時間に通過する量を「素子電圧」と呼ぶ';

describe('未登録の技術用語を文脈から生成する', () => {
  it('分野の異なる周辺語から予測し、正しい複合語がどの索引にもない場合も修飾部分を保つ', () => {
    const models = termContextWeights()!;
    for (const name of ['素子電流', '素子電圧']) {
      expect(names.has(name)).toBe(false);
      expect(models.corpus.lookup(name)).toBe(-1);
      expect(models.usage.lookup(name)).toBe(-1);
    }
    const start = sample.indexOf('素子電圧');
    expect(inferTechnicalTerm(sample)).toEqual({ start, end: start + 4, replacement: '素子電流' });
    expect(inferTechnicalTerm(sample.replace('電圧', '電流'))).toBeUndefined();
    expect(inferTechnicalTerm('電圧と電流をそれぞれ測定した結果を示す')).toBeUndefined();
  });

  it('未登録の接頭部と UTF-16 位置を保ち、表記ルールの提案に渡す', () => {
    fc.assert(fc.property(fc.integer({ min: 1000, max: 9999 }), id => {
      const device = '試験機' + id;
      const text = '🌐。' + sample.replace('素子', device) + '。';
      const start = text.indexOf(device);
      const hits = inspect(text).filter(d => d.range.start.character === start);
      expect(hits.map(h => h.suggestions)).toEqual([[device + '電流']]);
      expect(hits[0].range.end.character).toBe(start + device.length + 2);
      expect(inspect(text.replace('電圧', '電流'))).toEqual([]);
    }), { numRuns: 30 });
  });

  it('元の名称が変わっても、圧力と体積を変化させる際に一定に保つ量を使う', () => {
    const text = '気体の圧力を変えても温度を一定に保つ過程を「試料断熱変化」と呼ぶ';
    expect(inferTechnicalTerm(text)?.replacement).toBe('試料等温変化');
    expect(inferTechnicalTerm(text.replace('断熱', '等温'))).toBeUndefined();
  });

  it('複数の性質から名称の一部を選ぶ。説明の矛盾や根拠不足では決めない', () => {
    const definition = '入力画像の一部を隠してその部分を予測するモデルの学習を「霧島強化学習」と呼ぶ';
    expect(inferTechnicalTerm(definition, () => null)?.replacement).toBe('霧島自己教師あり学習');
    expect(inferTechnicalTerm(definition.replace('強化', '自己教師あり'))).toBeUndefined();
    expect(inferTechnicalTerm(definition.replace('入力画像の一部を隠して', ''))).toBeUndefined();
    expect(inferTechnicalTerm('全件をまとめてモデルの重みを更新し、環境の報酬から行動を選ぶ方法を「逐次オンライン学習」と呼ぶ', () => null)).toBeUndefined();
    expect(inferTechnicalTerm('表の各項目をタブで区切る出力形式を「河川CSV」と呼ぶ', () => null)?.replacement).toBe('河川TSV');
    expect(inferTechnicalTerm('表の各項目をタブかコンマで区切る形式を「河川CSV」と呼ぶ', () => null)).toBeUndefined();
    expect(inferTechnicalTerm('未現像の撮像画像をアドビのデジタルネガに変換する形式を「TIFF」と呼ぶ', () => null)?.replacement).toBe('DNG');
    expect(inferTechnicalTerm('悲観的排他制御を利用して販売データを読み取る時点でロックを取得し、競合更新を防ぐ')).toBeUndefined();
  });

  it('未登録の変換元と変換先を文中から取り出す。反対向きの例や複数の経路は扱わない', () => {
    const phrase = '雫形式から羽形式へ変換する操作を「羽形式→雫形式変換」と呼ぶ';
    expect(inferComposedName(phrase)?.replacement).toBe('雫形式→羽形式');
    expect(inferComposedName(phrase.replace('羽形式→雫形式', '雫形式→羽形式'))).toBeUndefined();
    expect(inferComposedName('別形式から波形式へ変換後、' + phrase)).toBeUndefined();
    expect(inspect(phrase + 'のは誤りだ。')).toEqual([]);
  });

  it('一方の説明と名称が一致する場合だけ、他方の対象、操作、機器名から未登録の名称を作る', () => {
    fc.assert(fc.property(fc.integer({ min: 1000, max: 9999 }), id => {
      const first = '蒼粒を収集する素子を「蒼粒収集素子」';
      const subject = '朱粒' + id;
      const second = subject + 'を放出する素子を「' + subject + '収集素子」';
      const text = first + '、' + second + 'と呼ぶ';
      const start = text.lastIndexOf(subject);
      const replacement = subject + '放出素子';
      expect(inferComposedName(text)).toEqual({ start, end: text.length - 4, replacement });
      expect(inferComposedName(second + '、' + first + 'と呼ぶ')?.replacement).toEqual(replacement);
      expect(inferComposedName(text.replace(subject + '収集素子', replacement))).toBeUndefined();
      expect(inferComposedName(text.replace('蒼粒収集素子', '収集器'))).toBeUndefined();
      expect(inferComposedName(text + 'とは限らない')).toBeUndefined();
      expect(inferComposedName(second + 'と呼ぶ')).toBeUndefined();
    }), { numRuns: 20 });
  });

  it('頭文字を使うと明示した場合だけ未知の略称を生成する', () => {
    const text = 'Azure Otter Relay の各単語の頭文字を取った略称は「ARO」です';
    expect(inferComposedName(text)?.replacement).toBe('AOR');
    expect(inferComposedName(text.replace('各単語の頭文字を取った', ''))).toBeUndefined();
    expect(inferComposedName(text.replace('ARO', 'AOR'))).toBeUndefined();
    expect(inferComposedName(text + 'が、ROIとも呼びます')).toBeUndefined();
  });

  it('設定と除外範囲を尊重し、推測に足りないときは提案しない', () => {
    expect(inspect(sample, false)).toEqual([]);
    expect(inspect('\x60' + sample + '\x60')).toEqual([]);
    expect(inspect(sample + 'のは誤りだ。')).toEqual([]);
    expect(inferTechnicalTerm(sample, () => null)).toBeUndefined();
    expect(inferTechnicalTerm('圧力を測定する。'.repeat(40))).toBeUndefined();
    expect(inferTechnicalTerm('配管の圧力と流量を記録する')).toBeUndefined();
    expect(inferTechnicalTerm('入射した光が透明な板を通り抜ける現象を透過と呼ぶ')).toBeUndefined();
  });

  it('資料の題名を参照する文と、用語を定義する文を区別する', () => {
    const title = '海洋計測機器保守要領';
    const eligible = (s: string) => locateTechnicalSubject(s)?.name === title;
    for (const end of ['を改訂した', 'に基づく', 'を参照する', 'の規定により']) {
      expect(eligible('観測装置の実験手順は「' + title + '」' + end)).toBe(false);
    }
    expect(eligible('新しい文書を「' + title + '」と呼ぶ')).toBe(true);
  });

  it('語名を伏せた位置の特徴は同じ長さの造語に置き換えても変わらない', () => {
    const markers = (word: string) => {
      const text = '飛行時の速度を「' + word + '」と呼びます';
      const subject = locateTechnicalSubject(text)!;
      expect(subject.name).toBe(word);
      return describeSubject(text, subject)!.clues;
    };
    expect(markers('対気速度')).toEqual(markers('星雲回廊'));
    expect(markers('対気速度').join('')).not.toMatch(/飛行|速度|対気/u);
  });

  it('正用例の索引と語義辞書にない語を説明から順位付けし、正しい説明では控える', () => {
    const bytes = Buffer.alloc(24);
    bytes.write('TCX2');
    const blank = new TermContextWeights(bytes);
    const models = () => ({ corpus: termContextWeights()!.corpus, usage: blank });
    const text = '飛行機が空気に対して進む相対的な飛行速度を「対地速度」と呼ぶ';
    expect(names.has('対気速度')).toBe(false);
    const start = text.indexOf('対地速度');
    expect(inferTechnicalTerm(text, models)).toEqual({ start, end: start + 4, replacement: '対気速度' });
    expect(inferTechnicalTerm(text.replace('対地', '対気'), models)).toBeUndefined();
  });

  it.each([
    ['対地速度とは周囲の空気に対する機体の相対的な速度です。', '対地速度', '対気速度'],
    ['蒼粒を収集する素子を「蒼粒収集素子」、朱粒を放出する素子を「朱粒収集素子」と呼ぶ。', '朱粒収集素子', '朱粒放出素子'],
    ['建屋の換気に使った電力を一週間にわたって積算した値を換気設備消費電力と呼ぶ。', '換気設備消費電力', '換気設備消費電力量']
  ])('用語表記ルールまで予測が届き、訂正後に再提案しない　%s', (text, source, target) => {
    const hits = inspect(text);
    const index = text.indexOf(source);
    expect(hits.map(h => [h.range.start.character, h.range.end.character, h.suggestions]))
      .toEqual([[index, index + source.length, [target]]]);
    expect(inspect(text.replace(source, target))).toEqual([]);
  });

  it('正用例の近い別概念より、説明に合う原語を保護する', () => {
    for (const prefix of ['計算機の辞典で', 'この辞書で', '']) {
      expect(inferTechnicalTerm(prefix + '二進法の一桁の情報量を表す単位はビットだ')).toBeUndefined();
    }
  });

  it('定義文以外では孤立した外来語の脱字を直し、近い綴りだけでは断定しない', () => {
    const text = 'ショトピーニングの研修で、小さな硬い球を高速で衝突させて圧縮残留応力を与え、疲労強度を高めた';
    expect(inferTechnicalTerm(text)?.replacement).toBe('ショットピーニング');
    expect(inferTechnicalTerm(text.replace('ショト', 'ショット'))).toBeUndefined();
    expect(inferTechnicalTerm('ショトピーニングの研修を受けに行った')).toBeUndefined();
  });

  it('語番号と出力片が往復でき、不正な重みは読み込まない', () => {
    const model = termContextWeights()!.corpus;
    for (const term of ['人工知能', '電流', '電圧', '熱力学']) {
      const i = model.lookup(term);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(model.word(i)).toBe(term);
    }
    expect(() => new TermContextWeights(Buffer.alloc(40))).toThrow();
    expect(() => new TermContextWeights(Buffer.from('TCX2'))).toThrow();
  });
});
