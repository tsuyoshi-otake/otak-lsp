import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { MeCabAnalyzer } from '../../mecab/analyzer';
import { BracketRangeDetector } from '../../proofreading/bracketRangeDetector';
import { checkVerbConjugation } from '../../proofreading/rules/verbConjugationRule';
import { computeLineStarts, offsetToLineAndCharacter } from '../../utils/lineStarts';
import { GrammarChecker } from '../checker';
import { SentenceParser } from '../sentenceParser';
import { AdverbAgreementRule } from './adverbAgreementRule';
import { HonorificErrorRule } from './honorificErrorRule';
import { TwistedSentenceRule } from './twistedSentenceRule';

describe('語の役割と述語の接続', () => {
  const analyzer = new MeCabAnalyzer();
  const bracketDetector = new BracketRangeDetector();
  const checker = new GrammarChecker();
  const rules = [new AdverbAgreementRule(), new HonorificErrorRule(), new TwistedSentenceRule()];

  async function check(text: string, checkInBrackets = true) {
    const tokens = await analyzer.analyze(text);
    const lineStarts = computeLineStarts(text);
    const grammar = {
      documentText: text, sentences: SentenceParser.parseSentences(text, tokens),
      config: { ...DEFAULT_ADVANCED_RULES_CONFIG, proofreadingCheckInBrackets: checkInBrackets }
    };
    return [
      ...checker.check(tokens, text),
      ...rules.flatMap(rule => rule.check(tokens, grammar)),
      ...checkVerbConjugation({
        text, bracketDetector, checkInBrackets, bracketRanges: bracketDetector.detect(text),
        offsetToPosition: offset => offsetToLineAndCharacter(lineStarts, offset)
      }, tokens)
    ];
  }

  it.each([
    ['🔧熱源を点検するません。', '🔧熱源を点検しません。'],
    ['楽器が運ばられてきた。', '楽器が運ばれてきた。'],
    ['新艇が選ばられなかった。', '新艇が選ばれなかった。'],
    ['記録を認めれられた。', '記録を認められた。'],
    ['苗を育てせた。', '苗を育てさせた。'],
    ['作業員を急がせさせた。', '作業員を急がせた。'],
    ['返事が来らなかった。', '返事が来なかった。'],
    ['扉が開かくて困った。', '扉が開かなくて困った。'],
    ['頂上まで歩きよう。', '頂上まで歩こう。'],
    ['夏の豪雨が降りれば増水する。', '夏の豪雨が降れば増水する。'],
    ['発注書があれれば送ります。', '発注書があれば送ります。'],
    ['私は港へ戻りようとした。', '私は港へ戻ろうとした。'],
    ['湖で泳ぎでいた。', '湖で泳いでいた。'],
    ['相談員と話ってみる。', '相談員と話してみる。'],
    ['暖房をあまり使いない。', '暖房をあまり使わない。'],
    ['港町で造れられた。', '港町で造られた。'],
    ['スキー板を運べられた。', 'スキー板を運ばれた。'],
    ['手紙が読められた。', '手紙が読まれた。'],
    ['表示板の文字を消えた。', '表示板の文字を消した。'],
    ['駅で鍵を落ちた。', '駅で鍵を落とした。'],
    ['古い時計が壊した。', '古い時計が壊れた。'],
    ['門が閉めている。', '門が閉まっている。'],
    ['停電が続けた。', '停電が続いた。'],
    ['滑走路が長いなので安心だ。', '滑走路が長いので安心だ。'],
    ['風が冷たいだった。', '風が冷たかった。'],
    ['旅費が安くないでした。', '旅費が安くありませんでした。'],
    ['危険だ作業を中断した。', '危険な作業を中断した。'],
    ['鮮明だため判別できる。', '鮮明なため判別できる。'],
    ['定休日だので休館です。', '定休日なので休館です。'],
    ['滑らかだくて美しい。', '滑らかで美しい。'],
    ['写真は鮮明くありません。', '写真は鮮明ではありません。'],
    ['丸いな机を囲む。', '丸い机を囲む。'],
    ['木製な模型を飾る。', '木製の模型を飾る。'],
    ['異動するの職員を送る。', '異動する職員を送る。'],
    ['荷物を積んでからに運転する。', '荷物を積んでから運転する。'],
    ['たとえ計画が延びたから参加します。', 'たとえ計画が延びても参加します。'],
    ['どんなに冷たいのに川で泳ぐ。', 'どんなに冷たくても川で泳ぐ。'],
    ['いくら難しいても挑戦する。', 'いくら難しくても挑戦する。'],
    ['一台しか接続できる。', '一台しか接続できない。'],
    ['ちっとも進んだので焦った。', 'ちっとも進まなかったので焦った。'],
    ['必ずしも同じとは言えると習った。', '必ずしも同じとは言えないと習った。'],
    ['私の使命は自然を守ります。', '私の使命は自然を守ることです。'],
    ['この道具の利点は電池が長持ちするからです。', 'この道具の利点は電池が長持ちすることです。'],
    ['私の特技は似顔絵を描くためだ。', '私の特技は似顔絵を描くことだ。'],
    ['講師は動画を拝見なさいませんか。', '講師は動画をご覧になりませんか。'],
    ['教授はすぐに戻ると申し上げました。', '教授はすぐに戻るとおっしゃいました。'],
    ['私は案内係の三浦とおっしゃいます。', '私は案内係の三浦と申します。'],
    ['館長は新館へ参ります。', '館長は新館へいらっしゃいます。'],
    ['私も焼き芋を召し上がりました。', '私も焼き芋をいただきました。'],
    ['私どもは場所をご存じでした。', '私どもは場所を存じておりました。'],
    ['私は恩師にお会いになりたいです。', '私は恩師にお目にかかりたいです。'],
    ['私は古文書をお読みになります。', '私は古文書を読みます。'],
    ['私たちは最初の案をお選びになりました。', '私たちは最初の案を選びました。'],
    ['連絡船を乗り込んだ。', '連絡船に乗り込んだ。'],
    ['公演を延期になった。', '公演が延期になった。'],
    ['講堂に民謡を習った。', '講堂で民謡を習った。'],
    ['公園の入口で警備員が三人いる。', '公園の入口に警備員が三人いる。'],
    ['七つのグループと分かれた。', '七つのグループに分かれた。'],
    ['封筒を切手を入れた。', '封筒に切手を入れた。'],
    ['新しい機器に検査した。', '新しい機器を検査した。'],
    ['学年に問わず参加できます。', '学年を問わず参加できます。'],
    ['資料の内容が対して意見を述べた。', '資料の内容に対して意見を述べた。'],
    ['製造方法をついて議論した。', '製造方法について議論した。'],
    ['交換日記に通じて交流した。', '交換日記を通じて交流した。'],
    ['四世紀をわたって伝わった。', '四世紀にわたって伝わった。'],
    ['気温が上がるを従って溶け始める。', '気温が上がるに従って溶け始める。'],
    ['工場の移転を伴い作業時間が変わる。', '工場の移転に伴い作業時間が変わる。'],
    ['昨年を比べて収量が増えた。', '昨年に比べて収量が増えた。']
  ])('「%s」の指摘に候補を適用すると正しい文になる', async (original, expected) => {
    const diagnostics = await check(original);
    const replacements = diagnostics.flatMap(({ range, suggestions }) =>
      (suggestions ?? []).map(word => original.slice(0, range.start.character) + word + original.slice(range.end.character)));
    expect(replacements).toContain(expected);
    expect(await check(expected)).toEqual([]);
  });

  it.each([
    '海鳥が船の真上を飛ぶ。', 'ペンギンが岩の近くを泳ぐ。', '兄が模型を走らせた。', '犬を歩かせる。',
    '駅で降りれば近い。', '海があれれば出航できない。', '皆の前で話している。', '話って面白いね。',
    '古い時計を私が壊した。', '窓を管理人が閉めた。', '機械が壊した部品を調べた。', '親子が離れられなかった。',
    '困難な仕事を終えてからにしよう。', '映画を見るのが好きだ。', 'やりようがない。', '窓から見えるのは富士山だ。',
    'ドアを閉めさせられた。', '仕事に追われて休めなかった。', '話が通じている。', '駅に通じていた道路を廃止した。',
    '杖をついて歩いた。', '手をついて話を聞く。', '鳥がよってきた。', '今年と昨年を比べて差が出た。',
    'いくら払ったのでしょうか。', 'たとえ失敗したからといって諦めない。', '第一の理由は音が静かだからだ。',
    '目的は部屋を暖めるためだ。', '机を選ぶ方法は二つしかない。', '社長は神社に参りました。',
    '私が用意した菓子を召し上がりますか。', '私が確認したところ、先生はすでにご存じでした。',
    '私は「ご存じですか」と尋ねた。', '私の趣味は楽器を演奏することです。', '私はお客様がお選びになるのを待ちます。'
  ])('適切な接続「%s」を変更しない', async text => {
    expect(await check(text)).toEqual([]);
  });

  it('括弧内の活用と敬語を設定で除外する', async () => {
    expect(await check('（私はお茶を召し上がります。語尾が長いだった。）', false)).toEqual([]);
  });

  it('使役や経路とは読めない目的語の格は引き続き指摘する', async () => {
    expect(await check('模型を走る。')).toContainEqual(expect.objectContaining({ code: 'verb-particle-mismatch' }));
  });
});
