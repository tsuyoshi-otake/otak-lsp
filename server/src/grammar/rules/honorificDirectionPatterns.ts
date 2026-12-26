import { HonorificError } from '../../../../shared/src/advancedTypes';

// 内外関係を本文だけで確定できない動作主体には、敬語の向きの確認を促す。
const SPEAKER = /(?:(?:私(?:ども|たち)?|わたくし|わたし|僕)(?:と(?:同僚|上司|部下|同級生|家族|友人|仲間)|[二三四五六七八九十0-9０-９]+人)?|(?:弊社|当社)(?:の[一-龠ァ-ヶー]{1,14})?)(?:が|は|も|から|一人で|の(?:ほう|方)で)/gu;
const RESPECTED_SUBJECT = /(?:先生|教授|講師|恩師|教官|指導教員|顧問|先輩|委員長|座長|会長|学長|総長|理事長|学院長|校長|館長|部長|所長|社長|専務|常務|取締役|店長|市長|知事|大使|ご家族|ご両親|(?:お客|お得意|お[父母]|皆)(?:様|さま)|(?:来賓|主賓|招待客|取引先|お越し|来場|来店|出席|参加|利用|訪問|招待|来訪者|利用者|参加者)(?:の|された|なさった)方)(?:が|は|も)/gu;
const DESTINATION = /(?:ご自宅|御自宅|そちら|貴社|会場|窓口|受付|庁舎|校舎|仕事場|部屋|自宅|研究室|[室館店所宅席方面])(?:へ|に|まで)|へ/u;
const FOOD = /(?:弁当|菓子|食事|料理|食|茶|水|コーヒー|紅茶|酒|飲み物|食べ物|パン|お昼|デザート|果物|生魚|刺身|ご飯|サラダ|スープ|お肉)(?:を|も)$/u;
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
  // 「弊社の部長は」のように、役職が自社側の主語の一部なら組織を優先する。
  if (respected.index! >= speaker.index! && respected.index! < speaker.index! + speaker[0].length) return 'speaker';
  const last = respected.index! < speaker.index! ? speaker : respected;
  const clause = before.slice(last.index! + last[0].length);
  // 「先生が私から資料を受け取る」の「私から」は受け渡しの起点。
  if (last === speaker && last[0].endsWith('から') && /^[^、がはを]{1,16}を[^、がはを]{0,18}$/u.test(clause)) return 'respected';
  // 「先生は私が書いた本を」「私は先生が書いた本を」の両方で、連体節の主語を除く。
  const embedded = last[0].endsWith('が') &&
    /^(?:[^、がは]{1,18}(?:た|る)|ご(?:持参|指定|希望|用意|提供|提出|注文|依頼)の)(?:[^、をがは]{1,14}(?:を|の中から)[^、がは]{0,12}|(?:前|時|とき|頃|ころ|際|後|あと)(?:で|に|には|から)?、?[^、は]{0,24})$/u.test(clause);
  return (last === speaker) !== embedded ? 'speaker' : 'respected';
}

const speakerSide = (before: string): boolean => subjectSide(before) === 'speaker';
const otherSide = (before: string): boolean => subjectSide(before) === 'respected';

/** 発話者側の行為で、対象や受益関係が明らかなときの連用形。 */
export function humbleAction(stem: string, before: string): string | undefined {
  if (stem === 'おいで' && /(?:のもと|の所|のところ|ご自宅|貴社)(?:に|へ)(?:[一-龠]{1,6}のために?)?(?:徒歩で|車で|直接)?$/u.test(before)) return '参り';
  if (stem === 'お借り' && /(?:先生|教授|お客様|貴社|先輩)(?:から|に)[^、はがを]{1,12}を[^、はがを]{0,8}$/u.test(before)) return '拝借し';
  if (stem === 'お聞き' && /(?:お客様|先生|貴社|ご本人|お取引先)から[^、がは]{1,16}を(?:詳しく|直接|改めて)?$/u.test(before)) return '伺い';
  if (stem === 'お書き' && /(?:氏名|住所|名前|宛先|電話番号|連絡先|内容)を(?:用紙|申込書|書類|記入欄|欄|フォーム)に$/u.test(before)) return '記入いたし';
  if (stem === 'お読み' && /(?:いただいた|くださった|賜った|頂戴した|から届いた)[^、がはを]{1,14}を[^、はがを]{0,8}$/u.test(before)) return '拝読し';
  if (stem === 'ご出席' && /(?:会|式|大会|会合|会議|式典|集会|懇談|研修|セミナー)に$/u.test(before)) return '出席いたし';
  if (stem === 'ご連絡' && /(?:お客様|貴社|先生|取引先)(?:に|へ)[^、がは]{0,20}(?:を|で)$/u.test(before)) return 'ご連絡いたし';
  if (/^(?:お越し|おいで|お見え)$/u.test(stem) && DESTINATION.test(before)) return '伺い';
  if (stem === 'お会い' && /に(?:初めて|直接|ようやく|久しぶりに)$/u.test(before)) return 'お目にかかり';
  if (stem === 'お帰り' && /(?:弊社|当社|自社|勤務先|仕事場|事務所|職場|社内|会社|本社)(?:に|へ)$/u.test(before)) return '戻り';
  if (stem === 'お受け取り' && /(?:いただいた|頂いた|くださった|送付された|賜った)[^、はがを]{1,12}を[^、はがを]{0,8}$/u.test(before)) return '拝受し';
  if (stem === 'お読み' && /(?:先生|教授|講師|恩師|お客様|社長|先輩)[のが](?:お書きになった|書かれた|著された|執筆された|出版された)?[^、はがを]{1,14}を$/u.test(before)) return '拝読し';
  if (stem === 'お聞き' && /(?:講演|講義|演説|ご挨拶|お話|演奏|ご説明|ご報告|スピーチ)を[^、はがを]{0,10}$/u.test(before)) return '拝聴し';
  return undefined;
}

// 「伺い」「ください」「お読みになり」など、「た」「て」の前で促音便になる形を扱う。
function beforeTeTa(stem: string): string {
  if (stem === '伺い' || stem.endsWith('り') || /(?:なさい|ください|いらっしゃい)$/u.test(stem)) return stem.slice(0, -1) + 'っ';
  return stem;
}

function isUncertainSubject(before: string, after: string): boolean {
  // 「私は…と聞いた」では「私」は聞き手になり得る。「弊社の職員が…と聞いた」では職員が動作主。
  if (/^と聞/u.test(after) && /(?:弊社|当社)の[一-龠ァ-ヶー]{1,14}が$/u.test(lastMatch(before, SPEAKER)?.[0] ?? '')) return false;
  return /^(?:か|[？?]|ように|と(?:聞|尋|思|言))/u.test(after);
}

// 「私が用意した物を召し上がりますか」のような連体節や相手への質問を除く。
function speakerStatement(before: string, after: string): boolean {
  if (!speakerSide(before) || isUncertainSubject(before, after)) return false;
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
    // 話し手への動作を表す謙譲形。「先生は校長にご説明しました」など第三者に向けたものは残す。
    expression: /(お教え|お貸し|お書き|お伝え|お渡し|お見せ|お探し|お選び|お待ち|お帰り|ご説明|ご案内|ご紹介|ご注文|ご連絡)(?:いた)?し(?=ま[すしせ])/gu,
    suggest: ([, stem], before, after) => {
      if (!otherSide(before) || /^(?:ます|ました)か/u.test(after) || /私(?:ども|たち)?のために/u.test(before)) return;
      if (!/(?:私(?:ども|たち)?|わたくし|弊社|当社|当店|こちら)(?:に|へ|が|の)[^、は]{0,28}$/u.test(before) ||
          /(?:様|さま|先生|先輩|教授|社長|校長|さん|氏)(?:に|へ)/u.test(before)) return;
      return { replacement: stem + 'になり', contextual: true };
    }
  },
  {
    expression: /(お伺いし|申し上げ|頂戴し|伺っており|伺い|参り|持参し|拝借し)(まし[たて]|ます|ません)/gu,
    suggest: ([, stem, ending], before, after) => {
      if (!otherSide(before) || /^[か？?]/u.test(after) ||
          !/(?:私(?:ども|たち)?|わたくし|当店|弊社|当社|こちら)(?:に|へ|の|から|が)[^、は]{0,28}$/u.test(before)) return;
      const object = /を[^、はがを]{0,10}$/u.test(before);
      let target: string | undefined;
      if (stem === 'お伺いし' && object) target = 'お尋ねになり';
      if (stem === '申し上げ' && object && /私(?:ども|たち)?に/u.test(before)) target = 'お話しになり';
      if (stem === '頂戴し' && object && /から/u.test(before)) target = 'お受け取りになり';
      if (stem === '持参し' && object) target = 'お持ちになり';
      if (stem === '拝借し' && object) target = 'お借りになり';
      if (!object && /(?:へ|まで|に)(?:直接|わざわざ|自ら)?$/u.test(before)) {
        if (stem === '伺い' && !/こちらに$/u.test(before)) target = 'お越しになり';
        if (stem === '参り') target = 'おいでになり';
      }
      if (stem === '伺っており' && /(?:に|へ|まで)/u.test(before)) target = 'いらっしゃい';
      return target ? { replacement: target + ending, contextual: true } : undefined;
    }
  },
  {
    expression: /存じ上げてい(ます|ました)/gu,
    suggest: ([, ending], before) => otherSide(before) && /を[^、がはを]{0,12}$/u.test(before)
      ? { replacement: ending === 'ます' ? 'ご存じです' : 'ご存じでした', contextual: true } : undefined
  },
  {
    // 動作主と相手側の受け渡しが明示されたとき、語尾の時制・否定を維持して語幹を変える。
    expression: /(差し上げ|拝受し|拝借いたし|ご覧に入れ|お見せし|お持ち(?:いた)?し|お出しし|伺[いっ]|いたし|お[りっ]|存じ上げ)(まし[たて]|ます|ません|た(?![いく]|けれ|かっ|が[るりっ])|て)/gu,
    suggest: ([, form, ending], before, after) => {
      if (!otherSide(before) || /^(?:か|[？?])/u.test(after)) return;
      const plain = ending.length === 1;
      const stem = form === 'おっ' ? 'おり' : form === '伺っ' ? '伺い' : form;
      const receiver = /(?:私(?:ども|たち)?|わたくし|弊社|当社|こちら)(?:の[^、がはにへ]{1,8})?(?:に|へ|まで|から|で|が)/u.test(before);
      let target: string | undefined;
      const object = /を[^、がはを]{0,10}$/u.test(before);
      if (receiver && stem === '差し上げ' && object) target = 'ください';
      if (receiver && stem === '拝受し' && object && /(?:から|私が)/u.test(before)) target = 'お受け取りになり';
      if (receiver && stem === '拝借いたし' && /(?:用意|準備|提供|貸出)した[^がは]{1,14}を/u.test(before)) target = 'お使いになり';
      if (receiver && (stem === 'ご覧に入れ' || stem === 'お見せし') && object) target = 'お見せになり';
      if (receiver && (stem === 'お持ちいたし' || stem === 'お持ちし') && /を$/u.test(before)) target = 'お持ちになり';
      if (receiver && stem === 'お出しし' && /を(?:直接|すぐに|自ら)?$/u.test(before)) target = 'お出しになり';
      if (receiver && stem === '伺い' && /(?:道|道順|行き方|場所|時間|時刻|料金|値段|価格|予定|理由|事情|氏名|名前|住所|連絡先)を$/u.test(before)) target = 'お尋ねになり';
      if (receiver && stem === 'いたし' && /(?:注文|予約|申請|手続き|手続|相談|申込|申し込み|登録|質問|支払い|助言|指導|説明|忠告)を[^、はがを]{0,10}$/u.test(before)) target = 'なさい';
      if (stem === 'おり' && /(?:ロビー|待合室|入口|入り口|玄関|会場|部屋|客席|自宅|教室|事務所|会議室|受付|控室|席|そば|近く|前|隣)に$/u.test(before)) target = 'いらっしゃい';
      if (stem === '存じ上げ' && /(?:出身地|出身校|生年月日|旧姓|本名|氏名|誕生日|住所|職業|経歴|事情|理由|経緯|予定|年齢|連絡先|専門)を(?:既に|すでに|前から)?$/u.test(before) && /^(?:ます|ました|た)$/u.test(ending)) {
        return { replacement: ending === 'ます' ? 'ご存じです' : plain ? 'ご存じだった' : 'ご存じでした', contextual: true };
      }
      return target ? { replacement: (plain ? beforeTeTa(target) : target) + ending, contextual: true } : undefined;
    }
  },
  {
    expression: /(いらっしゃい|なさい|ご覧ください)(まし[たて]|ます|ません)/gu,
    suggest: ([, stem, ending], before, after) => {
      if (!speakerSide(before) || /^(?:か|[？?])/u.test(after)) return;
      if (stem === 'いらっしゃい' && /こちら(?:に|へ|まで)$/u.test(before)) return { replacement: '参り' + ending, contextual: true };
      if (stem === 'いらっしゃい' && /(?:そば|近く|隣|横|手前|前)に$/u.test(before)) return { replacement: 'おり' + ending, contextual: true };
      if (stem === 'ご覧ください' && /(?:お客様|貴社|先生)に[^、がは]{1,12}を[^、がはを]{0,8}$/u.test(before)) return { replacement: 'ご覧に入れ' + ending, contextual: true };
      if (stem === 'なさい' && /(?:手配|準備|案内|説明|予約|連絡|調整|申請|作業|注文|受付)を[^、がはを]{0,8}$/u.test(before)) return { replacement: 'いたし' + ending, contextual: true };
      return;
    }
  },
  {
    expression: /おいで(でした|です)/gu,
    suggest: ([, ending], before, after) => speakerStatement(before, after) && /(?:会場|待合室|受付|席|現地|部屋|ロビー|職場)に$/u.test(before)
      ? { replacement: ending === 'です' ? 'おります' : 'おりました', contextual: true } : undefined
  },
  {
    // 受け取った物・作品の作者・面会の相手が分かるときは、専用の謙譲語を選べる。
    expression: /(お読み|お聞き|お会い|お帰り|お受け取り|お書き|お借り|ご出席|ご連絡|お越し|おいで|お見え)にな(?:り(?=ま)|っ(?=[たて]))(まし[たて]|ます|ません|[たて])/gu,
    suggest: ([, stem, suffix], before, after) => {
      if (!speakerSide(before) || isUncertainSubject(before, after)) return;
      const replacement = humbleAction(stem, before);
      return replacement ? { replacement: (suffix.length === 1 ? beforeTeTa(replacement) : replacement) + suffix, contextual: true } : undefined;
    }
  },
  {
    // 発話者側が先方のためにする行為。対象が明示されていない「お待ちになった」等は保留する。
    expression: /(お知らせ|お渡し|お届け|お返し|お預け|ご説明|ご紹介|ご案内|お待ち)になっ([たて])/gu,
    suggest: ([, stem, ending], before, after) => {
      if (!speakerStatement(before, after) || !/(?:お客(?:様|さま)|先方|お得意様|先生|取引先|貴社|皆様)(?:に|を|へ)[^、はが]{0,18}(?:を|に|へ|で)$/u.test(before)) return;
      return { replacement: stem + 'し' + ending, contextual: true };
    }
  },
  {
    expression: /なさっ([たて])/gu,
    suggest: ([, ending], before, after) => speakerStatement(before, after) &&
      /(?:手配|準備|案内|説明|予約|連絡|調整|申請|作業|注文|受付)を$/u.test(before)
      ? { replacement: 'いたし' + ending, contextual: true } : undefined
  },
  {
    expression: /(拝読|拝聴)(し[たて]|し(?=ま[すしせ])|する|しな)/gu,
    suggest: ([, stem, suffix], before) => {
      if (!otherSide(before) || !/を[^、がはを]{0,12}$/u.test(before)) return;
      const ending = suffix === 'する' ? 'る' : suffix === 'し' ? 'り' : suffix === 'しな' ? 'らな' : 'っ' + suffix[1];
      return { replacement: (stem === '拝読' ? 'お読み' : 'お聞き') + 'にな' + ending, contextual: true };
    }
  },
  {
    expression: /存じて(?:いた|いる|いて|いない)/gu,
    suggest: ([word], before, after) => otherSide(before) && /を[^、がはを]{0,10}$/u.test(before) &&
      (word !== '存じている' || /^(?:[。！!、，]|と|そう|らしい|$)/u.test(after))
      ? { replacement: word === '存じていた' ? 'ご存じだった' : word === '存じている' ? 'ご存じだ' :
        word === '存じていて' ? 'ご存じで' : 'ご存じでない', contextual: true } : undefined
  },
  {
    expression: /参(?=っ[たて]|る|らな|れば)/gu,
    suggest: (_match, before) => otherSide(before) && /(?:私ども|当社|弊社|当方)の(?:事務所|店舗?|売り場|会社|会場|窓口|支店|本社)(?:へ|に|まで)(?:初めて|直接|早速)$/u.test(before)
      ? { replacement: 'いらっしゃ', contextual: true } : undefined
  },
  {
    expression: /参(?=っ[たて]|る|らな|れば)/gu,
    suggest: (_match, before) => otherSide(before) && /(?:席|部屋|自宅|職場|家|会社|事務所|会場|研究室|教室)(?:まで|に|へ)(?:わざわざ|直接|自ら)?$/u.test(before)
      ? { replacement: 'お越しにな', contextual: true } : undefined
  },
  {
    expression: /申し上げ([たて]|る)/gu,
    suggest: ([, suffix], before) => otherSide(before) && /(?:ように|と|そう)$/u.test(before)
      ? { replacement: suffix === 'る' ? 'おっしゃる' : 'おっしゃっ' + suffix, contextual: true } : undefined
  },
  {
    // 「ます」以降の時制や否定は原文を保持する。
    expression: /(拝見|拝読|拝聴)なさい(?=ま[すしせ])/gu,
    suggest: ([, stem], before) => otherSide(before) ? {
      replacement: (stem === '拝見' ? 'ご覧' : stem === '拝読' ? 'お読み' : 'お聞き') + 'になり', contextual: true
    } : undefined
  },
  {
    expression: /申し上げ(まし[たて]|ます|ません)/gu,
    suggest: ([, suffix], before, after) => otherSide(before) && (/(?:と|そう|ことを|先ほど|先程|たった今|さきほど)$/u.test(before) || after.startsWith('ように'))
      ? { replacement: 'おっしゃい' + suffix, contextual: true } : undefined
  },
  {
    expression: /参り(?=ま[すしせ])/gu,
    suggest: (_match, before) => otherSide(before) && /(?:へ|に|まで)(?:徒歩で|車で|直接|わざわざ)?$/u.test(before) &&
      !/(?:墓|お寺|寺院|仏前|墓地|神社|参拝|初詣|お宮|神宮|お堂)(?:へ|に|まで)$/u.test(before)
      ? { replacement: 'いらっしゃい', contextual: true } : undefined
  },
  {
    expression: /お目にかか(?=りま[すしせ]|っ[たて]|る|らな|れば)/gu,
    suggest: (_match, before) => otherSide(before) && /(?:に|と)(?:[一-龠ァ-ヶー]{1,8}で)?(?:初めて|初めて直接|久しぶりに|直接|ようやく)?$/u.test(before)
      ? { replacement: 'お会いにな', contextual: true } : undefined
  },
  {
    expression: /召し(?:上|あ)が(?:り(?=ま)|っ(?=[たて]))(ませんでした|まし[たて]|ます|ません|[たて])/gu,
    suggest: ([, suffix], before, after) => speakerStatement(before, after) ||
      (speakerSide(before) && /(?:は|(?:弊社|当社)の[一-龠]{1,12}が)$/u.test(lastMatch(before, SPEAKER)?.[0] ?? '') &&
        /(?:頂戴した|いただいた|頂いた)[^、がはを]{1,10}を(?:休憩中に|食後に|その場で|昼食に|おいしく|美味しく)?$/u.test(before) && !/^[か？?]/u.test(after))
      ? { replacement: (suffix.length === 1 ? 'いただい' : 'いただき') + suffix, contextual: true } : undefined
  },
  {
    expression: /ご存[じ知](です|でした|だった)/gu,
    suggest: ([, suffix], before, after) => speakerStatement(before, after)
      ? { replacement: suffix === 'だった' ? '存じていた' : '存じており' + (suffix === 'です' ? 'ます' : 'ました'), contextual: true } : undefined
  },
  // ラ行特殊活用の敬語は「ます」の前がイ音便、「た・て」の前が促音便になる。
  {
    expression: /(おっしゃ|仰|いらっしゃ|なさ|くださ|下さ|ござ|御座)(?:いり|り|る|ら)(?=ま(?:す|し|せ))/gu,
    suggest: ([, stem]) => ({ replacement: stem + 'い' })
  },
  {
    expression: /(くださ|下さ)ませ(?=[。！？!?、，]|$)/gu,
    suggest: ([, stem]) => ({ replacement: stem + 'い', contextual: true })
  },
  {
    // 「お伺いになりますか」のように、既に接頭語がある場合は重ねない。
    expression: /お?伺い(?=にな(?:っ[たて]|る|りま|らな|れば))/gu,
    suggest: (_match, before) => otherSide(before) && !/(?:を|について|に関して)$/u.test(before)
      ? { replacement: 'お越し', contextual: true } : undefined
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
    before => otherSide(before) && (DESTINATION.test(before) || /(?:どこ|こちら|あちら|玄関|ロビー|現地|駅)に$/u.test(before))
      && !/(?:を|に[^、。]{0,8}を)$/u.test(before), true),
  conjugatedPair(/いただきました|いただきます|いただいた|いただいて|いただく/gu,
    { いただきました: '召し上がりました', いただきます: '召し上がります', いただいた: '召し上がった', いただいて: '召し上がって', いただく: '召し上がる' },
    before => otherSide(before) && (FOOD.test(before.replace(/(?:残さず|すべて|全部|ゆっくり|おいしく|美味しく|席で|テーブルで|(?:[一-龠々]{1,8}[がは])?[一二三四五0-9０-９]+杯)$/u, '')) ||
      /(?:食事|朝食|昼食|夕食|ランチ|夕飯|お昼|デザート)(?:に|には|は)(?:何|どれ)を$/u.test(before)) &&
      !/(?:から|より|贈り物|お土産|おみやげ)/u.test(before), true),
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
      (speakerStatement(before, after) || /(?:私|わたし|わたくし)の名(?:前)?は[^、]{1,20}と$/u.test(before) ||
        /^(?:初めまして|はじめまして)[、，](?:[^、。]{1,12}の)?[一-龠ぁ-ゖァ-ヶ]{1,8}と$/u.test(before))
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
      // 願望の「たい」を途中で分割すると、「拝読したい」が過去形の「お読みになったい」になる。
      if (/^(?:拝[見読聴]し|申し上げ|いただい|伺っ|申し)た$/u.test(match[0]) &&
          /^(?:い|く|けれ|かっ|が[るりっ])/u.test(text.slice(end, end + 2))) continue;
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
