import type { Token } from '../../../shared/src/types';

// 単一の格と直後の動詞だけでは決まらない関係を扱う。読点・引用・除外範囲を越えず、
// 連続する二つの名詞句、従属節の末尾、または別の格を伴った述語を確かめる。
const PEOPLE = /(?:友人|知人|親友|友達|同級生|親戚|同僚|仲介人|代理人|担当者|仲間|先輩|後輩|先生|教授|講師|上司|部下|担当者|職員|社員|新人|幹事|学生|生徒|委員|店長|部長|課長|記者|選手|兄弟|両親|祖父|祖母|[父母兄姉弟妹]|さん|氏|君|私|僕|彼|彼女)(?:たち|達)?$/u;
const PLACE = /(?:図書館|書店|自習室|研究室|会議室|教室|食堂|台所|厨房|調理室|作業場|工場|体育館|公園|校庭|学校|大学|会場|自宅|自室|家|部屋|教習所|会社|事務所|駅|空港|病院|店|ホール|カフェ|喫茶店)$/u;
const WEATHER = /(?:天候|天気|雨|雪|風|嵐|台風|霧|みぞれ|あられ|ひょう|霰|雹|雷|猛暑|寒波|吹雪|暑さ|寒さ)$/u;
const TIME = /(?:朝|昼|晩|夜|夕方|夜明け|早朝|深夜|正午|日没|日の出|午前中?|午後|本日|今日|昨日|明日|明後日|来週|今週|週末|[一二三四五六七八九十0-9０-９]+時(?:半)?)$/u;
const PRINT = /(?:本|書籍|小説|漫画|雑誌|新聞|手紙|記事|詩集|絵本|文書|報告書|論文|原稿|資料|文章|作品|物語|教科書|メール)$/u;
const VEHICLE = /(?:電車|列車|自転車|バス|車|地下鉄|新幹線|タクシー|バイク|飛行機|船)$/u;
const SPEECH = /^(?:言う|述べる|伝える|告げる|答える|思う|考える|決める|決心|判断|宣言|約束|話す|誓う|願う)$/u;

interface Relation {
  suggestion: string;
  message: string;
  end: number;
  sequence: boolean;
}

function clause(tokens: readonly Token[], index: number, direction: 1 | -1): string {
  let text = '';
  for (let n = 0; n < 12 && text.length < 32; n++) {
    const next = tokens[index + direction];
    if (!next || next.pos === '記号' || next.surface.length > 32 ||
        (direction === 1 ? tokens[index].end !== next.start : tokens[index].start !== next.end)) break;
    text = direction === 1 ? text + next.surface : next.surface + text;
    index += direction;
  }
  return text;
}

// 「今日は先生が渡した」「職場では友人が会った」は、先行する人の主題を持たない。
function hasPersonTopic(before: string): boolean {
  const topic = before.lastIndexOf('は');
  return topic > 0 && PEOPLE.test(before.slice(0, topic)) && !/[をが]/u.test(before.slice(topic + 1));
}

// 連用形は次の述語へ、連体形は名詞へ掛かる。直後が名詞であるだけでは
// 「計画に基づく調査を行う」と「計画に基づいて調査を行う」は区別できない。
const ATTRIBUTIVE = new Map([
  ['に基づき', 'に基づく'], ['に沿い', 'に沿った'], ['にまつわり', 'にまつわる'],
  ['に先立ち', 'に先立つ'], ['に伴い', 'に伴う'], ['に従い', 'に従った'],
  ['に応じ', 'に応じた'], ['を通じ', 'を通じた'], ['をめぐり', 'をめぐる'],
]);
const CLAUSE_LINK = new Map([['に伴う', 'に伴い'], ['に先立つ', 'に先立ち'], ['に基づく', 'に基づき'], ['をめぐる', 'をめぐり']]);
const LINK_MESSAGE = '後ろの名詞を修飾する形と、次の動作へつなぐ形を使い分けます。';

/** 述語が要求する格と、既に別の格や数量があるかを合わせて判定する。 */
export function relatedCase(tokens: readonly Token[], index: number): Relation | undefined {
  const marker = tokens[index];
  const previous = tokens[index - 1];
  const next = tokens[index + 1];
  if (!marker.isParticle() || !previous || previous.end !== marker.start || marker.end !== next?.start) return;
  const particle = marker.surface;
  const change = (suggestion: string, message: string, last = marker): Relation =>
    ({ suggestion, message, end: last.end, sequence: last !== marker && next.isParticle() });

  if (previous.isNoun() && (particle === 'に' || particle === 'を')) {
    const phrase = particle + next.surface;
    const following = tokens[index + 2];
    if (following?.start === next.end) {
      const modifier = ATTRIBUTIVE.get(phrase);
      if (modifier && following.surface === 'の' && following.end === tokens[index + 3]?.start &&
          tokens[index + 3].isNoun() && !(phrase === 'に沿い' && /(?:川|海|道路|線路|道|河川|鉄道|国道|山|湖|街道)$/u.test(previous.surface))) {
        return change(modifier, LINK_MESSAGE, following);
      }
      const link = CLAUSE_LINK.get(phrase);
      if (link && following.posDetail1 === '読点' &&
          /^[^をがは]{1,10}(?:が|は|に)[^。]{1,14}を/u.test(clause(tokens, index + 2, 1))) return change(link, LINK_MESSAGE, next);
    }
  }
  if (particle === 'を' && previous.isVerb() && previous.conjugationForm === '基本形' &&
      /^[^がはを]{1,10}[はが](?:予測|予想|推測|判断|指摘|確信|説明|報告|主張|考え)/u.test(clause(tokens, index, 1))) {
    return change('と', '予想や判断の内容を述べる節を「と」で受けます。');
  }
  if (particle === 'を' && previous.surface === 'の' && next.posDetail1 === '読点' &&
      tokens[index - 2]?.conjugation === '特殊・タ' && tokens[index - 2].end === previous.start &&
      /^[^がはを]{1,10}[はが](?:やむなく|やむを得ず|仕方なく|急きょ|急遽)[^を]{1,10}を(?:中断|中止|延期|変更|断念)/u.test(clause(tokens, index + 1, 1))) {
    return change('で', '理由を示す場合は「ので」で後ろの節につなぎます。');
  }

  if (SPEECH.test(next.baseForm)) {
    // 一段動詞の意志形が「寝／よう（名詞接尾）」と解析されることがある。
    const stem = tokens[index - 2];
    const volitional = (previous.surface === 'う' && previous.pos === '助動詞') ||
      (previous.surface === 'よう' && stem?.end === previous.start && stem.conjugation.startsWith('一段'));
    if ((particle === 'は' && previous.baseForm === 'たい') ||
        (particle === 'を' && volitional)) {
      return change('と', '考えや意志として引用する内容は「と」で受けます。');
    }
    // 「だに思わない」「想像だにしない」は古くからある強調の副助詞。
    if (particle === 'だに' && previous.isNoun() && /^(?:告げる|伝える|述べる|答える)$/u.test(next.baseForm)) {
      return change('だと', '断定の「だ」を含む発言を引用する場合は「だと」を使います。');
    }
  }
  if (!previous.isNoun() && !previous.isVerb()) return;
  if (!/^(?:が|を|に|で|の|と|へ|て|から|まで|しか|ずつ|より|ばかり|について|による|によって|として|にわたって)$/u.test(particle)) return;
  const before = clause(tokens, index, -1);
  const tail = clause(tokens, index, 1);
  if (particle === 'について' && next.surface === 'で' && /^で[^をがは]{1,10}[はが][^がを]{1,12}を/u.test(tail)) {
    return change('について', '話題を示す「について」に格助詞「で」は不要です。', next);
  }

  if (next.isParticle()) {
    const pair = particle + next.surface;
    const sequence = (suggestion: string) => change(suggestion, '後ろの述語に合わせ、重なった助詞のどちらを使うか確認してください。', next);
    if (pair === 'としてを' && /^を[^をがは]{1,12}を/u.test(tail)) return sequence('として');
    if (pair === 'にを' && /^を(?:担当者|係員|責任者|窓口|職員|代表|事務局|受付)(?:に|へ)/u.test(tail)) return sequence('の');
    if (pair === 'までを' && /(?:締切|締め切り|締切り|月末|期末|年度末|年末|週末|末日|日|曜日|時|期限|正午|明日|あす)$/u.test(before) &&
        /^を[^はがを]{1,10}を(?:提出|送付|発送|郵送|準備|提示|報告|完了|済ま|納入)/u.test(tail)) return sequence('までに');
    if (pair === 'しかが' && /(?:な[いかく]|ず|ません)/u.test(tail)) return sequence('しか');
    if (pair === 'ずつを' && /を[^を]{1,16}$/u.test(before) && /^(?:を配|を渡|を分|を取|を入|を並|を置|を送)/u.test(tail)) return sequence('ずつ');
    if (pair === 'にが' && /^が(?:得意|苦手|好き|嫌い|上手|下手|不得意)/u.test(tail)) return sequence('が');
    if (pair === 'がを' && tokens[index + 2]?.pos === '形容詞' && next.end === tokens[index + 2].start) return sequence('が');
    if (pair === 'にで' && PLACE.test(before) && /^で[^をにはが]{1,10}を/u.test(tail)) return sequence('で');
    if (pair === 'へを' && /^を(?:出張|移動|移転|旅行|帰省|通勤|引っ越|出発|向か|向き|向く|行[くきっ]|来[るたま])/u.test(tail)) return sequence('へ');
    if (pair === 'よりを' && /^を(?:早く|速く|遅く|高く|低く|多く|少なく|長く|短く|遠く|近く|上手に)/u.test(tail)) return sequence('より');
    if (pair === 'ばかりに' && PRINT.test(before) && tokens[index + 2]?.baseForm === '読む') return sequence('ばかりを');
    if (pair === 'とに' && PLACE.test(before) && /^に(?:入[るりっ]|向か|戻[るりっ]|着[くきい])/u.test(tail) &&
        !/と[^をはが]{1,10}$/u.test(before)) return sequence('に');
    // 列挙の「AとBとを」「AとBとに」を削らない。
    if (pair === 'とを' && !/[とや、][^はがを]{1,16}$/u.test(before) &&
        /^を(?:一人で|ひとりで|全部|すべて|残さず|ゆっくり)(?:食べ|飲[むみん]|読[むみん]|使[ういっ])/u.test(tail)) return sequence('を');
    if (pair === 'までに' && tail.startsWith('にを') && /を[^を]{1,12}$/u.test(before) &&
        tokens[index + 2]?.surface === 'を') return change('までに', '目的語を既に示している場合は期限の「までに」に「を」を重ねません。', tokens[index + 2]);
    if (pair === 'についてを' && /^を[^はがを]{1,14}を/u.test(tail)) return sequence('について');
    if (pair === 'としての' && /^の(?:会議|委員会|大会|式典|式|研修|会合|イベント|試合|行事|公演)に(?:参加|出席|出場|出向)/u.test(tail) &&
        /(?:役|者|長|員|代表|審判|選手|来賓|講師|ゲスト)$/u.test(before)) return sequence('として');
    if (pair === 'ても' && WEATHER.test(before) && /(?:ない|なかっ|ず|ません)/u.test(tail)) return sequence('でも');
    if (pair === 'にも' && WEATHER.test(before) && tail.startsWith('もかかわって') && tokens[index + 3]?.surface === 'て' &&
        tokens[index + 3].end === marker.end + 'もかかわって'.length) {
      return change('にもかかわらず', '前の条件に反する動作を表す場合は「にもかかわらず」を使います。', tokens[index + 3]);
    }
    return;
  }

  if (particle === 'まで' && TIME.test(before) && TIME.test(next.surface) && tail.startsWith(next.surface + 'まで')) {
    return change('から', '時間の範囲は始点を「から」、終点を「まで」で表します。');
  }
  if (particle === 'から' && PLACE.test(before) && /から[^がはをから]{1,9}$/u.test(before) &&
      /^(?:徒歩|歩い|[一-龠ァ-ヶー]{1,8}で)(?:通[ういっ]|行[くきっ]|移動|歩[くきい])/u.test(tail)) {
    return change('まで', '出発地に続く目的地を「まで」で示します。');
  }
  if (particle === 'を') {
    if (/ならでは$/u.test(before) && /^[^はがを]{1,10}を/u.test(tail)) return change('の', LINK_MESSAGE);
    if (/(?:人|友人|親友|同級生|知人|親戚|同僚|先生|先輩|後輩|娘|息子|孫|父|母|姉|妹|兄|弟|夫|妻|祖父|祖母|さん)$/u.test(before) &&
        /^(?:二人|ふたり|[2２]人)きりで/u.test(tail) && !/連れ|呼[びん]|迎え|見送|支え|運[びん]/u.test(tail)) return change('と', '二人で行動する相手は「と」で示します。');
    if (/(?:戸棚|棚|箱|袋|引き出し|冷蔵庫|倉庫|金庫|鞄|かばん|バッグ|容器|ロッカー)$/u.test(before) &&
        /^[^をがは]{1,10}[がは][^がはを]{1,10}を(?:取り出|取りだ|引き出|出[しす])/u.test(tail)) return change('から', '取り出す場所には「から」を使います。');
    if (/(?:煙|霧|虹|雲|雪|湯気|影|気配|姿|足跡|跡|痛み|症状|不安|疑い|疑問)$/u.test(before) &&
        next.baseForm === '消える' && /^消え(?:たので|てから|ると|るまで|たため|ました|たら)/u.test(tail)) return change('が', '自然になくなる物や現象は「が」で示します。');
    if (/^除か(?:全て|すべて|残り|他|ほか|全部|大半|全員)/u.test(tail) && next.surface === '除') return change('を除いて', LINK_MESSAGE, tokens[index + 2]);
    if (/^めぐるに(?:議論|論争|問題|紛争|争い|対立|交渉|報道)/u.test(tail)) return change('をめぐる', LINK_MESSAGE, tokens[index + 2]);
    if (/^めぐる[^はがをと]{1,8}と(?:議論|意見|話し合い|交渉|協議)/u.test(tail)) return change('をめぐって', LINK_MESSAGE, next);
    if (/^通じる[^をはが]{1,12}に[^をがは]{1,8}を(?:紹介|依頼|伝え|相談)/u.test(tail) && PEOPLE.test(before)) return change('を通じて', LINK_MESSAGE, next);
    if (PLACE.test(before) && /^[^をがはで]{1,10}を(?:勉強|研究|練習|学習|演奏|読[むみん]|書[くきい]|習[ういっ]|学[ぶびん]|食べ|作[るりっ])/u.test(tail)) {
      return change('で', '目的語が別にあるので、動作の場所には「で」を使えます。');
    }
    if (WEATHER.test(before) && /^降り(?:始め|出し|続け|だし|はじめ)/u.test(tail)) return change('が', '降ってくる物は主語として「が」で示します。');
    if (PEOPLE.test(before) && /^(?:家|自宅|実家|部屋|寮|宿|マンション|アパート)に泊ま(?:る|っ|り|ら|れ)/u.test(tail) &&
        !/^.+泊まらせ/u.test(tail)) return change('の', '泊まる場所の持ち主を示す場合は「の」を使います。');
    // 「ためを思って」「代わりを務めて」では別の述語が最初の「を」を受ける。
    // 同じ節で名詞句が直接続き、目的語が二つ並ぶ場合に限って勧める。
    if (/の(?:ため|為|かわり|代わり|代り)$/u.test(before) && /^[^がはを]{1,10}を/u.test(tail)) {
      for (let i = index + 1; i <= index + 6 && tokens[i]; i++) {
        const word = tokens[i];
        if (tokens[i - 1].end !== word.start) break;
        if (i > index + 1 && word.surface === 'を' && word.isParticle()) {
          return change('に', '目的や代理を表す句は「に」で後ろの動作につなぎます。');
        }
        if (!word.isNoun() && word.surface !== 'の' && word.pos !== '接頭詞' && word.pos !== '連体詞') break;
      }
    }
    if (/^もとで[^がはを]{1,14}を(?:再現|復元|作成|分析|検討|推定|判断|算出)/u.test(tail) && next.surface === 'もと' && tokens[index + 2]?.surface === 'で') {
      return change('をもとに', '根拠や材料を示す場合は「をもとに」を使います。', tokens[index + 2]);
    }
  }
  if (particle === 'に') {
    if (/^(?:薄切り|輪切り|細切り|千切り|みじん切り|角切り|乱切り|一口大)にし/u.test(tail) &&
        !/を[^がは]{1,12}$/u.test(before)) return change('を', '切る対象を「を」、切った後の形を「に」で示します。');
    if (/^沿う(?:しばらく|少し|ゆっくり|まっすぐ|真っすぐ|ずっと)?(?:歩[くいき]|走[るりっ]|進[むみん]|登[るりっ])/u.test(tail)) return change('に沿って', LINK_MESSAGE, next);
    if (/^かける[^をはが]{1,8}が/u.test(tail) && /から[^、をはが]{1,6}$/u.test(before) &&
        /(?:春|夏|秋|冬|年|月|週|日|時|朝|昼|夜|夕方|明け方)$/u.test(before)) return change('にかけて', LINK_MESSAGE, next);
    if (/^応じたを[^はがを]{1,8}を/u.test(tail) && tokens[index + 3]?.surface === 'を') return change('に応じた', LINK_MESSAGE, tokens[index + 3]);
    if (/^応じる[^はがを]{1,8}の(?:数|量|大きさ|金額|長さ|割合)を(?:増減|調整|変更|変え|増や|減ら)/u.test(tail)) return change('に応じて', LINK_MESSAGE, next);
    if (/(?:橋|道路|陸橋|歩道|道|交差点|線路|川|海峡|国境)$/u.test(before) && /^(?:歩い|走っ|泳い|急い|車で|徒歩で|自転車で)[てで]?渡[るりっ]/u.test(tail)) {
      return change('を', '移動して通過する経路は「を」で示します。');
    }
    if (/(?:鉛筆|万年筆|ペン|毛筆|筆|クレヨン|チョーク|マーカー)$/u.test(before) && /^[^はがを]{1,8}を(?:書[くきい]|描[くきい])/u.test(tail) &&
        !/^(?:名前|氏名|印|目印|記号|番号|文字)を/u.test(tail)) return change('で', '書くための道具なら「で」を使います。');
    if (/(?:噂|うわさ|憶測|推測|仮説|冗談|想像|推論|空想|一例|可能性)$/u.test(before) &&
        next.surface === 'すぎる' && tokens[index + 2]?.isNoun() && next.end === tokens[index + 2].start) {
      return change('にすぎない', '程度を限定する「にすぎない」の後に名詞を続けます。', next);
    }
  }
  if (particle === 'が') {
    if (/(?:が|は)[^はがを]{1,8}$/u.test(before) &&
        /^[^はがを]{1,9}に(?:移し替え|移し換え|移し変え|詰め替え|入れ替え|差し替え)/u.test(tail) &&
        /(?:試料|試薬|溶液|液体|水|油|中身|粉|薬品|材料|食品|書類|データ|荷物|標本)$/u.test(before)) return change('を', '移す物と移し先を「を」「に」で区別します。');
    if (/(?:山頂|頂上|屋上|展望台|高台|丘|橋|崖|窓|上空|機内|峠|ベランダ)$/u.test(before) &&
        /^[^をがは]{1,12}を(?:見下ろ|見渡|見晴ら|見おろ)/u.test(tail)) return change('から', '見渡す地点は「から」で示します。');
    if (/を[^はがを]{0,12}(?:自宅|住所|宛先|勤務先|家|実家|事務所|所在地)$/u.test(before) &&
        /^(?:郵送|発送|送付|配達|転送)し/u.test(tail)) return change('へ', '送り先を「へ」で示します。');
    if (/は[^はがを]{1,10}(?:全員|一人ひとり|一人一人)$/u.test(before) &&
        /^[^はがを]{1,10}を[^を]{1,4}ずつ(?:渡[しす]|配[りるっ]|手渡|交付)/u.test(tail)) return change('に', '配る相手を示す場合は「に」を使います。');
    if (/の(?:ため|為)$/u.test(before) && /^[^がはを]{0,8}(?:準備|練習|対策|用意|努力|訓練)を/u.test(tail)) return change('に', '目的を表す「ために」で後ろの動作につなぎます。');
    // 主題のない「友人が駅で待ち合わせた」「電車が通る」だけでは、別の格を決められない。
    if (!hasPersonTopic(before)) return;
    if (PRINT.test(before) && /^(?:最後まで|全部|最初から|じっくり|丁寧に|一気に)読(?:ん[だで]|む|みま)/u.test(tail)) return change('を', '読む対象を示す場合は「を」を使います。');
    if (VEHICLE.test(before) && /^[^がはを]{0,6}(?:会社|学校|職場|大学|勤務先|病院|塾)へ通[っいう]/u.test(tail)) return change('で', '通うための交通手段は「で」で示します。');
    if (PEOPLE.test(before) && /^[^はがを]{1,10}で待ち合わせ(?:を)?し(?:た|ます|ました)(?:らしい|そうだ)?$/u.test(tail)) return change('と', '待ち合わせの相手なら「と」を使います。');
    if (PEOPLE.test(before) && /^[^はがを]{1,10}を手渡(?:した|します|しました|す)(?:らしい|そうだ)?$/u.test(tail)) return change('に', '受け取る相手なら「に」を使います。');
  }
  if (particle === 'の' && PEOPLE.test(before) && hasPersonTopic(before) &&
      /^(?:二人|２人|2人|ふたり)で(?:食事|旅行|相談|外出|買い物|出張|散歩|参加|出席|出発|会話|練習)/u.test(tail)) {
    return change('と', '主題の人と一緒に行う場合は、相手を「と」で示します。');
  }
  if (particle === 'で') {
    if (/(?:室|部屋|家|校舎|教室|会場|店|駅|門|玄関|病院|建物|体育館|図書館|講堂|校門|教会|講義棟)$/u.test(before) &&
        /^出た(?:人|いとこ|子|客|生徒|学生|先生|父|母|兄|弟|姉|妹|私|彼|職員|友人|同僚|後輩|先輩|同級生|幼なじみ)[はが]$/u.test(tail)) return change('を', '出発する場所は「を」で示します。');
    if (PEOPLE.test(before) && /^(?:相談|交渉|提案|取引|話|仕事)を持ち(?:かけ|掛け)/u.test(tail)) return change('に', '話を持ちかける相手には「に」を使います。');
    if (PEOPLE.test(before) && /^(?:来る|到着する|帰る|戻る|現れる)のを[^がはを]{0,8}待[つちっ]/u.test(tail)) return change('が', '待っている出来事の中で動作をする人を「が」で示します。');
    if (/(?:はがき|葉書|手紙|封書|絵葉書|招待状|年賀状|小包|荷物|写真)$/u.test(before) &&
        /^[^はがを]{1,8}に送[るりっ]/u.test(tail) && !/を[^はが]{1,15}$/u.test(before)) return change('を', '送る物を示す場合は「を」を使います。');
  }
  if (particle === 'の' && /(?:はさみ|ハサミ|鋏|包丁|ナイフ|ノコギリ|のこぎり|鋸|カッター|鎌)$/u.test(before) &&
      /を[^がを]{1,14}$/u.test(before) && /^(?:切り|切[るっ]|刻[みむん]|刈[りるっ]|削[るりっ])/u.test(tail)) return change('で', '使う道具は「で」で示します。');
  if (particle === 'と' && /を[^がはを]{0,12}(?:売店|書店|商店|店舗|市場|スーパー|コンビニ|窓口|券売機|サイト)$/u.test(before) &&
      /^(?:購入|入手|注文|予約)し/u.test(tail)) return change('で', '購入や予約を行う場所は「で」で示します。');
  if (particle === 'から' && PEOPLE.test(before) && /^[^はがを]{1,9}を貸(?:す|し[たてま])/u.test(tail) &&
      !/順番|順に|まず|最初|先に/u.test(before)) return change('に', '貸す相手は「に」で示します。');
  if (particle === 'による' && WEATHER.test(before) && /^[^はがを]{1,8}が(?:遅れ|止ま|中止|延期|運休|欠航|停止|乱れ|発生)/u.test(tail)) {
    return change('によって', '理由が後ろの述語に掛かる場合は「によって」を使います。');
  }
  if (particle === 'によって' && /^(?:被害|損害|損失|影響|変化|事故|被災)の(?:大きさ|程度|範囲|規模|深刻さ)/u.test(tail)) {
    return change('による', '発生の原因が直後の名詞に掛かる場合は「による」を使います。');
  }
  if (particle === 'にわたって' && /(?:年|か月|ヶ月|年間|日間|週間)$/u.test(before) &&
      /^(?:調査|研究|実験|観察|練習|努力|活動)の(?:成果|結果|記録|集大成)を(?:発表|公表|公開|報告)/u.test(tail)) {
    return change('にわたる', '期間が直後の名詞に掛かる場合は「にわたる」を使います。');
  }
  return undefined;
}
