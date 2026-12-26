import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkWordUsage } from './wordUsageRule';

function diagnose(text: string, tokens: readonly Token[] = [], checkInBrackets = true) {
  const detector = new BracketRangeDetector();
  const lineStarts = computeLineStarts(text);
  return checkWordUsage({
    text,
    bracketDetector: detector,
    bracketRanges: detector.detect(text),
    checkInBrackets,
    offsetToPosition: offset => offsetToLineAndCharacter(lineStarts, offset),
  }, tokens).filter(diagnostic => diagnostic.code === 'kana-usage');
}

function tokenizeExample(parts: readonly (readonly [
  surface: string, pos: string, baseForm?: string, conjugationForm?: string, posDetail1?: string, conjugation?: string,
])[]) {
  let offset = 0;
  return parts.map(([surface, pos, baseForm = surface, conjugationForm = '*', posDetail1 = '*', conjugation = '*']) => {
    const start = offset;
    offset += surface.length;
    return new Token({
      surface, pos, baseForm, conjugationForm, start, end: offset,
      posDetail1, posDetail2: '*', posDetail3: '*', conjugation, reading: '*', pronunciation: '*',
    });
  });
}

describe('正規形から導出する誤記候補', () => {
  it.each([
    ['組み立て', '動詞', 'ましだ', 'ました'],
    ['開通', '名詞', 'しまいた', 'しました'],
    ['塗り', '動詞', 'ましよう', 'ましょう'],
    ['確認', '名詞', 'しまます', 'します'],
  ])('直前の品詞を確かめて丁寧語尾の濁点・仮名を復元する %s%s', (stem, pos, bad, good) => {
    const tokens = tokenizeExample([[stem, pos, stem, pos === '動詞' ? '連用形' : '*', pos === '名詞' ? 'サ変接続' : '自立']]);
    expect(diagnose(stem + bad + '。', tokens)).toMatchObject([{ suggestions: [good] }]);
    expect(diagnose(stem + good + '。', tokens)).toEqual([]);
    expect(diagnose(stem + bad + '。', tokenizeExample([[stem, '名詞', stem, '*', '固有名詞']]))).toEqual([]);
  });

  it.each([
    ['連絡先をご記入くたさい。', 'くたさい', 'ください'],
    ['頭を下げてくだざい。', 'くだざい', 'ください'],
    ['ダムの貯水涼が平年の水準に戻った。', '貯水涼', '貯水量'],
    ['入荷した部品の数料を記録した。', '数料', '数量'],
    ['駅で預かった遺失仏は棚に保管した。', '遺失仏', '遺失物'],
    ['運行再階を知らせる放送が入った。', '再階', '再開'],
    ['参加者には講資が実演した編み方を試してもらった。', '講資', '講師'],
    ['学校だよりの誌綿を横長に作り直した。', '誌綿', '誌面'],
    ['展示品の布地は列化しやすい。', '列化', '劣化'],
    ['演奏中の意思疎痛がしやすくなった。', '疎痛', '疎通'],
    ['夜明け前に融雪剤を散譜した。', '散譜', '散布'],
    ['留学先から推鮮状を求められた。', '推鮮', '推薦'],
    ['最初の分伎には標識がある。', '分伎', '分岐'],
    ['交流試合の日呈を翌週に移した。', '日呈', '日程'],
    ['手すりに防符剤を塗る。', '防符', '防腐'],
    ['装置の冷脚ファンを交換した。', '冷脚', '冷却'],
    ['絵はがきの販倍を二日間続けた。', '販倍', '販売'],
    ['設計図が見つかった翌念に始まった。', '翌念', '翌年'],
    ['そこで療用生活を送っている。', '療用', '療養'],
    ['サイズを選ぶために視着した。', '視着', '試着'],
    ['開校百周年の記燃に古い写真を寄せた。', '記燃', '記念'],
    ['屋外ステージの設栄は見合わせた。', '設栄', '設営'],
    ['望遠鏡で月の表面を観側した。', '観側', '観測'],
    ['台車で搬入口まで持っ行く。', '持っ', '持って'],
    ['玄関で靴を脱いでいたたけますか。', 'いたたけ', 'いただけ'],
    ['味が染み込むで弱火で煮る。', 'で', 'まで'],
    ['調べ終わらないうに結論を出す。', 'うに', 'うちに'],
    ['汽笛がかすに聞こえた。', 'かすに', 'かすかに'],
    ['豆がやわかくなるまで待つ。', 'やわかく', 'やわらかく'],
    ['この網は掃除のときに取りせる。', '取りせ', '取り外せ'],
    ['窓際で向かい合てっ座った。', '向かい合てっ', '向かい合って'],
    ['野菜を袋に詰めぱなしにしていた。', 'ぱなし', 'っぱなし'],
    ['船が揺れるたびびに、瓶が音を立てた。', 'たびびに', 'たびに'],
    ['週末までに番号を振り直しす。', 'しす', 'します'],
    ['枝に積もった雪が瞬間く間に落ちた。', '瞬間く間', '瞬く間'],
    ['帰りは坂の下の薬局に立ち寄るもりです。', 'もり', 'つもり'],
    ['どちらを選べよいか迷った。', '選べ', '選べば'],
    ['なぜ箱に残っていたかの、誰も知らなかった。', 'かの', 'のか'],
    ['指紋をぬいぐ取った。', 'ぬいぐ取', 'ぬぐい取'],
    ['パンをまだ温かいちに二つに割った。', 'ちに', 'うちに'],
    ['とりわわけ波の音が大きかった。', 'とりわわけ', 'とりわけ'],
    ['廊下で立ち止まって耳を澄まる。', '澄まる', '澄ませる'],
    ['専門用語をかみくだたいて説明した。', 'かみくだたいて', 'かみくだいて'],
    ['つずら折りの坂を上った。', 'つずら', 'つづら'],
    ['いぢめについて相談できる。', 'いぢめ', 'いじめ'],
    ['おこずかいをためて図鑑を買った。', 'こずかい', 'こづかい'],
    ['方位磁針とちぢきの働きについて学んだ。', 'ちぢき', 'ちじき'],
    ['キツネはわるじえを働かせた。', 'わるじえ', 'わるぢえ'],
    ['マットのくろづみは落ちなかった。', 'くろづみ', 'くろずみ'],
    ['皿の端にべにしょおがを添えた。', 'べにしょおが', 'べにしょうが'],
    ['入り江のむこおに舟が見えた。', 'むこお', 'むこう'],
    ['きのお届いた布を広げた。', 'きのお', 'きのう'],
    ['毎週木曜日にゆーびんが届く。', 'ゆーびん', 'ゆうびん'],
    ['がっこおへ向かった。', 'がっこお', 'がっこう'],
    ['私のきょおだいと一緒に眠った。', 'きょおだい', 'きょうだい'],
    ['きょうりゅーの足跡の模型を見つけた。', 'きょうりゅー', 'きょうりゅう'],
    ['受付えお持ちください。', 'え', 'へ'],
    ['今年わ港の花火大会が別の会場で開かれる。', 'わ', 'は'],
    ['拾った葉を並べて絵お作った。', 'お', 'を'],
    ['いづれか一方を選んでください。', 'いづれ', 'いずれ'],
    ['水温が下がった。すなはち、冷水が流れ込んだ。', 'すなはち', 'すなわち'],
    ['地図のこゝから先は縮尺が大きい。', 'こゝ', 'ここ'],
    ['しんぷんを読み終えた。', 'しんぷん', 'しんぶん'],
    ['午後は雨良が増える。', '雨良', '雨量'],
    ['係員は資料を配譜した。', '配譜', '配布'],
    ['運栄の方針を変えた。', '運栄', '運営'],
    ['プレゼントを買っ帰る。', '買っ', '買って'],
    ['一緒に話し合てっ決める。', '話し合てっ', '話し合って'],
    ['ちゅーい事項を読む。', 'ちゅーい', 'ちゅうい'],
    ['刺身にしょおゆを付ける。', 'しょおゆ', 'しょうゆ'],
    ['母校のこうこおに入学した。', 'こうこお', 'こうこう'],
    ['申し出に感謝いたしす。', 'いたしす', 'いたします'],
    ['その件は後ほど報告いたましす。', 'いたましす', 'いたします'],
    ['回答いたしまます。', 'いたしまます', 'いたします'],
    ['ありがとございます。', 'ありがと', 'ありがとう'],
    ['おめでとううございました。', 'おめでとうう', 'おめでとう'],
    ['おはうよございます。', 'おはうよ', 'おはよう'],
    ['ご用意がございせん。', 'ございせん', 'ございません'],
    ['講師に尋ねてくださ。', 'くださ', 'ください'],
    ['それではご確認下ささい。', '下ささい', '下さい'],
    ['案内状を読みましす。', 'ましす', 'ます'],
    ['月曜の会合で説明ましす。', 'ましす', 'します'],
    ['資料を印刷しまます。', 'まます', 'ます'],
    ['皆様のお越しをお待ちしていまう。', 'いまう', 'います'],
    ['遠方からお越しいただき、ありがとうございまいした。', 'ございまいした', 'ございました'],
    ['一足先に失礼いたしまいした。', 'いたしまいした', 'いたしました'],
    ['本日は休業させていただきす。', 'いただきす', 'いただきます'],
    ['受付でしばらくお待ちしておりす。', 'おりす', 'おります'],
    ['手紙を一気に読みまいした。', 'まいした', 'ました'],
    ['昨日の会議で報告いたしまし。', 'いたしまし', 'いたしました'],
    ['字がかすれて読めなかた。', 'なかた', 'なかった'],
    ['昨夜は一度も起きなかたらしい。', 'なかた', 'なかった'],
    ['丁寧に温めたので辛くなかた。', 'なかた', 'なかった'],
    ['部屋には誰もいながった。', 'いながった', 'いなかった'],
    ['取っ手を強く引っ張らながった。', 'ながった', 'なかった'],
    ['電源を切らなけれはならない。', 'なけれは', 'なければ'],
    ['仕事を忘れないようよにとメモした。', 'ようよに', 'ように'],
    ['乾燥しないよううにふたをする。', 'よううに', 'ように'],
    ['文字が遠くからでも読めるよように書いた。', 'よように', 'ように'],
  ])('「%s」の範囲に候補を適用できる', (text, before, correction) => {
    const expected = text.replace(before, correction);
    const matched = diagnose(text).find(diagnostic => {
      const { start, end } = diagnostic.range;
      return diagnostic.suggestions?.some(suggestion =>
        text.slice(0, start.character) + suggestion + text.slice(end.character) === expected,
      );
    });
    expect(matched?.range.start).toEqual({ line: 0, character: text.indexOf(before) });
    expect(matched?.range.end).toEqual({ line: 0, character: text.indexOf(before) + before.length });
    expect(diagnose(expected)).toEqual([]);
  });

  it.each([
    '再会を楽しみにしている。',
    '管理会社から貯水料の請求が届いた。',
    '交付手数料の納付方法を説明する。',
    '振込手数料は当社が負担します。',
    '会長の推選を行った。',
    '資料には古い記年の方法を記した。',
    '療用器具は使用前に確認する。',
    '石が足りないのでうにを足した。',
    'ここはいつも通るもりです。',
    '照明が水面でかすかに光った。',
    '明日は図書室に行くつもりです。',
    '手書きのお見舞いの言葉をいただいた。',
    '下書きのお見舞い文を読み返した。',
    '今年わたしは山歩きを始めた。',
    'この絵お好きですか。',
    '作品を資料お作りになった方に見せた。',
    '会場、えーと、駅の裏だった。',
    '火が通って弱火で煮る。',
    '表紙に「こゝろ」と書いてあった。',
    '今日はどうもありがと。',
    'おはよ。もう出かけるの？',
    '服が濡れてくさい。',
    '粉をくだいて混ぜる。',
    '箱をくださいました。',
    '箱を下さった方に感謝いたします。',
    'よろしくお願いいたします。',
    '確認後すぐにお支払いいたしました。',
    '遅くなると先に帰ってまう。',
    '花びらが床でまう。',
    'そこからは追加料金でわりまし。',
    '会場では立たずにいすへどうぞ。',
    '昨夜は少し歩きまし',
    '紙に人のなかたちを描く。',
    '道路がつながった。',
    '説明がながかった。',
    '話がながった。',
    '空気が通るようににおいの少ない塗料を使った。',
    'たまには出かけようよ、近くの公園へ。',
    '中田さんに連絡した。',
    '机の上に、お知らせがございます。',
    'よければお知らせくださいね。',
    'ありがとう、ございますは不要です。',
  ])('「%s」の正用と語の境界を守る', text => {
    expect(diagnose(text)).toEqual([]);
  });

  it('時を表す仮名語は形態素の開始位置から拾う', () => {
    const letter = tokenizeExample([
      ['てがき', '名詞'], ['の', '助詞'], ['お', '接頭詞'], ['見舞い', '名詞'],
    ]);
    expect(diagnose('てがきのお見舞い', letter)).toEqual([]);

    const date = tokenizeExample([
      ['きの', '名詞'], ['お', '接頭詞'], ['着い', '動詞', '着く', '連用タ接続'], ['た', '助動詞'],
    ]);
    expect(diagnose('きのお着いた', date)).toMatchObject([{
      range: { start: { line: 0, character: 0 }, end: { line: 0, character: 3 } },
      suggestions: ['きのう'],
    }]);
  });

  it('前後の形態素が表す動作と継続時間に合わせて助詞を提案する', () => {
    const tokens = tokenizeExample([
      ['煮汁', '名詞'], ['が', '助詞'], ['なじむ', '動詞'], ['で', '助詞'],
      ['とろ火', '名詞'], ['で', '助詞'], ['温める', '動詞'],
    ]);
    expect(diagnose('煮汁がなじむでとろ火で温める', tokens)).toMatchObject([{
      range: { start: { line: 0, character: 6 }, end: { line: 0, character: 7 } },
      severity: DiagnosticSeverity.Information,
      suggestions: ['まで'],
    }]);
    expect(diagnose('煮汁がなじむで   で温める', tokens)).toEqual([]);
  });

  it('場所と待つ動作が続く場合は、状態の終わりを待つ意味を提案する', () => {
    const waiting = tokenizeExample([
      ['雨', '名詞'], ['が', '助詞'], ['やむ', '動詞'], ['で', '助詞'], ['駅', '名詞'], ['の', '助詞'],
      ['軒下', '名詞'], ['で', '助詞'], ['しばらく', '副詞'], ['待つ', '動詞'],
    ]);
    expect(diagnose('雨がやむで駅の軒下でしばらく待つ', waiting)).toMatchObject([{
      range: { start: { line: 0, character: 4 }, end: { line: 0, character: 5 } },
      severity: DiagnosticSeverity.Information,
      suggestions: ['まで'],
    }]);

    const repaired = tokenizeExample([
      ['雨', '名詞'], ['が', '助詞'], ['やむ', '動詞'], ['まで', '助詞'],
      ['軒下', '名詞'], ['で', '助詞'], ['待つ', '動詞'],
    ]);
    expect(diagnose('雨がやむまで軒下で待つ', repaired)).toEqual([]);

    const separateClauses = tokenizeExample([
      ['雨', '名詞'], ['が', '助詞'], ['やむ', '動詞'], ['で', '接続詞'], ['、', '記号'],
      ['軒下', '名詞'], ['で', '助詞'], ['待つ', '動詞'],
    ]);
    expect(diagnose('雨がやむで、軒下で待つ', separateClauses)).toEqual([]);
  });

  it('助詞の候補を出すときは動詞の原形と敬語構文を確かめる', () => {
    const destination = tokenizeExample([
      ['体育館', '名詞'], ['え', 'フィラー'], ['運ん', '動詞', '運ぶ', '連用タ接続'], ['だ', '助動詞'],
    ]);
    expect(diagnose('体育館え運んだ', destination)).toMatchObject([{
      range: { start: { line: 0, character: 3 }, end: { line: 0, character: 4 } },
      suggestions: ['へ'],
    }]);

    const honorific = tokenizeExample([
      ['講師', '名詞'], ['が', '助詞'], ['資料', '名詞'], ['お', '接頭詞'],
      ['書き', '動詞', '書く', '連用形'], ['し', '動詞', 'する', '連用形'], ['た', '助動詞'],
    ]);
    expect(diagnose('講師が資料お書きした', honorific)).toEqual([]);
  });

  it('同じ丁寧語尾の誤記を、動詞連用形とサ変接続名詞で使い分ける', () => {
    const verb = tokenizeExample([
      ['読み', '動詞', '読む', '連用形'], ['まし', '助動詞', 'ます', '連用形'], ['す', '名詞'],
    ]);
    const noun = tokenizeExample([
      ['説明', '名詞', '説明', '*', 'サ変接続'], ['ま', 'フィラー'], ['しす', '動詞', 'しす', '基本形'],
    ]);
    const nonActionNoun = tokenizeExample([
      ['鉄板', '名詞'], ['ま', 'フィラー'], ['しす', '動詞', 'しす', '基本形'],
    ]);
    const range = { start: { line: 0, character: 2 }, end: { line: 0, character: 5 } };
    expect(diagnose('読みましす', verb)).toMatchObject([{ range, suggestions: ['ます'] }]);
    expect(diagnose('説明ましす', noun)).toMatchObject([{ range, suggestions: ['します'] }]);
    expect(diagnose('鉄板ましす', nonActionNoun)).toEqual([]);
    expect(diagnose('  ましす', verb)).toEqual([]);
  });

  it('予定を示す文では非過去と過去の両方を提示する', () => {
    const parts = tokenizeExample([
      ['明日', '名詞'], ['運び', '動詞', '運ぶ', '連用形'], ['まし', '助動詞', 'ます', '連用形'], ['。', '記号'],
    ]);
    expect(diagnose('明日運びまし。', parts)).toMatchObject([{ suggestions: ['ます', 'ました'] }]);
  });

  it.each([
    ['配り', '配る'], ['運び', '運ぶ'], ['唱え', '唱える'],
  ])('動詞「%s」の連用形に続く不完全文末に過去の助動詞を補う', (surface, base) => {
    const original = tokenizeExample([
      [surface, '動詞', base, '連用形'], ['まし', '助動詞', 'ます', '連用形'], ['。', '記号'],
    ]);
    expect(diagnose(`${surface}まし。`, original)).toMatchObject([{
      range: { start: { line: 0, character: surface.length }, end: { line: 0, character: surface.length + 2 } },
      suggestions: ['ました'],
    }]);

    const repaired = tokenizeExample([
      [surface, '動詞', base, '連用形'], ['まし', '助動詞', 'ます', '連用形'], ['た', '助動詞'], ['。', '記号'],
    ]);
    expect(diagnose(`${surface}ました。`, repaired)).toEqual([]);
    expect(diagnose(`${surface}まし`, original.slice(0, -1))).toEqual([]);
  });

  it('否定の前が命令形や別の動詞と解析されても、元の語の範囲を守る', () => {
    const potential = tokenizeExample([
      ['読め', '動詞', '読む', '命令ｅ', '自立', '五段・マ行'], ['なか', '名詞'], ['た', '助動詞'],
    ]);
    expect(diagnose('読めなかた', potential)).toMatchObject([{
      range: { start: { line: 0, character: 2 }, end: { line: 0, character: 5 } }, suggestions: ['なかった'],
    }]);

    const existence = tokenizeExample([
      ['誰', '名詞'], ['も', '助詞'], ['いな', '動詞', 'いぬ', '未然形'], ['がっ', '動詞', 'がる'], ['た', '助動詞'],
    ]);
    expect(diagnose('誰もいながった', existence)).toMatchObject([{
      range: { start: { line: 0, character: 2 }, end: { line: 0, character: 7 } }, suggestions: ['いなかった'],
    }]);

    const noun = tokenizeExample([['人', '名詞'], ['の', '助詞'], ['なか', '名詞'], ['たち', '名詞']]);
    expect(diagnose('人のなかたち', noun)).toEqual([]);
  });

  it('否定の助動詞に続く「ように」の余分な仮名を除く', () => {
    const original = tokenizeExample([
      ['忘れ', '動詞', '忘れる', '未然形'], ['ない', '助動詞', 'ない', '基本形'], ['よう', '名詞'], ['よに', '副詞'],
    ]);
    expect(diagnose('忘れないようよに', original)).toMatchObject([{
      range: { start: { line: 0, character: 4 }, end: { line: 0, character: 8 } }, suggestions: ['ように'],
    }]);
    expect(diagnose('忘れ  ようよに', original)).toEqual([]);
  });

  it('旧来の踊り字、長音符、文脈による助詞は参考情報にする', () => {
    const diagnostics = diagnose('こゝから先にゆーびんを運んだ。会場え向かった。');
    expect(diagnostics).toHaveLength(3);
    expect(diagnostics.every(diagnostic => diagnostic.severity === DiagnosticSeverity.Information)).toBe(true);
  });

  it('括弧設定・マスク境界・CRLF後のUTF-16オフセットを保つ', () => {
    const text = '「貯水涼が減った」設  栄の準備。受付え   お持ちください。\r\n😀推鮮状を書いた。';
    expect(diagnose(text, [], false)).toMatchObject([{
      range: { start: { line: 1, character: 2 }, end: { line: 1, character: 4 } },
      suggestions: ['推薦'],
    }]);
    expect(diagnose(text, [], true)).toHaveLength(2);
  });
});
