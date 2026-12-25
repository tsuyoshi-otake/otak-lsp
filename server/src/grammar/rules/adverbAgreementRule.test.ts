import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { DiagnosticSeverity } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { SentenceParser } from '../sentenceParser';
import { AdverbAgreementRule } from './adverbAgreementRule';

describe('AdverbAgreementRule', () => {
  const analyzer = new MeCabAnalyzer();
  const rule = new AdverbAgreementRule();

  async function check(documentText: string, proofreadingCheckInBrackets = true) {
    const tokens = await analyzer.analyze(documentText);
    return rule.check(tokens, {
      documentText,
      sentences: SentenceParser.parseSentences(documentText, tokens),
      config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets }
    });
  }

  it.each([
    ['倉に二箱しか', '残る', '残らない', '。'],
    ['昼は果物しか', '食べた', '食べなかった', '。'],
    ['一枚しか買え', 'ます', 'ません', '。'],
    ['この食堂では、めったに揚げ物を出し', 'ます', 'ません', '。'],
    ['以前は滅多に商品を買い', 'ました', 'ませんでした', '。'],
    ['めったに会い', 'ました', 'ませんでした', '。'],
    ['めったに揚げ物を', '出す', '出さない', '。'],
    ['めったに東京へ', '来た', '来なかった', '。'],
    ['公演中は決して携帯電話を操作', 'してください', 'しないでください', '。'],
    ['決して手紙を', '読んでください', '読まないでください', '。'],
    ['決してこの箱を', '開けてください', '開けないでください', 'ね。'],
    ['決して東京へ', '来て下さい', '来ないで下さい', '。'],
    ['決してドアを', '閉める', '閉めない', 'ようにしてください。'],
    ['どうぞ、席に', 'お掛けになる', 'お掛けください', '。'],
    ['どうぞ、席に', 'おかけになる', 'おかけください', '。'],
    ['どうぞこの欄に', 'ご記入になります', 'ご記入ください', '。'],
    ['どうか落ち着いて', 'お待ちになる', 'お待ちください', '。'],
    ['よろしければ、奥へ', 'お入りになる', 'お入りください', '。'],
    ['どんなに急いでい', 'たら', 'ても', '、交差点では一時停止してください。'],
    ['どんなに急い', 'だら', 'でも', '、信号を確認してください。'],
    ['どんなに', '近かったら', '近くても', '、走らないでください。'],
    ['どんなに元気', 'だったら', 'でも', '、無理は禁物です。'],
    ['どんなに急が', 'なかったら', 'なくても', '、予習を続けます。']
  ])('「%s%s」の候補を診断範囲へ置換できる', async (prefix, expression, suggestion, suffix) => {
    const text = prefix + expression + suffix;
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    const { code, range, suggestions } = diagnostics[0];
    expect(code).toBe('adverb-agreement');
    expect(text.slice(range.start.character, range.end.character)).toBe(expression);
    expect(suggestions).toEqual([suggestion]);
    expect(text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character))
      .toBe(prefix + suggestion + suffix);
    expect(await check(prefix + suggestion + suffix)).toEqual([]);
  });

  it.each([
    ['今年は雨が少なく、畑の土はなかなか', '湿った', '湿らなかった', '。'],
    ['資料室の時計は古いが、時刻は少しもずれて', 'いる', 'いない', '。'],
    ['校庭に積もった雪は、日が暮れても一向に', '解けた', '解けなかった', '。'],
    ['平日の朝、この駅ではほとんど乗客を見かけ', 'ます', 'ません', '。'],
    ['昨日の揺れは弱く、寝ていた子どもはまったく', '気づいた', '気づかなかった', '。'],
    ['帰りの切符をなくしたが、駅から宿までの道は少しも覚えて', 'いる', 'いない', '。'],
    ['姉は日ごろ水ばかり飲み、炭酸飲料はめったに口に', 'する', 'しない', '。'],
    ['慣れない道でも、標識を最後まで読めばよほどのことがない限り', '迷う', '迷わない', '。'],
    ['視界が悪いため、向こう岸の灯台はろくに', '見えた', '見えなかった', '。'],
    ['私にはこの説明の意味がさっぱり', '分かった', '分からなかった', '。'],
    ['机の上をいくら探し', 'たので', 'ても', '、なくした鍵は見つからなかった。'],
    ['たとえ今夜は', '冷え込むが', '冷え込んでも', '、温室の温度は一定に保てる。'],
    ['いくらよく晴れ', 'たので', 'ていても', '、夜間の山道は懐中電灯が必要だ。'],
    ['道路がどんなに渋滞し', 'たため', 'ていても', '、緊急車両の通路は空けてください。'],
    ['もう日も暮れたし、おそらく今日の作業は中止に', 'しましょう', 'なるでしょう', '。'],
    ['この深い霧では、到底、向かいの岬まで', '見渡せる', '見渡せない', '。'],
    ['一度引き受けた以上、必ず最後まで責任を持ち', 'ません', 'ます', '。'],
    ['万一、火災が発生し', 'たので', 'たら', '、すぐに建物の外へ避難してください。'],
    ['予備の電池はまだ倉庫にあるはずだが、どこに置いたかまるで', '思い出せる', '思い出せない', '。'],
    ['防水加工を施した表面は雨に当たっても一向に', '湿った', '湿らなかった', '。'],
    ['万が一運搬中に故障し', 'たため', 'たら', '、窓口まで御連絡ください。']
  ])('肯否や節のつなぎ方を確認する「%s%s」には活用に合う候補を出す', async (prefix, expression, suggestion, suffix) => {
    const text = prefix + expression + suffix;
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    const [{ code, range, suggestions }] = diagnostics;
    expect(code).toBe('adverb-agreement');
    expect(text.slice(range.start.character, range.end.character)).toBe(expression);
    expect(suggestions).toEqual([suggestion]);
    const corrected = text.slice(0, range.start.character) + suggestions![0] + text.slice(range.end.character);
    expect(corrected).toBe(prefix + suggestion + suffix);
    expect(await check(corrected)).toEqual([]);
  });

  it('「決して」の丁寧形は元の動詞を保つ案内を返す', async () => {
    const text = '家族の傘でも、私は決して黙って持ち出します。';
    expect(await check(text)).toEqual([expect.objectContaining({
      code: 'adverb-agreement', suggestions: ['文末の「ます」を「ません」に変更する']
    })]);
    expect(await check(text.replace('持ち出します', '持ち出しません'))).toEqual([]);
  });

  it('肯定・否定の両方が成立し得る副詞は情報として確認を促す', async () => {
    expect(await check('道具は少なく、穴はなかなか開いた。')).toEqual([
      expect.objectContaining({ severity: DiagnosticSeverity.Information, suggestions: ['開かなかった'] })
    ]);
  });

  it.each([
    'この食堂では、めったに揚げ物を出しません。',
    'めったに見ない品を買いました。',
    'めったに訪れないはずですが、今日は行きます。',
    '「めったに」という語を使います。',
    '公演中は決して携帯電話を操作しないでください。',
    '決してドアを閉めないようにしてください。',
    '決してボタンを押さずに待ってください。',
    '決して段差から足を滑らせることのないようにしてください。',
    '「決して」という語を使ってください。',
    '「公演中は決して携帯電話を操作してください」と印刷されていました。',
    '決して入らない。「用紙はこちらに置いてください。」',
    '決して忘れないよう、カレンダーに書いてください。',
    'どうぞ、席にお掛けください。',
    'どうぞ、お掛けになってください。',
    'どうぞ、ご遠慮なくお入りください。',
    '先生は席にお掛けになります。',
    'どうぞ、先生は席にお掛けになります。',
    'どうぞお好きな席にお掛けになりますか。',
    'どうぞ、受付にお見えになる。',
    'どうぞお入りになりません。',
    'どうか早くお戻りになりますように。',
    '「どうぞ」と言って先生は席にお掛けになる。',
    'どんなに急いでいても、交差点では一時停止してください。',
    'どんなに急いでも時間がなかったら、次回に回してください。',
    'どんなに長く待ったら、通れるのでしょうか。',
    'いくら払ったら、入場できますか。',
    'どんなに急いで\nいたら、一時停止してください。'
  ])('呼応の誤りと判断できない「%s」は指摘しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it.each([
    'この映画はなかなかよくできている。',
    'あの人をほとんど毎朝見かけます。',
    'その説明にはまったく同感です。',
    'さっぱりした部屋で休みました。',
    '帰り道がまるで銀色の川のように見えた。',
    'よほどのことがない限り明日も開催します。',
    '飲酒後は必ず運転しません。',
    'いくら支払ったのでしょうか。',
    'いくらかかるか、見積書で確認してください。',
    '万一、火災が発生したときは外に避難してください。',
    '（一向に解けた。）'
  ])('別の用法が成立する「%s」は維持する', async text => {
    expect(await check(text, false)).toEqual([]);
  });

  it('括弧内の副詞や括弧の前後をまたぐ呼応を判定しない', async () => {
    const text = '（めったに電話します。）（決して電話してください。）決して（説明）電話してください。どんなに急いで（当日の朝は）いたら、停止してください。どうぞ（こちらの）席にお掛けになる。';
    expect(await check(text, false)).toEqual([]);
  });

  it.each([
    ['地響きがするほど揺れたが、壁に固定した棚はびくとも', '動いた', '動かなかった', '。'],
    ['代替案を検討せずに、今の提案を認めるつもりは毛頭あり', 'ます', 'ません', '。'],
    ['凍傷のおそれがあるので、手袋なしでの長時間作業は断じて許可し', 'ます', 'ません', '。'],
    ['不利な判定を受けても、主将の声からは動揺がみじんも', '伝わった', '伝わらなかった', '。'],
    ['用紙の在庫がなく、配布資料を一枚たりとも印刷', 'できた', 'できなかった', '。'],
    ['崖には足場がなく、とても素手では登れ', 'ました', 'ませんでした', '。'],
    ['本人は昇進を祝われたが、その時点では人事の話を露ほども知って', 'いた', 'いなかった', '。'],
    ['長く取材してきたが、引退の真相はついぞ', '聞けた', '聞けなかった', '。'],
    ['管理だけを受託しており、株式の売買に関わるつもりはさらさらあり', 'ます', 'ません', '。'],
    ['公平を期すため、審査では提出された資料以外は一切参照し', 'ます', 'ません', '。'],
    ['仮に優勝を逃し', 'たため', 'たら', '、次の大会には招待されないのでしょうか。'],
    ['よしんば奨学金を得られ', 'なかったので', 'なくても', '、進学の意思は変わらない。'],
    ['たとえ本人の了承を得', 'たから', 'ても', '、保存書類の原本は持ち出せません。'],
    ['手配に時間がかかります。どうか申込期限までに返事を', '送る', '送ってください', '。'],
    ['前回は欠席したので、次の研修ではぜひとも講師に直接質問', 'した', 'したい', '。'],
    ['もしかすると、棚の鍵で地下室の扉が開く', 'ことにしましょう', 'かもしれません', '。'],
    ['名前を一文字ずつ確かめたので、まさか封筒の宛名を取り違える', 'はずです', 'はずがありません', '。'],
    ['締め切りの記事が見当たらないのですが、いったい受付は何時に終わり', 'ます', 'ますか', '。'],
    ['積み上げた本が大きく傾き、今にも机の端から', '落ちた', '落ちそうだ', '。'],
    ['あいにく予約席が空いており', 'ます', 'ません', 'ので、窓際にはご案内できません。'],
    ['冷蔵庫の故障で、試料は一個たりとも保存', 'できた', 'できなかった', '。'],
    ['どうか、この一覧の最後まで', '読む', '読んでください', '。'],
    ['どうか、中央の集合場所まで', '歩く', '歩いてください', '。'],
    ['今にも赤ちゃんが', '泣いた', '泣きそうだ', '。']
  ])('「%s%s」では節や語形に合う候補を返す', async (prefix, expression, suggestion, suffix) => {
    const text = prefix + expression + suffix;
    const diagnostics = await check(text);
    expect(diagnostics).toHaveLength(1);
    const { range, suggestions } = diagnostics[0];
    expect(text.slice(range.start.character, range.end.character)).toBe(expression);
    expect(suggestions).toEqual([suggestion]);
    const corrected = text.slice(0, range.start.character) + suggestions[0] + text.slice(range.end.character);
    expect(corrected).toBe(prefix + suggestion + suffix);
    expect(await check(corrected)).toEqual([]);
  });

  it.each([
    '小川の水がさらさら流れます。',
    '今年の作品はとてもよくできました。',
    '事務を含む一切を引き継ぎます。',
    'どうかご無事で。',
    'どうか退院の日まで元気でいる。',
    '採用するかどうか、この一覧を見て決める。',
    'ぜひとも案内状をお読みください。',
    'あいにく、明日は臨時休館です。',
    '次回の開催日は、いったい何日ですか。',
    'あいにく用意できる部屋は一室しかありません。',
    '参加者しか使えない備品が並んだ。',
    'それしか選べず、やむなく承諾した。',
    '今にも折れそうな枝を切り落とした。',
    'もしかすると時間が足りる。',
    'ここでは一人しか働いていない。'
  ])('「%s」で成立する用法を保つ', async text => {
    expect(await check(text)).toEqual([]);
  });
});
