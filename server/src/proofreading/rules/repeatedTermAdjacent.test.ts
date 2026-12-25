import * as fc from 'fast-check';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkKanaVerbSpelling } from './kanaVerbSpelling';

const analyzer = new MeCabAnalyzer();
const bracketDetector = new BracketRangeDetector();

async function check(text: string, checkInBrackets = true) {
  return checkKanaVerbSpelling({
    text, bracketDetector, bracketRanges: bracketDetector.detect(text), checkInBrackets,
    offsetToPosition: character => ({ line: 0, character })
  }, await analyzer.analyze(text));
}

async function expectCorrection(before: string, wrong: string, correct: string, after: string) {
  const text = before + wrong + after;
  expect(await check(text)).toMatchObject([{
    code: 'kana-usage',
    range: { start: { character: before.length }, end: { character: before.length + wrong.length } },
    suggestions: [correct]
  }]);
  expect(await check(before + correct + after)).toEqual([]);
}

describe('形態素の境界を使った隣接語句の二度打ち', () => {
  it.each([
    ['😀', '避難用信号灯', 'が点灯する。'],
    ['荷物を', '試作ゲート', 'へ運ぶ。'],
    ['物流室の', '入場券を', '配る。'],
    ['資料を', '奥の棚へ', '移した。'],
    ['', '製造技術部の', '担当者です。'],
    ['新しい', 'データ通信', 'を行う。'],
    ['', 'API仕様書', 'を共有する。'],
    ['装置に', 'ルミナ制御レンズ', 'を追加する。'],
    ['装置に', 'KoRa試作XiLu', 'を追加する。'],
    ['最初に', 'PDF', 'を開いた。'],
    ['端末に', 'KuhaProg', 'を導入した。'],
    ['倉庫で', 'モバリ', 'を見た。'],
    ['', '新しい制御板の数量を', '変える。'],
    ['', 'この案内は', '旧式だった。'],
    ['', 'ユーザー', '登録の画面を開く。'],
    ['必要事項を', '記入し', '連絡した。'],
    ['端末を', '再起動してください', '。'],
    ['', '希望者が希望する場合に限り', '交付する。'],
    ['', '生産側から送られてきた資料を添付して', '返送する。'],
    ['', '新しいファイルを開いて画面の上にある追加ボタンをクリックし', '情報を入力する。'],
    ['音声の', '反応時間を', '調べる。'],
    ['図面を', '比べながら', '記録した。'],
    ['去年', '植えた', '楓が大きくなった。'],
    ['ひもを', '結んで', 'みる。'],
    ['情報を', '共有した', '後に移る。'],
    ['全員に', '確認する', '方針だ。'],
    ['', '昨日より', '元気だ。']
  ])('「%s%s%s」の語句を二度入れたときだけ元に戻す', async (prefix, unit, suffix) => {
    await expectCorrection(prefix, unit.repeat(2), unit, suffix);
  });

  it.each([
    ['😀扉が', '開いたら', '右へ進む。'],
    ['話が', 'まとまれば', '出発します。'],
    ['川を', '渡ると', '、田畑が広がる。'],
    ['飛行機を', '実際に見ると', '大きかった。'],
    ['地図を', 'ひらいてみたら', '間違いに気付いた。'],
    ['集合は', '毎月最終金曜日に', '変更しました。'],
    ['検品は', 'その週のうちに', '行います。'],
    ['本日', 'こちらでしか扱えない', '機器を紹介します。'],
    ['森で', 'どんぐり', 'を拾った。'],
    ['町の', '水槽の', '照明を換える。'],
    ['駅で', '機材と', '書類を運んだ。'],
    ['', 'ボタンや', 'つまみを確認した。'],
    ['荷物は', '箱ごと', '隣の倉庫に運ぶ。'],
    ['室内で', 'ひそかに', '集会が開かれた。'],
    ['遠くに', 'ぼんやりと', '街灯が見えた。'],
    ['', 'あらかじめ', 'ご連絡ください。'],
    ['', '電車だけでなく', '自転車も使える。'],
    ['', '昔から時折', '月を見上げた。']
  ])('「%s%s%s」の条件・修飾・列挙を二重に入力した範囲だけ直す', async (before, unit, after) => {
    await expectCorrection(before, unit.repeat(2), unit, after);
  });

  it('未知の名称を含む連体修飾句で、似た別の名前と反復を区別する', async () => {
    const letters = fc.constantFrom(...'キラゼネチウノガベパテルカレオムネ');
    const label = fc.array(letters, { minLength: 4, maxLength: 8 }).map(parts => parts.join('') + '工房の');
    await fc.assert(fc.asyncProperty(label, label, async (left, right) => {
      const prefix = '😀見学先は';
      const suffix = '展示室です。';
      await expectCorrection(prefix, left.repeat(2), left, suffix);
      if (left !== right) expect(await check(prefix + left + right + suffix)).toEqual([]);
    }), { seed: 27493, numRuns: 30 });
  });

  it('未知語が一語として解析される場合も、接辞や周囲の文を変更しない', async () => {
    const name = fc.uniqueArray(fc.constantFrom(...'ヌゼミズネヴナビネケルゾツチツラボブマガヒテセ'), {
      minLength: 5, maxLength: 12
    });
    await fc.assert(fc.asyncProperty(name, async chars => {
      const unit = chars.join('');
      await expectCorrection('😀機体を', unit.repeat(2), unit, 'へ移す。');
      await expectCorrection('次の', (unit + '制御盤').repeat(2), unit + '制御盤', 'を調べる。');
    }), { seed: 8431, numRuns: 30 });
  });

  it.each([
    ['会議に', '出出席', '出席', 'した。'],
    ['工場で', '点検検', '点検', 'してもらう。'],
    ['会場の', '演奏奏者', '演奏者', 'と話す。'],
    ['主催者が', '参加加', '参加', '者に通知した。'],
    ['流れが', '変わわる', '変わる', 'なら考え直す。'],
    ['階段で', '転転ん', '転ん', 'でしまう。'],
    ['会場を', '訪ねね', '訪ね', 'る。'],
    ['回答を待た', 'ざるる', 'ざる', 'を得ない。'],
    ['子どもが', 'ふたたり', 'ふたり', 'ずつ入る。'],
    ['作業員が', 'ひとつつ', 'ひとつ', 'ずつ積み込む。'],
    ['演算規則が明', 'らら', 'ら', 'かになった。']
  ])('「%s%s」の重なる一字を語形に照らして戻す', expectCorrection);

  it.each([
    '一人一人が一歩一歩進む。', '一つ一つを洗う。', '毎日毎日手入れする。', '何度も何度も確かめた。',
    '友人の友人の兄に会った。', '隣町の隣町の議会に参加した。', '上司の上司の指示だった。',
    '祖母の祖母の肖像が残る。', '最後の最後の一歩で転んだ。', '人と人とがつながる。',
    '学校と学校との連携が必要だ。', '手に手に旗を持つ。', '後ろから後ろから人が流れてくる。',
    '年ごと年ごとに変わる。', 'その日その日で品が変わる。', '毎週毎週水曜日には出かける。',
    '勉強しても勉強しても覚えられない。', '困ったら困ったらで何とかする。', '静かに静かに歩いた。',
    'ゆっくりとゆっくりと扉を開けた。', 'すぐにすぐにポストへ走る。', 'くれぐれもくれぐれもご注意を。',
    '最後は走って走ってゴールした。', '胸がドキドキドキドキする。', 'ゆっくりゆっくりと進む。',
    '次から次から現れた。', '忙しくて仕事仕事で休めない。', '心配で心配で仕方がない。',
    '「それを見た見た」と言う。', '『申請申請を撤回する』の見出し。', '平和平和と唱える。',
    '東京大学大学院の授業。', '組合の委員会会長を選ぶ。', 'その場その場で別の判断をする。',
    '西洋医学学者と話す。', '工場の作業業者を探す。', '通勤電車を待ってる。', 'みんな焦ってる。',
    '国民健康保険保険料を納付する。', '消防本部本部長の指示。', '子供子供した印象だった。',
    '夜にカタカタカタカタと音がする。', '長い長い旅だった。', 'もう一度もう一度とせがむ。',
    'アクア制御レンズアクア測定レンズを比較する。', '接続先 ABCABC', 'バージョンは20252025です。',
    '仕様書にはPDFpdfと書いてある。', 'CPU と CPU を比較する。', '声がニャンニャンと聞こえる。',
    '時代時代の事情を踏まえる。', '地域地域によって違う。', '先へ先へ進む。', '彼ららしく話す。',
    '新新幹線を敷設する。', '試験試験試験を繰り返す。', '調査、調査を経て完了。', '書類    書類を出す。',
    '航海公開の順で入力する。', '検索\n検索を押す。', '書類をひととおりずつ配る。'
  ])('反復の意図や別の語境界を保つ %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('括弧設定に従い、引用内と別の原稿から影響を受けない', async () => {
    const text = '（受領印受領印を押す）';
    expect(await check(text, false)).toEqual([]);
    expect(await check(text, true)).toMatchObject([{ suggestions: ['受領印'] }]);
    expect(await check('「' + text + '」', true)).toEqual([]);
    expect(await check('受領印を押す。')).toEqual([]);
  });
});
