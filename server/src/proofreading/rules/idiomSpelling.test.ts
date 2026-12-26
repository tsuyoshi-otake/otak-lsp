import * as fc from 'fast-check';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkIdiomDocumentEvidence } from './idiomDocumentEvidence';
import { IDIOM_HEADWORDS } from './idiomHeadwords';
import { createIdiomSpellingChecker } from './idiomSpelling';
import { checkIdiomUsage } from './idiomUsage';

function context(text: string, checkInBrackets = true) {
  const bracketDetector = new BracketRangeDetector();
  const starts = computeLineStarts(text);
  return {
    text, checkInBrackets, bracketDetector, bracketRanges: bracketDetector.detect(text),
    offsetToPosition: (offset: number) => offsetToLineAndCharacter(starts, offset),
  };
}

function corrected(text: string) {
  const found = checkIdiomUsage(context(text));
  expect(found).toHaveLength(1);
  const [{ range, suggestions }] = found;
  return text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character);
}

describe('正用形を索引にした慣用句の照合', () => {
  it.each([
    ['仲間の肩に持ってくれた。', '仲間の肩を持ってくれた。'],
    ['一方的に肩に持つのはよそう。', '一方的に肩を持つのはよそう。'],
    ['予想外の雨が増水に拍子をかけた。', '予想外の雨が増水に拍車をかけた。'],
    ['停電が混乱に拍子をかける。', '停電が混乱に拍車をかける。'],
    ['念のため全員に釘を差した。', '念のため全員に釘を刺した。'],
    ['やっと帳腰を合わせた。', 'やっと帳尻を合わせた。'],
    ['🪁一瞬目に疑いました。', '🪁一瞬目を疑いました。'],
    ['時には耳に疑う発言もある。', '時には耳を疑う発言もある。'],
    ['審査員の一言は的に射ていた。', '審査員の一言は的を射ていた。'],
    ['全員が頭に捻った。', '全員が頭を捻った。'],
    ['その回答ではお茶に濁せない。', 'その回答ではお茶を濁せない。'],
    ['いきなり足にすくわれてしまった。', 'いきなり足をすくわれてしまった。'],
    ['急な坂で肝に冷やしました。', '急な坂で肝を冷やしました。'],
    ['最後まで歯に食い縛って泳いだ。', '最後まで歯を食い縛って泳いだ。'],
    ['ここまで言われると開いた口をふさがらない。', 'ここまで言われると開いた口がふさがらない。'],
    ['お礼もないので気を障った。', 'お礼もないので気に障った。'],
    ['過去の失敗は水で流そう。', '過去の失敗は水に流そう。'],
    ['約束を胸を手を当てて思い出す。', '約束を胸に手を当てて思い出す。'],
    ['観戦中は手が汗を握ります。', '観戦中は手に汗を握ります。'],
    ['お知らせを首が長くして待ちました。', 'お知らせを首を長くして待ちました。'],
    ['弟は目を入れても痛くない。', '弟は目に入れても痛くない。'],
    ['実現の見込みがなければ絵を描いた餅だ。', '実現の見込みがなければ絵に描いた餅だ。'],
    ['これは棚まで牡丹餅だ。', 'これは棚から牡丹餅だ。'],
    ['喉まで手が出るほどほしい。', '喉から手が出るほどほしい。'],
    ['試作と改良の思考錯誤が続いた。', '試作と改良の試行錯誤が続いた。'],
    ['前代未文の記録だ。', '前代未聞の記録だ。'],
    ['あえて短刀直入に聞く。', 'あえて単刀直入に聞く。'],
    ['白刃の矢が立ったのは彼だ。', '白羽の矢が立ったのは彼だ。'],
    ['今も業界には顔が効きます。', '今も業界には顔が利きます。'],
    ['決勝では固鍔をのんで見ていた。', '決勝では固唾をのんで見ていた。'],
    ['全員の足波を揃えた。', '全員の足並みを揃えた。'],
    ['初めて足波がそろう。', '初めて足並みがそろう。'],
    ['手が飽きましたら呼んでください。', '手が空きましたら呼んでください。'],
    ['新しい提案に疑問を鋏む。', '新しい提案に疑問を挟む。'],
    ['明日からの旅行の目干しをつけます。', '明日からの旅行の目星をつけます。'],
    ['間発を入れず次の質問に移った。', '間髪を入れず次の質問に移った。'],
    ['転職の踏ん斬りをつけた。', '転職の踏ん切りをつけた。'],
    ['肝心な場面で尻籠みしてしまった。', '肝心な場面で尻込みしてしまった。'],
    ['守備よく約束を取り付けた。', '首尾よく約束を取り付けた。'],
    ['昔の台詞はうる覚えだ。', '昔の台詞はうろ覚えだ。'],
    ['手をこまめいて待っていても何も変わらない。', '手をこまねいて待っていても何も変わらない。'],
    ['その発言は腹に据わえかねます。', 'その発言は腹に据えかねます。'],
  ])('慣用句の格と表記を活用込みで照合する「%s」', async (bad, good) => {
    const analyzer = new MeCabAnalyzer();
    const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
    const repairs = hits.map(({ range, suggestions }) =>
      bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character));
    expect(repairs).toEqual([good]);
    expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
  });

  it.each([
    '彼の肩に持ってきた鞄をかけた。', '左手を右の肩に持っていった。', '念のため釘を差し込んだ。',
    '演奏が混乱し、指揮者が拍子をかけた。',
    '📚「不思議な現象に目に疑った。」', '火傷した手を水で流す。', '過去に使った洗剤を水で流す。',
    '弓道場で矢を的に射た。', '意図的に射た矢が飛ぶ。', '人形の大きな鼻を笑った。',
    '菓子職人が食用の絵の具で絵を描いた餅だ。', '目に　疑った。', '目に\n疑った。',
    '手が汗をかいた。', '声を耳に入れた。', '首が長く見える。', '氷を入れても痛くない。',
    '野球の試合では守備よく失点を防いだ。', 'ようやく薬が効いた。', '握っていた手が開いた。',
    '私はもううろ覚えです。', 'これは不思議な出来事だ。', 'この服は来年も着られます。',
    '彼は両目を開けた。', '目を開いて歩いた。', '母が熱いお茶を入れた。', '棚の茶を入れる。',
    '手をこまめに洗う。', '手をこまぬいている。', '起こりうる覚え違いを防ぐ。',
  ])('字義どおりの動作や除外部分を誤用にしない「%s」', async text => {
    expect(checkIdiomUsage(context(text, false), await new MeCabAnalyzer().analyze(text))).toEqual([]);
  });

  it.each([
    '利用者の七分の一を超えた。', '二つの割合の合計が一を超えない。',
    '指定地域にその一を置く。', '受託者は預かった物の保管の責を負う。',
    '委員会の一の長が指揮する。',
    '議論の末、総額の十分の一を投じた。', '政策を巡る投票で候補の一を投じた。',
    '新しい学説には疑問も残る。箱に一を投じた。', '一を投じる。',
    '先頭に立つ選手の足を見ていた。', '記念日に旗を掲げた。',
  ])('独立した数詞や一字の名詞を脱字と判定しない「%s」', async text => {
    expect(checkIdiomUsage(context(text))).toEqual([]);
    expect(checkIdiomUsage(context(text), await new MeCabAnalyzer().analyze(text))).toEqual([]);
  });

  it('数詞を含む慣用句の重複は引き続き直す', () => {
    expect(corrected('彼の技術に一目目を置いている。')).toBe('彼の技術に一目を置いている。');
  });

  it.each([
    '委員は誰もが意見を伝えやすいように心掛けてください。',
    '子どもを置き去りにしないように心掛けましょう。',
    '搬送ロボットは人を避けながら移動します。', '集会に多くの人を引き寄せた。',
    '丘に家を建てて売る。', '波が音を立てて砕けた。', '消防士がヘルメットを頭にかぶる。',
    '関係者は人目を避けて打ち合わせた。', '審査員は心に掛けていた点を伝えた。',
    '芝居の最後に武士が刀で首を斬った。', '刑事ドラマで犯人が胸を撃った。',
    '高校生が選手生命を賭けて大会に臨む。', '備蓄した燃料が底を突いた。',
    '選手が跳んだ隙に膝を撃った。', '来場者に声を懸けた。',
    '考古学者が例として二つの金字塔を挙げた。', '称号に伴う名誉を返上する。',
    '「百聞は一見に若かず」とも書く。', '「良薬は口ににがし」を書き写す。',
    '「蛇足を加える」と「蛇足を添える」を比べた。', '「能ある鷹は爪を隠した」を題名に選ぶ。',
    '討論の口火を 誰かが斬った。', '発言者は口火を\n斬った。',
  ])('実解析で語の境界、字義どおりの用法、異表記を保護する「%s」', async text => {
    expect(checkIdiomUsage(context(text), await new MeCabAnalyzer().analyze(text))).toEqual([]);
  });

  it.each([
    ['若者が議論の口火を果敢に斬りました。', '若者が議論の口火を果敢に切りました。'],
    ['転職の相談で口火を力強く斬った。', '転職の相談で口火を力強く切った。'],
    ['細胞の観察に心血をひたむきにすすいでいる。', '細胞の観察に心血をひたむきに注いでいる。'],
    ['振興策で移住に拍車を大幅に賭けた。', '振興策で移住に拍車を大幅に掛けた。'],
    ['若手記者が健筆を震るえば読者も増える。', '若手記者が健筆を振るえば読者も増える。'],
    ['公開前にうっかり気を許るしかねない。', '公開前にうっかり気を許しかねない。'],
    ['監督は対戦相手に木を遣いすぎた。', '監督は対戦相手に気を遣いすぎた。'],
    ['調査団は一同胸を撫で降ろした。', '調査団は一同胸を撫で下ろした。'],
    ['絵師は長年一新不乱に描き続けた。', '絵師は長年一心不乱に描き続けた。'],
    ['「聞くは一時の恥聞かぬは一生の鎖」と読んだ。', '「聞くは一時の恥聞かぬは一生の恥」と読んだ。'],
    ['「良薬は口に酸し」と板書した。', '「良薬は口に苦し」と板書した。'],
    ['「猿も木へ落ちる」の意味を説明した。', '「猿も木から落ちる」の意味を説明した。'],
    ['古書には「能ある鷹は爪を隠さず」とある。', '古書には「能ある鷹は爪を隠す」とある。'],
  ])('実解析で修飾語・活用・引用範囲を保った候補を一つ返す「%s」', async (bad, good) => {
    const analyzer = new MeCabAnalyzer();
    const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
    expect(hits).toHaveLength(1);
    const [{ range, suggestions }] = hits;
    expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
    expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    if (bad.includes('「')) expect(checkIdiomUsage(context(bad, false), await analyzer.analyze(bad))).toEqual([]);
  });

  it('未知の名詞と既知の述語の組み合わせにも同じ活用の照合を適用する', async () => {
    const check = createIdiomSpellingChecker(['凍結線を切る']);
    const text = '実験で凍結線を素早く斬れば止まる。';
    expect(check(context(text), [], await new MeCabAnalyzer().analyze(text))).toMatchObject([
      { suggestions: ['凍結線を素早く切'] },
    ]);
  });

  it('同じ文に論じる対象がある場合は「一石」の脱字を復元する', () => {
    expect(corrected('今回の報告は地域の論争に一を投じた。')).toBe('今回の報告は地域の論争に一石を投じた。');
    expect(corrected('従来の学説に新発見が一を投じる。')).toBe('従来の学説に新発見が一石を投じる。');
  });

  it.each([
    ['新人は実務で経験をしっかり踏みました。', '新人は実務で経験をしっかり積みました。'],
    ['舞台で場数を磨いた。', '舞台で場数を踏んだ。'],
    ['昨年の決勝でも敗北を返した。', '昨年の決勝でも敗北を喫した。'],
    ['ようやく長い争いに終止符を閉じた。', 'ようやく長い争いに終止符を打った。'],
    ['チームで指揮を果たした。', 'チームで指揮を執った。'],
    ['開幕を前に期待を思わず弾ませた。', '開幕を前に期待を思わず膨らませた。'],
    ['暗闇で目を澄ました。', '暗闇で目を凝らした。'],
    ['かすかな物音に耳を凝らしていた。', 'かすかな物音に耳を澄ましていた。'],
    ['議会の発言が波紋を醸した。', '議会の発言が波紋を呼んだ。'],
    ['選手は金字塔を収めました。', '選手は金字塔を打ち立てました。'],
    ['新人は実務で経験を踏めば自信がつく。', '新人は実務で経験を積めば自信がつく。'],
    ['新人は実務で経験を踏まないまま転職した。', '新人は実務で経験を積まないまま転職した。'],
  ])('同じ場面の成句が混ざっても述語の活用と修飾を保つ「%s」', (bad, good) => {
    expect(corrected(bad)).toBe(good);
    expect(checkIdiomUsage(context(good))).toEqual([]);
  });
  it.each([
    'その言葉を聞いて息を巻いた。', '夢を抱く若手が海外で経験を重ねる。',
    '旧友と再会を果たし、旧交を温めた。', 'チームで重責を背負う立場だ。',
    '記者の質問に耳を傾けた。', '会社が不正の発覚で信用を失う。',
    '久しぶりに家族で旅行に出て絆を強めた。', '昨年の決勝で勝利を手にした。',
    '怪我から復帰した選手が連覇を成し遂げた。', '新人の歓迎会だ。経験を踏んだ。',
    '現場で経験を  踏みました。', '暗闇で犬が耳をそばだてる。',
  ])('自然な別表現や場面の境界を守る「%s」', text => {
    expect(checkIdiomUsage(context(text))).toEqual([]);
  });
  it.each([
    ['初めての旅行を楽しみに胸を大いに走らせた。', '初めての旅行を楽しみに胸を大いに躍らせた。'],
    ['その知らせに眉を丸くしました。', 'その知らせに目を丸くしました。'],
    ['その声を聞いて思わず顎を疑った。', 'その声を聞いて思わず耳を疑った。'],
    ['先輩の説明に納得して膝を撃った。', '先輩の説明に納得して膝を打った。'],
    ['その発言は火に酒を注ぐ結果となる。', 'その発言は火に油を注ぐ結果となる。'],
    ['当時の常識に一粒を投じた論文だ。', '当時の常識に一石を投じた論文だ。'],
    ['他の追随を許さぬ金字碑を打ち立てました。', '他の追随を許さぬ金字塔を打ち立てました。'],
    ['業界の巨人と肘を並べる実力だ。', '業界の巨人と肩を並べる実力だ。'],
    ['恩師が太鼓証を押した。', '恩師が太鼓判を押した。'],
    ['失敗の知らせを受けて棟を痛めていた。', '失敗の知らせを受けて胸を痛めていた。'],
    ['「風が吹けば陶器屋が儲かる」と祖父は言った。', '「風が吹けば桶屋が儲かる」と祖父は言った。'],
    ['「触らぬ龍に祟りなし」という語を聞いた。', '「触らぬ神に祟りなし」という語を聞いた。'],
  ])('意味と格が揃った場合に語の組み合わせを直す「%s」', (bad, good) => {
    expect(corrected(bad)).toBe(good);
    expect(checkIdiomUsage(context(good))).toEqual([]);
  });

  it.each([
    '動物のイラストでは、びっくりした耳を丸くした。',
    '初めての模型の組み立てで、肘を並べた。',
    'この試合では先に手を打った。',
    '試合中に肩を痛めた。',
    '納得すると膝をたたいた。',
    '伝統工芸の工房で型を並べた。',
    '温度管理の実験では肝を濡らした。',
    '自分の実力を疑った。',
    '風が吹けば陶器屋が儲かる理由を調べた。',
    'まさに渡りに船にほかならない。',
    '書家は「弘法にも筆の誤り」ということわざを引いた。',
    '「弘法も筆の誤り」ということわざだ。',
    '旅を楽しみにした。胸を走らせた。',
    '怒りが収まった。火に酒を注いだ。',
    '冬に葉を伸ばした植物の観察を続けた。',
    '驚きの声が上がった。眉を丸くした。',
  ])('字義・類似の正用・他の文から意味を推定しない「%s」', text => {
    expect(checkIdiomUsage(context(text))).toEqual([]);
  });

  it('離れた意味の手掛かりも同じ文の中だけで参照する', () => {
    const middle = '全国を毎月のように飛び回りながら、時には部門を越えて支社の人と話し合い、週末は自主的な集まりにも顔を出すことで、';
    expect(corrected('新人は' + middle + '経験を踏んだ。')).toBe('新人は' + middle + '経験を積んだ。');
    expect(checkIdiomUsage(context('新人は' + middle + '変わった。経験を踏んだ。'))).toEqual([]);
  });

  it('登録されていない目的語と動詞の組み合わせも、格と語境界から二度打ちを検出する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const [bad, good] of [
      ['望遠鏡を支支える。', '望遠鏡を支える。'],
      ['🧭重い錨を揚揚げた。', '🧭重い錨を揚げた。'],
      ['古い城の門を閉閉じた。', '古い城の門を閉じた。'],
      ['この区画の灯りを消消しました。', 'この区画の灯りを消しました。']
    ]) {
      const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
      expect(hits).toHaveLength(1);
      const [{ range, suggestions }] = hits;
      expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
      expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    }
    for (const text of ['「望遠鏡を支支える」', '鏡を支 支える。', '研究会会長を招く。', '楽器を生き生きと演奏する。']) {
      expect(checkIdiomUsage(context(text, false), await analyzer.analyze(text))).toEqual([]);
    }
  });

  it('未知の組み合わせでも、格・助詞の前後の断片・動詞の原形から一箇所だけ復元する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const [bad, good] of [
      ['古木を静かに揺揺らす。', '古木を静かに揺らす。'],
      ['稲を刈りり取った。', '稲を刈り取った。'],
      ['雪を踏み締締める。', '雪を踏み締める。'],
      ['木の芽芽が膨らむ。', '木の芽が膨らむ。'],
      ['鎖を引き絞た。', '鎖を引き絞った。'],
      ['氷柱を傾たけ。', '氷柱を傾けた。'],
      ['番傘開をいた。', '番傘を開いた。'],
      ['風鈴をら鳴す。', '風鈴を鳴らす。'],
      ['風船を膨ませた。', '風船を膨らませた。'],
      ['胡桃噛をんだ。', '胡桃を噛んだ。'],
      ['質問は確信をさりげなく突いた。', '質問は核心をさりげなく突いた。'],
      ['この調査は継承を厳しく鳴らす。', 'この調査は警鐘を厳しく鳴らす。'],
      ['この調査は継承をすぐに鳴らす。', 'この調査は警鐘をすぐに鳴らす。'],
      ['質問で確信が鋭く突かれた。', '質問で核心が鋭く突かれた。'],
      ['計画の遅れに新たな博者がかけられた。', '計画の遅れに新たな拍車がかけられた。'],
    ]) {
      const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
      expect(hits.map(({ range, suggestions }) => bad.slice(0, range.start.character) + suggestions?.[0]
        + bad.slice(range.end.character))).toEqual([good]);
      expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    }
  });

  it('許容表記や別の動詞、複合名詞と除外範囲を保ち、離れた語をつながない', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const text of [
      '選手が声を荒げる。', '護衛が後方にいた。', '旅人が集った。', '山を見下した。',
      '研究会会長を招く。', '会社社長を迎えた。', '木々が色づく。', '川を渡った。',
      '調査から確信が得られた。', '伝統の継承が認められた。', '会場に一席が設けられた。',
      '「雪を踏み締締める。」', '紐結を  んだ。', '風船を膨\nませた。', '雪を踏み み締めた。',
    ]) expect(checkIdiomUsage(context(text, false), await analyzer.analyze(text))).toEqual([]);
    const text = '「番傘開をいた。」\r\n🌿鎖を引き絞た。';
    expect(checkIdiomUsage(context(text, false), await analyzer.analyze(text))).toMatchObject([{
      range: { start: { line: 1, character: 4 }, end: { line: 1, character: 7 } }, suggestions: ['引き絞っ'],
    }]);
  });

  it('同じ名詞・格の二例から、原稿内だけで複合動詞の別の活用を照合する', async () => {
    const analyzer = new MeCabAnalyzer();
    const diagnose = async (text: string) => checkIdiomDocumentEvidence(context(text, false), await analyzer.analyze(text));
    const first = '銀の紋章を散りばめる。';
    const second = '銀の紋章を静かに散りばめた。';
    const rare = '銀の紋章をり散ばめた。';
    expect(await diagnose(first + second + '\r\n🌟' + rare)).toMatchObject([{
      range: { start: { line: 1, character: 7 }, end: { line: 1, character: 12 } }, suggestions: ['散りばめた'],
    }]);
    expect(await diagnose(first + second + rare + rare)).toEqual([]);
    expect(await diagnose(first + second + '金の紋章をり散ばめた。')).toEqual([]);
    expect(await diagnose(first + second + '「' + rare + '」')).toEqual([]);
    expect(await diagnose(first + '「' + second + '」' + rare)).toEqual([]);
    expect(await diagnose(first + rare)).toEqual([]);
    expect(await diagnose('清流を見下ろした。清流を見下ろす。清流を見下した。')).toEqual([]);
    expect(await diagnose(rare)).toEqual([]);
  });

  it.each([
    ['先週の講演は目から鱗が落ちちました。', '先週の講演は目から鱗が落ちました。'],
    ['余計なことに首を突っ込込んでしまった。', '余計なことに首を突っ込んでしまった。'],
    ['同僚の手の内を明明かさない。', '同僚の手の内を明かさない。'],
    ['契約に先立って気をき引締めてほしい。', '契約に先立って気を引き締めてほしい。'],
    ['このままでは二足のを踏みそうだ。', 'このままでは二の足を踏みそうだ。'],
    ['迎えを待つ子の肩に力が入り、肩のを力抜いた。', '迎えを待つ子の肩に力が入り、肩の力を抜いた。'],
    ['彼が顔に泥塗をった。', '彼が顔に泥を塗った。'],
    ['音楽に耳を傾傾ければ落ち着く。', '音楽に耳を傾ければ落ち着く。'],
    ['ここで白羽のが立つのは誰だろう。', 'ここで白羽の矢が立つのは誰だろう。'],
    ['立つ鳥跡を濁さすという言葉を覚えた。', '立つ鳥跡を濁さずという言葉を覚えた。'],
    ['高い目標を掲げて切磋磨に励む。', '高い目標を掲げて切磋琢磨に励む。'],
    ['まさに温知故新である。', 'まさに温故知新である。'],
    ['地元の催しに顔を久しぶりに足しました。', '地元の催しに顔を久しぶりに出しました。'],
    ['支援センターに足を何度も学んでくれた。', '支援センターに足を何度も運んでくれた。'],
    ['厳しい条件に二の足を積まなかった。', '厳しい条件に二の足を踏まなかった。'],
    ['裏方として身を粒にして働いていた。', '裏方として身を粉にして働いていた。'],
    ['移民の詩が再び脚効を浴びるようになった。', '移民の詩が再び脚光を浴びるようになった。'],
    ['近況の話に見事な鼻を咲かしました。', '近況の話に見事な花を咲かしました。'],
    ['子どもたちは手に水を握りながら応援した。', '子どもたちは手に汗を握りながら応援した。'],
    ['その案に真摯に耳を片向けた。', 'その案に真摯に耳を傾けた。'],
    ['国際交流大使の候補として姉に白羽の矢が当たつと聞いた。', '国際交流大使の候補として姉に白羽の矢が立つと聞いた。'],
  ])('「%s」の変更後に同じ指摘を繰り返さない', (bad, good) => {
    expect(corrected(bad)).toBe(good);
    expect(checkIdiomUsage(context(good))).toEqual([]);
  });

  it('既存の定型表現や似た別表現を誤記としない', () => {
    const text = IDIOM_HEADWORDS.map(phrase => '「' + phrase + '」。').join('\n');
    expect(checkIdiomUsage(context(text))).toEqual([]);
  });

  it.each([
    '運よく欲しかった本が手に入る。',
    '観客の一人が腹を立てて帰った。',
    '子どもがかかとを返した。',
    '姉は手に汗握る試合を見ていた。',
    '軍隊の一員が隊列を乱して自軍を抜いた。',
    '解剖学の講義で、私たちは動物の足を学んだ。',
    '人物のイラストにもう一人の顔を足した。',
    '新しい模型では第二の足を組むことができる。',
    '手に水を握って洗い場まで運んだ。',
    '家族のために身を犠牲にして働いた。',
    '彼は小さな円を切る。',
    '国立公園の案内図に載った。',
    '隣の誰かが釘を指した。',
    '立っている人の頭を数えてくれた。',
    '遠い日の友を思う心を歌った。',
    '心を抱いて生まれてきた。',
    '軽く腹を締めて立つ。',
    '自然に肩を戻した。',
    '白羽の矢が   当たつという断片を記録した。',
    '古い石橋をたたいて\n歩いた。',
    '顔に   泥塗をった。',
    '斜めの線が目を凝らすと浮かび上がる。',
  ])('「%s」の字義用法や境界を保つ', text => {
    expect(checkIdiomUsage(context(text))).toEqual([]);
  });

  it('辞書で語を補う位置が一意に決まらなければ訂正を控える', () => {
    const check = createIdiomSpellingChecker(['青紫蘭の便り', '青黄蘭の便り']);
    expect(check(context('青蘭の便りが届いた。'), [])).toEqual([]);
  });

  it('語幹だけの競合を活用語尾で絞る。接続まで同じときは選ばない', () => {
    const check = createIdiomSpellingChecker(['青鳥が鳴く', '青鈴が鳴る']);
    expect(check(context('青が鳴いた。'), [])).toMatchObject([{ suggestions: ['青鳥が鳴'] }]);
    expect(check(context('青が鳴った。'), [])).toMatchObject([{ suggestions: ['青鈴が鳴'] }]);
    const tied = createIdiomSpellingChecker(['青鳥が鳴く', '青鶴が鳴く']);
    expect(tied(context('青が鳴いた。'), [])).toEqual([]);
    const passive = createIdiomSpellingChecker(['波に打たれる']);
    expect(passive(context('波に打れたた。'), [])).toMatchObject([{
      range: { start: { character: 0 }, end: { character: 5 } }, suggestions: ['波に打たれ'],
    }]);
  });

  it('未登録の組み合わせでも、辞書にある動詞の構成と活用から脱字と転置を復元する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const [bad, good] of [
      ['靴ひもを引きめた。', '靴ひもを引き締めた。'],
      ['杭を打ちんだ。', '杭を打ち込んだ。'],
      ['古い封筒を切りいた。', '古い封筒を切り開いた。'],
      ['螺子を締めけた。', '螺子を締め付けた。'],
      ['椅子をき引ます。', '椅子を引きます。'],
      ['業務方針を固た。', '業務方針を固めた。'],
      ['両耳を静かにけた。', '両耳を静かに傾けた。'],
    ]) {
      const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
      expect(hits.map(({ range, suggestions }) => bad.slice(0, range.start.character) + suggestions?.[0]
        + bad.slice(range.end.character))).toEqual([good]);
      expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    }
  });

  it('辞書に加えた語でも、名詞と格ごとに音便が一意のときだけ動詞の一字目を補う', async () => {
    const analyzer = new MeCabAnalyzer();
    const check = createIdiomSpellingChecker(['空箱を叩く', '空箱を蹴る', '木箱を持つ', '木箱を覆う', '工房に行く']);
    const run = async (text: string) => check(context(text, false), [], await analyzer.analyze(text));
    expect(await run('空箱をった。')).toMatchObject([{ suggestions: ['蹴った'] }]);
    expect(await run('空箱を静かにいた。')).toMatchObject([{ suggestions: ['叩いた'] }]);
    for (const text of [
      '木箱をった。', '空箱を持った。', '工房にいた。', '工房にいて、作業を続ける。',
      '空箱がいた。', '「空箱をった。」', '空箱を  った。', '空箱を\nった。',
      '靴ひもを引き直した。', '荷物を持ち帰った。', '使い古した螺子を締めた。', '文章を読み始めた。',
      '休憩をとり、窓を開いた。', '業務方針を固い文章で示した。', '赤い袋をじっと見た。'
    ]) expect(await run(text)).toEqual([]);
  });

  it('名詞と「する」形が同じ語幹を共有しても、名詞・動詞のどちらの接続でも復元する', () => {
    const pair = ['技術移転', '技術移転する'];
    for (const entries of [pair, [...pair].reverse()]) {
      const check = createIdiomSpellingChecker(entries);
      for (const tail of ['の契約だ。', 'を支援する。', 'しました。', 'されました。']) {
        expect(check(context('技術術移転' + tail), [])).toMatchObject([{ suggestions: ['技術移転'] }]);
        expect(check(context('技術移転' + tail), [])).toEqual([]);
      }
      expect(check(context('技術術移転局の所管だ。'), [])).toEqual([]);
    }
  });

  it('句の登録によらず、格助詞の重複・音便・崩れた名詞の読みと語順を実解析から復元する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const [bad, good] of [
      ['授業をを休んだ。', '授業を休んだ。'],
      ['果実が落ちちた。', '果実が落ちた。'],
      ['くさびを打っった。', 'くさびを打った。'],
      ['古い封筒をり開いた。', '古い封筒を切り開いた。'],
      ['パンをたべべた。', 'パンをたべた。'],
      ['歩みを早めめていた。', '歩みを早めていた。'],
      ['鎧を脱いいだ。', '鎧を脱いだ。'],
      ['旗を掲げげる。', '旗を掲げる。'],
      ['課を題片づけた。', '課題を片づけた。'],
      ['現場に機危が迫った。', '現場に危機が迫った。'],
      ['後継者に主導件を渡した。', '後継者に主導権を渡した。'],
      ['偏件を取り除いた。', '偏見を取り除いた。'],
    ]) {
      const hits = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
      expect(hits.map(({ range, suggestions }) => bad.slice(0, range.start.character) + suggestions?.[0]
        + bad.slice(range.end.character))).toEqual([good]);
      expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    }
  });

  it('副詞可能名詞・ほかの辞書語・別の活用・引用の範囲を保護する', async () => {
    const analyzer = new MeCabAnalyzer();
    for (const text of [
      '工事の音が遠くから聞こえた。', '山頂が遠くに見えた。', '海岸が遠くの方に見える。',
      '船の明かりが近くから見える。', '水ににじんだ。', '街路ががら空きだ。',
      '氷を手渡した。', '紙を手で折った。', '船に人が乗った。', '魚を見分けた。',
      '山道をきり開いた。', '公園をみ回った。', '森を歩ききった。', '封筒を  り開いた。',
      '砂に書いた文字が消えた。', '印刷の作業行程を調べた。', '「偏件を取り除いた。」',
    ]) expect(checkIdiomUsage(context(text, false), await analyzer.analyze(text))).toEqual([]);
  });

  it('助詞の接続と語の読みを実辞書で照合する', async () => {
    const analyzer = new MeCabAnalyzer();
    const cases = [
      ['質問は問題の確信を鋭く突いた。', '質問は問題の核心を鋭く突いた。'],
      ['その調査は継承を鳴らした。', 'その調査は警鐘を鳴らした。'],
      ['国際試合で近似塔を打ち立てた。', '国際試合で金字塔を打ち立てた。'],
      ['研究者は進行を結んだ。', '研究者は親交を結んだ。'],
      ['学友が異表を突いて答えた。', '学友が意表を突いて答えた。'],
      ['新しい論点に一席を投じた。', '新しい論点に一石を投じた。'],
      ['新作の発表がブームに博者を一層かけた。', '新作の発表がブームに拍車を一層かけた。'],
      ['説明がどうにも用量を得ない。', '説明がどうにも要領を得ない。'],
      ['彼女は脚光浴びました。', '彼女は脚光を浴びました。'],
      ['部下の意見にも耳傾けてください。', '部下の意見にも耳を傾けてください。'],
      ['私もここで腕磨きます。', '私もここで腕を磨きます。'],
    ];
    for (const [bad, good] of cases) {
      const findings = checkIdiomUsage(context(bad), await analyzer.analyze(bad));
      expect(findings).toHaveLength(1);
      const [{ range, suggestions }] = findings;
      expect(bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character)).toBe(good);
      expect(checkIdiomUsage(context(good), await analyzer.analyze(good))).toEqual([]);
    }
    for (const text of [
      '年頭に置いた門松を片付けた。',
      '投手の足運びを観察した。',
      '観客は手に汗握りました。',
      '彼女は「腕磨いてね」と励ましてくれた。',
      'その薬の用量を得ないまま出発した。',
      '予報を聞いて家族で足を運びます。',
      '声をかけて式の席を用意した。',
      '確信を   突いた。',
      '新任の先生は他人の勧告に耳を傾けました。',
    ]) expect(checkIdiomUsage(context(text), await analyzer.analyze(text))).toEqual([]);
  });

  it('後から加えた正用形でも挿入された重複を除き、活用や原文の位置を守る', () => {
    const check = createIdiomSpellingChecker(['夜空に星を散らす']);
    fc.assert(fc.property(
      fc.integer({ min: 1, max: 5 }),
      fc.constantFrom('す', 'した', 'しています', 'せば', 'さずに', 'そう'),
      (index, suffix) => {
        const stem = '夜空に星を散ら';
        const actual = stem.slice(0, index) + stem.slice(index, index + 1) + stem.slice(index);
        const text = '🌌彼は' + actual + suffix + '。';
        const found = check(context(text), []);
        expect(found).toHaveLength(1);
        const [{ range, suggestions }] = found;
        expect(text.slice(0, range.start.character) + suggestions?.[0] + text.slice(range.end.character))
          .toBe('🌌彼は' + stem + suffix + '。');
      },
    ), { numRuns: 30 });
  });

  it('実辞書の分割に依存せず括弧の設定と改行後のUTF-16位置を守る', async () => {
    const text = '「青筋を立立てる」と記した。\r\n😅彼は気を引き締締めていた。';
    const tokens = await new MeCabAnalyzer().analyze(text);
    expect(checkIdiomUsage(context(text), tokens)).toHaveLength(2);
    const found = checkIdiomUsage(context(text, false), tokens);
    expect(found).toHaveLength(1);
    expect(found[0].range.start).toEqual({ line: 1, character: 4 });
    expect(found[0].suggestions).toEqual(['気を引き締め']);
  });
});
