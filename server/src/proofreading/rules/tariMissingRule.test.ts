import { DiagnosticSeverity } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkTariMissing } from './tariMissingRule';

describe('「たり」の並列と後続述語', () => {
  const analyzer = new MeCabAnalyzer();
  const bracketDetector = new BracketRangeDetector();

  async function check(text: string, analyzedText = text) {
    return checkTariMissing({
      text,
      bracketDetector,
      bracketRanges: [],
      checkInBrackets: true,
      offsetToPosition: character => ({ line: 0, character })
    }, await analyzer.analyze(analyzedText));
  }

  it.each([
    ['鳥は枝に飛び乗ったり、屋根へ戻る動きを繰り返した。', '戻る', '戻ったりする'],
    ['整理券を配ったり、列を二つに分けました。', '分けました', '分けたりしました'],
    ['布を手で縫ったり、接着剤で貼るという。', '貼る', '貼ったりする'],
    ['歩幅を縮めたり、足の向きを変えると歩きやすい。', '変える', '変えたりする'],
    ['潮が満ちればロープを緩めたり、干潮時には短く結び直します。', '結び直します', '結び直したりします'],
    ['窓の外を眺めたり、ラジオの音量を下げていた。', '下げて', '下げたりして'],
    ['水飲み場を洗ったり、容器を取り替える様子を見た。', '取り替える', '取り替えたりする'],
    ['有線に切り替えたり、端末の位置を移す対処法を試した。', '移す', '移したりする'],
    ['塩を足したり、酢を加えて調整した。', '加えて', '加えたりして'],
    ['積雪を測ったり、斜面を撮影するそうです。', 'する', 'したりする'],
    ['急流を渡ったり、川を泳いで進んだ。', '泳いで', '泳いだりして'],
    ['休日は潜ったり、泳いで楽しむ。', '泳いで', '泳いだりして'],
    ['笑ったり、走って遊びました。', '走って', '走ったりして'],
    ['雨の日は会場を閉めたり、入口を屋根のある通路に移します。', '移します', '移したりします'],
    ['歌の途中で声を抑えたり、間を空けることがあります。', '空ける', '空けたりする'],
    ['建具は水分を吸って膨らんだり、乾燥して縮む。', '縮む', '縮んだりする'],
    ['紙に名前を書いたり、端末に録音するそうです。', 'する', 'したりする'],
    ['犬は水を飲んだり、日なたに寝そべっています。', '寝そべって', '寝そべったりして']
  ])('%s の活用を保つ候補を適用できる', async (text, target, suggestion) => {
    const diagnostics = await check(text);
    const start = text.indexOf(target);
    expect(diagnostics).toMatchObject([{
      code: 'tari-missing', severity: DiagnosticSeverity.Information, suggestions: [suggestion],
      range: { start: { line: 0, character: start }, end: { line: 0, character: start + target.length } }
    }]);
    const { range, suggestions } = diagnostics[0];
    const revised = text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character);
    expect(await check(revised)).toHaveLength(0);
  });

  it.each([
    '布を手で縫ったり、接着剤で貼ったりするという。',
    '窓の外を眺めたりします。',
    '鳥が屋根へ戻る様子を眺めた。',
    '川で泳いだり、別の人は山に登ります。',
    '川で泳いだり、無理にならない範囲で楽しみます。',
    '建具は水分を吸って膨らんだり、乾燥して縮んだりする。',
    '名前を紙に書いたりするほか、別の係が端末に録音するそうです。',
    '布を手で縫ったり、\n接着剤で貼るという。'
  ])('%s では追加を提案しない', async text => {
    expect(await check(text)).toHaveLength(0);
  });

  it('除外範囲を挟んだ動作を並列とみなさない', async () => {
    const text = '布を手で縫ったり、`除外`接着剤で貼るという。';
    expect(await check(text, text.replace('`除外`', '    '))).toHaveLength(0);
  });
});
