import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkCivicUsage } from './civicUsage';
import { checkCompoundSpelling } from './compoundSpelling';

const analyzer = new MeCabAnalyzer();
const bracketDetector = new BracketRangeDetector();
beforeAll(async () => { await analyzer.initialize(); });

async function inspect(text: string, checkInBrackets = true) {
  const starts = computeLineStarts(text);
  const ctx = {
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(starts, offset),
  };
  const tokens = await analyzer.analyze(text);
  return [...checkCivicUsage(ctx, tokens), ...checkCompoundSpelling(ctx, tokens)];
}

describe('熟語の候補と助詞を用途から判定する', () => {
  it.each([
    ['生物の観察界を開催します。', '観察界', '観察会'],
    ['水質測定界を開催します。', '測定界', '測定会'],
    ['新しい気象代が完成しました。', '気象代', '気象台'],
    ['港で魚の即梅会を開きます。', '即梅会', '即売会'],
    ['審査員の講評評会を開いた。', '講評評会', '講評会'],
    ['担当課に知通書を送付した。', '知通書', '通知書'],
    ['新作の展会を開催した。', '展会', '展示会'],
    ['明日から約予できる。', '約予', '予約'],
    ['落察の結果を公表します。', '落察', '落札'],
    ['登録内容を変校します。', '変校', '変更'],
    ['道路を通行止目に変更する。', '通行止目', '通行止め'],
    ['掲示物を一般の閲乱に供する。', '閲乱', '閲覧'],
    ['新しい市規則は告示の日から施する。', '施する', '施行する'],
    ['調査対象者へ書で回答する。', '書で', '書面で'],
    ['監督を随時募します。', '募し', '募集し'],
    ['参加者の意見を厚めた。', '厚め', '集め'],
    ['交流室に段差のない通があります。', '通が', '通路が'],
    ['全員が無料金で見学できます。', '無料金', '無料'],
    ['光線を反写する板を設置した。', '反写', '反射'],
    ['家庭生括の相談に応じます。', '生括', '生活'],
    ['全員で記念写貞を撮った。', '写貞', '写真'],
    ['学級委員の選挙が他の小学高に広がった。', '小学高', '小学校'],
    ['朝から合唱の錬習をした。', '錬習', '練習'],
    ['贈り物の束花を選んだ。', '束花', '花束'],
    ['夕立のため、軒下で傘宿りした。', '傘', '雨'],
    ['駐車場へ人る前に止まる。', '人', '入'],
    ['毎朝、手帳に日をつけた。', '日を', '日記を'],
    ['あなたために用意した。', 'ため', 'のため'],
    ['ご友人一緒に応募してください。', '一緒', 'と一緒'],
    ['期限当日消印がある応募はがき。', '当日', '当日の'],
    ['市全体のの三割を占めます。', 'のの', 'の'],
    ['駅前の郵便局を納付してください。', 'を', 'で'],
    ['手数料を支店の窓口をお支払いください。', '窓口を', '窓口で'],
    ['資料を研究室の掲示板にを掲示した。', 'にを', 'に'],
    ['競技場にスタートし、公園へ向かった。', 'に', 'を'],
    ['春に向けて工事か始まった。', 'か', 'が'],
    ['学校を図書室の本を返しに行く。', '学校を', '学校に'],
  ])('%s', async (bad, fragment, replacement) => {
    const good = bad.replace(fragment, replacement);
    const hits = await inspect(bad);
    expect(hits).toHaveLength(1);
    const { range, suggestions } = hits[0];
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(await inspect(good)).toEqual([]);
  });

  it.each([
    '午前九時にスタートし、山頂を目指す。',
    '発走直前にスタートし、先頭を目指す。',
    '何か始まりましたか。',
    '父は友人に人って不思議だと語った。',
    '薬品を厚めに塗る。', '当日消印有効。', '申請書で通知する。',
    '道路に補強を施します。', '自由に展開を変える。', '次の例会を開催した。',
    '銀行を支払先に指定しました。', '学校を出て図書館に本を返しに行く。',
    '新聞を出版した会社の所在地を変更した。', '資料を図書館で確認し、担当者に送付する。',
    '支所名を記載する。', '名所の写真を撮った。', '図書館を利用できる。',
    '手作りの作品を展示即売会で販売した。', '家族一緒に参加した。', '今日は一日を振り返った。',
  ])('正しい用法を保つ %s', async text => {
    expect(await inspect(text)).toEqual([]);
  });

  it('括弧の設定と改行後のUTF-16位置を保つ', async () => {
    const text = '今月のお知らせ\n🌸「意見を厚めた。」';
    expect(await inspect(text, false)).toEqual([]);
    const [hit] = await inspect(text);
    expect(hit.range.start).toEqual({ line: 1, character: 6 });
  });
});
