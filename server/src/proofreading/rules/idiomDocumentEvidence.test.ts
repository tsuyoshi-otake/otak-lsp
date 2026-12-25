import * as fc from 'fast-check';
import { Token } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkIdiomDocumentEvidence } from './idiomDocumentEvidence';

const analyzer = new MeCabAnalyzer();
const bracketDetector = new BracketRangeDetector();
function context(text: string, checkInBrackets = false) {
  const lines = computeLineStarts(text);
  return {
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(lines, offset)
  };
}

async function diagnose(text: string, checkInBrackets = false) {
  return checkIdiomDocumentEvidence(context(text, checkInBrackets), await analyzer.analyze(text));
}

const first = '灰のモクレンバネを高く掲げる。';
const second = '灰のモクレンバネを静かに掲げた。';
const rare = '灰のモクレバネを掲げます。';

describe('同じ原稿の格助詞・述語・修飾語から照合する表現', () => {
  it.each([
    ['モクレバネ', '掲げます'],
    ['モクレンババネ', '掲げよ'],
    ['モレクンバネ', 'ゆっくりと掲げよう'],
  ])('未知の語「%s」の位置と活用を保つ', async (observed, predicate) => {
    const prefix = first + '\r\n🪶灰の';
    const tail = 'を' + predicate + '。' + second;
    const diagnostics = await diagnose(prefix + observed + tail);
    expect(diagnostics).toMatchObject([{
      code: 'idiom-usage', suggestions: ['モクレンバネ'],
      range: { start: { line: 1, character: 4 }, end: { line: 1, character: 4 + observed.length } }
    }]);
    expect(await diagnose(prefix + diagnostics[0].suggestions![0] + tail)).toEqual([]);
  });

  it('「の」の前の修飾語だけが違う場合も、固定部分と動詞を残す', async () => {
    const text = 'ネムリコガネの旗を掲げる。ネムリコガネの旗を掲げなかった。';
    expect(await diagnose(text + 'ネリムコガネの旗を掲げよ。')).toMatchObject([{
      suggestions: ['ネムリコガネ'],
      range: { start: { character: text.length }, end: { character: text.length + 6 } },
    }]);
    expect(await diagnose(text + 'ネリムコガネの盾を掲げよ。')).toEqual([]);
  });

  it('漢字で構成される辞書未登録の複合語でも一字の重複を扱う', async () => {
    const text = '銀砂の風向時計を回す。銀砂の風向時計をそっと回した。';
    expect(await diagnose(text + '銀砂の風風向時計を回そう。')).toMatchObject([{ suggestions: ['風向時計'] }]);
    expect(await diagnose(text + '銀砂の風向時時計を回そう。')).toEqual([]);
    expect(await diagnose(text + '銀砂の風向計を回した。')).toEqual([]);
  });

  it.each([
    '灰のモクレバネが掲げられた。', '灰のモクレバネを掲げられた。', '灰のモクレバネを飾った。',
    '雪のモクレバネを掲げます。', '灰のモクレバネを川で掲げた。', '灰のモクレバネを   掲げる。',
    '灰のモクレバネを\n掲げた。', '灰のモクレバネを、掲げます。', '灰のモクレネを掲げた。',
    '灰のクレンバネを掲げた。', '灰のモクレンバを掲げる。',
    '灰のモクレバネを掲げる。' + rare, '「' + rare + '」', '灰のモクレバネを静かに    掲げた。',
  ])('別の格・語義・複数箇所の編集・除外範囲を保護する %s', async extra => {
    expect(await diagnose(first + second + extra)).toEqual([]);
  });

  it('別の辞書語や省略できる送り仮名を誤記扱いしない', async () => {
    expect(await diagnose('隣人の理事会長を招いた。'.repeat(2) + '隣人の理事長を招いた。')).toEqual([]);
    expect(await diagnose('地区の研究会長を招く。'.repeat(2) + '地区の研究会会長を招く。')).toEqual([]);
    expect(await diagnose('黄金の月明かりを眺める。'.repeat(2) + '黄金の月明りを眺める。')).toEqual([]);
  });

  it('別の候補に同じ根拠があるときは選ばない', async () => {
    const alternative = '灰のモクレオバネを掲げる。';
    expect(await diagnose(first + second + rare + alternative.repeat(2))).toEqual([]);
  });

  it('格や名詞の分割が壊れても、二つの用例の原形と照合して一か所だけ復元する', async () => {
    const examples = '宵のツバメガネを掲げる。宵のツバメガネを高く掲げた。';
    for (const [error, expected] of [
      ['ツバメガネお掲げた', 'ツバメガネを掲げた'],
      ['ツバメガネをを掲げた', 'ツバメガネを掲げた'],
      ['ツバメガネ掲げます', 'ツバメガネを掲げます'],
      ['ツバメガをネ掲げた', 'ツバメガネを掲げた'],
      ['ツバメガネ掲をげた', 'ツバメガネを掲げた'],
      ['ツバコガネを掲げた', 'ツバメガネを掲げた'],
      ['ツバコガネを静かに掲げた', 'ツバメガネを静かに掲げた'],
      ['ツバをガネを掲げた', 'ツバメガネを掲げた'],
    ]) {
      const line = '🌟宵の' + error + '。';
      const hits = await diagnose(examples + '\r\n' + line);
      expect(hits.map(({ range, suggestions }) => [
        range.start.line, range.end.line, line.slice(0, range.start.character) + suggestions?.[0] + line.slice(range.end.character),
      ])).toEqual([[1, 1, '🌟宵の' + expected + '。']]);
      expect(await diagnose(examples + line + line)).toEqual([]);
    }
  });

  it('異なる格・別義の辞書語・受身・引用・口語を保護し、原稿をまたいで根拠を持ち越さない', async () => {
    const examples = '宵のツバメガネを掲げる。'.repeat(2);
    for (const line of [
      '宵のツバメガネも掲げる。', '宵のツバメガネが掲げられる。', '宵のツバメガネ掲げた。',
      '宵のツバメガネお掲げられた。', '宵のツバメガネをを飾る。', '「宵のツバメガネをを掲げる。」',
      '宵のツバメガネを  を掲げる。', '宵のツバメガネを\nを掲げる。',
    ]) expect(await diagnose(examples + line)).toEqual([]);
    expect(await diagnose('印刷の作業工程を調べる。'.repeat(2) + '印刷の作業行程を調べる。')).toEqual([]);
    expect(await diagnose('宵のツバメガネをを掲げる。')).toEqual([]);
  });

  it.each([
    ['山間のフシマワリに託した。', '山間のフシマワリニ託す。', 'フシマワリに'],
    ['砂丘の風向時計を回す。', '砂丘の風向時計をを回そう。', '風向時計を'],
    ['銀のハシゴバナが伸びた。', '銀のハシゴバナがが伸びる。', 'ハシゴバナが'],
  ])('漢字の複合語とカナに格が取り込まれる場合も活用を保つ「%s」', async (source, damaged, replacement) => {
    expect(await diagnose(source + damaged + source)).toMatchObject([{ suggestions: [replacement] }]);
    expect(await diagnose(source + damaged)).toEqual([]);
    expect(await diagnose(source + source + source)).toEqual([]);
  });

  it('一字違いの別候補にも二例の根拠があれば、どちらも選ばない', async () => {
    const sources = '宵のツバメガネを掲げる。宵のツバコガネを掲げた。'.repeat(2);
    expect(await diagnose(sources + '宵のツバキガネを掲げた。')).toEqual([]);
  });

  it.each([
    ['紐を結ぶ。紐を結んだ。', '紐をんだ。', '紐を結んだ。'],
    ['錨を振った。錨を振る。', '錨をった。', '錨を振った。'],
    ['葉を散らした。葉を散らす。', '葉をらした。', '葉を散らした。'],
    ['石臼を回す。石臼を回した。', '石を臼回した。', '石臼を回した。'],
    ['巻物を開く。巻物を開いた。', '物巻を開いた。', '巻物を開いた。'],
  ])('短い名詞と動詞の二例から単独では決まらない語頭と転置を直す「%s」', async (examples, bad, good) => {
    const line = '✒️' + bad;
    const hits = await diagnose(examples + '\r\n' + line);
    expect(hits.map(({ range, suggestions }) => [range.start.line,
      line.slice(0, range.start.character) + suggestions?.[0] + line.slice(range.end.character),
    ])).toEqual([[1, '✒️' + good]]);
    expect(await diagnose(examples + good)).toEqual([]);
    expect(await diagnose(examples + bad + bad)).toEqual([]);
    expect(await diagnose(bad)).toEqual([]);
  });

  it('音便を共有する二つの原形や、別の格・辞書語・括弧内に基づく補完をしない', async () => {
    const text = '薪を積んだ。薪を積む。';
    expect(await diagnose(text + '薪を運んだ。薪を運ぶ。薪をんだ。')).toEqual([]);
    expect(await diagnose(text + '薪を運んだ。薪を買った。薪が積まれた。')).toEqual([]);
    expect(await diagnose(text + '「薪をんだ。」')).toEqual([]);
    expect(await diagnose('「薪を積んだ。」薪を積む。薪をんだ。')).toEqual([]);
    expect(await diagnose(text + '薪を  んだ。')).toEqual([]);
  });

  it('引用内やマスクされた根拠、他の原稿は数えない', async () => {
    const quoted = first + '「' + second + '」' + rare;
    expect(await diagnose(quoted)).toEqual([]);
    expect(await diagnose(quoted, true)).toHaveLength(1);
    expect(await diagnose(first + rare)).toEqual([]);
    expect(await diagnose(rare)).toEqual([]);
    const text = first + second + rare;
    const masked = text.replace('静かに', '   ');
    expect(checkIdiomDocumentEvidence(context(masked), await analyzer.analyze(text))).toEqual([]);
    expect(checkIdiomDocumentEvidence(context(text), [])).toEqual([]);
  });
});

it('任意の新語で文字を転置しても、同じ格・述語の二つの根拠が必要になる', () => {
  fc.assert(fc.property(
    fc.uniqueArray(fc.constantFrom(...'カサミレハキノムシメナミラワソハトケ'), { minLength: 5, maxLength: 12 }),
    fc.nat(), (letters, n) => {
      const original = letters.join('');
      const i = n % (letters.length - 1);
      const swapped = original.slice(0, i) + letters[i + 1] + letters[i] + original.slice(i + 2);
      let text = '';
      const tokens: Token[] = [];
      function append(surface: string, pos: string, baseForm: string) {
        const start = text.length;
        text += surface;
        tokens.push(new Token({
          surface, start, end: text.length, pos, baseForm, posDetail1: '一般', posDetail2: '*', posDetail3: '*',
          conjugation: '*', conjugationForm: '*', reading: '*', pronunciation: '*',
        }));
      }
      for (const noun of [original, swapped, original]) {
        append(noun, '名詞', '*');
        append('に', '助詞', 'に');
        append('託す', '動詞', '託す');
        append('。', '記号', '。');
      }
      expect(checkIdiomDocumentEvidence(context(text), tokens)).toMatchObject([{ suggestions: [original] }]);
      expect(checkIdiomDocumentEvidence(context(text), tokens.slice(0, 8))).toEqual([]);
    }
  ), { numRuns: 30 });
});
