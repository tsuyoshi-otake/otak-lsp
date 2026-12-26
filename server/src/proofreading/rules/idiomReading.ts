import { Token } from '../../../../shared/src/types';
import { predicateAfterCase } from './idiomFragments';

// 読みは正用の名詞だけに与える。実際の文にある語は解析済みの読みを使い、
// 固有名詞、未知の読み、格助詞の前までで語が完結しないものは補完しない。
export const NOUN_READINGS: Readonly<Record<string, string>> = {
  試行錯誤: 'シコウサクゴ', 創意工夫: 'ソウイクフウ', 前代未聞: 'ゼンダイミモン', 単刀直入: 'タントウチョクニュウ',
  本末転倒: 'ホンマツテントウ', 暗中模索: 'アンチュウモサク', 我田引水: 'ガデンインスイ', 四面楚歌: 'シメンソカ',
  取捨選択: 'シュシャセンタク', 断章取義: 'ダンショウシュギ', 因果応報: 'インガオウホウ', 用意周到: 'ヨウイシュウトウ',
  首尾: 'シュビ',
  意気投合: 'イキトウゴウ', 臨機応変: 'リンキオウヘン', 意味深長: 'イミシンチョウ', 絶体絶命: 'ゼッタイゼツメイ',
  頭角: 'トウカク', 口裏: 'クチウラ', 口火: 'クチビ', 口車: 'クチグルマ', 目処: 'メド',
  鼻息: 'ハナイキ', 舌鼓: 'シタツヅミ', 拍車: 'ハクシャ', 骨身: 'ホネミ', 火蓋: 'ヒブタ',
  一石: 'イッセキ', 波紋: 'ハモン', 風上: 'カザカミ', 暗雲: 'アンウン', 雲泥: 'ウンデイ',
  地団駄: 'ジダンダ', 一線: 'イッセン', 白羽: 'シラハ', 苦虫: 'ニガムシ', 苦汁: 'クジュウ',
  苦渋: 'クジュウ', 苦肉: 'クニク', 苦杯: 'クハイ', 一矢: 'イッシ', 一世: 'イッセイ',
  一抹: 'イチマツ', 一巻: 'イッカン', 一刻: 'イッコク', 念頭: 'ネントウ', 糸口: 'イトグチ',
  横槍: 'ヨコヤリ', 先陣: 'センジン', 先鞭: 'センベン', 正鵠: 'セイコク', 核心: 'カクシン',
  意表: 'イヒョウ', 矛先: 'ホコサキ', 旗色: 'ハタイロ', 太鼓判: 'タイコバン', 途方: 'トホウ',
  路頭: 'ロトウ', 物議: 'ブツギ', 反響: 'ハンキョウ', 脚光: 'キャッコウ', 難色: 'ナンショク',
  感銘: 'カンメイ', 感慨: 'カンガイ', 要領: 'ヨウリョウ', 終止符: 'シュウシフ',
  場数: 'バカズ', 蛇足: 'ダソク', 犬猿: 'ケンエン', 青天: 'セイテン', 二兎: 'ニト',
  百聞: 'ヒャクブン', 獅子: 'シシ', 一寸: 'イッスン', 良薬: 'リョウヤク', 机上: 'キジョウ',
  九死: 'キュウシ', 雨後: 'ウゴ', 果報: 'カホウ', 破竹: 'ハチク', 諸刃: 'モロハ',
  経験: 'ケイケン', 修羅場: 'シュラバ', 研鑽: 'ケンサン', 荒波: 'アラナミ', 教訓: 'キョウクン',
  勝利: 'ショウリ', 栄冠: 'エイカン', 偉業: 'イギョウ', 快挙: 'カイキョ', 金字塔: 'キンジトウ',
  新記録: 'シンキロク', 連覇: 'レンパ', 功績: 'コウセキ', 本懐: 'ホンカイ', 悲願: 'ヒガン',
  念願: 'ネンガン', 敗北: 'ハイボク', 辛酸: 'シンサン', 雪辱: 'セツジョク', 屈辱: 'クツジョク',
  主導権: 'シュドウケン', 安堵: 'アンド', 期待: 'キタイ', 希望: 'キボウ',
  視線: 'シセン', 五感: 'ゴカン', 神経: 'シンケイ', 親交: 'シンコウ', 旧交: 'キュウコウ',
  重責: 'ジュウセキ', 職責: 'ショクセキ', 一翼: 'イチヨク', 音頭: 'オンド', 陣頭: 'ジントウ',
  名誉: 'メイヨ', 汚名: 'オメイ', 潔白: 'ケッパク', 面目: 'メンボク', 論争: 'ロンソウ',
  非難: 'ヒナン', 要点: 'ヨウテン', 本質: 'ホンシツ', 決着: 'ケッチャク', 結論: 'ケツロン',
  幕開: 'マクアケ', 一世一代: 'イッセイチダイ', 反感: 'ハンカン', 好機: 'コウキ', 不興: 'フキョウ',
  先手: 'センテ', 手綱: 'タヅナ', 照準: 'ショウジュン', 機嫌: 'キゲン', 出鼻: 'デバナ',
  自信: 'ジシン', 採算: 'サイサン', 採択: 'サイタク', 確信: 'カクシン', 警鐘: 'ケイショウ',
  責務: 'セキム', 方針: 'ホウシン', 野心: 'ヤシン', 脅威: 'キョウイ', 警戒: 'ケイカイ',
  真価: 'シンカ', 本領: 'ホンリョウ', 名声: 'メイセイ', 心血: 'シンケツ', 万全: 'バンゼン',
  // 行為・判断・状況の名詞。述語が見出しにない場合も、分割された構成語の読みと照合する。
  決意: 'ケツイ', 決断: 'ケツダン', 決心: 'ケッシン', 信念: 'シンネン', 意志: 'イシ',
  慎重: 'シンチョウ', 覚悟: 'カクゴ', 勇気: 'ユウキ', 奮起: 'フンキ', 忠告: 'チュウコク',
  条件: 'ジョウケン', 偏見: 'ヘンケン', 見解: 'ケンカイ', 意見: 'イケン', 議論: 'ギロン',
  本音: 'ホンネ', 真意: 'シンイ', 本心: 'ホンシン', 本題: 'ホンダイ', 葛藤: 'カットウ',
  態度: 'タイド', 表情: 'ヒョウジョウ', 感情: 'カンジョウ', 感覚: 'カンカク', 緊張: 'キンチョウ',
  信頼: 'シンライ', 信用: 'シンヨウ', 誠意: 'セイイ', 敬意: 'ケイイ', 善意: 'ゼンイ',
  立場: 'タチバ', 逆境: 'ギャッキョウ', 苦境: 'クキョウ', 窮地: 'キュウチ', 窮状: 'キュウジョウ',
  危機: 'キキ', 困難: 'コンナン', 難局: 'ナンキョク', 事態: 'ジタイ', 局面: 'キョクメン',
  課題: 'カダイ', 責任: 'セキニン', 役割: 'ヤクワリ', 影響: 'エイキョウ', 効果: 'コウカ',
  政策: 'セイサク', 施策: 'シサク', 戦略: 'センリャク', 布石: 'フセキ', 突破口: 'トッパコウ',
  進路: 'シンロ', 退路: 'タイロ', 路線: 'ロセン', 方向: 'ホウコウ', 転機: 'テンキ',
  風穴: 'カザアナ', 風潮: 'フウチョウ', 心臓: 'シンゾウ', 視野: 'シヤ', 神髄: 'シンズイ',
};

// 誤変換で分割が変わると、周囲の文字から選ばれた読みが元の入力音と異なる。
// 正用の語幹全体・格・活用が残る場合だけ、複数の音訓を持つ構成語の別変換を調べる。
// 連語をまたいで同じ字を一括変換すると「薬が効く」「手を開く」まで失われる。
const READINGS: readonly [RegExp, readonly string[]][] = [
  [/(?:砂上|空中)の楼(閣)$/u, ['閣', '角', '格', '各', '郭']],
  [/の霹(靂)$/u, ['靂', '歴', '暦', '雷']],
  [/一日の(長)が/u, ['長', '腸', '帳', '調', '張']],
  // 名詞や格助詞が同じときだけ、後続の活用を変えずに同音・同訓の候補を作る。
  [/^(意)を(?:決|尽く|強く|固め|くむ|汲)/u, ['意', '威', '異', '胃']],
  [/^(功)を(?:奏|立て|成|収め)/u, ['功', '効', '工', '公']],
  [/^(?:感謝|感激|慚愧|遺憾|感謝の念)に(堪)え/u, ['堪', '絶', '耐']],
  [/^(?:借り|汚名|恩|恩義|恩恵|不名誉|手のひら|掌|踵|きびす)を(返)/u, ['返', '帰', '還']],
  [/^(?:念|駄目|だめ|烙印|太鼓判|判|背中)を(押)/u, ['押', '推']],
  [/^(?:意表|虚|不意|急所|盲点|核心|痛い所|弱点|隙)を(突)/u, ['突', '着', '付', '就']],
  [/^(?:幕|口|目|心|扉|胸襟)を(開)け/u, ['開', '空', '明']],
  [/^(?:幕|歴史|生涯|口|目|心|瞼)を(閉)じ/u, ['閉', '綴']],
  [/^(?:胸|心|内|胸中|心中|胸の内)に(秘)め/u, ['秘', '悲', '非', '隠']],
  [/^(肩)身が狭/u, ['肩', '片', '型']],
  [/^(?:口|言葉|行動|発言|言動|身)を(慎)/u, ['慎', '謹']],
  [/^(?:顔|面目|筋|手柄|功|志|計画|義理|一線)を(立)て/u, ['立', '建']],
  [/^(?:知恵|力|胸|肩|耳|手)を(貸)/u, ['貸', '課', '科']],
  [/^(?:骨身|心|身|胸|五臓六腑)に(染)み/u, ['染', '占', '締']],
  [/^(?:姿|気配|足跡|影|跡形|痕跡)を(消)/u, ['消', '決']],
  [/^(?:骨身|心|身|胸|五臓六腑)に(染み)$/u, ['染み', '占め', '締め']],
  [/^声を(大)に/u, ['大', '台', '題', '第']],
  [/^(断腸)の(?:思い|念|痛み)/u, ['断腸', '断長', '団腸']],
  [/^万事(休)/u, ['休', '急', '窮', '求']],
  [/^虫の(居)所/u, ['居', '胃', '位']],
  [/^背に(腹)は/u, ['腹', '原', '腹部']],
  [/^(後)の祭り/u, ['後', '跡', '痕']],
  [/(?:顔|鼻|目|気|融通|機転)が(利)$/u, ['利', '効']],
  [/手が(空)$/u, ['空', '飽']],
  [/(?:口|意見|異議|疑問|茶々|茶茶|横やり|横槍)を(挟)$/u, ['挟', '鋏']],
  [/(?:口火|先陣|啖呵|見得|大見得)を(切)$|踏ん(切)り[をが]/u, ['切', '斬', '伐']],
  [/(?:腹|胸)を(割)$/u, ['割', '裂']],
  [/白(羽)の矢[がを]/u, ['羽', '刃', '葉']],
  [/間(髪)を/u, ['髪', '発']],
  [/固(唾)を/u, ['唾', '鍔']],
  [/足(並み)[がを]/u, ['並み', '波']],
  [/目(星)を/u, ['星', '干し', '干']],
  [/(?:尻|引っ|落ち|思い)(込)み/u, ['込', '籠']],
  [/(関)の山$/u, ['関', '咳', '籍', '席']],
];

const KANA_ROWS = ['あいうえお', 'かきくけこ', 'がぎぐげご', 'さしすせそ', 'ざじずぜぞ',
  'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'らりるれろ'];

// 動詞では末尾の活用が残り、複合語では後半の漢字が残っている場合に限り、
// 直前の音の子音や母音を繰り返した候補を、正用の行・段から組み立てる。
function repeatedSound(stem: string, phrase: string): string | undefined {
  const prefix = /^[一-龠]{1,4}[をがに]([ぁ-ん]{3,5})$/u.exec(stem);
  const verb = prefix && stem.length < phrase.length;
  if (!verb && !/^[ぁ-ん]{2}[一-龠][ぁ-ん]+$/u.test(stem)) return;
  const offset = verb ? stem.length - 1 : 1;
  const left = stem[offset - 1], right = stem[offset];
  const row = KANA_ROWS.find(kana => kana.includes(left));
  const other = KANA_ROWS.find(kana => kana.includes(right));
  if (!row || !other || row === other) return;
  const changed = verb ? row[other.indexOf(right)] : other[row.indexOf(left)];
  if (changed !== right && changed !== left) return stem.slice(0, offset) + changed + stem.slice(offset + 1);
}

// 四字熟語を別の語境界で解析した場合でも、一字だけの同音変換なら残りの
// 三字を根拠にできる。字形の類似による二字同時置換にはこの集合を使わない。
const COMPOUND_READINGS = [
  '暗安案庵', '意威異移医衣以囲位', '一逸壱', '因印引院飲', '永栄英影映営',
  '縁園宴円延援演遠', '応王往横黄桜', '加可化佳家価課過果花華歌火', '会回海界解開改快階',
  '害概外慨街該涯', '角格閣覚確各革', '貫関管感官完観間巻幹刊冠', '気機器記期起奇季基希規',
  '義議技疑偽儀', '救急旧球究休九久', '境鏡教競共京強協響興', '金均近禁勤筋緊',
  '計形景敬稽経軽警契継系', '欠決結潔血穴', '見兼権剣建険検賢堅県', '功工攻公行交光更高口構向効講候幸興',
  '際歳祭最再才細裁採済彩', '作策昨索', '私思志始姿使師氏史詩紙試支',
  '字時地自事持治辞示次児', '集周修習終衆秋収舟', '小生象証承勝商章称賞消招昇照将笑傷',
  '条情常場上状縄城乗譲', '心信新真身神進深親慎振申針芯津', '勢盛正成声生制精性清静政整世',
  '先戦千線専選泉宣船洗', '全善然前', '蒼走奏装相想総双早創草壮争送層', '即促速足側則束',
  '体隊対帯態待退大', '大代第台題', '短単端担炭探旦', '断団段談暖', '致知地値置智',
  '長調超朝兆張帳頂鳥庁腸', '沈珍賃陳鎮枕', '通痛', '定程底帝停庭提廷低抵', '天転点展典店',
  '到党頭東等冬当投島刀灯登答統倒濤闘塔', '同堂動道導銅童', '得徳特解', '発初髪八鉢',
  '反半判班版般範犯', '美備微尾媚', '不府夫付負富', '福服復副複幅腹', '平兵閉並',
  '方法放報宝豊訪包', '望忘妄防亡房忙冒', '馬磨摩魔麻', '無霧務夢矛', '明名命迷盟', '有勇友優裕雄遊由',
  '用陽要様容洋養葉曜幼', '理利里離裏履', '連練錬恋廉', '輪倫林臨',
];
const compoundAlternatives = new Map<string, Set<string>>();
for (const group of COMPOUND_READINGS) {
  for (const char of group) {
    const alternatives = compoundAlternatives.get(char) ?? new Set<string>();
    for (const other of group) if (char !== other) alternatives.add(other);
    compoundAlternatives.set(char, alternatives);
  }
}

export function conversionKeys(stem: string, phrase: string): string[] {
  const keys: string[] = [];
  if (/^[一-龠々]{4}$/u.test(stem)) {
    for (let i = 0; i < stem.length; i++) {
      for (const other of compoundAlternatives.get(stem[i]) ?? []) {
        keys.push(stem.slice(0, i) + other + stem.slice(i + 1));
      }
    }
  }
  const repeated = repeatedSound(stem, phrase);
  if (repeated) keys.push(repeated);
  // 「備わる／備える」など、対応する自動詞の送り仮名が他動詞にも残った形。
  if (/[をに][据備加変替伝]え/u.test(stem)) keys.push(stem.replace(/([をに][据備加変替伝])え/u, '$1わえ'));
  for (const [pattern, alternatives] of READINGS) {
    const match = pattern.exec(stem);
    if (!match) continue;
    const part = match[1] ?? match[2];
    for (const spelling of alternatives) {
      if (spelling !== part) keys.push(stem.replace(part, spelling));
    }
  }
  return keys;
}

interface NounFrame {
  noun: string;
  rest: string;
  ending: RegExp;
  objectVerb?: string;
}

const MODIFIER = /^(?:[、，]?(?:一層|いっそう|一段と|ますます|なおさら|さらに|更に|いよいよ|ついに|すぐに|とうとう|まず|直接|よく|大いに|[一-龠]く|[一-龠]々と|[ぁ-ゖ]{1,4}りと))/u;
const HAN_WORD = /^[一-龠々]{1,4}$/u;
const CONCRETE: Readonly<Record<string, RegExp>> = {
  年頭: /新年|正月|元旦|元日|年始|年末|門松|飾り|鏡餅|玄関|神棚|日程|予定|配置|展示|置き場所/,
  一席: /会場|席を設け|宴会|座席|演目|落語|寄席|座敷|座布団/,
  一戦: /開戦|戦争|試合|戦線|戦場|軍隊|対局/,
  戦陣: /戦争|戦場|軍隊|軍勢|敵陣|奇襲|布陣|陣形|武将/,
  用量: /薬|処方|服用|投与|医師|治験|濃度/,
};

export function indexIdiomReadings(forms: Iterable<{ phrase: string; stem: string; ending: RegExp }>) {
  const frames = new Map<string, NounFrame[]>();
  for (const { phrase, stem, ending } of forms) {
    const noun = /^(?:[一-龠々]{4}$|[一-龠々]{2,4}(?=[をがのはに]|よく$))/u.exec(stem)?.[0];
    if (!noun || !NOUN_READINGS[noun]) continue;
    const key = NOUN_READINGS[noun];
    const choices = frames.get(key) ?? [];
    const rest = stem.slice(noun.length);
    choices.push({ noun, rest, ending, objectVerb: rest[0] === 'を' ? phrase.slice(noun.length + 1) : undefined });
    frames.set(key, choices);
  }
  return frames;
}

export function matchIdiomReading(
  frames: ReadonlyMap<string, readonly NounFrame[]>, text: string, tokens: readonly Token[], index: number,
): { end: number; replacement: string } | undefined {
  const start = tokens[index].start;
  let end = start;
  let reading = '';
  // 二字熟語が接頭詞や接尾辞に分かれることもあるが、格助詞や空白をまたいではならない。
  for (let next = index; next < index + 3 && next < tokens.length; next++) {
    const token = tokens[next];
    if (token.start !== end || token.end - start > 4 || !HAN_WORD.test(token.surface) || text.slice(token.start, token.end) !== token.surface
        || (token.pos !== '名詞' && token.pos !== '接頭詞') || token.posDetail1 === '固有名詞'
        || !/^[ァ-ヺー]+$/u.test(token.reading)) return;
    end = token.end;
    reading += token.reading;
    if (end - start >= 2 && text.startsWith('よく', end) &&
        !/野球|試合|チーム|スポーツ|守備陣|野手|失点|投手|ゴール|得点|選手|内野|外野|サッカー/u.test(text.slice(Math.max(0, start - 25), end + 25))) {
      const adverb = frames.get(reading)?.find(option => option.rest === 'よく');
      if (adverb && adverb.noun !== text.slice(start, end)) return { end, replacement: adverb.noun };
    }
    if (end - start === 4 && next > index && !HAN_WORD.test(text.slice(end, end + 1))) {
      // 二語に分かれた四字熟語は、読み全体と前半または後半の表記が一致する場合に限る。
      const observed = text.slice(start, end);
      const compounds = frames.get(reading)?.filter(({ noun, rest, ending }) =>
        !rest && noun.length === 4 && ending.test(text.slice(end, end + 6)) &&
        (noun.slice(0, 2) === observed.slice(0, 2) || noun.slice(2) === observed.slice(2)));
      if (compounds?.length === 1 && compounds[0].noun !== observed) return { end, replacement: compounds[0].noun };
    }
    if (tokens[next + 1]?.pos !== '助詞' || tokens[next + 1].start !== end) continue;
    if (end - start < 2) return;
    const choices = frames.get(reading);
    if (!choices) return;
    const observed = text.slice(start, end);
    const particle = text[end];
    const after = end + 1;
    const action = particle === 'の' ? next + 2 : predicateAfterCase(text, tokens, next + 1);
    const modifier = particle === 'の' ? '' : MODIFIER.exec(text.slice(after, after + 10))?.[0] ?? '';
    // 「すぐ／に」のように副詞が分割されても、確認済みの修飾語を途中で切らない。
    const predicate = Math.max(after + modifier.length, action > next + 2 ? tokens[action].start : after);
    // 受け身で「を」が「が」に変わる場合は、元の動詞と「れる・られる」の接続を
    // 実際の形態素から確認する。自動詞や単なる助詞違いからは推測しない。
    const v = tokens[action], suffix = tokens[action + 1];
    const passive = particle === 'が' && v?.start === predicate && v.isVerb() && v.posDetail1 === '自立'
      && suffix?.start === v.end && suffix.isVerb() && suffix.posDetail1 === '接尾' && /^(?:れる|られる)$/u.test(suffix.baseForm)
      && text.slice(v.start, suffix.end) === v.surface + suffix.surface ? v.baseForm : undefined;
    let replacement: string | undefined;
    for (const { noun, rest, ending, objectVerb } of choices) {
      if (observed.length !== noun.length || (particle !== rest[0] && (!passive || passive !== objectVerb))) continue;
      const tail = rest.slice(1);
      if (!text.startsWith(tail, predicate) || !ending.test(text.slice(predicate + tail.length, predicate + tail.length + 6))) continue;
      if (observed === noun || (replacement && noun !== replacement)) return;
      // 一般の複合語・別表記や、実際の物を置く・取る場面は文字列だけで訂正しない。
      if (/^(?:目途|白刃|正確|研鑚|研さん|気体|機体|成果|聖火|戦績|成績|公職|好奇|指揮|士気|自分自身|自身|地震|進化|深化|新規|心理|使命|生命|声明|生産|精算|清算)$/u.test(observed)
          || CONCRETE[observed]?.test(text.slice(Math.max(0, start - 20), end + 20))) return;
      replacement = noun;
    }
    if (replacement) return { end, replacement };
    return;
  }
}
