import { kanaConfusions } from './technicalKanaSpelling';
import { kanjiConfusions } from './technicalKanjiSpelling';

// 同形・同音の一字は別の熟語を作ることもある。分野の根拠を使う照合だけに追加する。
// 文字列を誤りから正解に変換する表にはせず、どちらの文字が辞書側でも検索できるようにする。
// 音読みが近いものを五十音順でまとめ、形が似ているだけの字とは分ける。
const readings = [
  '意位異以医移為委緯維依衣井', '因員院印引飲', '液駅益域', '延円遠園塩', '応横王',
  '架荷加価科可化華花課過果河歌仮火下', '改開界海快解会回械階介外', '角各格覚確郭隔',
  '間官管関感換観環還幹巻乾刊', '機器期気規記軌起帰基紀技', '局極曲', '挙去居許',
  '型形計係経径景軽系警継傾', '決結欠血', '現源減原元言限弦舷玄', '個固故古呼戸弧孤庫湖',
  '高向光校効考工構孔交硬航鉱鋼行項降抗公稿広口候衡講', '差左査砂作', '昨作策削錯',
  '参算散酸産山三', '質室失', '写射斜車者社遮舎', '釈尺借', '首主種取守手',
  '集周週修終就収秋習舟', '順準純循', '章賞照小少商昇証省消障承勝症', '上状乗場条常情',
  '進針深振真新心信伸浸親', '図頭', '性制製生精静星正成整勢', '析積席石績責籍関',
  '節設接折切雪説', '線戦選栓船泉千先専旋', '前全然善', '相想層総装走送操創双奏倉',
  '測側則速束足即', '対体耐帯待退代台太', '台代題第大', '段断団壇', '地知値置池',
  '注柱中宙駐鋳虫', '頂長張帳調超朝庁鳥', '提底低定停', '電伝転田', '転点展店典天',
  '等当統投答塔頭島灯', '導動働同道銅童堂', '度土渡', '濃農能', '派波破歯',
  '半反判板版班範販般搬斑', '費比非飛日皮秘避肥被', '表標票評氷', '復複副幅福服覆',
  '文分聞', '平並兵', '辺編片篇遍変偏', '無霧務夢', '用要容様葉溶揚陽養洋窯曜',
  '絡落', '利里理離', '立律率', '流留粒硫', '両量料領良涼療', '路呂炉露', '労老郎', '属続族'
];
const shapes = [
  '温湿', '圧庄', '熱熟', '質貭', '間問聞門', '図固', '図困', '可司', '同向', '退限',
  '数教', '舵蛇', '電雷', '出山田', '準准', '像象', '生主', '食蝕', '水氷永', '失矢',
  '精清', '探深', '緑縁録', '隙際', '凝疑擬', '平半', '漢漠', '行桁', '注柱住', '品晶昌',
  '銀鋭', '比北', '値植', '術街', '単早', '甲申由', '丞承', '錨描猫', '壁璧', '密蜜',
  '中仲', '抗杭', '横黄', '欠次', '頂項', '息急', '沸仏', '損員', '布付附', '欄蘭',
  '薄簿', '連運', '他田', '渉歩', '向何', '騰搭', '譲壌', '向行', '伸申', '仕土',
  '粗祖組', '便弁', '助住', '初発', '尾美', '船般', '十千', '吸扱', '脚却', '変恋',
  '部剖', '音意', '絞校', '円丸', '郷卿', '着著', '庫厙', '媒梅', '回廻', '井上',
  '列例', '立力', '力利', '尺尽', '準隼', '状上', '退追', '較交', '旧日', '売買',
  '居井', '却去', '折析', '釈訳', '技枝', '到倒', '設没', '決快', '止正',
  'りリ', 'へヘ', 'かカ', 'るろ', 'つっ', 'いり', 'さき', 'けげ', 'きぎ', 'すず',
  'しじ', 'はばぱ', 'てで', 'にニ', 'まほ', 'トー', '一ー', 'ジヂ', 'わせ'
];
const variants = ['幅巾', '張脹', '弁辨辯瓣', '食蝕', '体體', '名銘', '高髙', '計计'];
const similar = [...kanaConfusions, ...kanjiConfusions, ...readings, ...shapes, ...variants];

const characterChoices = new Map<string, Set<string>>();
for (const group of similar) {
  for (const character of group) {
    const choices = characterChoices.get(character) ?? new Set<string>();
    for (const other of group) if (other !== character) choices.add(other);
    characterChoices.set(character, choices);
  }
}

function droppable(term: string, index: number): boolean {
  const char = term[index];
  if (char === 'ー' && index === term.length - 1) return false;
  return /[ァ-ヺー]/u.test(char) && index > 0 && (term.length >= 5 || /[ャュョァィゥェォッー]/u.test(char)) ||
    /[ぁ-ん]/u.test(char) && term.length >= 5 && index > 0 && index < term.length - 1;
}

/** 共通する接頭部と接尾部の間に一か所だけある打鍵違いを判定する。 */
export function isSingleSpellingEdit(word: string, term: string): boolean {
  if (word === term || Math.abs(word.length - term.length) > 1) return false;
  let p = 0;
  while (word[p] === term[p]) p++;
  if (word.length < term.length) {
    return droppable(term, p) && term.slice(p + 1) === word.slice(p);
  }
  if (word.length > term.length) {
    if (word.slice(p + 1) !== term.slice(p)) return false;
    const extra = word[p];
    // 同音語を連続しても通常は脱字ではない。異体字を両方入力した場合だけを扱う。
    return extra === term[p - 1] || extra === term[p] ||
      /[ァ-ヺー]/u.test(extra) && term.length >= 4 ||
      variants.some(group => group.includes(extra) && (group.includes(term[p - 1]) || group.includes(term[p])));
  }
  if (word[p] === term[p + 1] && word[p + 1] === term[p]) {
    return word.length >= 3 && word.slice(p + 2) === term.slice(p + 2);
  }
  if (word.slice(p + 1) !== term.slice(p + 1)) return false;
  return characterChoices.get(word[p])?.has(term[p]) === true;
}
