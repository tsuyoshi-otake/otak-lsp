import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkCompoundSpelling } from './compoundSpelling';
import { checkKanaVerbSpelling } from './kanaVerbSpelling';
import { checkWordUsage } from './wordUsageRule';

const analyzer = new MeCabAnalyzer();
const detector = new BracketRangeDetector();

async function revisions(text: string) {
  const tokens = await analyzer.analyze(text);
  const context = {
    text, checkInBrackets: false, bracketDetector: detector, bracketRanges: detector.detect(text),
    offsetToPosition: (character: number) => ({ line: 0, character }),
  };
  return [checkWordUsage, checkKanaVerbSpelling, checkCompoundSpelling]
    .flatMap(check => check(context, tokens))
    .map(issue => text.slice(0, issue.range.start.character) + issue.suggestions![0] +
      text.slice(issue.range.end.character));
}

describe('一か所の入力誤りと単語の境界', () => {
  it.each([
    ['🛶湖畔のアパトーで暮らす。', '🛶湖畔のアパートで暮らす。'],
    ['避難所の体育育館に集まる。', '避難所の体育館に集まる。'],
    ['入門者向けの説朋書を配った。', '入門者向けの説明書を配った。'],
    ['校内の図室書を見学した。', '校内の図書室を見学した。'],
    ['地下の冷臓庫に保存した。', '地下の冷蔵庫に保存した。'],
    ['ホワイトチョコレトーを刻む。', 'ホワイトチョコレートを刻む。'],
    ['青いリュクサックを選んだ。', '青いリュックサックを選んだ。'],
    ['エアコソの調子が悪い。', 'エアコンの調子が悪い。'],
    ['はきり意見を述べた。', 'はっきり意見を述べた。'],
    ['小型のドライヤヤーを選ぶ。', '小型のドライヤーを選ぶ。'],
    ['トランペトを吹いてみた。', 'トランペットを吹いてみた。'],
    ['持ち運べるクツションを探す。', '持ち運べるクッションを探す。'],
    ['弟はじつつは料理が得意だ。', '弟はじつは料理が得意だ。'],
    ['ここの山々はすがすがししい秋を迎える。', 'ここの山々はすがすがしい秋を迎える。'],
    ['そろそろ朝食をいただだいてもよい時間だ。', 'そろそろ朝食をいただいてもよい時間だ。'],
    ['お客様がいらしゃれば案内する。', 'お客様がいらっしゃれば案内する。'],
    ['受付へご持参くだい。', '受付へご持参ください。'],
    ['ご招待いたき、うれしく思います。', 'ご招待いただき、うれしく思います。'],
    ['記念品をお選びいいただきます。', '記念品をお選びいただきます。'],
    ['景色をご覧いいただいた。', '景色をご覧いただいた。'],
    ['会費をお支払いいいただきます。', '会費をお支払いいただきます。'],
    ['🗺️川岸で小石お拾った。', '🗺️川岸で小石を拾った。'],
    ['職人がカマルグお磨いた。', '職人がカマルグを磨いた。'],
    ['旅先で草花お摘んだ。', '旅先で草花を摘んだ。'],
    ['倉庫で丸太お削った。', '倉庫で丸太を削った。'],
    ['調理中に汁お注いだ。', '調理中に汁を注いだ。'],
    ['友人に本お譲った。', '友人に本を譲った。'],
    ['帰りに精算機で駐車料お払った。', '帰りに精算機で駐車料を払った。'],
    ['監督から審査の結果お聞いた。', '監督から審査の結果を聞いた。'],
    ['産地の違う米お選んだ。', '産地の違う米を選んだ。'],
    ['峠で夜明けお待ったそうだ。', '峠で夜明けを待ったそうだ。'],
    ['お別れの前にこんばんわと言った。', 'お別れの前にこんばんはと言った。'],
    ['🪁本年の年未までに作る。', '🪁本年の年末までに作る。'],
    ['濃い緑茶を緑音した声で紹介する。', '濃い緑茶を録音した声で紹介する。'],
    ['音楽教室の体業日を調べる。', '音楽教室の休業日を調べる。'],
    ['昼に開かれる講義の末定事項を整理する。', '昼に開かれる講義の未定事項を整理する。'],
  ])('1回の置換で直る %s', async (source, expected) => {
    expect(await revisions(source)).toEqual([expected]);
    expect(await revisions(expected)).toEqual([]);
    expect(await revisions('「' + source + '」')).toEqual([]);
  });

  it.each([
    'トランペット奏者の名前を覚える。', 'アパトーさんが戻った。', '料理はスパゲティにしよう。',
    'デパートのグランドピアノを借りる。', '王子と女王が合計額を確認した。',
    '手帳はいつから机の上にあったのか。', '聞いていたらおかしくなった。',
    '着物や帯といった品を売る。', '人事についてにわかには判断できない。',
    '体にかかる負担を抑える。', '腰に力がかかっていた。', '工事の負担等を説明する。',
    '石をくだいてから袋に入れた。', '兄はおしゃれな帽子を選んだ。',
    '詳しくは店頭でお尋ねいただきます。', '資料をお使いいただきたい。',
    'お買いいただいた商品をお持ちください。', 'お手伝いいただき、助かりました。',
    'お付き合いいただいてありがとうございます。', '設備の点検をお願いいたします。',
    '名簿お読みいただけますか。', '伝票お書き願います。', '荷物お持ちですか。',
    '次のお客様お待ちください。', '昨日お会いした方です。', '品物お届けいたしました。',
    '評議会が計画に待ったをかけた。', '発表の直前までお待ちになった。',
    '異議の申立てがあつた場合に限る。', '届出があつても登録できない。',
    '要件を満たすか否か、資料があるかないかを確認する。', '調査に行かない。',
    '信じ難い知らせに驚いた。', '物品の引渡しに必要な書類を準備する。', '申込みに必要な費用を示す。',
  ])('正しい表記や別の語、従来の表記を維持する %s', async text => {
    expect(await revisions(text)).toEqual([]);
  });

  it('未知のカタカナ語は同じ原稿で反復され、復元先が一つだけの場合に限る', async () => {
    const known = 'エレベーターに乗る。';
    expect(await revisions(known + known + 'エベレーターに乗る。')).toEqual([known.repeat(3)]);
    const word = 'モキセラピナを量る。';
    const swapped = 'モキラセピナを量る。';
    expect(await revisions(word + word + swapped)).toEqual([word.repeat(3)]);
    expect(await revisions(word + swapped)).toEqual([]);
    expect(await revisions(swapped)).toEqual([]);
    expect(await revisions('「' + word + word + '」' + swapped)).toEqual([]);
    const other = 'モキラセナピを量る。';
    expect(await revisions(word + word + other + other + swapped)).toEqual([]);
  });
});
