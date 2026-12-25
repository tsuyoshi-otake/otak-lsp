import { Token } from '../../../../shared/src/types';
import { contextAround } from './idiomSlotUsage';
import { predicateForms } from './idiomVerbForms';

// 成句全体を知らなくても、同じ働きをする名詞と、その格を取る述語を組み合わせる。
// 名詞の意味が違えば同じ動詞でも必要な周辺語は異なる。誤った表記の一覧は持たない。
interface Relation {
  subjects: string[];
  actions: RegExp;
  context: RegExp;
}

const groups = new Map<string, Relation[]>();
const known = new Set<string>();
function group(nouns: string, particle: string, verbs: string, context: RegExp) {
  const subjects = nouns.split(' ');
  const forms = verbs.split(' ').flatMap(verb => predicateForms(verb).map(({ surface, after }) =>
    surface + (after ? '(?=' + after.source.slice(1) + ')' : '')));
  const actions = new RegExp('^' + particle + '(?:' + [...new Set(forms)].join('|') + ')', 'u');
  const relation = { subjects, actions, context };
  for (const word of subjects) {
    known.add(word);
    const key = word[0];
    const bucket = groups.get(key) ?? [];
    if (!bucket.includes(relation)) bucket.push(relation);
    groups.set(key, bucket);
  }
}

const setbacks = /撤退|窮|追い詰|危機|借金|破綻|難航|経営|資金|敗北|敗退|劣勢|逆転|崖っぷち|追及|失敗|不振|売上|不調|交渉|孤立|一転|失点|不正|損失|倒産|赤字|窮状|窮迫|困難|苦戦|失脚|敗戦|苦し|厳し|絶体絶命/u;
group('苦境 窮地 逆境 危機', 'に', '立たされる 追い込まれる 陥る 直面する 置かれる 見舞われる', setbacks);
group('危機 窮地 苦境 難局 逆境', 'を', '乗り切る 脱する 乗り越える 切り抜ける 免れる 逃れる', /救[済いうっ]|回避|逆転|機転|回復|一転|脱出|生還|危険|危機|対策|経営|支援|援助|無事|ぎりぎり/u);
group('反感 反発 失笑 顰蹙 不興 非難 不評 怒り', 'を', '買う 招く 呼ぶ 浴びる 受ける',
  /言動|態度|発言|失言|差別|冗談|皮肉|無礼|ふるまい|振る舞い|不適切|不公平|自慢|一方的|批判|反対|侮辱|失礼|無神経|非常識|不誠実|不満|強引/u);
group('非難 批判 攻撃 注目 羨望 称賛 嘲笑', 'の', '的になる 対象になる 的にされる',
  /発言|失言|言動|失敗|過失|行動|判断|批判|不満|支持|活躍|実績|才能|成功|記録|世間|一身|世論|不正|疑惑|メディア|差別/u);

const decision = /覚悟|決断|決意|失敗|挑戦|出発|退職|独立|困難|迷[いうっ]|迷わ|再起|不安|一大|覚え|強い|最後|ついに|いよいよ|とうとう|勇気|思い切|新たな|自信|腹を|危険|事態|問題|事故|万一|備え|準備/u;
group('覚悟 決意 決心 意思 方針 信念', 'を', '固める 貫く 示す 新たにする', decision);
group('万全 慎重 正確 安全 公正 必勝', 'を', '期す 期する', decision);
group('試行錯誤 創意工夫 研究開発', 'を', '続ける 重ねる 繰り返す 積み重ねる',
  /何度|苦労|改良|試作|開発|失敗|断念|工夫|挑戦|解決|完成|実験|課題|仲間|改善|見直|納得|諦め|繰り返|考案|難題|ついに/u);

const united = /協力|力を|勝利|優勝|一致|仲間|全員|一緒|連携|合同|支援|目標|団体|チーム|結束|団結|力を合わせ|一体|危機|協議|交渉|連帯|同僚|協調|協働|共同|互い|共通/u;
group('足並み 歩調 呼吸 目線', 'を', 'そろえる 揃える 合わせる', united);
const progress = /開発|解決|逆転|糸口|問題|打開|難題|困難|壁|障害|課題|成功|挑戦|発見|閉塞|状況|改革|停滞|市場|交渉|膠着|新規|新たな|革新|開拓/u;
group('突破口 活路 進路 新境地', 'を', '開く 切り開く 切り拓く', progress);
group('突破口 活路 糸口', 'を', '見いだす 見つける 探る', progress);
group('終止符', 'を', '打つ',
  /長年|現役|引退|最後|別れ|競技|生活|歴史|生涯|争い|対立|論争|決着|退任|解散|活動|関係|幕を|終わ|終結|閉幕/u);

const fear = /恐怖|寒気|凍|恐ろし|怖|不気味|怪談|足音|突然|暗闇|叫び声|背後|悲鳴|悪寒|ぞっと|ぞく|震え|緊張|驚|物音|静寂|冷た|戦慄|絶叫|衝撃|真っ暗|深夜/u;
group('背筋 心臓 全身', 'が', '凍る 凍りつく 震える', fear);
group('身の毛', 'が', 'よだつ 立つ', fear);
group('鳥肌', 'が', '立つ', fear);
group('血の気', 'が', '引く', fear);
group('目頭', 'を', '熱くする 押さえる ぬぐう',
  /感動|感激|感極|涙|泣|再会|家族|別れ|故郷|手紙|歌声|歌に|朗読|祈り|拍手|終演|優勝|表彰|受賞|喜び/u);
group('舌鼓', 'を', '打つ',
  /旬|食べ|味わ|味覚|食卓|ごちそう|料理|美味|おいし|絶品|名物|食材|香ばし|郷土|舌触り|風味|地元|名産|焼き|和食|刺身|新鮮/u);

const avoid = /表記|言葉遊び|なぞなぞ|固有名詞|という語|という名前|人名|地名|例文|誤字|入力|もじっ|商品名|見本|印字|原文|誤用|実際に|物理的|写真|図面|地図|住所|戸籍|規定|法令|条例|条文|契約書|医療|診察|検査|病院|症状|治療|動物|飼育|生物|楽器|吹奏楽|笛を吹|演奏/u;
const alternative = /^(?:苦情|苦労|苦痛|苦悩|苦戦|窮状|逆転|反対|反応|反論|反響|反省|背中|背骨|舌打ち|舌先|舌戦|目元|目尻|目線|目標|身の上|身の丈|身の回り|身の危険|足元|足音|足跡|足場|足腰|足首|手段|決定|安全性|試作品|意識|意向|意欲|運動|危険|血の涙|全体)$/u;

// 同じ名詞でも使い方が複数残るときは候補を決めない。
// 辞書で一語として成立する別の名詞や固有名詞・数詞は訂正しない。
export function matchNounRelation(text: string, start: number, tokens: readonly Token[], index: number) {
  const bucket = groups.get(text[start]);
  if (!bucket || tokens[index]?.start !== start || !tokens[index].isNoun()) return;
  let found: { phrase: string; replacement: string; end: number } | undefined;
  for (const { subjects, actions, context } of bucket) {
    for (const expected of subjects) {
      if (expected[0] !== text[start]) continue;
      const end = start + expected.length;
      const link = actions.exec(text.slice(end, end + 16))?.[0];
      if (!link) continue;
      const observed = text.slice(start, end);
      if (known.has(observed) || alternative.test(observed) || !/^[一-龠々ぁ-ゖ]+$/u.test(observed)) continue;
      let diff = 0;
      for (let n = 1; n < observed.length; n++) {
        if (observed[n] === expected[n]) continue;
        if (!/^[一-龠]$/u.test(observed[n]) || !/^[一-龠]$/u.test(expected[n])) {
          diff = 2;
          break;
        }
        diff++;
      }
      if (diff !== 1) continue;
      let j = index;
      while (j < tokens.length && tokens[j].end <= end) {
        const token = tokens[j];
        if (token.posDetail1 === '数' || (token.posDetail1 === '固有名詞' && token.baseForm !== '*') ||
            (j !== index && tokens[j - 1].end !== token.start) || token.surface !== text.slice(token.start, token.end)) break;
        j++;
      }
      if (j - index < 2 || tokens[j - 1].end !== end || tokens[j]?.start !== end) continue;
      // 名詞自体や連語の動詞を、意味を裏付ける周辺の証拠に数えない。
      const outside = contextAround(text, start, end + link.length).split(observed + link).join(' ');
      if (avoid.test(outside) || !context.test(outside)) continue;
      if (found && found.replacement !== expected) return null;
      found = { phrase: expected + link, replacement: expected, end };
    }
  }
  return found;
}
