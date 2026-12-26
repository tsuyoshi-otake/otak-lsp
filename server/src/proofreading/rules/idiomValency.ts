import { Token } from '../../../../shared/src/types';
import { IDIOM_ALTERNATIVES, IDIOM_SCENES } from './idiomCollocations';
import { contextAround } from './idiomSlotUsage';
import { predicateForms } from './idiomVerbForms';

// 「何を」に対して強い制約を持つ動詞を、辞書の正用から拾う。
// 「見る」「する」「得る」など幅広い対象を取れる動詞は推測に使わない。
const CONCRETE = /^(?:握る|つかむ|掴む|つまむ|ひねる|挟む|曲げる|たたむ|絞る|噛む|かむ|噛みしめる|かみしめる|飲む|のむ|食べる|食らう|食う|すくう|掘る|干す|すする|ぬぐう|拭う|かぶる|浴びる|踏む|担ぐ|担う|盛る|巻く|蹴る|磨く|研ぐ|打つ|切る|振るう|投げる|刺す|射る|吐く|折る|削る|洗う|焼く|塗る|漬ける|注ぐ|被る|掲げる|振り上げる|投げ込む|片付ける|運ぶ|縫う|詰める|溶かす|倒す|差す|差し込む|乗り越える|くぐる|渡る|走る|飛ばす|散らす|張る|敷く|くむ|積む|結ぶ|立てる|崩す|埋める|背負う|取り出す|刻む|放つ|広げる)$/u;
const FIGURATIVE = /^(?:醸す|演じる|飾る|果たす|抱く|味わう|奏でる|交わす|唱える|喫する|覆す|発揮する|博する|込める|制する|遂げる|挑む|濁す|施す|尽くす|報いる|決め込む|切り開く|凝らす|鳴らす|膨らませる|たどる|潰す|すくめる|すり減らす|ひそめる|そばだてる|絞り出す|仰ぐ|くじく|浴びせる|突く|達成する|繰り返す|伸ばす|越える|擦る|通す|貫く|執る|固める|買う|売る|築く|奏する|強める|深める|払う|練る|惜しむ|残す|費やす|明かす|合わせる|授ける|脱する|着ける|引き受ける|仕掛ける|そろえる|開ける|上げる|下ろす|開く)$/u;

// 「混ぜる」のように辞書に現れない調理・工作の動詞も、物に限って用いる
// まとまりを再利用する。抽象的な意味のある「煮詰める」「練る」等とは分ける。
const MATERIAL_VERBS = '蒸す 茹でる ゆでる 煮る 炊く 揚げる すりつぶす 炒める 焙る 煮込む 切り刻む 混ぜる かき混ぜる かじる 吊るす 折り畳む 釣る ひっくり返す 巻き取る 掃く 縫い付ける 撫でる 彫る 削り取る ひっかく こする 包む 持ち運ぶ 積み込む 運び込む くり抜く';

// 語の意味で分類する。ここには特定の訂正先や誤った連語を持たない。
// 「口火」など字義のほかに特定の連語で用いる名詞では、実物を指す表現を除外する。
const BOUND = /^(?:物議|顰蹙|ひんしゅく|異彩|頭角|馬脚|難色|意表|正鵠|口火|火蓋|火ぶた|二の足|一矢|波風|地団駄|一翼|心血|終止符|先陣|揚げ足|横槍|横やり|目くじら|後塵|一世|太鼓判|後れ|脚光|場数|手ぐすね|本腰|雪辱|一肌|一石|胸襟|引導|一念|面目|出鼻|赤っ恥|啖呵|大見得|大目玉|大ぼら|舌鼓|苦汁|辛酸|苦杯|苦渋|苦楽|苦言|言質|禍根|機先|下馬評|牛耳|苦境|異議|異論|警鐘|火中の栗|画竜点睛|金字塔|有終の美|二の舞|同じ轍|白羽の矢|不退転の決意|全身全霊|生殺与奪の権|安堵の息|満面の笑み|蛍雪の功|不覚|不興|名残|見栄|横車|肩透かし|肩すかし|試行錯誤|命拾い|暗黙の了解)$/u;
const ABSTRACT = /^(?:[一-龠]{1,4}(?:感|念|義|心|意|誉|績|挙|業|敗|辱|権|責|志|慮|論|徳|言|情|才|敬|運|望|力|策|縁|信|識|憶|価|欲|熱|務|威|断|勢|名|憾|任|悔)|勝利|成功|困難|試練|決断|成果|屈辱|挑戦|反響|約束|友情|注目|名声|教訓|批判|信頼|期待|覚悟|決意|緊張|目標|可能性|機会|実績|影響|人気|非難|再会|親交|旧交|研鑽|経験|威信|歓声|賛辞|悲鳴|感銘|決着|真相|核心|反省|命運|連覇|念願|契機|課題|関係|気配|希望|挫折|栄冠|最善|突破口|活路|試行錯誤|野望|名誉|汚名|努力|功績|練習|感謝|未練|懸念|知恵|決心|目的|勝負|区切り|好機|動揺|反発|憎悪|不満|疑問|決別|敵意|興味|喜び|悲しみ|痛み|悔しさ|喜怒哀楽)$/u;
const AVOID = /(?:実際に|実物|そのもの|文字通り|字面|比喩|例文|誤用|言葉遊び|表現の|商品名|作品名|見出し|例示|駄洒落|語源|舞台装置|演劇|芝居|文法|辞書|単語|文字列|慣用句|ことわざ|意味で|という言葉|模型|機械|印刷|看板|装置|工具|測定|発掘|図面|人形|彫刻|材料|照明|台所|調理|献立|料理教室|登山(?!客|者|家|部員)|化学|建築|火薬|射撃|弓道|博物館|展示物|工作|農作業|石材|戦国|時代劇|甲冑|大道具|手術|肌の|人体|校正|音楽室|楽器|劇中)/u;
// 抽象名詞に対しては字義の狭い動作だけを対象にする。慣用的な意味も持つ
// 「掲げる」「刻む」等は定型性の高い目的語でだけ照合する。
const RESTRICTED = /^(?:醸す|演じる|博する|喫する|報いる|すくめる|そばだてる|ひそめる|くぐる|踏む|射る|絞る|縫う|敷く|塗る|掘る|浴びせる|浴びる|刺す|かむ|担ぐ|すする|巻く|噛む|煮る|結ぶ|折る)$/u;
const EXCEPTION = [
  /^(?:横槍を(?:受け|防|突)|大目玉を(?:もら|食)|脚光を(?:集|浴び|当て)|波風を(?:起こ|避け|立て|抑え|防)|一翼を(?:担|支え)|警鐘を(?:打|鳴ら|響かせ)|一矢を(?:射|放|報い))/u,
  /^(?:苦(?:杯|渋|汁)を(?:なめ|舐め|味わ|飲|のむ|かみしめ|噛みしめ)|面目を(?:守|保|潰|つぶ|失|施|果た|立て|示)|頭角を(?:あらわ|現|表)|物議を(?:呼|起こ|巻き|醸|かも|引き起こ)|心血を(?:注|そそ|傾け))/u,
  /^(?:意表を(?:突|つ|衝)|難色を(?:見せ|示|表)|後れを(?:取|と|挽回)|先陣を(?:切|務め|担|飾|争|競|任|行)|同じ轍を(?:踏|たど|辿|避け)|出鼻を(?:くじ|挫|折|押さえ)|異[論議]を(?:唱え|出|述べ|申|挟|はさ|受け|許|認め|封|退け|示|持|表明|申し立て))/u,
  /^(?:本腰を(?:入れ|据え)|場数を(?:踏|重ね|積|こな)|胸襟を(?:開|ひら|広げ)|苦言を(?:呈|受け|述べ|聞|言|吐|漏ら|口に|伝え)|下馬評を(?:覆|裏切|くつがえ|跳ね返)|苦境を(?:脱|乗り|打開|切り|救|しの|抜け|克服|耐え|越え)|試行錯誤を(?:繰り返|重ね|積|経|続け))/u,
  /^(?:.+(?:感|情|勢|声|撃|目|難|論|判|賛|告|響)を浴び|(?:歓声|悲鳴|賛辞|非難|批判|罵声|声援|拍手|注目)を浴び|(?:友情|信頼|関係|絆|約束|盟約|親交|旧交|契約|縁|同盟)を結|(?:知恵|勇気|力|対象|標的)を絞|(?:役割|主役|仕事|責任|一翼)を担|(?:試練|困難|経験)をくぐ|[一-龠]+を(?:噛|か)みしめ)/u,
];

type Row = ReturnType<typeof predicateForms>;
interface Target {
  phrase: string;
  row: Row;
  senses: typeof IDIOM_SCENES[number][];
}
interface ObjectEntry {
  bound: boolean;
  targets: Target[];
}

function sourceIndex(verbs: Set<string>) {
  const material = new Set(MATERIAL_VERBS.split(' '));
  const index = new Map<string, { verb: string; row: Row; material: boolean }[]>();
  for (const verb of new Set([...verbs, ...material])) {
    if (!material.has(verb) && !CONCRETE.test(verb) && !FIGURATIVE.test(verb)) continue;
    const bucket = index.get(verb[0]) ?? [];
    bucket.push({ verb, row: predicateForms(verb), material: material.has(verb) });
    index.set(verb[0], bucket);
  }
  return index;
}

// 同じ目的語で複数の慣用句が成立するとき、文中の手掛かりで一つに絞れない限り保留する。
function choose(targets: Target[], outside: string) {
  let found: Target | undefined;
  for (const target of targets) {
    if (target.senses.some(sense => sense.literal?.test(outside))) return;
    if (targets.length > 1 && !target.senses.some(sense => sense.cues.test(outside))) continue;
    if (found) return;
    found = target;
  }
  return found;
}

export function createValencyMatcher(words: Iterable<string>, modifier: RegExp) {
  const headwords = new Set(words);
  const known = new Set([...headwords, ...IDIOM_ALTERNATIVES]);
  const scenes = new Map<string, Target['senses']>();
  for (const scene of IDIOM_SCENES) {
    for (const phrase of scene.expressions.split(' ')) {
      const bucket = scenes.get(phrase) ?? [];
      bucket.push(scene);
      scenes.set(phrase, bucket);
    }
  }
  const objects = new Map<string, ObjectEntry>();
  const verbs = new Set<string>();
  for (const phrase of headwords) {
    const predicate = /[がにともで]([一-龠ぁ-ゖ]{1,8}[うぐくつすぶむる])$/u.exec(phrase)?.[1];
    if (predicate) verbs.add(predicate);
    const split = /^(.{1,9})を([一-龠ぁ-ゖ]{1,8}[うぐくつすぶむる])$/u.exec(phrase);
    if (!split) continue;
    const [, noun, verb] = split;
    verbs.add(verb);
    const bound = BOUND.test(noun);
    if (!bound && !ABSTRACT.test(noun)) continue;
    const entry: ObjectEntry = objects.get(noun) ?? { bound, targets: [] };
    entry.targets.push({ phrase, row: predicateForms(verb), senses: scenes.get(phrase) ?? [] });
    objects.set(noun, entry);
  }
  const sources = sourceIndex(verbs);
  const initials = new Set([...objects.keys()].map(noun => noun[0]));
  return (text: string, start: number, tokens: readonly Token[], tokenIndex: number) => {
    if (!initials.has(text[start])) return;
    const first = tokens[tokenIndex];
    if (!first || first.start !== start || first.posDetail1 === '固有名詞') return;
    const noun = /^([一-龠々ぁ-ゖ]{2,9}?)を/u.exec(text.slice(start, start + 10))?.[1];
    if (!noun) return;
    const entry = objects.get(noun);
    if (!entry) return;
    const gap = start + noun.length + 1;
    const adverb = modifier.exec(text.slice(gap, gap + 18))?.[0] ?? '';
    const at = gap + adverb.length;
    const candidates = sources.get(text[at]);
    if (!candidates) return;
    let i = tokenIndex;
    while (tokens[i]?.end <= at) i++;
    if (tokens[i]?.start !== at || tokens[i].posDetail1 === '固有名詞') return;
    for (const { verb, row, material } of candidates) {
      if (!entry.bound && !material && !RESTRICTED.test(verb)) continue;
      const observed = noun + 'を' + verb;
      if (known.has(observed) || EXCEPTION.some(pattern => pattern.test(observed))) continue;
      for (let n = 0; n < row.length; n++) {
        const { surface, after } = row[n];
        if (!text.startsWith(surface, at)) continue;
        const end = at + surface.length;
        if (after && !after.test(text.slice(end, end + 8))) continue;
        let j = i;
        while (tokens[j]?.end < end) j++;
        if (tokens[j]?.end !== end) continue;
        const outside = contextAround(text, start, end, 72).replace(text.slice(start, end), ' ');
        if (AVOID.test(outside)) return;
        const target = choose(entry.targets, outside);
        if (!target || !target.row[n]) return;
        if (!entry.bound && !material && !target.senses.some(sense => sense.cues.test(outside))) return;
        return { phrase: target.phrase, replacement: noun + 'を' + adverb + target.row[n].surface, end };
      }
    }
  };
}
