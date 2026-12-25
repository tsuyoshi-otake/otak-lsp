import { HonorificError } from '../../../../shared/src/advancedTypes';

// 内外関係を本文だけで確定できない動作主体には、敬語の向きの確認を促す。
const SPEAKER = /(?:私(?:ども|たち)?|わたくし|わたし|僕|弊社(?:の[^、。]{1,14})?|当社(?:の[^、。]{1,14})?)(?:が|は|も|から|一人で|の(?:ほう|方)で)/gu;
const RESPECTED_SUBJECT = /(?:先生|教授|講師|恩師|委員長|座長|会長|学長|理事長|校長|館長|部長|所長|社長|店長|市長|お客様|ご家族)(?:が|は|も)/gu;
const DESTINATION = /(?:ご自宅|御自宅|そちら|貴社|会場|窓口|受付|庁舎|校舎|[室館店所宅席方面])(?:へ|に|まで)|へ/u;
const FOOD = /(?:弁当|菓子|食事|料理|食|茶|水|コーヒー|紅茶|酒|飲み物|食べ物|パン)(?:を|も)/u;
const FILLABLE_FIELD = /(?:名前|氏名|住所|連絡先|電話番号|所属|メールアドレス)(?:を|も)/u;
const FORM = /(?:申込書|申請書|届出書|フォーム|用紙|記入欄|この欄)/u;
const REQUEST_STEMS = 'お待ち|お預け|お座り|お掛け|おかけ|お召し上がり|お集まり|お立ち|お戻り|お入り|お受け取り|お書き|お読み|ご記入|ご確認|ご提出|ご参加|ご連絡|ご利用';
const BENEFIT_NOUNS = 'ご来場|ご来店|ご来館|ご来訪|ご参加|ご協力|ご出席|ご利用|ご確認|ご回答|ご提出|ご登録';
const DIRECTED_STEMS = 'おつなぎ|お繋ぎ|お返し|お聞き|お届け|お伝え|お渡し|ご説明|ご連絡|ご案内|ご相談|ご紹介';

interface Correction {
  replacement: string;
  contextual?: boolean;
}

interface DirectionPattern {
  expression: RegExp;
  suggest(match: RegExpMatchArray, before: string, after: string, documentPrefix: string): Correction | undefined;
}

function lastMatch(text: string, pattern: RegExp): RegExpMatchArray | undefined {
  let last: RegExpMatchArray | undefined;
  for (const match of text.matchAll(pattern)) last = match;
  return last;
}

export function subjectSide(before: string): 'speaker' | 'respected' | undefined {
  const speaker = lastMatch(before, SPEAKER);
  const respected = lastMatch(before, RESPECTED_SUBJECT);
  if (!respected) return speaker ? 'speaker' : undefined;
  if (!speaker) return 'respected';
  if (respected.index! < speaker.index!) return 'speaker';
  // 「私も、先生が書いた案を〇〇」の「先生が」は目的語を修飾する節の主語。
  const embedded = respected[0].endsWith('が') &&
    /[^、]{1,18}(?:た|る)[^、を]{1,14}を$/u.test(before.slice(respected.index! + respected[0].length));
  return embedded ? 'speaker' : 'respected';
}

const speakerSide = (before: string): boolean => subjectSide(before) === 'speaker';
const otherSide = (before: string): boolean => subjectSide(before) === 'respected';

// 「私が用意した物を召し上がりますか」のような連体節や相手への質問を除く。
function speakerStatement(before: string, after: string): boolean {
  if (!speakerSide(before) || /^(?:か|[？?]|ように|と(?:聞|尋|思|言))/u.test(after)) return false;
  const speaker = lastMatch(before, SPEAKER)!;
  const clause = before.slice(speaker.index! + speaker[0].length);
  return !/(?:した|する|したい|った|いた|けた|せた|ったら|れば|ですが|ますが|ので|のに)[^、]{0,20}(?:を|は|が|も|、)/u.test(clause);
}

function conjugatedPair(expression: RegExp, forms: Readonly<Record<string, string>>,
  scope: (before: string) => boolean, contextual = false): DirectionPattern {
  return {
    expression,
    suggest: ([word], before) => scope(before) ? { replacement: forms[word], contextual } : undefined
  };
}

const PATTERNS: DirectionPattern[] = [
  {
    // 「ます」以降の時制や否定は原文を保持する。
    expression: /(拝見|拝読|拝聴)なさい(?=ま[すしせ])/gu,
    suggest: ([, stem], before) => otherSide(before) ? {
      replacement: (stem === '拝見' ? 'ご覧' : stem === '拝読' ? 'お読み' : 'お聞き') + 'になり', contextual: true
    } : undefined
  },
  {
    expression: /申し上げ(まし[たて]|ます|ません)/gu,
    suggest: ([, suffix], before, after) => otherSide(before) && (/(?:と|そう)$/u.test(before) || after.startsWith('ように'))
      ? { replacement: 'おっしゃい' + suffix, contextual: true } : undefined
  },
  {
    expression: /参り(?=ま[すしせ])/gu,
    suggest: (_match, before) => otherSide(before) && /(?:へ|に|まで)$/u.test(before) &&
      !/(?:墓|お寺|寺院|仏前|墓地|神社|参拝|初詣|お宮|神宮|お堂)(?:へ|に|まで)$/u.test(before)
      ? { replacement: 'いらっしゃい', contextual: true } : undefined
  },
  {
    expression: /お目にかか(?=りま[すしせ]|っ[たて]|る|らな|れば)/gu,
    suggest: (_match, before) => otherSide(before) && /に$/u.test(before)
      ? { replacement: 'お会いにな', contextual: true } : undefined
  },
  {
    expression: /召し(?:上|あ)がり(ませんでした|まし[たて]|ます|ません)/gu,
    suggest: ([, suffix], before, after) => speakerStatement(before, after)
      ? { replacement: 'いただき' + suffix, contextual: true } : undefined
  },
  {
    expression: /ご存[じ知](です|でした)/gu,
    suggest: ([, suffix], before, after) => speakerStatement(before, after)
      ? { replacement: '存じており' + (suffix === 'です' ? 'ます' : 'ました'), contextual: true } : undefined
  },
  // ラ行特殊活用の敬語は「ます」の前がイ音便、「た・て」の前が促音便になる。
  {
    expression: /(おっしゃ|仰|いらっしゃ|なさ|くださ|下さ|ござ|御座)(り|る)(?=ま(?:す|し|せ))/gu,
    suggest: ([, stem]) => ({ replacement: stem + 'い' })
  },
  {
    // 「拝見になる」など、謙譲語の語幹に尊敬の「になる」を接続した形。
    expression: /(拝見|拝読|拝聴)(?=にな(?:っ[たて]|る|りま|らな|れば))/gu,
    suggest: ([word], before) => otherSide(before)
      ? { replacement: word === '拝見' ? 'ご覧' : word === '拝読' ? 'お読み' : 'お聞き', contextual: true } : undefined
  },
  {
    expression: /申し上げなさ(?=いま|っ[たて]|る|らな|れば)/gu,
    suggest: (_match, before) => otherSide(before) ? { replacement: 'おっしゃ', contextual: true } : undefined
  },
  {
    // 先方からの許可や機会を明示した場合、「させていただく」はそのまま残す。
    expression: /(拝見|拝読|拝聴|拝借|拝受)させて(?:いただ|頂)き(?=ま[すしせ])/gu,
    suggest: ([, stem], before) => /許可|許し|承諾|厚意|機会|お招き|特別に|ご配慮/u.test(before)
      ? undefined : { replacement: stem + 'し', contextual: true }
  },
  {
    expression: /申し上げし(?=ま[すしせ])/gu,
    suggest: () => ({ replacement: '申し上げ' })
  },
  {
    expression: /いたさせて(?:いただ|頂)き(?=ま[すしせ])/gu,
    suggest: () => ({ replacement: 'いたし', contextual: true })
  },
  {
    expression: new RegExp(`(${DIRECTED_STEMS})になさい(?=ま[すしせ])`, 'gu'),
    suggest: ([, stem], before, after) => otherSide(before) || /^ま(?:す|した)か/u.test(after)
      ? undefined : { replacement: stem + 'いたし', contextual: true }
  },
  {
    expression: /(おっしゃ|仰|いらっしゃ|なさ|くださ|下さ)(?:り|らっ)(?=た(?![いくさがかけ])|て)/gu,
    suggest: ([, stem]) => ({ replacement: stem + 'っ' })
  },
  {
    expression: /いらしっ(?=[たて])|ござらい(?=ま[すしせ])|おいでになりられ(?=[たて])|お目にかかりになっ(?=[たて])/gu,
    suggest: ([word]) => ({ replacement: word === 'いらしっ' ? 'いらし' : word === 'ござらい' ? 'ござい' :
      word.startsWith('おいで') ? 'おいでになっ' : 'お目にかかっ' })
  },
  {
    expression: /(くださ|下さ)ったれば/gu,
    suggest: ([, stem]) => ({ replacement: stem + 'れば', contextual: true })
  },
  {
    expression: /(?:拝見|拝読|拝聴|拝受|承知|承諾|承認|承服|拝察|拝借|拝観)(?:され|なさい)(?=ま[すしせ])/gu,
    suggest: ([word], before) => speakerSide(before)
      ? { replacement: word.replace(/(?:され|なさい)$/u, 'し'), contextual: true } : undefined
  },
  {
    // 「参る＋れる」は honorificComposition が丁寧語の末尾まで含めて扱う。
    expression: /(?:ご覧いたし|伺いなさい|申し上げられ|存じ上げられ|申され)(?=ま[すしせ])/gu,
    suggest: ([word], before) => {
      if (!speakerSide(before)) return undefined;
      const forms: Record<string, string> = {
        ご覧いたし: '拝見いたし', 伺いなさい: '伺い',
        申し上げられ: '申し上げ', 存じ上げられ: '存じ上げてい', 申され: '申し'
      };
      return { replacement: forms[word], contextual: true };
    }
  },
  conjugatedPair(/仰せになりました|仰せになります|仰せになった|仰せになって|仰せになる/gu,
    { 仰せになりました: 'お伝えしました', 仰せになります: 'お伝えします', 仰せになった: 'お伝えした',
      仰せになって: 'お伝えして', 仰せになる: 'お伝えする' }, speakerSide, true),
  {
    expression: /(拝読|拝聴|拝見)(?:して)?(ください|下さい)/gu,
    suggest: ([, stem, request]) => ({ replacement: (stem === '拝読' ? 'お読み' : stem === '拝聴' ? 'お聞き' : 'ご覧') + request })
  },
  {
    expression: /(?:くださっ|下さっ)て(いただき|頂き|いただい|頂い|いただく|頂く)/gu,
    suggest: ([, received], before) => /(?:から|より).*(?:を|も)$/u.test(before) ? { replacement: received } : undefined
  },
  {
    expression: /おらっしゃ(?=[らりるれろいっ])/gu,
    suggest: (_match, before) => otherSide(before) && DESTINATION.test(before)
      ? { replacement: 'いらっしゃ', contextual: true } : undefined
  },
  {
    expression: /(?:電話を|お電話を)お差し上げ(?=(?:いただ|頂)け)/gu,
    suggest: (_match, before) => /(?:私(?:ども|たち)?|弊社|当社|こちら)(?:へ|に)$/u.test(before)
      ? { replacement: 'お電話', contextual: true } : undefined
  },
  conjugatedPair(/申して|申した|申します|申しました|申さ|申す/gu,
    { 申して: 'おっしゃって', 申した: 'おっしゃった', 申します: 'おっしゃいます', 申しました: 'おっしゃいました', 申さ: 'おっしゃら', 申す: 'おっしゃる' },
    otherSide, true),
  conjugatedPair(/拝見(?:して|した|します|しました|しない|する)/gu,
    { 拝見して: 'ご覧になって', 拝見した: 'ご覧になった', 拝見します: 'ご覧になります', 拝見しました: 'ご覧になりました', 拝見しない: 'ご覧にならない', 拝見する: 'ご覧になる' },
    otherSide, true),
  conjugatedPair(/伺いまし(?:た|て)|伺います|伺った|伺って|伺わない|伺う/gu,
    { 伺いました: 'いらっしゃいました', 伺いまして: 'いらっしゃいまして', 伺います: 'いらっしゃいます', 伺った: 'いらっしゃった',
      伺って: 'いらっしゃって', 伺わない: 'いらっしゃらない', 伺う: 'いらっしゃる' },
    before => otherSide(before) && DESTINATION.test(before), true),
  conjugatedPair(/いただきました|いただきます|いただいた|いただいて|いただく/gu,
    { いただきました: '召し上がりました', いただきます: '召し上がります', いただいた: '召し上がった', いただいて: '召し上がって', いただく: '召し上がる' },
    before => otherSide(before) && FOOD.test(before), true),
  conjugatedPair(/いらっしゃいました|いらっしゃいます|いらっしゃいましょう|いらっしゃった|いらっしゃって|いらっしゃらない|いらっしゃる/gu,
    { いらっしゃいました: '伺いました', いらっしゃいます: '伺います', いらっしゃいましょう: '伺いましょう', いらっしゃった: '伺った',
      いらっしゃって: '伺って', いらっしゃらない: '伺わない', いらっしゃる: '伺う' },
    before => speakerSide(before) && DESTINATION.test(before), true),
  conjugatedPair(/ご覧になりました|ご覧になります|ご覧になった|ご覧になって|ご覧にならない|ご覧になる/gu,
    { ご覧になりました: '拝見しました', ご覧になります: '拝見します', ご覧になった: '拝見した',
      ご覧になって: '拝見して', ご覧にならない: '拝見しない', ご覧になる: '拝見する' }, speakerSide),
  {
    expression: /拝受して(?:ください|下さい)/gu,
    suggest: ([word], before) => FORM.test(before) && FILLABLE_FIELD.test(before)
      ? { replacement: 'ご記入' + word.slice('拝受して'.length) } : undefined
  },
  {
    expression: new RegExp(`(${REQUEST_STEMS})(?:いたして(ください|下さい)|いたします(?=よう(?:に)?お(?:願い|願ひ)))`, 'gu'),
    suggest: ([, stem, request], before) => ({
      replacement: (stem === 'お座り' && /(?:椅子|いす|席)に$/u.test(before) ? 'お掛け' : stem) + (request || 'くださいます')
    })
  },
  {
    expression: new RegExp(`(${DIRECTED_STEMS})(なさい(?:ました|ます)|なさっ[たて]|なさらない|なさる|くださいます)`, 'gu'),
    suggest: ([, stem, ending], before, after, documentPrefix) => {
      const phone = /^(?:おつなぎ|お繋ぎ)$/u.test(stem) && /担当(?:の者|者|部署)に$/u.test(before) &&
        /(?:お電話|お問い合わせ)(?:を?いただき)?ありがとうございます[。！!][^。！？]{0,56}$/u.test(documentPrefix) &&
        !/^[か？?]/u.test(after);
      if (!speakerSide(before) && !phone) return undefined;
      if (ending === 'くださいます') {
        // 自分が借りた物を返す場合など、受益者と動作主が文面から分かれることがある。
        return /(?:お?借り|借りた|お?預かり|預かった)/u.test(before) && /^(?:お返し|お届け|お渡し)$/u.test(stem)
          ? { replacement: stem + 'します', contextual: true } : undefined;
      }
      const suru = ending.replace(/^なさ(?:い|っ|ら|る)/u, inflection => inflection === 'なさる' ? 'する' : 'し');
      return { replacement: stem + (stem.startsWith('ご') ? 'いた' : '') + suru, contextual: phone };
    }
  },
  {
    expression: /おっしゃい(まし[たて]|ます|ません)/gu,
    suggest: ([, suffix], before, after) => /(?:と|そう)$/u.test(before) &&
      (speakerStatement(before, after) || /(?:私|わたし|わたくし)の名(?:前)?は[^、]{1,20}と$/u.test(before))
      ? { replacement: '申し' + suffix, contextual: true } : undefined
  },
  conjugatedPair(/おっしゃいました|おっしゃいます|おっしゃった|おっしゃって|おっしゃらない|おっしゃる/gu,
    { おっしゃいました: '申し上げました', おっしゃいます: '申し上げます', おっしゃった: '申し上げた',
      おっしゃって: '申し上げて', おっしゃらない: '申し上げない', おっしゃる: '申し上げる' }, speakerSide),
  {
    expression: new RegExp(`(${BENEFIT_NOUNS})して(くださ(?:います|る|り|っ[たて]|い)|下さ(?:います|る|り|っ[たて]|い))`, 'gu'),
    suggest: ([, stem, benefit]) => ({ replacement: stem + benefit, contextual: true })
  },
  {
    expression: /お申し上げ(ください|下さい)/gu,
    suggest: ([, request], before) => /(?:受付|窓口|係員|担当者)(?:へ|に)$/u.test(before)
      ? { replacement: 'お申し出' + request, contextual: true } : undefined
  }
];

export function detectHonorificDirectionPatterns(text: string): HonorificError[] {
  const errors: HonorificError[] = [];
  for (const pattern of PATTERNS) {
    for (const match of text.matchAll(pattern.expression)) {
      const start = match.index!;
      const documentPrefix = text.slice(Math.max(0, start - 120), start);
      // 除外テキストを埋めた空白や、別の文・発話から主体を引き継がない。
      const before = documentPrefix.split(/[。！？!?「」『』（）()\r\n]|[ \t　]+/u).pop() ?? '';
      if (match[0] === '申さ' && text.startsWith('れ', start + match[0].length)) continue;

      const end = start + match[0].length;
      const correction = pattern.suggest(match, before, text.slice(end, end + 4), documentPrefix);
      if (!correction) continue;
      errors.push({
        expression: match[0], errorType: correction.contextual ? 'inconsistent' : 'misuse', correction: correction.replacement,
        range: { start: { line: 0, character: start }, end: { line: 0, character: end } }
      });
    }
  }
  return errors;
}
