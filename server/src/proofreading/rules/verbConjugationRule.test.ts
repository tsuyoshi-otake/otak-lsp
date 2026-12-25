import { DiagnosticSeverity } from '../../../../shared/src/types';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { BracketRangeDetector } from '../bracketRangeDetector';
import { checkVerbConjugation } from './verbConjugationRule';

describe('現代語の動詞活用', () => {
  const analyzer = new MeCabAnalyzer();
  const bracketDetector = new BracketRangeDetector();

  async function check(text: string, checkInBrackets = true) {
    const lineStarts = computeLineStarts(text);
    return checkVerbConjugation({
      text, bracketDetector, checkInBrackets, bracketRanges: bracketDetector.detect(text),
      offsetToPosition: offset => offsetToLineAndCharacter(lineStarts, offset),
    }, await analyzer.analyze(text));
  }

  it.each([
    ['扉が|開くそう|な気配がする。', '開きそう'],
    ['校庭を走|い|て戻った。', 'っ'],
    ['準備を手伝|た|。', 'った'],
    ['生徒を|褒めろうと|声をかけた。', '褒めようと'],
    ['🚌席を|譲りた|らしい。', '譲った'],
    ['窓が|鳴りた|らしい。', '鳴った'],
    ['氷が|解ける|ば船が出せる。', '解けれ'],
    ['船が|進む|ば岸から離れる。', '進め'],
    ['彼が|来る|ば交代できる。', '来れ'],
    ['申請|する|ば受理される。', 'すれ'],
    ['もっと声を|掛けろ|う。', '掛けよ'],
    ['実行に|移しよう|と思った。', '移そう', DiagnosticSeverity.Information],
    ['園児は列に|並び|ずに待った。', '並ば'],
    ['新芽を|植えら|ない。', '植え', DiagnosticSeverity.Information],
    ['先頭で決断|しないず|に譲った。', 'せず'],
    ['値段が|安いれば|注文する。', '安ければ'],
    ['表面が|冷たくそう|に見える。', '冷たそう'],
    ['説明が|正確ければ|伝わる。', '正確ならば'],
    ['空が|広いく|、風も弱い。', '広く'],
    ['券売機が故障して、切符が|買いえ|なかった。', '買え', DiagnosticSeverity.Information],
    ['交番で地図を描いて|もらいった|。', 'もらった'],
    ['最後に表面を|磨いたた|。', '磨いた'],
    ['今朝ようやく花が|咲きた|。', '咲いた'],
    ['空き缶を分別用の袋に|入れるた|。', '入れた'],
    ['洗濯物が全部|濡れるた|。', '濡れた'],
    ['帰宅後に|閉めらる|。', '閉める', DiagnosticSeverity.Information],
    ['来週まで|待ったない|といけない。', '待たない'],
    ['この生地はお湯で洗わ|なくて|ください。', 'ないで'],
    ['夕方まで干した洗濯物は|乾かった|。', '乾かなかった', DiagnosticSeverity.Information],
    ['旅行には車で|行かないます|。', '行きません'],
    ['こぼした水を布で|拭くいた|。', '拭いた'],
    ['新しい勤務先まで|歩くいて|みよう。', '歩いて'],
    ['台風の日は一歩も|動かないます|。', '動きません'],
    ['車を出して|いただきた|。', 'いただいた'],
    ['余計な文字を|消すした|。', '消した'],
    ['対岸まで|泳ぐいだ|。', '泳いだ'],
    ['浅瀬まで潮が|引くら|ないので、浜に下りるのはやめた。', '引か'],
    ['鍋の煮汁が|煮詰まりる|おそれがあります。', '煮詰まる'],
    ['飼い犬に|かむれ|た。', 'かまれ'],
    ['子どもに帽子を|かぶりせ|ます。', 'かぶらせ'],
    ['この棚は重いので、一人では|運ぶられ|ません。', '運べ', DiagnosticSeverity.Information],
    ['廊下を通る人の足音が|聞これ|なくなった。', '聞こえ'],
    ['水がこぼれたら、そのまま放っておい|で|はいけません。', 'て'],
    ['洗った茶碗をかごの中に並べ|いで|おいた。', 'て'],
    ['今日中に図面を書き|終わろ|ます。', '終わり'],
    ['営業所に電話|しめした|。', 'しました', DiagnosticSeverity.Information],
    ['固まった部品も無理なく|外すせる|。', '外せる', DiagnosticSeverity.Information],
    ['今では痛みなくひじを曲げ|らり|ます。', 'られ'],
    ['職員は全員を山小屋へ避難さ|せろ|ました。', 'せ'],
    ['松ぼっくりを|拾ういて|、花瓶の脇に飾った。', '拾って'],
    ['刈り取った草を荷台に積ん|て|から、作業小屋へ戻った。', 'で'],
    ['水が目盛りの上限に|達しれ|ば、自動でポンプが止まります。', '達すれ'],
    ['隣の席の子がすぐに笑顔で迎えて|くり|た。', 'くれ'],
    ['窓を開け|なず|におこう。', 'ず'],
    ['荷物の受け取りを拒ま|ななかっ|た。', 'なかっ'],
    ['車は橋の手前で止まら|ざれ|を得なかった。', 'ざる'],
    ['そろそろ作業を|始めろ|ます。', '始め'],
    ['重い荷物を持つのを諦め、配送を頼ま|ざれ|を得なかった。', 'ざる'],
    ['廊下を|走て|受付に向かった。', '走って'],
    ['書類を|受け取たら|連絡する。', '受け取ったら'],
    ['壁を|蹴て|向きを変えた。', '蹴って'],
    ['荷物を|引き取た|あと直帰した。', '引き取った'],
    ['控えをお受け取|く|ください。', 'り'],
    ['設定を|かえれ|ください。', 'かえて', DiagnosticSeverity.Information],
    ['数をかぞえ|れ|ください。', 'て', DiagnosticSeverity.Information],
    ['街路樹が|倒|てしまった。', '倒れ', DiagnosticSeverity.Information],
    ['左足が|疲|ている。', '疲れ', DiagnosticSeverity.Information],
    ['誰もやってこ|なない|。', 'ない'],
  ] as const)('誤用範囲と活用後の候補を示し、修正文は許容する %s', async (marked, suggestion, severity: DiagnosticSeverity = DiagnosticSeverity.Warning) => {
    const [before, surface, after] = marked.split('|');
    const diagnostics = await check(before + surface + after);
    expect(diagnostics).toMatchObject([{
      code: 'kana-usage', severity,
      range: { start: { line: 0, character: before.length }, end: { line: 0, character: before.length + surface.length } },
      suggestions: expect.arrayContaining([suggestion]),
    }]);
    expect(await check(before + suggestion + after)).toEqual([]);
  });

  it.each([
    ['隊員は霧の中を進むながら合図を送った。', '隊員は霧の中を進みながら合図を送った。'],
    ['今夜は廊下が静かくなった。', '今夜は廊下が静かになった。'],
    ['この通路が狭いければ別の入口を使う。', 'この通路が狭ければ別の入口を使う。'],
    ['申込みの受理は担当者が行うものとするる。', '申込みの受理は担当者が行うものとする。'],
    ['陶芸教室で花瓶を作りましたた。', '陶芸教室で花瓶を作りました。'],
    ['この箱には収まりませんん。', 'この箱には収まりません。'],
    ['養蜂場の衛生管理関する質問を受け付ける。', '養蜂場の衛生管理に関する質問を受け付ける。'],
    ['漁師は日暮れまで釣りを楽しんいる。', '漁師は日暮れまで釣りを楽しんでいる。'],
    ['校庭を横切るの前に合図を待つ。', '校庭を横切る前に合図を待つ。'],
    ['この坂を下るます。', 'この坂を下ります。'],
  ])('述語の訂正で前後の文脈を維持する %s', async (bad, good) => {
    const diagnostics = await check(bad);
    expect(diagnostics.some(({ range, suggestions }) =>
      bad.slice(0, range.start.character) + suggestions?.[0] + bad.slice(range.end.character) === good
    )).toBe(true);
    expect(await check(good)).toEqual([]);
  });

  it('括弧内を除外する設定では語尾の誤りも除外する', async () => {
    expect(await check('正しい表記を選ぶ。（勉強しましたた。）', false)).toEqual([]);
  });

  it.each([
    '工芸品の需要はますます高くなる。',
    '同条に規定する手続をもつて決議に代えることができる。',
    '審査に先立つて必要な措置を講じなければならない。',
    '申請すれば認められる。',
    '火を動かしようがない。',
    '新しい靴を買いたいらしい。',
    '姉が古い帽子をかぶりたがった。',
    '風が強いそうだ。',
    '早くそう言えばよかった。',
    '夜には晴れるそうなので待とう。',
    '錆びた鎌を研いで草を刈った。',
    '父がのみを研いだ。',
    '壊さないように運ぶ。',
    '資料は明日お渡しします。',
    'その人が来るのまで禁止するのはやりすぎだ。',
    '庭を散歩しながら耳を澄ました。',
    '風のない日は静かだった。',
    '今日は一歩も外に出ずに過ごした。',
    '昔から欲しかった時計だ。',
    '地図を描いていただいた。',
    '棚からぼたもちだと喜んだ。',
    '対岸まで泳いだ。',
    'そこまで急ぐんだ。',
    '明日は本を読むんだ。',
    '子どもたちが泳ぐ池が見える。',
    '行きたい場所に行った。',
    '早めに書いてください。',
    '準備しなくてもよい。',
    'これは起こりえなかった事態だ。',
    '語り手は来週まで待たなかった。',
    'たたいた音に驚いた。',
    'たまに見えるたびに写真を撮った。',
    '食べたないという方言を習った。',
    '花が咲き　　た。',
    '注意を引かないよう声を抑えた。',
    '渋滞が長引くおそれがあります。',
    '子どもに帽子をかぶらせます。',
    '明日はここへおいでください。',
    '指示が出るまで待っていてください。',
    '委員会に交渉の方針を示した。',
    'お預かりした書類は本日中にお届けします。',
    'コンビニで戸籍に関する証明書をお取りいただけます。',
    '裏面にもお書きいただけます。',
    '子どもに自転車の補助輪を外させる。',
    '松ぼっくりを拾うんで、袋を用意してね。',
    'まだまだ本を読むんだ。',
    '遅れれば連絡してください。',
    '危険を知らずに橋を渡った。',
    '大人にしかられた。',
    '味が染み込むで弱火で煮る。',
    '味が染み込むまで弱火で煮る。',
    '廊下を走る人を呼び止めた。',
    '書類の受け取りを先に済ませた。',
    '靴を履いて走った。',
    '廊下を走　　て受付に向かった。',
    '棚の奥で缶を見て思い出した。',
    '今日の献立は焼きたらこだった。',
    '控えをお受け取りください。',
    '設定をかえてください。',
    '設定をかえられるようにしてください。',
    '水を入れ、よく混ぜてください。',
    '不安に慣れるため、無理をしないでください。',
  ])('正しい音便・別の用法・除外境界を保つ %s', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('括弧内を対象とするかは校正設定に従う', async () => {
    const text = '「花が咲きた」と書いた。';
    expect(await check(text, false)).toEqual([]);
    expect(await check(text)).toMatchObject([{ code: 'kana-usage', suggestions: ['咲いた'] }]);
  });

  it('可能と受身のいずれも成り立つ場合は両方の形を示す', async () => {
    expect(await check('小型の台車では運ぶられません。')).toMatchObject([{
      suggestions: ['運べ', '運ばれ'], severity: DiagnosticSeverity.Information,
    }]);
  });
});
