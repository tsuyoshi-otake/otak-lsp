import { Token } from '../../../../shared/src/types';
import { contextAround } from './idiomSlotUsage';
import { IDIOM_SAYINGS } from './idiomHeadwords';
import { IDIOM_ALTERNATIVES, IDIOM_SCENES } from './idiomCollocations';
import { predicateForms } from './idiomVerbForms';
import { predicateAfterCase } from './idiomFragments';
import { createIdiomSenseMatcher } from './idiomSenseMatcher';
import { matchDoubtSense } from './idiomBodyExpressions';
import { matchNounRelation } from './idiomNounRelation';
import { createPredicateSelection } from './idiomPredicateSelection';
import { createValencyMatcher } from './idiomValency';
import { createIdiomVoiceMatcher } from './idiomVoice';

// 正用の名詞・格・動詞のうち一つだけを入れ替える。失う情報の多い短い句には
// 意味の手掛かりを求め、異なる成句にもなる組み合わせは索引を作る時点で除外する。
interface Form {
  phrase: string;
  stem: string;
  ending: RegExp;
}

interface Frame {
  head: string;
  field: string;
  group: string;
  context?: RegExp;
  literal?: RegExp;
}

const FACE = '目 耳 眉 鼻 口 舌 顎 顔 頬 歯 唇';
const LIMB = '手 足 腕 肘 肩 膝 腰 背中 胸 腹 首';
const MOTION = '走らせ 歩かせ 転ばせ 飛ばせ 滑らせ 浮かせ 揺らせ 回らせ';
const IMPACT = '撃 討 放 撃ち放 穿';
const RAISE = '持ち上げ 引き上げ 起こし 立て 掲げ 持ち出し';
const FLUID = '油 水 汗 涙 酢 酒 塩 砂 泥 血 毒';
const SEAL = '札 印 版 板 章 券 紙 票 証';
const SHAPE = '輪 線 列 筋 点 面 棒 円 枠 帯';
const SURPRISE = /驚|びっくり|まさか|衝撃|信じ|仰天|思わず|突然|意外|予想|想像|予期|初めて|光景|思いも|思っても|知らせ|報せ|報告|聞い|聞く|聞き|発表|告げ|事実|知っ|見て|見た|見せ|目の当たり/u;
const DANGER = /危|恐|怖|事故|寸前|間一髪|思わず|突然|すれすれ|ぶつか|かけ|急に|あわや|ヒヤ|ひや|落ち|転び|飛び出|滑|崩れ|倒れ|脱線|衝突|迫っ|迫る|無事/u;
const CONTEST = /試合|競|勝|選手|敗|相手|対戦|強豪|名人|王者|強敵|強い|挑戦|決戦|争|首位|実力|互角|技術|記録|ライバル|準備|先に|先行|攻め|守り|先回り|対策/u;
const SURROUNDINGS = /料理|調理|食材|食事|野菜|包丁|鍋|火力|油絵|絵の具|着色|洗剤|塗料|塗装|工房|実験|実習|温度|栽培|植物|花壇|園芸|野鳥|羽根|動物|解剖|標本|医療|診察|治療|症状|手術|患者|筋肉|運動|体操|姿勢|ストレッチ|マッサージ|模型|人形|ぬいぐるみ|イラスト|似顔絵|彫刻|漫画|図案|描い|描く|デザイン|アニメ|キャラクター|比喩ではなく/u;
const FEELING = /思い|思わず|感動|感心|納得|なるほど|気付|気づ|合点|ひらめ|妙案|分かっ|わかっ|解決|答え|理由|説明|指摘|言葉|話を/u;
const WAIT = /期待|楽しみ|楽しみに|待ち|待っ|待つ|夢|希望|わくわく|ワクワク|うれし|嬉し|喜び|想像|思い描|心待ち|初めて|いよいよ|明日|前夜|出発|控え/u;
const FAILURE = /退|辞|閉|中止|終了|解散|断念|解消|撤|諦|あきらめ|別れ|分かれ|離れ|去る|去っ|廃|終え|最後|幕を|引退|決別|対立|不和|決裂|方針/u;
const DISPUTE = /論|批判|非難|怒|対立|騒動|口論|火種|事態|騒ぎ|悪化|けんか|喧嘩|炎上|混乱|反発|不満|発言|余計|謝罪/u;
const TROUBLE = /困|悩|迷|難|問題|事態|失|途絶|見つか|なく|無く|足り|打つ手|どう|不安|不明|選択|原因|分から|わから|不足|対応|解決|手段/u;

const FRAMES: Frame[] = [];

function frame(head: string, field: string, group: string, context?: RegExp, literal?: RegExp): void {
  FRAMES.push({ head, field, group, context, literal });
}

// 表情や身体反応。語尾を残すため、置き換える語群は活用語尾の直前までで指定する。
frame('首をかしげる', '首', '耳 胸 膝 口 腰 足 目 指', /疑|問|不思議|不可解|困惑|解せ|理解|納得|戸惑|奇妙|不審|おかし|腑に落ち|分から|わから/u);
frame('首を傾げる', '首', '耳 胸 膝 口 腰 足 目 指', /疑|問|不思議|不可解|困惑|奇妙|不審|解せ|納得/u);
frame('肩を落とす', '肩', '胸 腰 肘 膝 腕', /敗|落選|残念|失望|失敗|落胆|がっかり|がっくり|うなだれ|負け|無念|悔し|悲し/u);
frame('舌を巻く', '舌', '骨 頭 顎 歯 肩 肝', /感[心服動]|驚|仰天|圧倒|脱帽|すご|凄|見事|巧み|巧妙|絶妙|見惚|敬服|恐れ入|圧巻|卓越/u);
frame('耳が痛い', '痛', '重 辛 苦 熱', /指摘|忠告|図星|批判|注意|非難|反省|苦言|叱責|説教|お小言|戒め/u, /耳鼻|耳鳴|聴力|医|診察|風邪|中耳炎|飛行機|気圧|症状/u);
frame('愚痴をこぼす', '愚痴', '口 舌 耳 肩 胸 不満事', /つら|辛[いか]|苦労|残業|不満|くたび|悩み|疲れ|しんど|弱音|ぼや|同僚|上司/u);
frame('言葉を濁す', '言葉', '腰 胸 耳 手 膝 腕 舌 歯 顎', /明言|質問|聞か|尋ね|問わ|説明|返答|言いにく|答え|あいまい|曖昧|はぐらか|避け/u);
frame('啖呵を切る', '啖呵', '肩 頭 口 足 腕 腰', /威勢|豪語|勝[つ利]|挑発|強気|勢い|言い放|宣言|食ってかか|負けない/u, /傷|刃|包丁|はさみ|事故|痛み|手術|けが|剣|ナイフ|負傷/u);
frame('気を配る', '気', '木 記 期 器 機', /配慮|心配|注意|世話|体調|安全|健康|周囲|細か|細部|隅々|気遣|気遣い|気づか/u, /苗|木材|林業|配布|配付|植[え樹]|記念品|果樹|伐採/u);
frame('目を配る', '目', '芽', /周囲|注意|警戒|安全|見回|見張|観察|細部|監視|隅々|見守|まわり/u, /苗|種|作物|育て|植[え樹]|園芸|発芽|栽培|配布/u);
frame('機を逸する', '機', '気 期 器', /好機|機会|チャンス|頃合|好条件|タイミング|逃[しす]|待[ちっ]|出遅|失敗|手遅れ|遅すぎ/u);
frame('一目置く', '一目', '一目に', /評価|尊[敬重]|認め|実力|力量|技量|実績|実力者|敬意|才能/u, /碁盤|囲碁|碁石|目盛/u);
frame('手を打つ', '手を', '手に', /対策|防[止ぐ]|予防|未然|早め|事前|手遅れ|回避|解決|被害|悪化|先回り/u, /注射|鍼|針|釘|ボール|手術|麻酔|薬|ワクチン|掌/u);
frame('手も足も出ない', '出', '出さ', /相手|対戦|強豪|強敵|惨敗|圧倒|歯が立た|完敗|到底|難問|かなわ|実力差/u, /暴力|けんか|喧嘩|警告|殴|蹴/u);
frame('音を上げる', '音を上', '根を下 根を上', /我慢|苦し|耐え|疲[れ労]|根負け|投げ出|限界|諦め|あきらめ|つら[いく]|へとへと|過酷/u,
  /値段|物価|価格|料金|引き上げ|値上|売買|商品|土地|移植|根付|土壌|樹木|植物|鉢|農業/u);
frame('声を大にする', '大', '台 題 第', /主張|訴え|強調|叫|伝え|言いた/u);
frame('断腸の思い', '断腸', '団長', /苦渋|泣く泣く|無念|胸を痛め|断念|苦[し痛]|やむなく|辞退|決断|諦め|別れ|中止|手放/u,
  /団員|団体|楽団|使節|応援団|一座|消防団|劇団|団長[はがも]|率い/u);
frame('羽を伸ばす', '伸ば', '延ば', /休日|束の間|休暇|休み|仕事|旅行|息抜き|気分転換|温泉|休養|旅先|リゾート/u, /鳥|翼|模型|羽根|虫|昆虫/u);
frame('肝を冷やす', '冷や', '濡ら 湿ら 温め 冷ま 凍ら 乾か 焦が 流 冷却', DANGER);
frame('肝を冷やす', '肝', '胃 腎 腹 心臓 肺', DANGER);
frame('目を見張る', '見張', '引っ張 張 突っ張 引き張 見守 見開け', SURPRISE);
frame('目を丸くする', '目', FACE, SURPRISE);
frame('胸を躍らせる', '躍らせ', MOTION, WAIT);
frame('胸をなで下ろす', '下ろ', '戻 返 落 流 直', /安心|ほっと|ホッ|無事|間に合|助か|安堵|大丈夫|終わ|心配|問題|聞い|確認/u);
frame('眉をひそめる', 'ひそめ', 'すぼめ 縮め くぼめ しぼめ すくめ', /嫌|不快|不満|不審|批判|迷惑|常識|悪|失礼|乱暴|騒音|臭|におい|発言|行為|態度|様子|言葉|思わず|見て|聞い/u);
frame('肩を並べる', '肩', '肘 腕 膝 背中 腰 胸', CONTEST);
frame('頭を悩ませる', '悩ませ', '迷わせ 困らせ 戸惑わせ 苦しませ 悩まし', TROUBLE);
frame('膝を打つ', '打', IMPACT, FEELING);
frame('涙を呑む', '呑', '組 汲 踏 揉 挟 掴', /悔|敗|負け|破れ|勝|試合|落選|断念|諦|あきらめ|辞退|逃し|かなわ|及ば|届か|辛|つら|残念|我慢|耐え/u, /詩|泉|器|容器|グラス/u);
frame('腹を立てる', '立て', RAISE, /怒|腹立|失礼|態度|不満|ひど|不当|無礼|侮辱|理不尽|約束|発言|仕打ち|言い方|文句|反発/u);
frame('息を吹き返す', '吹き', '投げ 打ち 巻き 押し 振り 繰り', /命|回復|蘇|復活|活気|復調|救|再び|再開|奇跡|持ち直|意識|心臓|反撃|一時|一度/u);
frame('腕を鳴らす', '鳴ら', '響か 轟か 唸ら 震わ', CONTEST);
frame('口を滑らせる', '滑らせ', MOTION, /秘密|うっかり|つい|漏ら|内緒|誰にも|口止め|約束|話し|言っ|言い|言わ|ばれ|バレ|酒|酔|余計|黙っ|隠し/u);
frame('腰を抜かす', '抜か', '外 落 崩 飛ば ずら', SURPRISE);
frame('後ろ髪を引かれる', '引かれ', '押され 払われ つかまれ 握られ', /思い|気持ち|別れ|立ち去|帰|去っ|去る|残し|未練|名残|惜し|出発|後に/u, /髪型|美容|理容|事故|暴行/u);
frame('重い腰を上げる', '腰', LIMB, /やっと|ついに|ようやく|とうとう|やむなく|動き|着手|決心|決意|始め/u);
frame('胸を借りる', '胸', LIMB, CONTEST);
frame('歯を食いしばる', '食い', '噛み 咬み 結び かみ', /耐え|我慢|頑張|痛み|必死|こらえ|悔し|苦し|辛|つら|最後|乗り越え|踏ん張/u);
frame('歯が立たない', '立た', '届か 及ば 敵わ 通じ', CONTEST, /食べ|硬い|固い|かじ|噛|かむ/u);

// 勝負・評価・交渉・対立など、具体物の操作と区別する必要がある動詞。
frame('先手を打つ', '打', IMPACT, CONTEST);
frame('先手を打つ', '手', LIMB, CONTEST);
frame('火花を散らす', '散ら', '吹か 飛ば 放 灯 噴か', CONTEST, /花火|火薬|電気|電車|火災|火事|溶接|車輪|戦車|鉄道|エンジン|炎|爆発/u);
frame('勝負を挑む', '挑', '結 組 望 頼 掴', CONTEST);
frame('しのぎを削る', '削', '掘 切 彫 取 競', CONTEST);
frame('借りを返す', '返', '試 託 晴 戻 崩', CONTEST);
frame('苦杯を喫する', '杯', '皿 器 盃 酒 碗 茶', CONTEST);
frame('金字塔を打ち立てる', '塔', '台 柱 碑 像 壇 標 屋');
frame('白羽の矢が立つ', '矢', '弓 弦 槍 刀 剣 的 旗 矛', undefined, /武器|弓道|矢羽|矢筒|展示|武具/u);
frame('一目置く', '目', FACE, /実力|能力|力量|一流|腕前|技術|才能|実績|尊敬|認め|評価|存在|周囲|仲間|上司|同僚|先輩|後輩|誰も|誰から|誰より|さえ|でさえ/u);
frame('一肌脱ぐ', '肌', '袖 裾 襟 腕 皮 服 旗', /ため|助け|支援|応援|協力|頼|力に|手伝|救|困|仲間|友人|後輩|地域|くれ|もら/u);
frame('顔に泥を塗る', '泥', FLUID, /名誉|信頼|期待|恥|恩|世話|評判|代表|上司|先生|師|親|約束|裏切|失敗|汚名/u, /化粧|メイク|砂浜|日焼け|泥遊び|皮膚|肌|パック/u);
frame('火に油を注ぐ', '油', FLUID, DISPUTE, /消火|実際の火|燃料/u);
frame('一石を投じる', '石', '粒 岩 砂 球 玉 票', /議論|論争|社会|世間|問題|業界|論文|研究|常識|一連|疑問|提案|発言|制度|政策|現状|これまで|改革/u, /投票|選挙|野球|池|川|湖/u);
frame('一線を画す', '線', SHAPE, /他|違|区別|従来|過去|独自|明確|これまで|別の|一味|異な|既存|普通/u);
frame('太鼓判を押す', '判', SEAL);
frame('心血を注ぐ', '血', '汗 水 液 血液 涙 魂');
frame('白紙に戻す', '紙', '糸 布 板 色 絹', /計画|案|企画|決定|契約|交渉|約束|合意|方針|見直|最初|初め|一旦|いったん|撤回/u);
frame('看板を下ろす', '下ろ', '閉ざ 閉じ 畳 消', FAILURE);
frame('袂を分かつ', '袂', '襟 裾 袖 衿 服', FAILURE);
frame('鳴りを潜める', '潜め', '沈め 伏せ 鎮め 抑え', /最近|以前|当時|今|勢い|騒ぎ|一時|かつて|すっかり|急に|次第に|突然|以来|消え|話題|静か/u);
frame('音を上げる', '上げ', RAISE, /耐え|厳し|過酷|苦し|辛|つら|訓練|練習|限界|諦|弱音|根を|疲れ|大変|一日|初日/u, /楽器|音量|音階|演奏|音楽|周波数/u);
frame('途方に暮れる', '暮れ', '沈み 埋もれ 迷い 困り 呆れ', TROUBLE);
frame('羽を伸ばす', '伸ば', '転が 休ま 回 広げ', /休暇|休日|休み|のんびり|旅行|温泉|久しぶり|仕事|日頃|家族|ゆっくり|たまに|思い切り|存分/u, /鳥|昆虫|蝉|蝶|翼/u);
frame('道草を食う', '食', '吸 拾 洗 買 追', /学校|帰り|途中|帰宅|帰っ|帰る|歩い|寄り|遅れ|遅く|遅刻|下校|子供|子ども|友達/u, /採取|野草|牧場|草花|草食/u);
frame('腹をくくる', 'くく', 'しば 縛 括り直', /覚悟|決意|決心|決断|責任|いよいよ|とうとう|思い切|決め|挑戦|引き受け|もう|ついに/u);
frame('首をかしげる', 'かしげ', 'ましげ かじげ さしげ ねじげ ひしげ');
frame('手をこまねく', 'こまね', 'こまつ こまて こまぬけ こまげ こまさ');
frame('先を越される', '越され', '抜けられ 抜かされ 追い越され', CONTEST, /走|レース|道路|自動車|列車/u);
frame('心を鬼にする', '鬼', '獣 虎 蛇 龍 悪魔 魔物 修羅', /厳し|しかっ|叱|断|許さ|突き放|反対|我慢|諭|拒|見送|決め|教育|覚悟|処分|責任|指導|敢えて|あえて/u);
frame('身に染みる', '染み', 'にじみ 滲み しみ込み 染まり', /言葉|ありがた|有難|温かさ|優しさ|親切|苦労|厳しさ|大切さ|教え|孤独|重み|実感/u);
frame('油を売る', '売', '練 絞 煎 盛', /仕事|途中|サボ|さぼ|立ち話|無駄話|雑談|寄り道|遅刻|勤務|戻ら|上司|叱/u);
frame('波に乗る', '乗', '座 走 渡 浸', /流行|勢い|調子|人気|景気|連勝|成功|好調|成長|ブーム/u, /波乗り|海|サーフ|水上|船/u);
frame('歯止めをかける', '止め', '車 留め 型 切れ', /増加|上昇|減少|悪化|流出|低下|下落|暴走|被害|拡大|加速|少子|過疎|上がり|膨張/u);
frame('拍車をかける', '車', '子 手 動 節',
  /増[加水大幅産]|上昇|減少|悪化|流出|低下|下落|暴走|被害|拡大|加速|少子|過疎|上がり|膨張|混乱|混雑|激化|高騰|停滞|衰退/u,
  /音楽|楽譜|演奏|太鼓|リズム|メトロノーム|観客|喝采|客席|舞台/u);
frame('見切りをつける', '切り', '送り 直し 込み 納め', FAILURE);
frame('胸を痛める', '痛め', '痛めつけ 傷めつけ', /被害|犠牲|事故|事件|悲し|心配|ニュース|報道|様子|境遇|現状/u);
frame('胸を痛める', '胸', '棟');
frame('腰を抜かす', '腰', '越し');
frame('重い腰を上げる', '腰', '越し');
frame('腕を鳴らす', '鳴ら', '均 慣ら', CONTEST);
frame('腹をくくる', 'くく', '九九');
frame('心を許す', '許', '詐');
frame('心を許す', '許', '逃', /信じ|信用|安心|信頼|打ち解け|警戒|親し|友人|仲間|同僚|相手|次第に|少しずつ/u);
frame('輪を掛ける', '輪', '和 環', /より|さらに|一段と|以上に|一層|もっと|にも増して|前にも増して/u);
frame('音を上げる', '音', '根', /耐え|厳し|過酷|苦し|辛|つら|訓練|練習|限界|疲れ|大変|一日|初日/u);
frame('雲泥の差', '泥', '底 泡 石 土 砂 霧 岩 沼');
frame('鶴の一声', '鶴', '蔓 弦');
frame('氷山の一角', '角', '辺 端 片 欠 画');

// 格と述語の組み合わせが意味を限定する場合だけ短い語の取り違えを検討する。
frame('心血を注ぐ', '注', 'すす 濯 漱 雪');
frame('腹をくくる', 'くく', 'くぐ ぐく');
frame('鼻につく', 'つ', '就');
for (const word of ['めど', '目途', '目処', '決着', '折り合い', '目鼻']) {
  frame(word + 'がつく', 'つ', '突 就');
}
frame('取り返しがつかない', 'つか', '付け つけ 着け');
frame('声を大にする', '大', '大き 大い');
frame('お茶を濁す', '濁', 'にじ にこ');
frame('言葉を濁す', '濁', '曇ら', /答|返事|返答|聞か|尋ね|問[いわ]|質問|明言|発言|態度|について|話に|話題/u);
frame('味を占める', '占め', '締め 閉め 絞め');
frame('金字塔を打ち立てる', '打ち立て', '挙げ 上げ 掲げ', undefined, /建築|建設|遺跡|考古学|エジプト|ピラミッド|例[示にはと]|列挙|複数|[一二三四五六七八九何]つ/u);
frame('火花を散らす', '散ら', '照ら 晴ら 光ら', /競|試合|争|対戦|対立|強豪|ライバル|対抗|攻防|議論|論争|巡り|勝|相手|首位/u, /溶接|電気|撮影|花火/u);
frame('名誉を挽回する', '挽回', '返上', /敗|負け|挽回|取り戻|失[敗点態策っ]|汚[名点]|雪辱|再起|復帰|再挑戦|再戦|名誉回復|無実|汚れ|リベンジ|不振|屈辱/u,
  /称号|地位|辞退|役職|特権|賞を|受賞|授与|栄誉|汚名を返上/u);
frame('肩身が狭い', '狭', '細 短 浅 薄');
frame('図に乗る', '図', '頭', /調子|ほめ|褒め|ちやほや|持ち上げ|得意|成功|おだて|いい気|甘やか|増長|つけあが|自慢|舞い上が|連勝|無茶|横柄|傲慢|生意気/u,
  /帽子|鳥|小動物|猫|犬|実際に|上に/u);
frame('腹を割る', '割', '折', /本音|隠さず|話し|話せ|話す|意見|相談|打ち明け|語り|説明|対話|互い|率直/u);
frame('背に腹は代えられない', '代え', '変え 換え');
frame('一肌脱ぐ', '一肌', '人肌');
frame('一肌を脱ぐ', '一肌', '人肌');
frame('お鉢が回る', '鉢', '蜂 八');
frame('筋金入り', '入り', '要り 煎り 炒り');
frame('気を遣う', '気', '木 機 器 期', undefined, /建材|木材|樹木|森林|家具|木工|建築|薪/u);
frame('気を揉む', '気', '木 機 器 期', undefined, /木材|樹木|森林|木工|枝葉|苗木/u);
frame('息をのむ', '息', '意気 粋 域');
frame('息を呑む', '息', '意気 粋 域');
frame('喉から手が出る', '手', LIMB, /ほど|程|欲し|ほし/u);
frame('のどから手が出る', '手', LIMB, /ほど|程|欲し|ほし/u);
frame('腕によりをかける', 'より', '余り 寄り 縁り');
frame('腕によりを掛ける', 'より', '余り 寄り 縁り');
frame('足を引っ張る', '引っ張', '突っ張', /仲間|同僚|周囲|組織|チーム|全体|集団|互い|互角|業績|成長|発展|改革|進展|妨げ|迷惑/u,
  /蹴|踏ん張|床|壁|岩|筋肉|運動|水泳|体操|ストレッチ|両足|つま先/u);
frame('善は急げ', '善', '全 禅 膳 然');
frame('七転び八起き', '起き', '転び 倒れ ころび');
frame('棚からぼた餅', '餅', '雪 持ち 鉢 牡丹', undefined, /雪下ろし|降り|天気|降雪|積雪|雪かき/u);
frame('寝耳に水', '水', '見ず 観ず');
frame('豚に真珠', '真珠', '心珠 新珠 真樹', undefined, /養殖|生息|貝殻/u);
frame('焼け石に水', '水', '湯 熱湯 お湯 氷', undefined, /蒸気|サウナ|実験|調理|蒸し|温度|やけど|掛け|かけ|注[いぐぎ]/u);
frame('灯台下暗し', '暗し', '暮らし 暮し 闇し');
frame('知らぬが仏', '仏', '花 華');
frame('言わぬが花', '花', '仏 福');
frame('住めば都', '都', '都合 都市', /住めば都(?:合|市)(?:[」』。！？]|だ|です|と[言いは])/u);
frame('肝を潰す', '潰', '冷ま', /驚|びっくり|仰天|思いがけ|予想外|唐突|不意|突然|急に|真夜中|物音|飛び出|大声|悲鳴|一瞬|瞬間/u,
  /料理|調理|冷蔵|加熱|蒸し|鍋|煮[てたる]|焼[きくい]|温度|鶏|レバー/u);

// 同じ語尾を保てる同訓・送り仮名の誤りを、名詞の異なる見出しでも共有する。
// 文字通りの動作と解釈できる格や目的語は除く（首を斬る、胸を撃つ、命を賭けるなど）。
const PREDICATE_VARIANTS = new Map<string, string[]>([
  ['切', ['斬', '伐']], ['掛け', ['賭け']], ['巻', ['撒', '蒔']],
  ['振る', ['震る', '奮る']], ['借り', ['刈り', '狩り']], ['打', ['撃', '討']],
  ['許', ['許る']], ['利', ['機']], ['潜め', ['忍め']], ['明か', ['証']],
  ['痛', ['傷']], ['下が', ['下']], ['立', ['起']],
  ['撫で下ろ', ['撫で降ろ', '撫で卸']], ['なで下ろ', ['なで降ろ', 'なで卸']],
]);

// 同音・近音のうち他の語では置換できない字は、前後の成句の構造ごと制限する。
const SOUND_GROUPS = [
  '肩 型', '腹 原', '胸 棟', '眉 繭', '髪 紙 神', '腰 越し', '花 鼻', '後ろ髪 後ろ紙 後ろ神',
  '一目 一木', '首をか 首を貸', '手をこま 手を駒', '目 芽', '涙を呑 涙を蚤', '歯 葉', '肝を冷 肝を干',
  '疑 唄', '悩 脳', '下ろ 卸', '立 建', '打 撃 討', '売 瓜', '道 未知', '先 千', '判 版',
  '押 推', '心血 新血', '身 未', '注 接', '太鼓 太古', '白羽の矢 白羽の屋', '一石 一席',
  '乗 載', '鳴り 成り', '袂を分 袂を和', '拍車 白車 博者', '喫 吉', '塔 等', '越 濾', '削 消',
  '借り 狩り', '挑 跳', '塗 塁', '鬼 尾', '許 詐', '見切り 身切り', '途方 徒歩',
  '棒 簿', '釘 鍵', '簾 廉', '蜂 鉢', '泡 粟', '船 鮒', '泥 底', '坊主 坊図', '餅 持ち',
  '一線 一戦', '油を売 油を瓜', '急 磯', '灯台 東大', '杖 机', '稲穂 稲保',
  '耳に念仏 耳に年仏', '鶴 蔓', '一角 一画', '霹靂 霹歴', '焼け石 焼け医師', '陣 人', '階 回',
];

interface Candidate {
  form: Form;
  context?: RegExp;
  literal?: RegExp;
  spelling?: boolean;
  missingInitial?: number;
}

interface Match {
  end: number;
  replacement: string;
  phrase: string;
  contextual?: boolean;
}

const MODIFIER = /^(?:ふと|思わず|ぐっと|つい|うっかり|少し|もう一度|そっと|静かに|大きく|すっかり|しっかり|さらに|一層|強く|何度も|深く|大いに|ついに|とうとう|やっと|ようやく)/u;

const ADVERB = /^(?:[、，]?(?:何度も|幾度も|数多く|これまでに|着実に|一つずつ|これからも|たくさん|十分に|十分|しっかりと|しっかり|ゆっくりと|ゆっくり|見事に|どうにか|なんとか|大きく|さらに|ますます|一層|繰り返し|再び|ついに|やっと|ようやく|思わず|とっさに|じっと|何としても|数多く|もっと|いっそう|つくづく|深く|静かに|少しずつ|徐々に|じっくりと|長年にわたり|たっぷり|必ず|絶対に|一気に|すぐに|次々と|いくつも|うっかり|不意に)){1,2}/u;

// 正用句同士の混交。格と名詞が残り、同じ場面に属する別の成句の述語が続く場合を扱う。
// 述語の候補は名詞から引き、実際の活用形が決まるまで長い文脈の検索を行わない。
function createBlendMatcher(forms: ReadonlyMap<string, Form>, permitted: ReadonlySet<string>) {
  interface Choice {
    anchor: string;
    phrase: string;
    before: ReturnType<typeof predicateForms>;
    after: ReturnType<typeof predicateForms>;
    scene: typeof IDIOM_SCENES[number];
  }
  const byAnchor = new Map<string, Map<string, Choice[]>>();
  const inflections = new Map<string, ReturnType<typeof predicateForms>>();
  function inflect(verb: string) {
    if (!inflections.has(verb)) inflections.set(verb, predicateForms(verb));
    return inflections.get(verb)!;
  }
  for (const scene of IDIOM_SCENES) {
    if (scene.fragmentsOnly) continue;
    const entries = scene.expressions.split(' ').flatMap(phrase => {
      const parts = /^(.{1,7}?[をにが])(.{1,8})$/u.exec(phrase);
      if (!parts || !forms.has(phrase) || !inflect(parts[2]).length) return [];
      return [{ anchor: parts[1], verb: parts[2], phrase }];
    });
    const verbs = new Set([...entries.map(entry => entry.verb), ...(scene.actions?.split(' ') ?? [])]);
    for (const { anchor, verb, phrase } of entries) {
      const prefix = anchor.slice(0, 2);
      const anchors = byAnchor.get(prefix) ?? new Map<string, Choice[]>();
      for (const other of verbs) {
        if (permitted.has(anchor + other)) continue;
        const key = anchor + other[0];
        const choices = anchors.get(key) ?? [];
        choices.push({ anchor, phrase, before: inflect(other), after: inflect(verb), scene });
        anchors.set(key, choices);
      }
      byAnchor.set(prefix, anchors);
    }
  }

  return (text: string, start: number): Match | undefined => {
    const choices = byAnchor.get(text.slice(start, start + 2));
    if (!choices) return;
    const anchor = /^.{1,7}?[をにが]/u.exec(text.slice(start, start + 8))?.[0];
    if (!anchor) return;
    const gap = start + anchor.length;
    const adverb = ADVERB.exec(text.slice(gap, gap + 18))?.[0] ?? '';
    const verbStart = gap + adverb.length;
    const active = choices.get(anchor + text[verbStart]);
    if (!active) return;
    let found: Match | undefined;
    for (const { phrase, before, after, scene } of active) {
      for (let j = before.length - 1; j >= 0; j--) {
        const { surface, after: condition } = before[j];
        if (!text.startsWith(surface, verbStart)) continue;
        const end = verbStart + surface.length;
        if (condition && !condition.test(text.slice(end, end + 8))) continue;
        // 「目を向けられた」など、既に別の正しい用言として成立する表現を守る。
        const nearby = contextAround(text, start, end, 100);
        const outside = nearby.replace(text.slice(start, end), ' ');
        if (SURROUNDINGS.test(nearby) || scene.literal?.test(nearby) || !scene.cues.test(outside)) continue;
        const replacement = anchor + adverb + after[j].surface;
        if (found && (found.end !== end || found.replacement !== replacement)) return;
        // 連用形の後に別の動詞が続く場合は単独の活用より長い、文脈付きの解を優先する。
        found = { phrase, replacement, end, contextual: surface.length > 2 && /[いきぎしちびみり]ま[いくき]/u.test(surface) };
        break;
      }
    }
    return found;
  };
}

// 引用されたことわざの末尾を照合する。格や固定部分が十分に残る場合に限り、
// 語の交替・肯否の逆転・自他の取り違えを扱う。送り仮名や文語の異表記は残す。
function alteredConclusion(phrase: string, actual: string, common: number): boolean {
  if (common < 4 || common === actual.length || common === phrase.length) return false;
  const expected = phrase.slice(common);
  const seen = actual.slice(common);
  if (expected.length > 4 || seen.length > 4) return false;
  if (expected === 'たる' && seen === 'てる') return true;
  if (expected === 'ある' && seen === 'なし' && /度|回/u.test(phrase)) return true;
  if (expected === 'あり' && seen === 'のみ' && phrase.includes('あれば')) return true;
  if (expected === 'ず' && seen === 'える' && phrase.includes('を')) return true;
  if (/^(?:ならず|しかず)$/u.test(expected)) return /^[一-龠][ぁ-ゖ]{0,2}ず$/u.test(seen) && !/^(?:如|若)かず$/u.test(seen);
  if (/(?:す|る|う|く|む|ぶ|つ|ぬ|ぐ)$/u.test(phrase) && expected.length === 1) {
    return /^(?:[わかがさたなばまら]ず|[れせて]る|す)$/u.test(seen);
  }
  if (/^[をにがのはも]$/u.test(phrase[common - 1])) {
    if (/^[一-龠][ぁ-ゖ一-龠]{0,3}$/u.test(seen) && /^[一-龠]/u.test(expected)) return true;
  }
  return false;
}

// 引用の全体が一致する場合だけ、短い固定句の格や係助詞を照合する。
// 「猫の小判」のように通常の名詞句としても通る「の」は一律に直さない。
function changedMarker(phrase: string, actual: string, at: number): boolean {
  if (at < 1 || at >= phrase.length - 1 || phrase.length !== actual.length ||
      phrase.slice(at + 1) !== actual.slice(at + 1)) return false;
  const expected = phrase[at], observed = actual[at];
  if (expected === 'は') return observed === 'を' || (observed === 'に' && /て[一-龠][ぁ-ゖ]$/u.test(phrase));
  if (expected === 'の') return observed === 'を' || (observed === 'に' && /こそ|嶺|まま/u.test(phrase));
  if (expected === 'を') return /[がで]/u.test(observed) && /[一-龠ぁ-ゖ][ぶするよ]$/u.test(phrase);
  if (expected === 'に') return (observed === 'で' && phrase[at + 1] === 'は') ||
    (observed === 'の' && /ぬ.+なし$|^焼け石/u.test(phrase));
  return false;
}

function matchQuotedSaying(text: string, start: number, phrases: readonly string[], known: ReadonlySet<string>): Match | undefined {
  if (text[start - 1] !== '「' && text[start - 1] !== '『') return;
  const actual = /^([一-龠々ぁ-ゖァ-ヺー]{4,24})[」』]/u.exec(text.slice(start, start + 25))?.[1];
  if (!actual || known.has(actual) || text[start + actual.length] !== (text[start - 1] === '「' ? '」' : '』')) return;
  const around = contextAround(text, start - 1, start + actual.length + 1);
  if (/作品名|題名|タイトル|商品名|番組名|映画|漫画|ゲーム|もじり|もじっ|言葉遊び|誤用例|誤記例|パロディ/u.test(around)) return;
  let match: Match | undefined;
  for (const phrase of phrases) {
    if (Math.abs(phrase.length - actual.length) > 2) continue;
    let left = 1;
    while (left < phrase.length && actual[left] === phrase[left]) left++;
    if (changedMarker(phrase, actual, left) ||
        (phrase.length >= 6 && actual.length >= 6 && alteredConclusion(phrase, actual, left))) {
      if (match && match.phrase !== phrase) return;
      match = { end: start + actual.length, replacement: phrase, phrase, contextual: true };
      continue;
    }
    if (left < 2 || phrase.slice(-2) !== actual.slice(-2)) continue;
    let right = 2;
    const limit = Math.min(phrase.length, actual.length);
    while (right + left < limit && actual[actual.length - right - 1] === phrase[phrase.length - right - 1]) right++;
    if (left + right < 5 || left + right >= limit) continue;
    const before = actual.slice(left, -right), after = phrase.slice(left, -right);
    const changedCase = /^(?:から|に|へ|を|で)$/u.test(before) && /^(?:から|に|へ|を|で)$/u.test(after);
    if (!changedCase && (!/^[一-龠][一-龠ぁ-ゖ]{0,2}$/u.test(before) || !/^[一-龠][一-龠ぁ-ゖ]{0,2}$/u.test(after))) continue;
    if (match) return;
    match = { end: start + actual.length, replacement: phrase, phrase, contextual: true };
  }
  return match;
}

export function createIdiomMeaningMatcher(source: Iterable<Form>) {
  const forms = new Map(Array.from(source, form => [form.phrase, form]));
  const permitted = new Set([...forms.keys(), ...IDIOM_ALTERNATIVES]);
  const blend = createBlendMatcher(forms, permitted);
  const voice = createIdiomVoiceMatcher(permitted, ADVERB);
  const recover = createIdiomSenseMatcher(forms, ADVERB, SURROUNDINGS);
  const selectPredicate = createPredicateSelection(forms.keys(), ADVERB);
  const valency = createValencyMatcher(forms.keys(), ADVERB);
  const fallback = (text: string, start: number, tokens: readonly Token[], index: number) =>
    blend(text, start) ?? selectPredicate(text, start, tokens, index)
    ?? recover(text, start, tokens, index) ?? valency(text, start, tokens, index);
  const correct = new Set(Array.from(forms.values(), form => form.stem));
  const index = new Map<string, Map<string, Candidate[]>>();
  function add(key: string, candidate: Candidate): void {
    if (key.length < 2 || correct.has(key) || forms.has(key)) return;
    const prefix = key.slice(0, 2);
    const bucket = index.get(prefix) ?? new Map<string, Candidate[]>();
    const entries = bucket.get(key) ?? [];
    entries.push(candidate);
    bucket.set(key, entries);
    index.set(prefix, bucket);
  }
  for (const { head, field, group, context, literal } of FRAMES) {
    const form = forms.get(head);
    if (!form?.stem.includes(field)) continue;
    for (const word of group.split(' ')) {
      add(form.stem.replace(field, word), { form, context, literal });
    }
  }

  const sayings = new Set(IDIOM_SAYINGS);
  const quoted = new Map<string, string[]>();
  for (const phrase of sayings) {
    if (phrase.length < 4 || phrase.includes('如かず') && sayings.has(phrase.replace('如かず', 'しかず'))) continue;
    const prefix = phrase[0];
    quoted.set(prefix, [...(quoted.get(prefix) ?? []), phrase]);
  }
  const selected = new Set(FRAMES.map(frame => frame.head));
  for (const form of forms.values()) {
    const { phrase, stem } = form;
    const parts = /^(.+[をにが])(.+)$/u.exec(stem);
    if (parts && !/^(?:[首手口腹指腕胸足頭肩体身面髪刀骨膝舌掌]を[切打]|先手を打|(?:命|人生|全て|すべて|金|財産|身|勝負)を掛け|(?:油|水|種)を巻)/u.test(stem)) {
      for (const variant of PREDICATE_VARIANTS.get(parts[2]) ?? []) add(parts[1] + variant, { form, spelling: true });
    }
    // 視覚と聴覚の選択を別に扱っても、「芽」など同音の字の取り違えは照合する。
    if (selected.has(phrase) || sayings.has(phrase) || stem.length >= 5 || /^(?:[目耳]を疑う|一線|糠に|水の泡|鬼に金棒|猫に小判|渡りに船|高嶺の花|背水の陣)/u.test(phrase)) {
      for (const words of SOUND_GROUPS) {
        const [word, ...others] = words.split(' ');
        if (!stem.includes(word)) continue;
        // 「膝を打つ」のように文脈が必要な述語を、単なる同音字の置換で再登録しない。
        if (word === '打' && stem.endsWith('を打')) continue;
        const context = word === '肩' ? CONTEST : word === '腹' ? /怒|不満|覚悟|決意|決心|発言|失礼|約束|文句|態度/u : undefined;
        for (const other of others) add(stem.replace(word, other), { form, context });
      }
    }
    // 動詞の先頭が落ちたとき、格助詞の直後に他の語にならない送り仮名が孤立する。
    const part = /^(.{1,9}[をにが])([一-龠])([ぁ-ゖ]{1,4})$/u.exec(stem);
    if (part && !/^(?:し|い|き|み|れ|な|せ|かけ|つけ|あげ|もっ|で|こ|す|と|さ|た|あ|け|く|め|ま)$/u.test(part[3])) {
      add(part[1] + part[3], { form, missingInitial: part[1].length });
    }
    if (/[をにが][一-龠]$/u.test(stem) && selected.has(phrase)) {
      const contexts = FRAMES.filter(frame => frame.head === phrase && frame.context);
      for (const { context } of contexts) add(stem.slice(0, -1), { form, context });
    }
  }

  return (text: string, start: number, tokens: readonly Token[] = [], tokenIndex = 0): Match | undefined => {
    if (tokens[tokenIndex]?.start < start && tokens[tokenIndex].end > start && tokens[tokenIndex].posDetail1 === '固有名詞') return;
    const use = voice(text, start);
    if (use) return use;
    const doubt = matchDoubtSense(text, start);
    if (doubt) return doubt;
    const relation = matchNounRelation(text, start, tokens, tokenIndex);
    // 名詞の別解が競合した箇所では、別の照合方法でも一方だけを選ばない。
    if (relation === null) return;
    if (relation) return relation;
    const prefix = text.slice(start, start + 2);
    const phrases = text[start - 1] === '「' || text[start - 1] === '『' ? quoted.get(text[start]) : undefined;
    const saying = phrases && matchQuotedSaying(text, start, phrases, permitted);
    if (saying) return saying;
    const bucket = index.get(prefix);
    if (!bucket) return fallback(text, start, tokens, tokenIndex);
    let found: Match | undefined;
    for (const [key, candidates] of bucket) {
      const first = key.search(/[をにが]/u) + 1;
      let modifier = '';
      if (first && text.startsWith(key.slice(0, first), start) && !text.startsWith(key, start)) {
        const gap = start + first;
        modifier = MODIFIER.exec(text.slice(gap, gap + 8))?.[0] ?? '';
        if (!modifier && tokens[tokenIndex]?.start === start) {
          let particle = tokenIndex;
          while (tokens[particle]?.end < gap) particle++;
          if (tokens[particle]?.end === gap && tokens[particle].pos === '助詞') {
            const action = predicateAfterCase(text, tokens, particle);
            if (action > particle + 1) modifier = text.slice(gap, tokens[action].start);
          }
        }
      }
      const actual = modifier ? key.slice(0, first) + modifier + key.slice(first) : key;
      if (!text.startsWith(actual, start)) continue;
      const end = start + actual.length;
      const context = contextAround(text, start, end);
      for (const { form, context: required, literal, spelling, missingInitial } of candidates) {
        // 「頭にかぶる」のように、残りの仮名だけでも自立動詞になるなら補わない。
        if (missingInitial !== undefined) {
          const actionStart = start + missingInitial + modifier.length;
          let j = tokenIndex;
          while (tokens[j]?.end <= actionStart) j++;
          const action = tokens[j];
          if (action?.start === actionStart && action.isVerb() && action.posDetail1 === '自立' &&
              action.baseForm !== '*' && action.end >= end) continue;
        }
        // 動作や物の名前を置き換える際の字義用法の除外は、用字だけの誤りには適用しない。
        if (!spelling && !literal && SURROUNDINGS.test(context)) continue;
        if (!form.ending.test(text.slice(end, end + 6)) || literal?.test(context) || (required && !required.test(context))) continue;
        if (found && found.phrase !== form.phrase) return;
        const split = form.stem.search(/[をにが]/u) + 1;
        const replacement = modifier ? form.stem.slice(0, split) + modifier + form.stem.slice(split) : form.stem;
        found = { end, replacement, phrase: form.phrase };
      }
    }
    return found ?? fallback(text, start, tokens, tokenIndex);
  };
}
