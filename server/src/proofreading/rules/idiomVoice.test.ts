import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { checkIdiomUsage } from './idiomUsage';

describe('慣用句の動作主・対象・活用の整合', () => {
  const analyzer = new MeCabAnalyzer();
  const bracketDetector = new BracketRangeDetector();

  async function check(text: string) {
    const starts = computeLineStarts(text);
    return checkIdiomUsage({
      text, bracketDetector, checkInBrackets: false, bracketRanges: bracketDetector.detect(text),
      offsetToPosition: offset => offsetToLineAndCharacter(starts, offset),
    }, await analyzer.analyze(text));
  }

  it.each([
    ['📌新しい方式の導入に二の足を踏み込んでいる。', '📌新しい方式の導入に二の足を踏んでいる。'],
    ['復興支援に最善を費やしましょう。', '復興支援に最善を尽くしましょう。'],
    ['挑戦を決意し、腹をくくりつけました。', '挑戦を決意し、腹をくくりました。'],
    ['救援隊の指揮官が采配を振りまいた。', '救援隊の指揮官が采配を振るった。'],
    ['競合各社との調整にずいぶん骨を折り曲げた。', '競合各社との調整にずいぶん骨を折った。'],
    ['漁師の巧みな技に骨を巻く。', '漁師の巧みな技に舌を巻く。'],
    ['厳しい忠告に耳が重かった。', '厳しい忠告に耳が痛かった。'],
    ['画期的な製法が普及に拍車を打っている。', '画期的な製法が普及に拍車をかけている。'],
    ['納得できず耳をかしげました。', '納得できず首をかしげました。'],
    ['結論を問われて歯を濁した。', '結論を問われて言葉を濁した。'],
    ['紛争を解決するため知恵に絞る。', '紛争を解決するため知恵を絞る。'],
    ['小さな島にも自ら足を運ばせました。', '小さな島にも自ら足を運びました。'],
    ['飛び石の配置に夢中になってうつつを抜かれている。', '飛び石の配置に夢中になってうつつを抜かしている。'],
    ['長く待たされて痺れを切られた。', '長く待たされて痺れを切らした。'],
    ['見通しが立たず開発に見切りをついた。', '見通しが立たず開発に見切りをつけた。'],
    ['本音で腹を割いて話し合おう。', '本音で腹を割って話し合おう。'],
    ['和解した二人は確執を水に流されました。', '和解した二人は確執を水に流しました。'],
    ['地道な施策が効を奏している。', '地道な施策が功を奏している。'],
    ['担当者に念を推しておいた。', '担当者に念を押しておいた。'],
    ['作家は早々に姿を決した。', '作家は早々に姿を消した。'],
    ['若手の意表を付く一手だ。', '若手の意表を突く一手だ。'],
    ['やむなく長年の事業を団長の思いで手放す。', 'やむなく長年の事業を断腸の思いで手放す。'],
    ['食事会で料理人が腕を振ってくれた。', '食事会で料理人が腕を振るってくれた。'],
  ])('1か所の候補で復元できる %s', async (bad, good) => {
    const result = await check(bad);
    expect(result).toHaveLength(1);
    const [{ range, suggestions }] = result;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(await check(good)).toEqual([]);
    expect(await check('「' + bad + '」')).toEqual([]);
  });

  it.each([
    '休日は自宅で腕を振って体操をする。', '料理人が鍋を持って腕を振った。',
    '作業の途中で機械に油を注いだ。', 'その怒りが火に油を注いだ。', '油を注いでから加熱した。',
    '劇団の解散を決断した団長の思いを聞く。', '料理人が仲間のために腕を振るう。',
    '大雨で橋が水に流された。', '体調が悪く耳が重いので医師に相談する。',
    '足場を確認して一歩踏み込んだ。', '針を手に打った。', '苗木を配った。',
    '指導を受ける新人が先輩に胸を借りた。', '初心者は稽古で胸を借りる。',
    '皆を支える縁の下の力持ちだ。', 'これ以上迷えば機を逸する。', 'このままでは機会を逸する。',
    '利害関係のない友人に相談しよう。', '根を下ろした樹木の移植は難しい。',
    '挑戦を決意し、腹を くくりつけた。', '一度離れたら足が遠のいた。',
    '広報担当が通行人の目を引かせるために広告を掲げた。',
    '木材の配布では安全を確認してから木を配る。', '医師の指示で毎日自分で腕を振る。',
  ])('文字どおりの動作や成立する別解を保護する %s', async text => {
    expect(await check(text)).toEqual([]);
  });
});
