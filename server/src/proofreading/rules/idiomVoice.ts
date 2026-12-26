import { contextAround } from './idiomSlotUsage';
import { predicateForms } from './idiomVerbForms';

// 成句としては存在する受け身や使役でも、文中の動作主と対象が逆になる場合がある。
// 正用の見出しから活用を展開し、役割を示す手掛かりがあるときのみ照合する。
interface Usage {
  phrases: string;
  source: '受身' | '使役' | '自動詞' | '受身の混同' | string[];
  cues: RegExp;
  exclude: RegExp;
}

const roles: readonly Usage[] = [
  {
    phrases: '頭を冷やす 肝を冷やす',
    source: '自動詞',
    cues: /論[争戦]|口論|議論|激論|争い|けんか|喧嘩|冷静|落ち着|反省|興奮|怒り|危険|危機|ひやり|はっと|驚[きい]/u,
    exclude: /熱[中湯]|発熱|氷|水|温度|解熱|冷蔵/u,
  },
  {
    phrases: '肩をすくめる 身をすくめる 首をすくめる',
    source: '自動詞',
    cues: /諦め|あきらめ|困惑|苦笑|指摘|言われ|失敗|恥ずか|戸惑|返答|返事|驚[きい]|恐れ|怖[いく]|おびえ|恐縮|寒さ/u,
    exclude: /運動|体操|肩こり|肩凝り|整体|リハビリ|手術/u,
  },
  {
    phrases: '目に焼き付ける 目に焼きつける 心に焼き付ける 心に焼きつける',
    source: '自動詞',
    cues: /光景|風景|景色|眺め|絶景|夜景|映像|瞬間|姿|記憶|思い出|しっかり|はっきり|忘れまい|二度と/u,
    exclude: /機械|塗装|写真機|フィルム|網膜|画面|液晶|ディスプレイ/u,
  },
  {
    phrases: '耳を澄ませる 耳をすませる',
    source: '自動詞',
    cues: /聞[こきいく]|聴[こきいく]|耳元|声|音|さえずり|静[寂か]|物音|気配|息遣い|ささやき|囁き/u,
    exclude: /水|濁[りるっ]|透明|澄んだ目|空気/u,
  },
  {
    phrases: '足を運ぶ 目を引く 興味を引く 関心を引く 注目を集める',
    source: '使役',
    cues: /自ら|みずから|自分で|自身で|自発的|自主的|人目|人々の|通行人|行き交|道行く|一際|ひときわ|鮮やか|奇抜|派手|色彩/u,
    exclude: /わざと|お願い|頼[んむみ]|させ|指示|命[じ令]|促[しす]|誘導|狙い|演出|仕向け|広告|部下に|客に|来場者に|作戦/u,
  },
  {
    phrases: '腕を鳴らす 腕を振るう 腕をふるう 力を振るう',
    source: '受身',
    cues: /活躍|出番|本番|試合|舞台|大会|実力|意気込|楽しみ|張り切|競技|腕前|腕試し|腕自慢|待ち構え/u,
    exclude: /関節|整体|医者|マッサージ|治療|医師|手首|いたずら|骨折|痛み|痛かった/u,
  },
  {
    phrases: '水に流す',
    source: '受身',
    cues: /仲直り|和解|許し合|謝罪|過去|過ち|いさかい|対立|恨み|確執|わだかまり|不和|遺恨|しこり/u,
    exclude: /災害|増水|洪水|川|大雨|雨水|下水|排水|流域|海|嵐|濁流|津波|洗[ういっ]|被害|無視|一方的|勝手に/u,
  },
  {
    phrases: 'うつつを抜かす 現を抜かす しびれを切らす 痺れを切らす 業を煮やす',
    source: '受身の混同',
    cues: /熱中|没頭|夢中|耽[りるっ]|ふけ[るっ]|遊[びぶん]|忘れ|待[つちった]|いつまでも|いつまで|連絡|返[信事答]|来な|遅[れいく]|進ま|我慢|痺れ|長時間|時間が/u,
    exclude: /医師|診察|しびれる|麻痺|手術|皮膚|神経|怪我|けが|症状/u,
  },
  {
    phrases: '見切りをつける 区切りをつける 折り合いをつける 決着をつける 目処をつける 目途をつける',
    source: '自動詞',
    cues: /判断|決[意定断心]|見込|見通し|将来|見切|断念|中止|終了|諦め|あきらめ|撤退|撤回|ついに|ようやく|やっと|話し合|交渉|合意|計画|検討|仕事/u,
    exclude: /足跡|筆跡|付着|付属|地面|焦げ/u,
  },
  {
    phrases: '口車に乗る 誘いに乗る',
    source: ['乗せる'],
    cues: /だまされ|騙され|言いくるめられ|丸め込まれ|うまい話に|巧みな話に|信用して|信じて/u,
    exclude: /自分の口車|彼を|彼女を|相手を|客を|人を|友人を|たくら|企[みむん]/u,
  },
  {
    phrases: '油を売る',
    source: ['注ぐ'],
    cues: /立ち話|長話|雑談|寄り道|サボ|さぼ|時間を潰|おしゃべり|暇つぶし/u,
    exclude: /火|炎上|対立|争い|騒ぎ|怒り|口論|議論|燃料|燃や|機械|給油|鍋|調理|揚げ|食材|油絵|料理|瓶|容器/u,
  },
  {
    phrases: '胸を貸す',
    source: ['借りる'],
    cues: /後進|弟子|新人|若手|後輩|初心者|教え子|見習い|子ども/u,
    exclude: /師匠に|先輩に|強豪に|上級者に|させてもら|お借り|学ぶ|教わ/u,
  },
  {
    phrases: '腹を割る',
    source: ['割く'],
    cues: /本音|語り合|話し合|率直|打ち明け|相談|隠さず|正直|対話|腹蔵|秘密|昔話/u,
    exclude: /刃物|刀|切腹|包丁|魚|調理|手術|傷|痛み/u,
  },
  {
    phrases: '腕を振るう',
    source: ['振る'],
    cues: /料理|献立|調理|厨房|手作り|手料理|得意の|もてな[しす]|ごちそう|腕前|実力を発揮|料理人|食事会/u,
    exclude: /手[を招]|合図|走[りるっ]|運動|体操|練習|ストレッチ|左右|上下|踊り|投球|投げ|振り子|前後|フライパン|鍋を/u,
  },
];

function alternatives(verb: string, source: Usage['source']): string[] {
  if (Array.isArray(source)) return source;
  const forms = predicateForms(verb);
  if (!forms.length) return [];
  switch (source) {
    case '受身': return [forms[7].surface + 'る'];
    case '使役': return [forms[1].surface + 'せる'];
    case '自動詞': return [verb.replace(/ける$/u, 'く').replace(/(?:ませる|める)$/u, 'む').replace(/やす$/u, 'える')];
    case '受身の混同': return [verb.slice(0, -1) + 'れる'];
  }
}

export function createIdiomVoiceMatcher(phrases: ReadonlySet<string>, adverb: RegExp) {
  type Variant = { phrase: string; head: string; before: ReturnType<typeof predicateForms>;
    after: ReturnType<typeof predicateForms>; usage: Usage };
  const byPrefix = new Map<string, Variant[]>();
  for (const usage of roles) {
    for (const phrase of usage.phrases.split(' ')) {
      if (!phrases.has(phrase)) continue;
      const split = Math.max(phrase.lastIndexOf('を'), phrase.lastIndexOf('に')) + 1;
      const head = phrase.slice(0, split), verb = phrase.slice(split);
      const key = head.slice(0, 2);
      const bucket = byPrefix.get(key) ?? [];
      for (const candidate of alternatives(verb, usage.source)) {
        if (candidate === verb) continue;
        bucket.push({ phrase, head, before: predicateForms(candidate), after: predicateForms(verb), usage });
      }
      byPrefix.set(key, bucket);
    }
  }
  return (text: string, start: number) => {
    const bucket = byPrefix.get(text.slice(start, start + 2));
    if (!bucket) return;
    for (const { phrase, head, before, after, usage } of bucket) {
      if (!text.startsWith(head, start)) continue;
      // 「目に焼き付いた」は自動詞でも成立する。直前の目的語を取るときだけ他動詞に直す。
      if (usage.source === '自動詞' && head.endsWith('に') &&
          !/を(?:しっかり|じっと|そっと|強く|深く|鮮明に|はっきり|きちんと|まぶたに)?$/u.test(text.slice(Math.max(0, start - 12), start))) continue;
      const offset = start + head.length;
      const modifier = adverb.exec(text.slice(offset, offset + 20))?.[0] ?? '';
      const at = offset + modifier.length;
      // 短い誤形が正しい活用の先頭に含まれることがある（振る／振るう）。
      if (after.some((form, j) => j < 7 && text.startsWith(form.surface, at) &&
          (!form.after || form.after.test(text.slice(at + form.surface.length, at + form.surface.length + 8))))) continue;
      // 否定・丁寧・過去を含む活用を維持し、さらに受身が重なる場合は断定しない。
      for (let j = 6; j >= 0; j--) {
        const form = before[j];
        if (!form || !text.startsWith(form.surface, at)) continue;
        const end = at + form.surface.length;
        if (form.after && !form.after.test(text.slice(end, end + 8))) continue;
        const around = contextAround(text, start, end, 56);
        const outside = around.replace(text.slice(start, end), ' ');
        if (!usage.cues.test(outside) || usage.exclude.test(outside) ||
            /ことわざ|慣用句|例文|誤用|比喩|文字どおり|という表現|言い回し|と言わ[れな]/u.test(outside) ||
            (usage.source !== '自動詞' && /様が|先生[はが]|[社部会]長[はが]|陛下|閣下/u.test(outside))) continue;
        if (phrase === '胸を貸す' && !/育て|指導|教え[るたて]|鍛え|稽古をつけ|相手を務め/u.test(outside)) continue;
        return { phrase, replacement: head + modifier + after[j].surface, end, contextual: true };
      }
    }
  };
}
