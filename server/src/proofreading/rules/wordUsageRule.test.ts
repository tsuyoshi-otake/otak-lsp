import { DiagnosticSeverity } from '../../../../shared/src/types';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkWordUsage } from './wordUsageRule';

function wordUsageDiagnostics(text: string, checkInBrackets = true) {
  const bracketDetector = new BracketRangeDetector();
  const lineStarts = computeLineStarts(text);
  return checkWordUsage({
    text,
    checkInBrackets,
    bracketDetector,
    bracketRanges: bracketDetector.detect(text),
    offsetToPosition: offset => offsetToLineAndCharacter(lineStarts, offset),
  });
}

describe('仮名遣いと慣用表現', () => {
  it.each<[string, string, DiagnosticSeverity]>([
    ['荷物は少しづつ運びます。', '荷物は少しずつ運びます。', DiagnosticSeverity.Information],
    ['こんにちわ！', 'こんにちは！', DiagnosticSeverity.Warning],
    ['やむおえず受付を休みました。', 'やむを得ず受付を休みました。', DiagnosticSeverity.Warning],
    ['予約の確認をお願いいたしまう。', '予約の確認をお願いいたします。', DiagnosticSeverity.Warning],
    ['時刻をご確人ください。', '時刻をご確認ください。', DiagnosticSeverity.Warning],
    ['先に書類を確人します。', '先に書類を確認します。', DiagnosticSeverity.Warning],
    ['原因がわかたら伝えます。', '原因がわかったら伝えます。', DiagnosticSeverity.Warning],
    ['会場が決またのでお知らせします。', '会場が決まったのでお知らせします。', DiagnosticSeverity.Warning],
    ['では電話しまうす。', 'では電話します。', DiagnosticSeverity.Warning],
    ['先に戻りまうすね。', '先に戻りますね。', DiagnosticSeverity.Warning],
    ['予約の確認をお願いいたしまうす。', '予約の確認をお願いいたします。', DiagnosticSeverity.Warning],
    ['この道具は使いずらい。', 'この道具は使いづらい。', DiagnosticSeverity.Warning],
    ['画面が見ずらかった。', '画面が見づらかった。', DiagnosticSeverity.Warning],
    ['図が読みずらくなった。', '図が読みづらくなった。', DiagnosticSeverity.Warning],
    ['迷わづに会場へ着きました。', '迷わずに会場へ着きました。', DiagnosticSeverity.Warning],
    ['靴を洗わづに帰った。', '靴を洗わずに帰った。', DiagnosticSeverity.Warning],
    ['その場から動かづに様子を見た。', 'その場から動かずに様子を見た。', DiagnosticSeverity.Warning],
    ['違いに気付かづ、前に進んだ。', '違いに気付かず、前に進んだ。', DiagnosticSeverity.Warning],
    ['味を見て塩を足すた。', '味を見て塩を足した。', DiagnosticSeverity.Warning],
    ['先に荷物を返すたら電話します。', '先に荷物を返したら電話します。', DiagnosticSeverity.Warning],
    ['作業には許化が必要です。', '作業には許可が必要です。', DiagnosticSeverity.Warning],
    ['撮影の許化を得ました。', '撮影の許可を得ました。', DiagnosticSeverity.Warning],
    ['来春に工事が完両する。', '来春に工事が完了する。', DiagnosticSeverity.Warning],
    ['登録が完両しました。', '登録が完了しました。', DiagnosticSeverity.Warning],
    ['作業状況は完両。', '作業状況は完了。', DiagnosticSeverity.Warning],
    ['箱に入れください。', '箱に入れてください。', DiagnosticSeverity.Warning],
    ['袋の口を開け下さい。', '袋の口を開けて下さい。', DiagnosticSeverity.Warning],
    ['生地に卵黄を塗りまし。', '生地に卵黄を塗りました。', DiagnosticSeverity.Warning],
    ['見積書を送りまし。', '見積書を送りました。', DiagnosticSeverity.Warning],
    ['絵本のつずきを読んだ。', '絵本のつづきを読んだ。', DiagnosticSeverity.Warning],
    ['雨がつずいた。', '雨がつづいた。', DiagnosticSeverity.Warning],
    ['毎日つずけます。', '毎日つづけます。', DiagnosticSeverity.Warning],
    ['用紙を一枚づつ配ります。', '用紙を一枚ずつ配ります。', DiagnosticSeverity.Information],
    ['棚に５０冊づつ置いてください。', '棚に５０冊ずつ置いてください。', DiagnosticSeverity.Information],
    ['残ったパンを冷凍庫にしまうった。', '残ったパンを冷凍庫にしまった。', DiagnosticSeverity.Warning],
    ['材料を買うったので、先に下ごしらえをする。', '材料を買ったので、先に下ごしらえをする。', DiagnosticSeverity.Warning],
    ['必要なものを買うったり借りたりした。', '必要なものを買ったり借りたりした。', DiagnosticSeverity.Warning],
    ['次の班に回してくだいさ。', '次の班に回してください。', DiagnosticSeverity.Warning],
    ['くだいさ。', 'ください。', DiagnosticSeverity.Warning],
    ['保冷剤を冷やしておいてくだい。', '保冷剤を冷やしておいてください。', DiagnosticSeverity.Warning],
    ['利用方法をご確認くだいね。', '利用方法をご確認くださいね。', DiagnosticSeverity.Warning],
    ['掲示板に予定を貼り出しまた。', '掲示板に予定を貼り出しました。', DiagnosticSeverity.Warning],
    ['原本を送りまたので、ご確認ください。', '原本を送りましたので、ご確認ください。', DiagnosticSeverity.Warning],
    ['封筒に入れまたよ！', '封筒に入れましたよ！', DiagnosticSeverity.Warning],
    ['花瓶に一輪づつ花を挿した。', '花瓶に一輪ずつ花を挿した。', DiagnosticSeverity.Information],
    ['各班に12鉢づつ配る。', '各班に12鉢ずつ配る。', DiagnosticSeverity.Information],
    ['三か所づつ順番に確認します。', '三か所ずつ順番に確認します。', DiagnosticSeverity.Information],
    ['交代で一時間づつ受け持つ。', '交代で一時間ずつ受け持つ。', DiagnosticSeverity.Information],
    ['三文字づつ区切って表示する。', '三文字ずつ区切って表示する。', DiagnosticSeverity.Information],
    ['ふたつづつ並べてください。', 'ふたつずつ並べてください。', DiagnosticSeverity.Information],
    ['昔はこの池でよく泳ぎた。', '昔はこの池でよく泳いだ。', DiagnosticSeverity.Warning],
    ['駅へ急ぎたら間に合った。', '駅へ急いだら間に合った。', DiagnosticSeverity.Warning],
    ['子どもたちは泳ぎたり、川岸で遊んだりした。', '子どもたちは泳いだり、川岸で遊んだりした。', DiagnosticSeverity.Warning],
    ['朝の天気予方を見ました。', '朝の天気予報を見ました。', DiagnosticSeverity.Warning],
    ['週間予方欄も確認する。', '週間予報欄も確認する。', DiagnosticSeverity.Warning],
    ['住所を書いてくさい。', '住所を書いてください。', DiagnosticSeverity.Warning],
    ['届いた書類を確認してくさいね。', '届いた書類を確認してくださいね。', DiagnosticSeverity.Warning],
    ['配達員がちかずいてきた。', '配達員がちかづいてきた。', DiagnosticSeverity.Warning],
    ['足元の段差に気ずいた。', '足元の段差に気づいた。', DiagnosticSeverity.Warning],
    ['机の上を片ずけました。', '机の上を片づけました。', DiagnosticSeverity.Warning],
  ])('「%s」の誤記や仮名遣いに候補を返す', (text, expected, severity) => {
    const diagnostics = wordUsageDiagnostics(text);
    expect(diagnostics).toHaveLength(1);
    const { code, severity: actualSeverity, range, suggestions } = diagnostics[0];
    expect(code).toBe('kana-usage');
    expect(actualSeverity).toBe(severity);
    expect(suggestions).toHaveLength(1);
    expect(text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character)).toBe(expected);
    expect(wordUsageDiagnostics(expected)).toEqual([]);
  });

  it.each([
    ['分析は的を得ていた。', '分析は的を射ていた。'],
    ['説明が的を得ない。', '説明が的を射ない。'],
    ['答えは的を得ました。', '答えは的を射ました。'],
    ['交渉で足元をすくわれた。', '交渉で足をすくわれた。'],
    ['相手の足もとを掬った。', '相手の足を掬った。'],
    ['観客に愛想を振りまいた。', '観客に愛嬌を振りまいた。'],
    ['友人に愛想を振りまきます。', '友人に愛嬌を振りまきます。'],
    ['話を聞いてもらえず、取りつく暇もありませんでした。', '話を聞いてもらえず、取りつく島もありませんでした。'],
    ['担当者には取り付く暇さえない。', '担当者には取り付く島さえない。'],
    ['計画の変更に二の足を引いている。', '計画の変更に二の足を踏んでいる。'],
    ['発送を前に二の足をひいた。', '発送を前に二の足を踏んだ。'],
    ['彼女なら二の足を引かない。', '彼女なら二の足を踏まない。'],
    ['私は今でも二の足を引きます。', '私は今でも二の足を踏みます。'],
    ['経験者に白羽の矢が刺さった。', '経験者に白羽の矢が立った。'],
    ['次はどの班に白羽の矢が刺さりますか。', '次はどの班に白羽の矢が立ちますか。'],
    ['白羽の矢が刺されば、引き受ける。', '白羽の矢が立てば、引き受ける。'],
    ['会話の間が持たなかった。', '会話の間が持てなかった。'],
    ['一人では到底間が持たず困った。', '一人では到底間が持てず困った。'],
    ['話を聞いてようやく腑に落ち着いた。', '話を聞いてようやく腑に落ちた。'],
    ['まだ腑に落ちつかない。', 'まだ腑に落ちない。'],
    ['説明が腑に落ち着けば納得できる。', '説明が腑に落ちれば納得できる。'],
    ['何度言っても馬の目に念仏だ。', '何度言っても馬の耳に念仏だ。'],
    ['聞き流す相手には馬の眼に念仏だった。', '聞き流す相手には馬の耳に念仏だった。'],
    ['生徒は先生の指導に耳を傾げた。', '生徒は先生の指導に耳を傾けた。'],
    ['本人は助言に耳をかしげませんでした。', '本人は助言に耳を傾けませんでした。'],
    ['仕事が終わって肩の荷が取れた。', '仕事が終わって肩の荷が下りた。'],
    ['役割を譲れば肩の荷が取れます。', '役割を譲れば肩の荷が下ります。'],
    ['初対面の人の前では借りてきた犬のように静かだった。', '初対面の人の前では借りてきた猫のように静かだった。'],
    ['その場では借りて来た犬みたいに黙っていた。', 'その場では借りて来た猫みたいに黙っていた。'],
    ['仲直りをして、雨降って土固まるというところだ。', '仲直りをして、雨降って地固まるというところだ。'],
    ['口論の後、雨降って、土かたまったということだ。', '口論の後、雨降って、地かたまったということだ。'],
    ['決勝の接戦に観客は手に水を握った。', '決勝の接戦に観客は手に汗を握った。'],
    ['観客は終盤の熱戦に手に水をにぎりました。', '観客は終盤の熱戦に手に汗をにぎりました。'],
    ['手に水を握るほどの展開が続いた。', '手に汗を握るほどの展開が続いた。'],
  ])('「%s」の意味に応じた慣用表現を活用を保って提案する', (text, expected) => {
    const diagnostics = wordUsageDiagnostics(text);
    expect(diagnostics).toHaveLength(1);
    const { code, severity, range, suggestions } = diagnostics[0];
    expect(code).toBe('idiom-usage');
    expect(severity).toBe(DiagnosticSeverity.Information);
    expect(suggestions).toHaveLength(1);
    expect(text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character)).toBe(expected);
    expect(wordUsageDiagnostics(expected)).toEqual([]);
  });

  it.each([
    '目的を得るまで研究を続ける。',
    '練習用の標的を得て出発した。',
    '足元を照らしました。',
    '店員さんは愛想がいい。',
    'こんにちわ_accountでログインします。',
    '道具を倉庫にしまう。',
    '住所は正確に記入してください。',
    '部屋は二つに分かたれている。',
    'わかたらが宇宙へ出発した。',
    'はしごをしまうすき間を探した。',
    '今年は出ずらいねんの大会に備える。',
    'ぬまづに引っ越した。',
    'まず気づいてから相談する。',
    '器具を取り付ける暇もありません。',
    '相手の腕を引いて止めた。',
    '的の中心に白羽の矢が刺さっていた。',
    '受け取った白羽の矢が刺される場面を見た。',
    '観客は休憩時間が持たない役割まで求めている。',
    '塩を足すために台所へ行く。',
    '話すたびに緊張する。',
    '登録の許可なく立ち入らないでください。',
    '最後までやり遂げて両親に報告した。',
    '原本をお受けください。',
    '差し入れください。',
    '仕上げに卵黄を塗ります。',
    '料金は二割まし。',
    '結果を書きまし',
    'つずきさんに頼まれて来た。',
    '姓は「つずき」です。',
    '祭りでは手づつ花火を上げる。',
    '庭に出て気持ちが落ち着いた。',
    '馬の目に光が当たった。',
    '見物客の一人が首を傾げた。',
    '犬は右の耳を傾げた。',
    '右肩の荷が取れたので左肩を下げた。',
    '夜にパンをしまうって聞いた。',
    '買うったら買うんだ。',
    '塊をくだいてから混ぜる。',
    '塩をくだいた形が見える。',
    '内容を確認しまた連絡する。',
    '箱に入れまた、ふたを閉めた。',
    'お菓子の一口づつみを外した。',
    '借りてきた犬をしばらく預かる。',
    '向かいの家から借りてきた犬のように静かに待てた。',
    '雨が降って土が固まった。',
    '雨降って、土を固める作業をやり直した。',
    '夏は海で泳ぎたくなります。',
    '子どもがプールで泳ぎたそうです。',
    '予方さんから連絡がありました。',
    '汗をかいてくさい靴下を洗った。',
    '魚が腐ってくさい。',
    '去年ここに家をきずいた。',
    '陶器の表面がきずかどうかを確かめる。',
    '庭で手に水を握って砂にまいた。',
    '接戦の直後、手に水を握って顔を洗った。',
    '接戦だった。手に水を握ってこぼした。',
  ])('「%s」は対象の語句と区別する', text => {
    expect(wordUsageDiagnostics(text)).toEqual([]);
  });

  it('括弧内チェックを切り替えても、括弧外の語句を検出する', () => {
    const text = '（こんにちわ）と書いたが、やむおえず修正した。';
    expect(wordUsageDiagnostics(text, true).flatMap(diagnostic => diagnostic.suggestions)).toEqual(['こんにちは', 'やむを得ず']);
    expect(wordUsageDiagnostics(text, false).flatMap(diagnostic => diagnostic.suggestions)).toEqual(['やむを得ず']);
  });

  it('改行やマスクを越えず、絵文字の後でもUTF-16の位置を返す', () => {
    const text = [
      '的を',
      '得ている。やむ   おえず、わか   たら、愛想を   振りまく。二の足を   引いた。箱に入れ   ください。耳を   傾げた。' +
      '返して   くだい。借りてきた   犬のように静かだった。住所を書いて   くさい。接戦の   観客は手に水を握った。',
      '😀こんにちわ。',
    ].join('\r\n');
    const diagnostics = wordUsageDiagnostics(text);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].range).toEqual({
      start: { line: 2, character: 2 },
      end: { line: 2, character: 7 },
    });
  });
});
