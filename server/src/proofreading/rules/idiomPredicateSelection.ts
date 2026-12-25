import { Token } from '../../../../shared/src/types';
import { IDIOM_ALTERNATIVES, IDIOM_SCENES } from './idiomCollocations';
import { contextAround } from './idiomSlotUsage';
import { predicateForms } from './idiomVerbForms';

// 場面の近さとは別に、述語が要求する目的語・主語の性質を確認する。
// 例えば、感動する人の「胸」には、器具や物体を操作する動詞をそのまま使えない。
// 行為の辞書は目的語に依存させず、複合動詞・受身も他の見出しから再利用する。
const VERBS = {
  変形: 'ひねる うねる ねじる ゆがめる ねじ込む 押しつぶす 折り曲げる 丸める すぼめる 縮める すくめる 細める 締める 広げる 絞り取る 締め取る 曲げる つかめる 編む ほどく 削る 縮む 太まる 太る 薄める すり減る',
  移動: 'ぶら下がる 転げる 転がる 滑り込む 流れる 流れ出る 流し込む 踏み流す 踏み込む 飛び散る 飛び散らす 飛ばす 押し出す 振り回す 振り落とす 落とし込む 放つ 放り出す 飛び回る 泳ぐ 滑る 走る 沈む 沈める 見送る 持ち運ぶ 運び込む 転がす 膨れ上がる 盛り上がる 盛り上がらせる 座らせる 腰掛ける 逃げ込む 逃げ入れる 転がり込む 乗り入れる',
  加工: '煮る 煮付ける 焼く 炒める 盛る 盛り付ける 積み上げる 刻み込む 掘り出す 打ち込む 突き刺す 削る 研ぐ 切る 切りほどく 煮込む 干す 蒸す 絞る 吊る 掛ける 合わせる 閉める 綴じる 混ぜる 封じる',
  取得: '手に入れる 拾う 習う 学ぶ 受け取る 取り上げる 数える 借りる 引き取る 読み取る 買い取る 仕入れる 探す 集める すくう 拾い上げる 引き抜く',
  操作: '止める つまむ 透かす 透かせる 押す 押し込む 打ち込む 引っ張る 飛ばす 散らす 散らせる 見合わせる つかむ つかめる 巻く 握る 握りしめる 結ぶ 組み立てる 入れる 掘る 破る つかまえる すくい上げる ぶつける 動かす',
  変化: '発熱する 脱皮する 滑走する 脱線する 転倒する 回転する 反射する 発声する 反転する 変形する 沈没する',
  対人: '責める 捉える 褒める 怒る 触れる 刺す つつく 攻める 追う 匿う 追い払う 見張る 追い込む 誘う 話す',
  受身: '打ち込まれる 取り上げられる 引き上げられる 取り除かれる 突き上げられる 叩き込まれる 取り外される つかまれる 投げ込まれる 押される 引っ張られる ぶつけられる 運ばれる',
};

interface Restriction {
  nouns: RegExp;
  verbs: RegExp;
  kinds: (keyof typeof VERBS)[];
  exclude?: RegExp;
}

// 登録するのは意味に応じた正しい連語の範囲。同じ「打つ」でも字義が成立する
// 名詞には対象を広げず、誤りの側の動詞は上の行為群から照合する。
const RESTRICTIONS: Restriction[] = [
  { nouns: /^(?:胸|心|目|魂)を$/u, verbs: /^(?:打たれる|動かされる|奪われる|引かれる|洗われる)$/u, kinds: ['受身'] },
  { nouns: /^(?:耳|息|神経|緊張|気配)を$/u, verbs: /^(?:澄ます|ひそめる|潜める|詰める|とがらせる|そばだてる|研ぎ澄ます)$/u, kinds: ['変形', '操作'] },
  { nouns: /^(?:頬|ほっぺた|頬っぺた|胸|背筋|血の気|鳥肌|身の毛)が$/u, verbs: /^(?:落ちる|高鳴る|凍る|震える|引く|立つ|よだつ)$/u, kinds: ['移動', '変形'] },
  { nouns: /^(?:気|心|胸|思い|夢|期待|希望|覚悟|決意|決心)を$/u, verbs: /^(?:もむ|落とす|躍らせる|膨らませる|巡らす|決める|込める|許す)$/u, kinds: ['移動', '変形', '取得'], exclude: /胸を(?:締め|広げ|張)|気を(?:つけ|引|配)|心を(?:寄せ|締め|閉ざ|つか)|夢を(?:追|つか)|期待を(?:寄せ|集め)/u },
  { nouns: /^(?:腹|腰|肝|頭|知恵|身|退路|溝|一歩|考え|道|壁|足並み|息|力)[をもにが]$/u, verbs: /^(?:据える|潰す|ひねる|絞る|引く|断つ|深まる|踏み出す|切り開く|ぶつかる|そろえる|合わせる)$/u, kinds: ['変形', '移動', '加工', '操作'], exclude: /^(?:頭を(?:動か|押さえ|ぶつけ|打|抱え|ひね)|身を(?:ねじ|ひね|沈め|寄せ|隠|引き締め)|足並みを合わ|道を(?:走|閉|切り拓|横切)|力を(?:借り|込め|入れ|合わ|押し|絞|集め|結)|壁に(?:掛け|ぶつけ|押し|立て|打ち込)|腰を(?:落と|ひね|ねじ|曲げ|下ろ|動か|かけ|掛け)|腹を(?:押|つね|殴|切)|溝が広が)/u },
  { nouns: /^(?:目|注意|警戒|神経|気)を$/u, verbs: /^(?:配る|光らせる|尖らせる|とがらせる|払う|集中する)$/u, kinds: ['加工', '操作'], exclude: /^目を(?:動か|閉|開|細め|向け|合わせ|引|つむ|凝ら|そら|つぶ)/u },
  { nouns: /^(?:手|力|心|気持ち|足並み|呼吸)を$/u, verbs: /^(?:組む|合わせる|結ぶ|一つにする)$/u, kinds: ['変形', '操作'], exclude: /^(?:手を(?:握|引|動か|押|組|広げ|丸め|ひね|ねじ|曲げ|結|止め|差し出|つか|伸ば|掛け)|力を(?:合わ|込め|入れ|集め|結|押し)|心を(?:つか|捉え|合わ|動か|込め)|呼吸を(?:止め|合わ|整え))/u },
  { nouns: /^(?:ひんしゅく|顰蹙|反感|不興|非難|怒り|反発|恨み|失笑)を$/u, verbs: /^(?:買う|招く|呼ぶ|浴びる)$/u, kinds: ['取得', '加工'], exclude: /非難を(?:受け|浴び|集め)|反発を(?:受け|招)|怒りを(?:買|抑え|ぶつけ|込め|感じ)|恨みを晴ら/u },
  { nouns: /^(?:心|胸|目|頭|肝|記憶|脳裏)に$/u, verbs: /^(?:刻む|銘じる|留める|秘める|焼き付ける|浮かべる|描く)$/u, kinds: ['加工', '操作', '対人', '移動'], exclude: /^(?:胸に(?:しま|抱|押し|手を)|心に(?:決め|浮か|残|留め|響)|頭に(?:入れ|浮か|思い描)|目に(?:入れ|見え|触れ|映|留ま|止ま|付|つく|つい)|脳裏に(?:浮か|描))/u },
  { nouns: /^(?:危機|窮地|逆境|難局|苦境|危地|難|障害|行き詰まり)を$/u, verbs: /^(?:脱する|逃れる|切り抜ける|切り開く|乗り越える|乗り切る)$/u, kinds: ['変化', '移動', '変形'] },
];

const FALSE_CONTEXT = /文字通り|字義|誤用|誤りの例|例文|なぞなぞ|言葉遊び|商品名|人名|文法|語源|実物|実際に|装置|器具|機器|測定|体操|衣装の|歯科|整形|治療中|診察|身体測定|解剖|模型|人形|医療機器|部品|手術中|裁縫|編み物|水泳|実験台|筋トレ|ストレッチ|印刷|看板|姿勢|酸素|電力|空気圧|作用する力|器械|訓練用|武道|格闘|応急処置|発声法|運動中|火力|字面|比喩ではなく/u;

type Row = ReturnType<typeof predicateForms>;
interface SourceVerb {
  row: Row;
  index: number;
}

function verbIndex(words: string) {
  const forms = new Map<string, SourceVerb[]>();
  for (const word of new Set(words.split(' '))) {
    const row = predicateForms(word);
    for (let index = 0; index < row.length; index++) {
      const first = row[index].surface[0];
      if (!first) continue;
      const bucket = forms.get(first) ?? [];
      bucket.push({ row, index });
      forms.set(first, bucket);
    }
  }
  return forms;
}

const OBSERVED = new Map(Object.entries(VERBS).map(([kind, words]) => [kind, verbIndex(words)]));
interface Target {
  phrase: string;
  row: Row;
  rules: Restriction[];
  scenes: typeof IDIOM_SCENES[number][];
}

export function createPredicateSelection(headwords: Iterable<string>, modifier: RegExp) {
  const known = new Set([...headwords, ...IDIOM_ALTERNATIVES]);
  const index = new Map<string, Map<string, Target[]>>();
  for (const scene of IDIOM_SCENES) {
    for (const phrase of scene.expressions.split(' ')) {
      if (!known.has(phrase)) continue;
      const split = /^(.{1,8}?[をがもに])(.+)$/u.exec(phrase);
      if (!split) continue;
      const [, noun, verb] = split;
      const rules = RESTRICTIONS.filter(rule => rule.nouns.test(noun) && rule.verbs.test(verb));
      if (!rules.length) continue;
      const prefix = noun.slice(0, 2);
      const anchors = index.get(prefix) ?? new Map<string, Target[]>();
      const choices = anchors.get(noun) ?? [];
      let target = choices.find(t => t.phrase === phrase);
      if (!target) {
        target = { phrase, row: predicateForms(verb), rules, scenes: [] };
        if (!target.row.length) continue;
        choices.push(target);
      }
      target.scenes.push(scene);
      anchors.set(noun, choices);
      index.set(prefix, anchors);
    }
  }

  return (text: string, start: number, tokens: readonly Token[], tokenIndex: number) => {
    const anchors = index.get(text.slice(start, start + 2));
    if (!anchors) return;
    if (tokens[tokenIndex]?.start < start && tokens[tokenIndex]?.posDetail1 === '固有名詞') return;
    let best: { phrase: string; replacement: string; end: number } | undefined;
    let strength = 0;
    let ambiguous = false;
    for (const [noun, targets] of anchors) {
      if (!text.startsWith(noun, start)) continue;
      const gap = start + noun.length;
      const adverb = modifier.exec(text.slice(gap, gap + 18))?.[0] ?? '';
      const verbStart = gap + adverb.length;
      for (const target of targets) {
        for (const rule of target.rules) {
          for (const kind of rule.kinds) {
            for (const { row, index: n } of OBSERVED.get(kind)?.get(text[verbStart]) ?? []) {
              const { surface, after } = row[n];
              if (!text.startsWith(surface, verbStart)) continue;
              const end = verbStart + surface.length;
              if (after && !after.test(text.slice(end, end + 8))) continue;
              const original = noun + row[0].surface;
              if (known.has(original) || rule.exclude?.test(original)) continue;
              const nearby = contextAround(text, start, end, 72);
              if (FALSE_CONTEXT.test(nearby)) return;
              const outside = nearby.replace(text.slice(start, end), ' ');
              if (target.scenes.some(s => s.literal?.test(outside)) || !target.scenes.some(s => s.cues.test(outside))) continue;
              // 同じ活用を保てる候補を優先。名詞だけで正用が複数成立するなら候補を出さない。
              const sameForm = target.row[0].surface.slice(-1) === row[0].surface.slice(-1)
                && target.row[5].surface.endsWith('った') === row[5].surface.endsWith('った');
              const shared = target.row[0].surface[0] === row[0].surface[0];
              const kana = /^[ぁ-ゖ]+$/u.test(row[0].surface) && /^[ぁ-ゖ]+$/u.test(target.row[0].surface);
              const score = (shared ? 2 : 0) + (sameForm ? 2 : 0) + (surface.length >= 3 ? 1 : 0) + (kana ? 1 : 0);
              if (score < 1 || score < strength) continue;
              const replacement = noun + adverb + target.row[n].surface;
              if (strength === score && best && (best.end !== end || best.replacement !== replacement)) {
                ambiguous = true;
                continue;
              }
              if (!best || strength < score) {
                best = { phrase: target.phrase, replacement, end };
                strength = score;
                ambiguous = false;
              }
            }
          }
        }
      }
    }
    return ambiguous ? undefined : best;
  };
}
