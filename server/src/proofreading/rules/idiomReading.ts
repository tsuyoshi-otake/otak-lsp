import { Token } from '../../../../shared/src/types';

// 読みは正用の名詞だけに与える。実際の文にある語は解析済みの読みを使い、
// 固有名詞、未知の読み、格助詞の前までで語が完結しないものは補完しない。
const NOUN_READINGS: Readonly<Record<string, string>> = {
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
};

interface NounFrame {
  noun: string;
  rest: string;
  ending: RegExp;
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

export function indexIdiomReadings(forms: Iterable<{ stem: string; ending: RegExp }>) {
  const frames = new Map<string, NounFrame[]>();
  for (const { stem, ending } of forms) {
    const noun = /^[一-龠々]{2,4}(?=[をがのはに])/u.exec(stem)?.[0];
    if (!noun || !NOUN_READINGS[noun]) continue;
    const key = NOUN_READINGS[noun];
    const choices = frames.get(key) ?? [];
    choices.push({ noun, rest: stem.slice(noun.length), ending });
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
    if (token.start !== end || token.end - start > 4 || !HAN_WORD.test(token.surface)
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
    const modifier = particle === 'の' ? '' : MODIFIER.exec(text.slice(after, after + 10))?.[0] ?? '';
    let replacement: string | undefined;
    for (const { noun, rest, ending } of choices) {
      if (observed.length !== noun.length || particle !== rest[0]) continue;
      const tail = rest.slice(1);
      const predicate = after + modifier.length;
      if (!text.startsWith(tail, predicate) || !ending.test(text.slice(predicate + tail.length, predicate + tail.length + 6))) continue;
      if (observed === noun || (replacement && noun !== replacement)) return;
      // 一般の複合語・別表記や、実際の物を置く・取る場面は文字列だけで訂正しない。
      if (/^(?:目途|白刃|正確)$/u.test(observed)
          || CONCRETE[observed]?.test(text.slice(Math.max(0, start - 20), end + 20))) return;
      replacement = noun;
    }
    if (replacement) return { end, replacement };
    return;
  }
}
