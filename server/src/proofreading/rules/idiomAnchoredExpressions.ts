import { escapeRegex } from './proofreadingRuleTypes';

// 左辺が特徴的な成句では、未知の名詞・語幹を前後の固定部分で切り出す。
// 右辺の助詞、助動詞、活用語尾を残すので、活用ごとに誤りを登録する必要がない。
interface AnchoredExpression {
  left: string;
  correct: readonly [string, ...string[]];
  right: RegExp;
  phrase: string;
  meaning: string;
  context?: RegExp;
  literal?: RegExp;
  surface?: RegExp;
}

const END = /(?:[、。，！？!?」』）)]|$|だ|です|で|と|の|に|も|を|ほど|しか|が|は|なら|らしい|みたい)/;
const CONFLICT = /対立|争い|争っ|口論|騒動|決裂|もめ|揉め|いさかい|諍い|喧嘩|けんか|仲直り|絆|結束|和解|関係/;
const NOUN = /[一-龠々ァ-ヺー]{1,6}|[ぁ-ゖ]{2,6}?/;
const STEM = /[一-龠ぁ-ゖ]{1,4}?/;
const expressions: AnchoredExpression[] = [
  { left: '鶴の', correct: ['一', 'ひと', '１', '1'], right: /声/, phrase: '鶴の一声',
    meaning: '有力者の一言で物事が決まる', surface: /[一二三四五六七八九十百千万数０-９0-9]+/,
    literal: /飛来|鳥類|鳴き声|野鳥|観察|求愛|飛び立/ },
  { left: '鬼の居ぬ間に', correct: ['洗濯', 'せんたく'], right: END,
    phrase: '鬼の居ぬ間に洗濯', meaning: '気を遣う相手がいない間にくつろぐ', surface: NOUN, literal: /昔話|絵本|物語/ },
  { left: '二兎を追う者は', correct: ['一兎を', '一兔を', '一羽を', '一兎', '一兔', '一羽', '1兎を', '１兎を'],
    right: /も(?:得|え)(?:ず|ぬ|な)/, phrase: '二兎を追う者は一兎をも得ず', meaning: '二つを同時に求めて一つも得られない',
    surface: /[一二三四五０-９0-9][一-龠々]{1,3}を?/ },
  { left: '飛ぶ', correct: ['鳥', 'とり', 'トリ'], right: /を(?:落|お)とす(?:勢い|いきおい)/,
    phrase: '飛ぶ鳥を落とす勢い', meaning: '勢いが非常に盛んである', literal: /狩猟|射撃|撃ち落/ },
  { left: '骨折り損のくたびれ', correct: ['もうけ', '儲け', '儲'], right: END,
    phrase: '骨折り損のくたびれもうけ', meaning: '苦労しても疲れるだけで報われない', surface: NOUN },
  { left: '風前の', correct: ['灯火', '灯', 'ともしび', '燈火', '燈', 'ともし火'], right: END,
    phrase: '風前の灯火', meaning: '今にも滅びそうな危うい状態である', surface: NOUN,
    literal: /沿岸|海岸|港湾|灯台守|航路|岬|風速/ },
  { left: '針の', correct: ['むしろ', '筵', '蓆', 'ムシロ'], right: /(?:に|の上に)(?:座|すわ|坐)[らりるれろっ]/,
    phrase: '針のむしろに座る', meaning: '周囲の視線がつらく居心地が悪い', context: /気分|思い|視線|居心地|非難|会議|批判|失敗|責め|叱/ },
  { left: '絵に', correct: ['描', 'か', '書'], right: /いた(?:餅|もち|モチ)/, phrase: '絵に描いた餅',
    meaning: '実現できず役に立たない', context: /実現|実行|資金|予算|裏付け|構想|計画|理想|夢|案|終わ|机上|空論/, literal: /写生|画家|絵画|デッサン|イラスト/ },
  { left: '砂上の', correct: ['楼閣', 'ろうかく'], right: END, phrase: '砂上の楼閣', meaning: '基盤が弱く長続きしない',
    context: /土台|根拠|基盤|基礎|裏付|理論|計画|脆|もろ|崩|危うい|不確か|危険|不安定/, literal: /砂漠|海岸|砂浜|砂像|砂場/ },
  { left: '焼けぼっくいに', correct: ['火', 'ひ'], right: /が(?:つ|付|点)[いかきくけこ]/, phrase: '焼けぼっくいに火がつく',
    meaning: '一度冷めた恋心などが再び燃え上がる', literal: /消火|放水|火災|延焼|燃料/ },
  { left: 'ぬれぎぬを', correct: ['着せられ', '着', 'きせられ', 'き', '着せ', 'きせ'], right: /(?:た|て|る|ます|まし|ません|ず|な[いかくけ])/,
    phrase: '濡れ衣を着せられる', meaning: '身に覚えのない罪を負わされる', context: /事件|疑い|疑惑|無実|潔白|証明|犯人|身に覚え|疑われ|責任|冤罪/, surface: STEM },
  { left: '太鼓判を', correct: ['押', 'お', '捺'], right: /[さしすせそ]/, phrase: '太鼓判を押す',
    meaning: '確かであると保証する', surface: STEM, literal: /印鑑|印章|判子|はんこ|押印|朱肉/ },
  { left: '油断も', correct: ['隙', 'すき', 'スキ'], right: /も(?:な|無)(?:い|く|かっ|けれ)/,
    phrase: '油断も隙もない', meaning: '少しも気を許せない' },
  { left: '間に', correct: ['くさび', '楔', 'クサビ'], right: /を(?:打|う)ち(?:込|こ)[まみむめもん]/,
    phrase: '間にくさびを打ち込む', meaning: '親しい者を仲たがいさせる',
    context: /二人|両者|仲間|関係|夫婦|会社|組織|同盟|協力|分断|分裂|対立|連携|両国|連合|不和/,
    literal: /作業員|ドリル|ねじ穴|木材|大工|工具|板の|固定|ネジ穴|接合|工事|金具/ },
  { left: '話に', correct: ['花', 'はな', '華'], right: /が(?:咲|さ)(?:[かきくけこ]|い[たて])/,
    phrase: '話に花が咲く', meaning: '会話が弾んで盛り上がる', surface: NOUN, literal: /童話|昔話|物語|絵本/ },
  { left: '背水の', correct: ['陣', 'じん'], right: END, phrase: '背水の陣', meaning: '後のない覚悟で物事に臨む',
    surface: NOUN, context: /覚悟|決意|臨|挑|決戦|勝負|戦い|決死|失敗|退路|追い詰め|立ち向か|後がな/ },
  { left: '青天の', correct: ['霹靂', 'へきれき', 'へき靂'], right: END, phrase: '青天の霹靂',
    meaning: '突然起きた思いがけない出来事', surface: NOUN, context: /予想外|驚|不意|思いがけ|突然|報告|知らせ|まさか|発表|衝撃|告知|驚愕|信じられ|一報|思いも|仰天|想定外|予期|突然|知らさ/, literal: /天気|天候|気象|雷雨|落雷事故|積乱雲|避雷針|天体/ },
  { left: '山あり', correct: ['谷', 'たに'], right: /あり/, phrase: '山あり谷あり',
    meaning: 'よいときも悪いときもある', context: /人生|苦労|苦難|年|振り返|道のり|歩み|経営|生活|生涯|一生|歴史|紆余曲折|経験|波乱/, literal: /地形|風景|絶景|観光|地図|登山|景色/ },
  { left: '嵐の', correct: ['前', 'まえ'], right: /の静けさ/, phrase: '嵐の前の静けさ',
    meaning: '大事件の直前にかえって静かになる', context: /直前|前触れ|前兆|控え|始まる前|これから|起きる前|起こる前|目前/, literal: /通過後|過ぎ去|台風|気象|被害|晴れ/ },
  { left: '雨降って地', correct: ['固まる', 'かたまる', '固まった', 'かたまった'], right: END, phrase: '雨降って地固まる',
    meaning: '争いのあとにかえって関係が安定する', context: CONFLICT, surface: /[一-龠ぁ-ゖ]{1,5}?[うくぐすつぬぶむる]/ },
  { left: '風の', correct: ['便りに', 'たよりに', '便りで', 'たよりで', '便りとして'], right: /(?:聞|き)[かきくけこい]/,
    phrase: '風の便りに聞く', meaning: 'うわさなどで人づてに知る', surface: /[一-龠々ァ-ヺー]{1,5}[でに]/, literal: /録音|ラジオ|音楽|風の音/ },
  { left: '高嶺の', correct: ['花', 'はな', '華'], right: END, phrase: '高嶺の花', meaning: '憧れても手が届かないもの',
    context: /手が届|手の届|憧|諦め|あきらめ|高級|値段|買え|無理|夢|かなわ|到底|とても|釣り合|遠い存在|高価|庶民/, surface: NOUN, literal: /高山植物|植生|山頂|登山|草花/ },
  { left: '立て板に', correct: ['水', 'みず'], right: END, phrase: '立て板に水',
    meaning: '話し方がよどみなく流暢である', context: /話|しゃべ|喋|説明|演説|語[りっる]|言葉|弁舌|流暢|口調|解説|弁論|まくしたて|すらすら/, surface: NOUN },
  { left: '足元に', correct: ['火', 'ひ'], right: /が(?:つ|付|点)[かきくけこい]/, phrase: '足元に火がつく',
    meaning: '危険が身近に迫る', context: /迫|期限|締切|締め切|焦|危機|返済|窮地|余裕|追い込ま|期日|近づ/, literal: /火災|煙|消火|浸水|水害|冠水|長靴/ },
  { left: '拍', correct: ['車'], right: /を(?:か|掛)け/, phrase: '拍車をかける', meaning: '物事の勢いを増す',
    context: /加速|上昇|下落|減少|増加|高騰|悪化|拡大|成長|値上|不足|流行|競争|発展|普及|傾向|激化|進展|深刻|促進|変化|人気/, surface: /[一-龠]/, literal: /観客|演奏|喝采|客席|舞台/ },
];

// 送り仮名や漢字の違いを同一条件に束ね、既知の左辺を索引として使う。
const ALIASES: Record<string, string[]> = {
  '鬼の居ぬ間に': ['鬼のいぬ間に'], '骨折り損のくたびれ': ['骨折り損の草臥れ'],
  '焼けぼっくいに': ['焼け木杭に', '焼けぼくいに'], '足元に': ['足下に', '足もとに'],
  '山あり': ['山有り'], '雨降って地': ['雨降って、地', '雨ふって地'],
};

export const ANCHORED_EXPRESSIONS = expressions.map(({ left, ...expression }) => {
  const forms = [left, ...(ALIASES[left] ?? [])];
  return { ...expression, forms, prefix: new RegExp('(?:' + forms.map(escapeRegex).join('|') + ')') };
});
