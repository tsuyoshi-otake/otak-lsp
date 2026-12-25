import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { escapeRegex, ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Usage {
  word: string;
  suggestion: string;
  before?: RegExp;
  after?: RegExp;
}

const SURU = /^(?:する|し(?:[てたな、]|ま|よう|次第)|さ(?:れ[るたてなま]|せ))/u;
const NOUN_END = /^(?:$|[をはがのでにともへや、。！？!?」』）\s]|から|まで)/u;
const SURU_OR_NOUN = new RegExp(SURU.source + '|' + NOUN_END.source, 'u');

// 同音の実在語は、発表媒体・対象・格関係など、用途を区別できる場合だけ扱う。
const TERMS: readonly Usage[] = [
  { word: '照会', suggestion: '紹介', before: /(?:(?:広報誌|会報|市報|区報|館報|学報|ニュースレター|特集記事|パンフレット|番組)(?:で|にて|では|の中で)[^、]{1,24}を|(?:特色|特徴|魅力|見どころ|取組|取り組み)を(?:映像|動画|写真|図解)で)$/u, after: SURU },
  { word: '紹介', suggestion: '照会', before: /(?:事項|有無|状況|可否|内容|番号|記録|資格|経緯|真偽|件)を[^、]{0,14}(?:部署|機関|課|署|庁|事務所|委員会|団体|先|発行元|担当者)に$/u, after: /^し(?:て|た上で|、)?(?:回答|返答|確認)/u },
  { word: '再会', suggestion: '再開', before: /(?:運行|運航|営業|操業|供給|給水|送電|受付|受け付け|工事|受付業務|授業|診療|配信|配達|募集|運用|審査)[をが]$/u, after: SURU },
  { word: '行進', suggestion: '更新', before: /(?:契約|免許|登録|許可|資格|証明書|会員証|旅券|有効期限|名簿|台帳|アカウント|パスワード)を$/u, after: SURU },
  { word: '以降', suggestion: '移行', before: /(?:へ|に)(?:順次|段階的に|速やかに|全面的に|徐々に)?$/u, after: SURU },
  { word: '解説', suggestion: '開設', before: /(?:避難所|相談窓口|受付窓口|臨時窓口|相談所|臨時診療所|特設会場)の$/u, after: /^(?:状況|予定日|時間|箇所|日時|場所|期間|訓練|準備|手順)/u },
  { word: '講演', suggestion: '公園', after: /^(?:で(?:遊具|芝生|砂場|花壇|散歩|ピクニック|桜を)|の(?:遊具|芝生|砂場|花壇|園内|ベンチ|広場))/u },
  { word: '決済', suggestion: '決裁', before: /(?:長|上司|責任者|部局長|役員|決裁権者|権限を(?:有する|持つ)者)の$/u, after: /^を(?:受け|経て|仰|得て|求め)|^が(?:必要|下り)/u },
  { word: '決済額', suggestion: '決算額', before: /(?:歳入|歳出)の$/u, after: NOUN_END },
  { word: '裁決', suggestion: '採決', before: /(?:議案|動議|決議案|採択案|修正案)を$/u, after: SURU },
  { word: '試行', suggestion: '施行', before: /^(?:この|本)(?:条例|法律|規則|政令|省令)は、?[^、]{1,24}(?:日|月|年)から$/u, after: /^する[。．]|^する$/u },
  { word: '徴集', suggestion: '徴収', before: /(?:税|税金|料金|使用料|手数料|占用料|保険料|負担金)(?:[をは]|[をは][^、]{1,9}(?:に|とに|ずつ))$|[0-9０-９一二三四五六七八九十百千万億]円を$/u, after: SURU },
  { word: '無量', suggestion: '無料', before: /(?:料金|費用|(?:参加|利用|観覧|入場|受講|受験|視聴|入館)料|参加費|手数料)[はが]$/u, after: /^(?:です|だ[。]|で(?:す|あり|[、。])|と(?:する|し[まて])|[。]|$)/u },
  { word: '執念', suggestion: '周年', before: /(?:開館|開園|開業|創立|創業|設立|開校|結成|発足|開設|開店|開局|竣工|合併)[0-9０-９一二三四五六七八九十百千]+$/u, after: /^(?:を(?:記念|迎え|祝)|に(?:寄せ|合わせ|あわせ)|記念|祭|行事|式典|[、。])/u },
  { word: '音楽界', suggestion: '音楽会', after: /^(?:に(?:お出掛け|お出かけ|お越し|ご来場|出演|[0-9０-９一二三四五六七八九十百千万]+人が集ま)|の(?:入場券|チケット|会場をご案内|開演時間))/u },
  { word: '投票上', suggestion: '投票所', before: /(?:^|[^\p{Script=Han}々]|期日前|指定|臨時)$/u, after: /^(?:[はが][^、]{0,16}(?:記載|掲載|開設|変更)|[にへ](?:お越し|向か|行[くきっ]|[^、]{1,16}を配置)|の(?:所在地|案内図|開設時間))/u },
  { word: '住民移動届', suggestion: '住民異動届', after: NOUN_END },
  { word: '前域', suggestion: '全域', before: /(?:市内|町内|村内|県内|区内|道内|府内|管内|区域|地域)(?:の)?$/u, after: NOUN_END },
  { word: '既定', suggestion: '規定', before: /(?:条|項|号|規則|条例|法律|約款|定款|附則|付則|別表|各号|[条項号]の[〇一二三四五六七八九十百千0-9０-９]{1,8}|[イロハニホヘトチリヌルヲ])の$/u, after: /^(?:に(?:基づ|もとづ|よ|従|定め|かかわらず|違反|該当|適合|関し|規定|おいて)|を(?:適用|準用|改正|廃止|設け)|の(?:例|適用|施行|趣旨)|は[、，])/u },
  { word: '新生', suggestion: '申請', before: /(?:交付|更新|登録|変更|許可|認可|免許|指定|承認|確認|認定)の$/u, after: /^(?:[をがはに]|の(?:手続|方法|期限|際|時|書類))/u },
  { word: '師弟', suggestion: '指定', after: /^(?:し(?:た|て|な|又は)|する|され)(?:者|場所|区域|施設|機関|日|期間|方法|場合|もの|こと|る|た|なければ)/u },
  { word: '機準', suggestion: '基準', after: /^(?:[をがはにのでと、。]|値|日|額|率|省令|規則|別表)/u },
  { word: '満量', suggestion: '満了', before: /(?:期限|期間|任期|契約|日数)[がのは]$/u, after: SURU_OR_NOUN },
  { word: '減面', suggestion: '減免', before: /(?:税|税額|使用料|手数料|授業料|保険料|保育料|給食費|受講料)の$/u, after: /^(?:を|が|の|申請|対象|制度|する|に(?:ついて|関し|係る))/u },
  { word: '用式', suggestion: '様式', before: /(?:所定|指定|別紙|申請書|届出書|報告書|願書|申込書|届書)の$|(?:^|[^\p{Script=Han}々])[新旧]$/u, after: NOUN_END },
  { word: '交布', suggestion: '公布', before: /(?:条例|法律|政令|省令|規則)を(?:ここに|速やかに)?$|(?:条例|法律|政令|省令|規則)は、?$/u, after: SURU_OR_NOUN },
  { word: '交負', suggestion: '交付', before: /(?:^|[^\p{Script=Han}々]再?)$/u, after: new RegExp(SURU_OR_NOUN.source + '|^(?:額|日|決定|通知|申請|番号)', 'u') },
  { word: '応印', suggestion: '押印', before: /(?:記名|署名|捺|押|欄に|書に|面に|紙に|箇所に)$/u, after: SURU_OR_NOUN },
  { word: '締決', suggestion: '締結', before: /(?:協定|協約|契約|覚書|条約)を$/u, after: SURU },
  { word: '厳種', suggestion: '厳守', before: /(?:期限|時間|期日|日程|規則|規約|約束|ルール|条件|工期|納期)[をはの]$/u, after: SURU_OR_NOUN },
  { word: '辞体', suggestion: '辞退', before: /(?:入札|内定|任命|就任|推薦|参加|招待|招請|受賞|選出|役職|候補|依頼)[をは]$/u, after: SURU_OR_NOUN },
  { word: '機載', suggestion: '記載', before: /(?:書|表|欄|台帳|名簿|要領|冊子|パンフレット|フォーム)に(?:(?:は、?)?[^、]{1,24}を)?$/u, after: SURU_OR_NOUN },
  { word: '管付', suggestion: '還付', before: /(?:税|税金|税額|保険料|納付金|料金|納金|過納金|返納金)[をはの]$/u, after: SURU_OR_NOUN },
  { word: '共', suggestion: '供', before: /(?:縦覧|閲覧|供覧|利用|使用|公開|実用)に$/u, after: /^する|^し[てたま]|^され/u },
  { word: '開際', suggestion: '開催', after: SURU_OR_NOUN },
  { word: 'コミニュティ', suggestion: 'コミュニティ', before: /(?:^|[^ァ-ヺー])$/u, after: /^(?:$|[^ァ-ヺー]|センター|スペース|バス|サービス|サイト|カフェ|イベント)/u },
];

const termsByWord = new Map(TERMS.map(entry => [entry.word, entry]));
const TERM_PATTERN = new RegExp([...termsByWord.keys()]
  .sort((a, b) => b.length - a.length).map(escapeRegex).join('|'), 'gu');

// 活用の語尾と後続が一緒に崩れている場合に限り、語幹を残したまま修正する。
// 口語の「～てて」（「～ていて」）や、動詞「ならう」の活用は対象にしない。
const END = /(?=$|[。．！？!?」』）\r\n])/u.source;
const POLITE_TYPO = [
  // 義務・準用・期間などの定型構文は、前後がそろったときだけ欠けた文字を補う。
  { pattern: /(?:なれば|なけば|なけれ|なけは|なければば)(?=なら(?:な[いかくけ]|ず|ぬ)|なりません)/gu, suggestion: 'なければ' },
  { pattern: /にいて(?=は?、?(?:準用|規定|適用|定め|読み替え|同じ|同様))/gu, suggestion: 'において', before: /(?:条|項|号|場合|規則|別表|条例|[号条項]の[〇一二三四五六七八九十百千0-9０-９]{1,8})$/u },
  { pattern: /にる(?=ものと|ことと|[。、]|$)/gu, suggestion: 'による', before: /(?:の例|の規定|の定め|ところ|の方法|の基準|省令|政令|条例|規則)$/u },
  { pattern: /とる(?=。|$)/gu, suggestion: 'とする', before: /(?:もの|場合|こと|例外|対象|同様|同じ|必要|不要|可能|有効|無効)$/u },
  { pattern: /もとする(?=。|$)/gu, suggestion: 'ものとする', before: /(?:[すけされいうくぐつぬぶむるた]る|ない|以外の|に該当した)$/u },
  // 似た字の混入。条項の番号や送り仮名から語の位置を確かめる。
  { pattern: /(?<=第[〇一二三四五六七八九十百千0-9０-９]{1,10})状(?=第|[イロハニホヘトチリヌルヲにのをはがでと、。及又若（])/gu, suggestion: '条' },
  { pattern: /場台(?=[にをがのはでも、。]|$)/gu, suggestion: '場合', before: /[たるいなきのむくうす]$/u },
  { pattern: /事頂(?=[によをはとがので、。]|$)/gu, suggestion: '事項' },
  { pattern: /走め(?=[たるてらずなま、])/gu, suggestion: '定め', before: /(?:に|で|を|が|は|と|の)$/u },
  { pattern: /眼り(?=で(?:な|はな)|[、。にとを]|$)/gu, suggestion: '限り', before: /(?:この|その|[るたいうむくす])$/u },
  { pattern: /忍め(?=られ|るとき|た場合)/gu, suggestion: '認め' },
  { pattern: /由け(?=出|を|が|る|た|又は)/gu, suggestion: '届け', before: /(?:に|を|へ|の|が|は)$/u },
  { pattern: new RegExp('ですす' + END, 'gu'), suggestion: 'です' },
  { pattern: /すればたら(?=[、。])/gu, suggestion: 'したら' },
  { pattern: /ためので(?=、)/gu, suggestion: 'ため', before: /[るうくぐすつぬぶむた]$/u },
  { pattern: /ですます(?=が、)/gu, suggestion: 'です', before: /(?:料金|手数料|参加費|利用料|受講料|観覧料|入場料)[はが](?:無料|有料)$/u },
  { pattern: /(?<=無料)に(?=(?:利用|参加|閲覧|視聴|入場|観覧|受講|貸し?出し?|配布)(?:す[るれ]|し[てたま]|でき|出来|され))/gu, suggestion: 'で' },
  { pattern: /みせんか(?=[？?])/gu, suggestion: 'みませんか', before: /(?:一緒に|ご一緒に|親子で|皆さんも|みんなで)[^、]{0,18}して$/u },
  { pattern: /(?:[てで])ださい(?=$|[。．、！？!?」』）\r\n])/gu, suggestion: (surface: string) => surface[0] + 'ください' },
  { pattern: /(?<=お)持って(?=(?:くだ|下)さい)/gu, suggestion: '持ち', before: /(?:^|[をはも、])お$/u },
  { pattern: new RegExp('(?<=あり|おり|ござい|し|でき|なり|送り|届け)ま' + END, 'gu'), suggestion: 'ます' },
  { pattern: new RegExp('(?<=楽しめ|味わえ|利用でき|参加でき|見られ|見え|眺められ|受け取れ|選べ|使え|歩け|探せ|学べ|受講でき)す' + END, 'gu'), suggestion: 'ます' },
  { pattern: /(?<=受け)付(?=ま(?:す|せん|した|しょう))/gu, suggestion: '付け' },
  { pattern: /ならい(?=こと|ので|[。．！？!?」』）\r\n]|$)/gu, suggestion: 'ならない', before: /(?:なければ|なくては|ねば)$/u },
  { pattern: /行わる(?=期間|間[はに]|時間|日(?:に|は|の|[。．])|予定|場合|式典|こと|際|催し)/gu, suggestion: '行われる', before: /[がはも](?:毎年|順次|随時|例年)?$/u },
  { pattern: /ことこと(?=が(?:可能|必要|でき|出来|あ(?:る|り|っ)|ありま)|を(?:求め|確認|禁じ|前提|証明)|とする)/gu, suggestion: 'こと', before: /[るうくぐすつぬぶむた]$/u },
  { pattern: /にてて(?=[\p{Script=Han}\p{Script=Katakana}]|[おご]\p{Script=Han})/gu, suggestion: 'にて', before: /(?:場|館|所|室|窓口|入口|席|階|棟|受付|駅|門|庁|店|前|裏|内|頭)$/u },
  { pattern: /実(?=し(?:て|た|ます|まし|ない|なけれ)|する)/gu, suggestion: '実施', before: /(?:訓練|演習|試験|検査|調査|審査|講習|研修|投票|点検|検診|健診|実習|相談|面談)を$/u },
  { pattern: /募(?=し(?:て|た|ます|まし|ない|なけれ)|する)/gu, suggestion: '募集', before: /(?:職員|会員|参加者|希望者|担当者|人材|人員|委員|監督|生徒|学生|小学生|中学生|高校生|大学生|ボランティア|アルバイト|選手|入居者|出店者|利用者|助っ人|申し込み|申込|申し出|応募|意見|寄付|作品|愛称|名称|標語|提案|写真|原稿)を$/u },
] as const;

const CONTEXT_LIMIT = 56;
const CONTEXT_BREAK = /[\s。．！？!?「」『』（）()【】\[\]]/u;

function nearby(text: string, index: number, step: -1 | 1): string {
  let end = index;
  for (let i = 0; i < CONTEXT_LIMIT; i++) {
    const c = text[step < 0 ? end - 1 : end];
    if (c === undefined || CONTEXT_BREAK.test(c)) break;
    end += step;
  }
  return step < 0 ? text.slice(end, index) : text.slice(index, end);
}

export function checkCivicUsage(ctx: ProofreadingRuleContext, tokens: readonly Token[] = []): ProofreadingDiagnostic[] {
  const { text, checkInBrackets, bracketDetector, bracketRanges, offsetToPosition } = ctx;
  const diagnostics: ProofreadingDiagnostic[] = [];

  function emit(start: number, length: number, suggestion: string, semantic = false) {
    if (!checkInBrackets && bracketDetector.isInsideBracket(start, bracketRanges)) return;
    diagnostics.push({
      range: { start: offsetToPosition(start), end: offsetToPosition(start + length) },
      code: 'kana-usage',
      severity: semantic ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning,
      suggestions: [suggestion],
      message: semantic ? '前後の語との関係から「' + suggestion + '」を使う箇所か確認してください。'
        : '語句や活用語尾を「' + suggestion + '」にすると自然です。',
    });
  }

  // 複合語の末端の読みだけが一致した場合や、形態素上で固有名詞となる範囲は保護する。
  let tokenIndex = 0;
  for (const match of text.matchAll(TERM_PATTERN)) {
    const word = match[0];
    const start = match.index!;
    const entry = termsByWord.get(word)!;
    const before = nearby(text, start, -1);
    if (entry.before ? !entry.before.test(before) : /[\p{Script=Han}々]$/u.test(before)) continue;
    while (tokenIndex < tokens.length && tokens[tokenIndex].end <= start) tokenIndex++;
    const token = tokens[tokenIndex];
    if (token && token.start <= start && token.end >= start + word.length && token.posDetail1 === '固有名詞') continue;
    const right = start + word.length;
    const following = nearby(text, right, 1);
    const boundary = text[right + following.length] ?? '';
    if (entry.after && !entry.after.test(following + boundary)) continue;
    emit(start, word.length, entry.suggestion, true);
  }

  for (const entry of POLITE_TYPO) {
    for (const match of text.matchAll(entry.pattern)) {
      const start = match.index!;
      if ('before' in entry && !entry.before.test(nearby(text, start, -1))) continue;
      const suggestion = typeof entry.suggestion === 'function' ? entry.suggestion(match[0]) : entry.suggestion;
      emit(start, match[0].length, suggestion);
    }
  }

  // 依頼表現では、未知のサ変名詞にも「し＋て」が付き、マ・バ・ナ行は撥音便になる。
  // 「お申し出ください」など、連用形がそのまま必要な敬語構文は除く。
  for (const [index, token] of tokens.entries()) {
    if (!token.isVerb() || !token.conjugationForm.startsWith('連用') ||
        text.slice(token.start, token.end) !== token.surface) continue;
    const following = text.slice(token.end, token.end + 6);
    if (token.surface === 'し' && token.baseForm === 'する' && /^(?:くだ|下)さい/u.test(following)) {
      const nominal = tokens[index - 1];
      const prefix = tokens[index - 2];
      if (!nominal || nominal.end !== token.start || nominal.posDetail1 !== 'サ変接続') continue;
      if (/^[おご御]\p{Script=Han}/u.test(nominal.surface) ||
          (prefix?.end === nominal.start && prefix.pos === '接頭詞' && /^[おご御]$/u.test(prefix.surface))) continue;
      emit(token.start, token.surface.length, 'して');
    } else if (token.conjugation.startsWith('五段') && /[ぶむぬ]$/u.test(token.baseForm) &&
        /[びみに]$/u.test(token.surface) && /^で(?:くだ|下)さい/u.test(following)) {
      emit(token.end - 1, 1, 'ん');
    }
  }
  return diagnostics;
}
