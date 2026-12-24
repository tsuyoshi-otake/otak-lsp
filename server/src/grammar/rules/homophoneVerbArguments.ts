import { Token } from '../../../../shared/src/types';

// 活用の種類と送り仮名が同じ動詞を、直前の格助詞と名詞句の末尾で区別する。
// 名詞句全体を登録しないため「地域史研究部の集合写真」のような修飾や複合にも対応する。
type VerbSense = readonly [lemma: string, argument: RegExp];
interface VerbFamily {
  alternatives: readonly string[];
  senses: readonly VerbSense[];
}

const FAMILIES: readonly VerbFamily[] = [
  {
    alternatives: ['直す', '治す'],
    senses: [
      ['治す', /(?:病気|風邪|虫歯|けが|怪我|骨折|傷口|持病|腰痛|頭痛|症状|炎症|疾患|ねんざ|捻挫|花粉症)を$/u],
      ['直す', /(?:誤り|誤字|脱字|誤植|間違い|誤解|表記|文法|文面|書き方|姿勢|曲がり|癖|故障|機械|時計|自転車|パソコン|傘|扉|屋根|網戸|水漏れ|不具合|バグ)を$/u],
    ],
  },
  {
    alternatives: ['直る', '治る'],
    senses: [
      ['治る', /(?:病気|風邪|虫歯|けが|怪我|骨折|傷口|持病|腰痛|頭痛|症状|炎症|疾患|ねんざ|捻挫|花粉症)が$/u],
      ['直る', /(?:誤字|誤植|間違い|姿勢|癖|故障|時計|自転車|水漏れ|不具合|バグ)が$/u],
    ],
  },
  {
    alternatives: ['撮る', '取る', '採る', '捕る', '執る', '摂る', '盗る', '獲る'],
    senses: [
      ['撮る', /(?:写真|動画|映像|映画|スナップ|ポートレート)を$/u],
      ['採る', /(?:採点方式|対策案|方策|血液|検体|標本|試料|サンプル|山菜|タケノコ|筍|キノコ)を$/u],
      ['摂る', /(?:栄養|栄養素|たんぱく質|タンパク質|カルシウム|ビタミン|食物繊維|塩分)を$/u],
      ['執る', /(?:指揮|指揮棒|教鞭|政務)を$/u],
      ['取る', /(?:出席|連絡|予約|休暇|休憩|許可|手続き|統計|記録|メモ|同意|資格|番号札|免許|睡眠|休息|距離|責任|見積もり)を$/u],
    ],
  },
  {
    alternatives: ['乗る', '載る'],
    senses: [
      ['載る', /(?:新聞|広報誌|雑誌|週刊誌|会報|名簿|辞書|教科書|ウェブサイト|ホームページ|地図|パンフレット|カタログ|時刻表|チラシ)に$/u],
      ['乗る', /(?:新幹線|列車|電車|客船|飛行機|自転車|バス|フェリー|タクシー|路面電車|バイク|ボート|相談|誘い|調子)に$/u],
    ],
  },
  {
    alternatives: ['乗せる', '載せる'],
    senses: [
      ['載せる', /(?:原稿|記事|寄稿文|広告|告知|コラム|論文|求人情報|写真|お知らせ|書評)を$/u],
      ['乗せる', /(?:乗客|旅客|乗員|子ども|子供|観光客|通勤客|利用客|避難者|同乗者)を$/u],
    ],
  },
  {
    alternatives: ['会う', '合う', '遭う', '逢う'],
    senses: [
      ['遭う', /(?:事故|被害|災害|水害|災難|盗難|詐欺|ひったくり|大雨|豪雨|夕立|雷雨|吹雪|トラブル|渋滞|困難)に$/u],
      ['合う', /(?:好み|趣味|目的|条件|要件|規格|用途|季節|予算|体質|口|性格|日程|サイズ|雰囲気)に$/u],
    ],
  },
  {
    alternatives: ['勤める', '務める', '努める'],
    senses: [
      ['勤める', /(?:会社|企業|銀行|役所|役場|市役所|県庁|学校|病院|大学|工場|商店|事務所|出版社|研究所|図書館|ホテル|商社|放送局|新聞社)に$/u],
      ['務める', /(?:代表|議長|会長|部長|社長|館長|校長|委員長|理事長|審査員|委員|幹事|役員|司会|進行役|案内役|主役|講師|解説者|監督|主将|キャプテン|責任者|座長|通訳|代理|大使|世話役)を$/u],
      ['努める', /(?:向上|改善|節約|削減|防止|促進|普及|周知|啓発|維持|確保|保護|保全|貢献|配慮|解決|強化|充実|回復|推進|育成|習得|収集|収束|徹底|軽減|発展|整備|把握|対応|遵守|順守|管理|保存)に$/u],
    ],
  },
  {
    alternatives: ['収める', '納める', '治める', '修める'],
    senses: [
      ['納める', /(?:税金|所得税|消費税|住民税|固定資産税|法人税|自動車税|相続税|保険料|授業料|会費|月謝|年貢|入学金|代金|料金|罰金|掛け金)を$/u],
      ['収める', /(?:成功|勝利|好成績|成果|利益|実績|効果|業績|好結果|優勝|黒字)を$/u],
      ['治める', /(?:領地|領土|国家|天下|藩|王国|帝国|内乱|反乱)を$/u],
      ['修める', /(?:学問|学業|学位課程|教育課程|所定課程|医学|法学|数学|文学|哲学|武道|剣術|柔術)を$/u],
    ],
  },
  {
    alternatives: ['挙げる', '上げる', '揚げる'],
    senses: [
      ['挙げる', /(?:具体例|例|理由|候補|候補者|根拠|問題点|要因|長所|短所|代表例|結婚式|式典)を$/u],
      ['揚げる', /(?:天ぷら|天麩羅|天婦羅|唐揚げ|コロッケ|フライ|とんかつ|ドーナツ|春巻き)を$/u],
      ['上げる', /(?:音量|温度|室温|速度|売上高|気温|精度|効率|比率|水準|価格|料金|給料|賃金|声|悲鳴|歓声|産声|勝ち名乗り)を$/u],
    ],
  },
  {
    alternatives: ['延ばす', '伸ばす'],
    senses: [
      ['延ばす', /(?:期間|期日|納期|期限|締切|締め切り|滞在|会期|予定日|出発日|返済日|休暇|日程|時間)を$/u],
      ['伸ばす', /(?:髪|髪の毛|前髪|背筋|手足|両手|腕|膝|ひざ|首|身長|背丈|才能|学力|長所|能力|実力|売り上げ|業績|得点|成績)を$/u],
    ],
  },
  {
    alternatives: ['答える', '応える'],
    senses: [
      ['答える', /(?:質問|設問|問い|問題|アンケート|クイズ|なぞなぞ|問診|質疑)に$/u],
      ['応える', /(?:期待|要望|希望|要請|要求|信頼|声援|歓声|呼びかけ|励まし|リクエスト|ニーズ|負託)に$/u],
    ],
  },
  {
    alternatives: ['聞く', '聴く', '効く', '利く'],
    senses: [
      ['効く', /(?:薬|薬剤|痛み止め|風邪薬|解熱剤|鎮痛剤|注射|治療)が$/u],
      ['利く', /(?:^気|機転|融通|見通し|小回り|鼻)が$/u],
      ['聞く', /(?:噂|うわさ|道順|場所|理由|都合|名前)を$/u],
    ],
  },
  {
    alternatives: ['替える', '変える', '換える', '代える'],
    senses: [
      ['変える', /(?:方針|考え方|考え|方法|計画|予定|順序|日程|方向|角度|色|形|態度|姿勢|髪型|人生|印象|設定|デザイン|行き先|進路)を$/u],
      ['換える', /(?:現金|外貨|日本円|ドル|ユーロ|金券|商品券|硬貨|紙幣)に$/u],
    ],
  },
  {
    alternatives: ['泊まる', '止まる', '停まる'],
    senses: [
      ['泊まる', /(?:ホテル|旅館|宿屋|宿泊所|民宿|山小屋|ロッジ|ペンション|友人宅)に$/u],
      ['止まる', /(?:時計|心臓|呼吸|出血|笑い|涙|しゃっくり|鼻水|咳|動き|流れ)が$/u],
    ],
  },
  {
    alternatives: ['掛ける', '架ける', '賭ける', '懸ける', '駆ける'],
    senses: [
      ['架ける', /(?:橋|歩道橋|吊り橋|つり橋|桟橋)を$/u],
      ['掛ける', /(?:電話|迷惑|手間|負担|心配|声|鍵|カーテン|眼鏡|メガネ|掃除機|アイロン)を$/u],
    ],
  },
  {
    alternatives: ['付く', '着く', '就く'],
    senses: [
      ['就く', /(?:仕事|職業|職務|役職|任務|地位|教職|公職|王位)に$/u],
      ['着く', /(?:目的地|空港|停留所|バス停|駅|終点|港|自宅|会場|山頂|現地)に$/u],
    ],
  },
  {
    alternatives: ['書く', '描く', '欠く', '掻く'],
    senses: [
      ['書く', /(?:氏名|住所|名前|電話番号|郵便番号|手紙|日記|作文|履歴書|申請書|宛名|漢字|文字|答案|報告書)を$/u],
      ['描く', /(?:絵画|絵|肖像画|風景画|自画像|イラスト|曲線|直線|円弧|放物線|軌跡|理想像|将来像)を$/u],
      ['欠く', /(?:配慮|礼儀|常識|公平性|正確性|信頼性|一貫性|整合性|具体性)を$/u],
    ],
  },
  {
    alternatives: ['詠む', '読む'],
    senses: [['読む', /(?:新聞|記事|手紙|メール|説明書|小説|文献|資料|漫画|空気|行間|楽譜|地図)を$/u]],
  },
  {
    alternatives: ['降りる', '下りる'],
    senses: [
      ['降りる', /(?:タクシー|バス|列車|電車|自転車|乗り物|飛行機|新幹線|エレベーター)を$/u],
      ['下りる', /(?:許可|決裁|判決|指示|命令)が$/u],
    ],
  },
  {
    alternatives: ['降ろす', '下ろす', '卸す'],
    senses: [
      ['降ろす', /(?:乗客|旅客|乗員|利用客|観光客|同乗者)を$/u],
      ['下ろす', /(?:預金|貯金|現金|お金|腰|幕|旗|看板)を$/u],
      ['卸す', /(?:小売店|量販店|小売業者|問屋|百貨店)に$/u],
    ],
  },
  {
    alternatives: ['犯す', '侵す', '冒す'],
    senses: [
      ['犯す', /(?:犯罪|罪|過ち|違反|ミス|誤り)を$/u],
      ['侵す', /(?:権利|人権|主権|領土|領海|領空|自由|プライバシー)を$/u],
      ['冒す', /(?:危険|リスク|困難|風雨|暴風雨|吹雪)を$/u],
    ],
  },
  {
    alternatives: ['越える', '超える'],
    senses: [
      ['越える', /(?:峠|国境|山頂|山脈|境界線|県境|海峡|冬|年末)を$/u],
      ['超える', /(?:上限|限度|定員|基準値|許容量|予算額|制限速度|想定|予測|予想|過去最高|世界記録|定数)を$/u],
    ],
  },
  {
    alternatives: ['飼う', '買う'],
    senses: [
      ['買う', /(?:切符|乗車券|入場券|航空券|商品|服|靴|野菜|家電|自動車|家具|書籍|住宅|マンション|反感|ひんしゅく|恨み)を$/u],
    ],
  },
];

const SENSES_BY_LEMMA = new Map(FAMILIES.flatMap(({ alternatives, senses }) =>
  alternatives.map(lemma => [lemma, senses] as const)
));

// 述語と格助詞の間の副詞は辞書に列挙せず、形態素で判断する。
function argumentBefore(tokens: readonly Token[], index: number, text: string): string | undefined {
  const end = tokens[index].start;
  let cursor = index - 1;
  while (cursor >= 0 && index - cursor <= 3 && tokens[cursor].pos === '副詞') cursor--;
  const marker = tokens[cursor];
  if (marker?.pos !== '助詞' || !/^[をにが]$/u.test(marker.surface)) return;
  const head = tokens[cursor - 1];
  if (head?.pos !== '名詞' || head.posDetail1 === '固有名詞' || end - head.start > 32) return;
  let start = cursor - 1;
  while (start > 0 && cursor - start < 4 && tokens[start - 1].pos === '名詞' &&
    tokens[start - 1].end === tokens[start].start && end - tokens[start - 1].start <= 32) start--;
  const phrase = tokens.slice(start, index).map(token => token.surface).join('');
  if (phrase !== text.slice(tokens[start].start, end)) return;
  return text.slice(tokens[start].start, marker.end);
}

/** 同じ活用の語に限り、辞書形の共通の送り仮名を除いた部分だけを差し替える。 */
export function* verbArgumentHomophones(tokens: readonly Token[], text: string) {
  for (let i = 2; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.pos !== '動詞' || token.posDetail1 === '非自立') continue;
    const senses = SENSES_BY_LEMMA.get(token.baseForm);
    if (!senses || text.slice(token.start, token.end) !== token.surface) continue;
    // 「取り寄せる」など、直後の別動詞と結び付く複合動詞は対象外。
    const next = tokens[i + 1];
    if (next?.pos === '動詞' && next.start === token.end && next.posDetail1 === '自立') continue;
    const argument = argumentBefore(tokens, i, text);
    if (!argument) continue;
    const candidates = senses.filter(([, required]) => required.test(argument));
    if (candidates.length !== 1 || candidates[0][0] === token.baseForm) continue;
    const originalStem = token.baseForm.replace(/[ぁ-ゖ]+$/u, '');
    const targetStem = candidates[0][0].replace(/[ぁ-ゖ]+$/u, '');
    if (!token.surface.startsWith(originalStem) || !candidates[0][0].endsWith(token.baseForm.slice(originalStem.length))) continue;
    yield { token, preferred: targetStem + token.surface.slice(originalStem.length), argument };
  }
}
