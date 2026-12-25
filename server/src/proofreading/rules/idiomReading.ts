import { Token } from '../../../../shared/src/types';
import { predicateAfterCase } from './idiomFragments';

// 読みは正用の名詞だけに与える。実際の文にある語は解析済みの読みを使い、
// 固有名詞、未知の読み、格助詞の前までで語が完結しないものは補完しない。
export const NOUN_READINGS: Readonly<Record<string, string>> = {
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
    const noun = /^[一-龠々]{2,4}(?=[をがのはに])/u.exec(stem)?.[0];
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
