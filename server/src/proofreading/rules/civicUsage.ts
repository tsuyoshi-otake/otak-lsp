import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { escapeRegex, ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Usage {
  word: string;
  suggestion: string;
  before?: RegExp;
  after?: RegExp;
  standaloneProperNoun?: boolean;
  referencePrefix?: boolean;
}

const SURU = /^(?:する|し(?:[てたな、]|ま|よう|次第)|さ(?:れ[るたてなま]|せ))/u;
const NOUN_END = /^(?:$|[をはがのでにともへや、。！？!?」』）\s]|から|まで)/u;
const SURU_OR_NOUN = new RegExp(SURU.source + '|' + NOUN_END.source, 'u');
const SAME_CLAUSE_NOUN = /(?:^|[^\p{Script=Han}々])$/u;
const ANY_PREFIX = /(?:)/u;
const LEGAL_REFERENCE = /(?:[編章節款目条項号](?:の[〇一二三四五六七八九十百千0-9０-９]{1,8}){0,4}|規定|規則|条例|法律|法令|政令|省令|府令|条約|附則|付則|別表)/u.source;
const LEGAL_CITATION = new RegExp('(?:' + LEGAL_REFERENCE + '|約款|定款|本法|同法)(?:ただし書|但書|本文|後段|前段|まで)?[イロハニホヘトチリヌルヲ]?の$', 'u');
const CITATION_QUALIFIER = /[（(](?:(?:明治|大正|昭和|平成|令和)[元〇一二三四五六七八九十百千0-9０-９]{1,8}年(?:法律|勅令|政令|\p{Script=Han}{0,10}省令|内閣府令|規則)第[〇一二三四五六七八九十百千0-9０-９]{1,8}号|(?:第[〇一二三四五六七八九十百千0-9０-９]{1,8}|[同前次])[条項号][^（()）\s]{0,16}(?:を除く|に限る|を含む)。?)[）)]$/u;
const CITATION_HEADING = /[（(][^（()）\s。！？!?]{2,24}[）)]$/u;
const CITATION_ORDINAL = /(?:第[〇一二三四五六七八九十百千0-9０-９]{1,8}|[同前次])[条項号](?:の[〇一二三四五六七八九十百千0-9０-９]{1,8}){0,4}$/u;
const LEGISLATIVE_OPERATION = /^(?:に(?:基づ|もとづ|よ[るりれ]|従|定め|かかわらず|違反|該当|適合|関し|規定|おいて)|を(?:適用|準用|改正|廃止|設け)|の(?:例|適用|施行|趣旨|禁止|特例|一部|改正)|[（(]|は[、，]|(?:又は|及び|若しくは|並びに)[^、]{0,26}(?:法律|法令|条約|規定))/u;
const PERIOD_ACTION = /^(?:[がを](?:経過|満了|延長|短縮|更新|通算)|[がは][、，]?[0-9０-９一二三四五六七八九十百千]+(?:日|週間|か月|箇月|年)(?:とする|と定め|とし[、。]|である)|の(?:満了|経過|更新|末日|終期)|(?:満了|経過)後)/u;
// 「期間の指定」は日程にも使う。組織を指すと確認できる後続語に絞る。
const ORGANIZATION_ACTION = /^(?:の長(?=$|[がはをにへとのや、及又])|の(?:職員|所在地|権限|設置)(?=$|[がはをにへとのや、。及又])|に(?:照会|委託|付託)|を(?:新設|設置|所管))/u;
const RELATIVE_PARTY = /(?:[るうくぐすつぬぶむた]|ない)$/u;
const LEGAL_SOURCE = /(?:法律|条例|政令|省令|府令|条約|規則|協定|約款|要綱|基準|規定|規程|判決|通知|公表|回答|調査(?:結果)?|報告(?:書)?|(?:第[〇一二三四五六七八九十百千0-9０-９]{1,8}|[前同次各本])[条項号](?:の[〇一二三四五六七八九十百千0-9０-９]{1,8}){0,4})$/u;
// 場所に人が「いて」、日数や料金を「とる」場合を除くため、根拠・事項・列挙を分ける。
const LEGAL_MEANS = /(?:[でにが]定めるところ|の定め|の例|の方法|の定めるところ|の決定|の申出|の申請|の承認|の許可|の議決|命令|裁判|契約|書面|電磁的方法|合意|協議|届出|申告|請求|委任|選挙|決議|処分|理由|事由|こと|もの|原因|必要|事情|方式|手続|措置|手段|結果)$/u;
const SUBJECT_MATTER = /(?:[すあれな]る者|もの|こと|事項|方法|事由|要件|範囲|内容|費用|処分|行為|適用|取扱い?|事業|効力|関係|申請|業務|事務|資産|[金総差年]額|手当の額|権利|[権税料費]|義務|責任|管理|給付|検査|行使|選任|損害|計算|支給|契約|変更|登録|認可|許可|取消し|特例|権限|違反|事件|請求|申立て|届出)$/u;
const LEGAL_CONDITION = /(?:(?:必要が|おそれが|理由が)(?:ある|あった)(?:と認め[るた])?|(?:適当|相当)であると認め[るた]|こと(?:とした|が判明した)|を(?:受けた|要する)|があった|[をが][^、，]{0,16}(?:しようとする|しなかった|された|[\p{Script=Han}々]した)|に(?:該当する|該当した)|[がを][^、，]{1,16}(?:なか[つっ]た|ない|[しれっついえけげせめべ]た|である)|と(?:な[つっ]た|認め[るた]))$/u;
const LEGAL_DIRECTION = /[、，][^\s。！？!?]{1,128}(?:なければならない|してはならない|ことができる|ものとする|を要しない|とみなす|を準用する|を適用する|に処する|に従う|を行う|の例による)(?=[。\n\r）」』]|$)/u.source;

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
  // 文脈に時間の長さや部署の役割が現れる場合は、前の名詞が辞書にない場合も判定できる。
  { word: '機関', suggestion: '期間', before: /(?:^|[^\p{Script=Han}々]|保存|猶予|経過|有効|納付|存続|休止|休業|契約|在任|留置|審査|申請|登録|募集|営業|受給|指定)$/u, after: PERIOD_ACTION },
  { word: '機関', suggestion: '期間', before: /[0-9０-９一二三四五六七八九十百千]+(?:日|週間|か月|箇月|年)を(?:超えない|超える|下らない)$/u, after: /^(?:ごと|内|を定め)/u },
  { word: '機関', suggestion: '期間', before: ANY_PREFIX, after: /^の(?:末日の(?:翌日|前日)|起算日|初日から)/u },
  { word: '期間', suggestion: '機関', before: /(?:^|[^\p{Script=Han}々]|行政|立法|司法|実施|執行|審査|検査|登録|指定|諮問|監督|調査|研究|金融|医療|教育)$/u, after: ORGANIZATION_ACTION },
  { word: '期間', suggestion: '機関', before: /(?:関係|所管|関係する|所管する)(?:行政|立法|司法|研究|指定|検査|認証)$/u, after: /^の(?:事務|所掌|所管|行[うわっ])/u },
  { word: '期間', suggestion: '機関', before: /(?:国内外?|海外|外国)の(?:研究|教育|医療|検査|認証)$/u, after: /^(?:[、，]|及び|又は)(?:大学|省庁|行政庁|病院|指定機関|その他の機関)/u },
  { word: '対称', suggestion: '対象', before: /(?:補助|助成|給付|免除|軽減|支援|交付|審査|適用|申請|届出|検査|給付金|補助金)(?:の)?$/u, after: /^(?:[はをがのにと]|者|事業|施設|物件|区域|経費|世帯|期間|要件|品目|費用)/u },
  { word: '対称', suggestion: '対象', after: /^と(?:なる|なった|する|した)(?:者|患者|世帯|事業者|法人|団体|業務|申請|契約|許可|経費)/u },
  { word: '摘要', suggestion: '適用', before: /(?:^|[^\p{Script=Han}々]|特例|除外|優先|遡及|随時)$/u, after: /^(?:除外|免除|停止|開始|対象|範囲|を受け|が(?:あ|な)る|しない場合)/u },
  { word: '摘要', suggestion: '適用', before: /(?:規定|要件|基準|条項|第[〇一二三四五六七八九十百千0-9０-９]{1,8}条)の$/u, after: /^(?:[がを](?:排除|受け|停止)|に(?:関して|ついて)[^、]{0,14}(?:除外|準用)|の有無)/u },
  { word: '施工', suggestion: '施行', before: /(?:法|法律|条例|規則|政令|省令|府令|告示|命令|附則|付則)の$/u, after: /^(?:期日|の日|[前後][、。にはの]|に(?:伴|関す|際し)|と同時|の際|される日|する日)/u, referencePrefix: true },
  { word: '施工', suggestion: '施行', before: /(?:法|法律|条例|規則|政令|省令|府令|命令)$/u, after: /^(?:規則|細則|令)(?:第|別表|の(?:規定|改正)|[をはにが、。（(])/u },
  { word: '施工', suggestion: '施行', after: /^(?:規則|細則|令)(?:第[〇一二三四五六七八九十百千0-9０-９]{1,8}[編章節条項号]|別表)/u },
  { word: '施工', suggestion: '施行', before: /^(?:この|本)(?:法|法律|条例|規則|政令|省令|府令|命令)は[、，]?[^、，]{0,28}(?:[年月日]|公布の時)から$/u, after: SURU, referencePrefix: true },
  { word: '施工', suggestion: '施行', before: /公布(?:の日|と同時)から$/u, after: SURU },
  { word: '施行', suggestion: '施工', before: /(?:道路|河川|舗装|建設|造成|耐震|解体|建築|改修|土木|修繕|新築|改築|橋梁)工事の$/u, after: /^(?:業者|方法|管理|計画|技術|状況|箇所|現場)/u },
  { word: '徴集', suggestion: '徴収', before: /(?:税|税金|料金|使用料|手数料|占用料|保険料|負担金)(?:[をは]|[をは][^、]{1,9}(?:に|とに|ずつ))$|[0-9０-９一二三四五六七八九十百千万億]円を$/u, after: SURU },
  { word: '無量', suggestion: '無料', before: /(?:料金|費用|(?:参加|利用|観覧|入場|受講|受験|視聴|入館)料|参加費|手数料)[はが]$/u, after: /^(?:です|だ[。]|で(?:す|あり|[、。])|と(?:する|し[まて])|[。]|$)/u },
  { word: '執念', suggestion: '周年', before: /(?:開館|開園|開業|創立|創業|設立|開校|結成|発足|開設|開店|開局|竣工|合併)[0-9０-９一二三四五六七八九十百千]+$/u, after: /^(?:を(?:記念|迎え|祝)|に(?:寄せ|合わせ|あわせ)|記念|祭|行事|式典|[、。])/u },
  { word: '音楽界', suggestion: '音楽会', after: /^(?:に(?:お出掛け|お出かけ|お越し|ご来場|出演|[0-9０-９一二三四五六七八九十百千万]+人が集ま)|の(?:入場券|チケット|会場をご案内|開演時間))/u },
  { word: '投票上', suggestion: '投票所', before: /(?:^|[^\p{Script=Han}々]|期日前|指定|臨時)$/u, after: /^(?:[はが][^、]{0,16}(?:記載|掲載|開設|変更)|[にへ](?:お越し|向か|行[くきっ]|[^、]{1,16}を配置)|の(?:所在地|案内図|開設時間))/u },
  { word: '住民移動届', suggestion: '住民異動届', after: NOUN_END },
  { word: '前域', suggestion: '全域', before: /(?:市内|町内|村内|県内|区内|道内|府内|管内|区域|地域)(?:の)?$/u, after: NOUN_END },
  { word: '既定', suggestion: '規定', before: LEGAL_CITATION, after: /^(?:[をにのがは]|中|及び|又は|若しくは|並びに|[、。（）(])/u, referencePrefix: true },
  { word: '既定', suggestion: '規定', before: /(?:に掲げる|に定める|改正|準用する|に関する|の適用に係る)$/u, after: /^(?:の(?:施行|適用|例|規定)|中|を(?:除く|準用|適用)|に(?:かかわらず|限る|基づ|よ[るり]))/u },
  { word: '既定', suggestion: '規定', before: /(?:に|を|が|で|の|は|と|又は|及び|、)$/u, after: /^(?:する|した|している|され[るた]|しなければならない|にかかわらず|に基づ[きく])/u },
  { word: '既定', suggestion: '規定', before: /(?:税|保険|事業|管理|保護|防止|保障|取引|規制|処理|設置|救済|登録)法の$/u, after: LEGISLATIVE_OPERATION },
  { word: '既定', suggestion: '規定', before: /(?:改正|経過措置|罰則|準用|適用除外)$/u, after: /^(?:[をが](?:適用|準用|廃止|施行)|の(?:施行|適用|準用)|は[、，]?[^、，]{0,28}(?:施行|適用|準用))/u },
  { word: '新生', suggestion: '申請', before: /(?:交付|更新|登録|変更|許可|認可|免許|指定|承認|確認|認定)の$/u, after: /^(?:[をがはに]|の(?:手続|方法|期限|際|時|書類))/u },
  { word: '新生', suggestion: '申請', before: /(?:^|[^\p{Script=Han}々]|交付|更新|登録|変更|許可|認可|免許|指定|承認|認定|受給|給付|継続|利用|休止)$/u, after: /^(?:書(?:を(?:提出|差し出|添え|受理|送付)|の(?:様式|提出|写し))|期限|手続|番号(?:を通知|の記入))/u },
  { word: '新生', suggestion: '申請', before: /(?:交付|変更|登録|許可|認可|認定|承認|指定|免許|更新|給付|利用)$/u, after: /^(?:者|書類|に係る)(?!児)/u },
  { word: '新生', suggestion: '申請', before: ANY_PREFIX, after: /^(?:し(?:なければ|ようと)|を(?:した|行[うっつ]|受理|却下|取り下げ|要する)|書[のにをはが（]|に基づ[きく]|に係る(?:許可|処分|認可|事項))/u },
  { word: '師弟', suggestion: '指定', before: ANY_PREFIX, after: /^(?:を(?:した|受け|取り消|行[うっつ])|[一-龯]{1,10}(?:機関|法人|事業者|事業所|納付者|団体|施設|管理者|区域)(?:[のはがにを、（]|等))/u },
  { word: '機関', suggestion: '期間', before: /(?:[条項号]の|に定める|政令で定める|猶予|経過|有効|申請|届出|審査|登録|計算|休止|営業|指定|存続|在任|契約)$/u, after: /^(?:内に|を経[てた]|を定め[るて]|を超え|を延長|の末日|が満了|の初日)/u },
  { word: '期間', suggestion: '機関', before: /(?:行政|立法|司法|研究|金融|医療|検査|教育|監督|登録検査|認証|審査|実施|執行|諮問)$/u, after: /^(?:の(?:役員|名称|業務を行う|事務所|職務|代表者)|又は(?:法人|団体|地方公共団体)|に(?:対して|所属|委任))/u },
  { word: '師弟', suggestion: '指定', after: /^(?:し(?:た|て|な|又は)|する|され)(?:者|場所|区域|施設|機関|日|期間|方法|場合|もの|こと|る|た|なければ)/u },
  { word: '師弟', suggestion: '指定', before: /(?:役所|長|大臣|機関|規則|条例|省令|別途|別に)(?:により|が|で)?$/u, after: SURU },
  { word: '師弟', suggestion: '指定', before: /(?:^|[^\p{Script=Han}々]|新|既|再|未)$/u, after: /^(?:法人|(?:試験|検査|審査|研修|認証|調査|登録)機関|管理者|事業所|施設|区域|医療機関|代理人|申請|取消し)/u },
  { word: '師弟', suggestion: '指定', before: new RegExp(LEGAL_REFERENCE + 'の$', 'u'), after: /^(?:[はをが]、?[^、]{0,28}(?:行[いう]|受け|取り消|要する)|に(?:関し|係る|よ[るり]))/u },
  { word: '機準', suggestion: '基準', before: /(?:^|[^\p{Script=Han}々]|評価|審査|審判|安全|認定|認証|認可|選定|選考|許可|資格|登録|承認|技術|適用|建築|労働|環境|施設|性能|会計|構造|算定|判断)$/u, after: /^(?:[をがはにのでと、。]|値|日|額|率|省令|規則|別表|法|適合)/u },
  { word: '手読', suggestion: '手続', before: /(?:^|[^\p{Script=Han}々]|申請|登録|許可|許認可|認定|行政|異議|更新|変更|登記|取消|審理|審判|審査|移管|移行|届出|監査|破産|清算|再生)$/u, after: /^(?:[をがはにのでと、。]|き|法|規則|書類|一覧|方法|窓口|開始|終了)/u },
  { word: '社', suggestion: '者', before: /(?:配偶|受刑|服役|未成年|高齢|受験|受講|修了|受診|入院|退院|就学|入学|適格|違反|従業|被疑|被災|避難|求職|離職)$/u, after: /^(?:[がはをにへのでとも、。]|等|又は|若しくは|及び|名簿)/u },
  { word: '社', suggestion: '者', before: RELATIVE_PARTY, after: /^[はが][、，]?[^、，]{1,32}(?:拘禁刑|懲役|禁錮|死刑)に処す/u },
  { word: '社', suggestion: '者', before: /(?:納税|債務|債権|相続|代理|被保険|保険|消費|労働|使用人たる|犯罪|被害|被告|容疑|第三|当事|歩行|供述|後見|補助|運転|被扶養|受給|申告|居住|受託|所有|保護|有資格|権利|申請|申立|届出|被用|扶養|雇用|管理|従事|事業|納付義務|責任)$/u, after: /^(?:[はがをのにとで、。）]|等|又は|若しくは|及び|以外|から|について)/u },
  { word: '社', suggestion: '者', before: RELATIVE_PARTY, after: /^(?:に対し[、て]|の氏名|を含む|を除く|をいう|[（(](?:以下|当該|同[条項号]|第)|であ[つっ]て|にあ[つっ]ては|[はが]、[^、。]{0,40}(?:なければならない|ものとする|することができる))/u },
  { word: '満量', suggestion: '満了', before: /(?:期限|期間|任期|契約|日数)[がのは]$/u, after: SURU_OR_NOUN },
  { word: '減面', suggestion: '減免', before: /(?:税|税額|使用料|手数料|授業料|保険料|保育料|給食費|受講料)の$/u, after: /^(?:を|が|の|申請|対象|制度|する|に(?:ついて|関し|係る))/u },
  { word: '用式', suggestion: '様式', before: /(?:所定|指定|別紙|申請書|届出書|報告書|願書|申込書|届書)の$|(?:^|[^\p{Script=Han}々])[新旧]$/u, after: NOUN_END },
  { word: '交布', suggestion: '公布', before: /(?:条例|法律|政令|省令|規則)を(?:ここに|速やかに)?$|(?:条例|法律|政令|省令|規則)は、?$/u, after: SURU_OR_NOUN },
  { word: '交負', suggestion: '交付', before: /(?:^|[^\p{Script=Han}々]再?)$/u, after: new RegExp(SURU_OR_NOUN.source + '|^(?:額|日|決定|通知|申請|番号)', 'u') },
  // 地名と同じ表層は、交付物を明示した格関係がある場合にだけ置換する。
  { word: '甲府', suggestion: '交付', before: /(?:書|証|証明|票|券|状|免許|原本|写し|謄本|抄本|給付金|助成金|補助金)(?:[をがは]|[をがは](?:無償で|速やかに|本人に|遅滞なく))$/u, after: SURU, standaloneProperNoun: true },
  { word: '甲府', suggestion: '交付', before: /(?:書|証|証明|票|券|状|免許|原本|写し|謄本|抄本|給付金|助成金|補助金)の$/u, after: /^(?:を(?:受け|申請|請求|拒[むみ])|手数料|の申請|申請書)/u, standaloneProperNoun: true },
  // 字形の似た漢字の混入は、複合語の接尾辞や格助詞、活用を照合する。
  { word: '規側', suggestion: '規則', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|第|等|及び|又は|中|改正|別表)/u },
  { word: '状例', suggestion: '条例', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|第|等|及び|又は|中|改正|別表)/u },
  { word: '状約', suggestion: '条約', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|第|等|及び|又は|中|締結|附属書)/u },
  { word: '状件', suggestion: '条件', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|等|及び|又は|付|変更)/u },
  { word: '報吉', suggestion: '報告', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|書|しなければ|す[るべ]|を求め|及び|又は)/u },
  { word: '記緑', suggestion: '記録', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '通矢', suggestion: '通知', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '変便', suggestion: '変更', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '堤出', suggestion: '提出', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '関系', suggestion: '関係', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|者|書類|事業|機関|法令|会社|人|団体|す[るべ]|し[てた])/u },
  { word: '設傭', suggestion: '設備', before: ANY_PREFIX, after: /^(?:[のにをはがでと、。（]|等|及び|又は|工事|管理|投資|機器|基準|以外の)/u },
  { word: '甲府', suggestion: '交付', before: ANY_PREFIX, after: /^金(?:[のにをはがでと、。（]|額|事業|制度|等|及び|又は)/u, standaloneProperNoun: true },
  { word: '証人', suggestion: '承認', before: /(?:大臣|知事|市長|長官|委員会|総会|機関|当局|行政庁|項|条|号)の$/u, after: /^を(?:受け|得[てるた]|要する|求め)/u },
  { word: '機関', suggestion: '期間', before: /(?:相当の|一定の|猶予|不服申立て|経過措置|返還|存続)$/u, after: /^を(?:定め|設け|経過|経て|延長)/u },
  { word: '監理', suggestion: '管理', before: /(?:財産|税務|納税|債権|事務|相続財産|成年後見|不在者財産)$/u, after: /^人(?:[のにをはがでと、。（]|等|及び|又は)/u },
  { word: '私設', suggestion: '施設', before: /(?:福祉|医療|保健|保育|介護|教育|公共|再処理|特定|指定|避難|保護|処理|収容)$/u, after: /^(?:[のにをはがでと、。（]|等|及び|又は)/u },
  { word: '疑務', suggestion: '義務', before: ANY_PREFIX, after: /^(?:者|違反|教育|付け|及び|又は|[にのをはがと、。])/u },
  { word: '登禄', suggestion: '登録', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '検差', suggestion: '検査', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '調差', suggestion: '調査', before: ANY_PREFIX, after: SURU_OR_NOUN },
  { word: '認科', suggestion: '認可', before: ANY_PREFIX, after: /^(?:を(?:受け|得|取り消|要する|行)|[はが](?:必須|必要|下り)|の(?:申請|有効|取消し)|(?:申請|証明)書|(?:する|した|して|され)(?:者|施設|場合|日|年月日|もの|こと|る|た))/u },
  { word: '記裁', suggestion: '記載', before: /(?:に|へ|を|再|未|として)$/u, after: SURU },
  { word: '記裁', suggestion: '記載', before: ANY_PREFIX, after: /^(?:事項|箇所|方法|内容|の有無|漏れ|欄(?:に|の|を)|例(?:を|に|の)|を(?:要する|求め|確認))/u },
  { word: '必用', suggestion: '必要', before: ANY_PREFIX, after: /^(?:と(?:する|認め|される)|が(?:ある|ない)|な(?:事項|措置|手続|条件|限度|範囲|知識|技術|経費|費用|書類|設備|情報|もの)|に応じ)/u },
  { word: '必用', suggestion: '必要', before: /(?:に関し|のため|するため|に当たって|に当たり|する上で)$/u, after: /^な[一-龯]{1,8}(?:[をはのにが]|及び)/u },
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

const termsByWord = new Map<string, Usage[]>();
for (const entry of TERMS) {
  const frames = termsByWord.get(entry.word);
  if (frames) frames.push(entry);
  else termsByWord.set(entry.word, [entry]);
}
const TERM_PATTERN = new RegExp([...termsByWord.keys()]
  .sort((a, b) => b.length - a.length).map(escapeRegex).join('|'), 'gu');

// 活用の語尾と後続が一緒に崩れている場合に限り、語幹を残したまま修正する。
// 口語の「～てて」（「～ていて」）や、動詞「ならう」の活用は対象にしない。
const END = /(?=$|[。．！？!?」』）\r\n])/u.source;
const POLITE_TYPO = [
  // 義務・準用・期間などの定型構文は、前後がそろったときだけ欠けた文字を補う。
  { pattern: /(?:なれば|なけば|なけれ|なけは|なければば)(?=なら(?:な[いかくけ]|ず|ぬ)|なりません)/gu, suggestion: 'なければ' },
  { pattern: /にいて(?=[はも、，「『\p{Script=Han}\p{Script=Katakana}])/gu, suggestion: 'において', before: new RegExp('(?:' + LEGAL_REFERENCE + '|場合|(?:施行|公布|開始|終了|満了|決定|申請|承認)の日)$', 'u') },
  { pattern: /にいて(?=[はも]?[、，]?(?:[前次]の|次に|当該|議決権|規定|事項|手順|対象|方法|条件))/gu, suggestion: 'において', before: /(?:決議|手続|計画|審議|指定|審査|点検)$/u },
  { pattern: /にいて(?=[はも]?[、，])/gu, suggestion: 'において', before: /による決議$/u },
  { pattern: /にる(?=ものと|ことと|[。、]|$)/gu, suggestion: 'による', before: /(?:の例|の規定|の定め|ところ|の方法|の基準|省令|政令|条例|規則)$/u },
  { pattern: /にる(?=。(?:[）)]|$))/gu, suggestion: 'に限る', before: /(?:[るたのいき]もの|である者|する者|に係る部分|[るたの]場合|に掲げる[一-龯]{1,10})$/u },
  { pattern: /にいて(?=[はも]?[、，]?(?:現に|効力|有効|なお|次の|明らか|当該|これを|定め|規定))/gu, suggestion: 'において', before: /(?:[一-龯]の際|時点|施行日|公聴会|総会|審判|裁判|[一-龯]会議|手続の過程|事態|適用上)$/u },
  { pattern: /にれば(?=[、，\p{Script=Han}\p{Script=Katakana}])/gu, suggestion: 'によれば', before: LEGAL_SOURCE },
  { pattern: /にり(?=[、，])/gu, suggestion: 'により', before: new RegExp(LEGAL_SOURCE.source + '|' + LEGAL_MEANS.source + '|[一-龯]{2}$', 'u') },
  { pattern: /にり(?=[\p{Script=Han}\p{Script=Katakana}]|その|これ|あらかじめ|なお)/gu, suggestion: 'により', before: new RegExp(LEGAL_SOURCE.source + '|' + LEGAL_MEANS.source, 'u') },
  { pattern: /に[つっ]ては(?=[、，\p{Script=Han}「]|そ[のれ]|こ[のれ])/gu, suggestion: (surface: string) => 'にあ' + surface.slice(1), before: /(?:[\p{Script=Han}々]|もの|場合|とき|者等)$/u },
  { pattern: /にいて(?=[はも、，「『\p{Script=Han}]|の[一-龯]|これを|その)/gu, suggestion: 'について', before: SUBJECT_MATTER },
  { pattern: /をう(?=。|$)/gu, suggestion: 'をいう', before: /(?:[\p{Script=Han}々]|もの|こと|ところ)$/u },
  { pattern: /こが(?=(?:で|出)き(?:る|ない|なかっ|れば|ま[すせし]))/gu, suggestion: 'ことが', before: /(?:を(?:する|行う|営む|置く|付す)|を[^、，]{1,12}(?:行う|営む|置く|付す)|[\p{Script=Han}々][えけげせぜてでねべめれ]る|[^\p{Script=Hiragana}]する|[いきぎしじちにびみり]る|[わらたかがさまばな]ない)$/u },
  { pattern: new RegExp('とは(?=' + LEGAL_DIRECTION + ')', 'gu'), suggestion: 'ときは', before: LEGAL_CONDITION },
  { pattern: /とる(?=。|$)/gu, suggestion: 'とする', before: /(?:もの|場合|こと|例外|対象|同様|同じ|必要|不要|可能|有効|無効)$/u },

  { pattern: /とる(?=。|$)/gu, suggestion: 'とする', before: /(?:期間|期限|期日|年限|任期)(?:は|を|が)[、，]?[^、，を]{0,16}[0-9０-９一二三四五六七八九十百千]+(?:日|週間|か月|箇月|年|月[〇一二三四五六七八九十百千0-9０-９]+日)$/u },
  { pattern: /とる(?=。|$)/gu, suggestion: 'とする', before: /(?:(?:事項|書類|項目|様式|機関|方法|施設|区域|期間|基準|条件|内容|名称|種類|要件)は[、，]?別表の(?:とおり|通り)|は[、，]?次の(?:とおり|通り)|に掲げる[一-龯]{1,10}|[をに]加えた額|の合計額|[にで]定める[一-龯]{1,10}|に限る額)$/u },
  { pattern: /もとする(?=[。、が）]|こと|場合|旨|$)/gu, suggestion: 'ものとする', before: /(?:[るうくぐすつぬぶむた]|ない|べき|以外の)$/u },
  // 似た字の混入。条項の番号や送り仮名から語の位置を確かめる。
  { pattern: /(?<=第[〇一二三四五六七八九十百千0-9０-９]{1,10})状(?=第|[イロハニホヘトチリヌルヲにのをはがでと、。及又若（])/gu, suggestion: '条' },
  { pattern: /(?<=[前次同本各当])状(?=(?:第[〇一二三四五六七八九十百千0-9０-９]{1,10}[項号]|の(?:規定|例|適用|準用)))/gu, suggestion: '条' },
  { pattern: /(?<=（[〇一二三四五六七八九十百千0-9０-９]{1,5}）の)既定(?=の例によ[るり]|に(?:基づ|よ[るり])|を(?:適用|準用))/gu, suggestion: '規定' },
  { pattern: /場台(?=[にをがのはでも、。]|$)/gu, suggestion: '場合', before: /[たるいなきのむくうす]$/u },
  { pattern: /事頂(?=[によをはとがので、。]|$)/gu, suggestion: '事項' },
  { pattern: /走め(?=[たるてらずなま、がをにの])/gu, suggestion: '定め', before: /(?:に|で|を|が|は|と|の|て|し|当該|別段の)$/u },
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

// 条文番号直後の法令番号・除外条件の括弧だけを飛ばす。Markdown の空白や別の文はまたがない。
function beforeCitation(text: string, start: number, before: string): string {
  const end = start - before.length;
  if (text[end - 1] !== '）' && text[end - 1] !== ')') return before;
  const window = text.slice(Math.max(0, end - CONTEXT_LIMIT), end);
  const qualifier = CITATION_QUALIFIER.exec(window);
  if (qualifier) return nearby(text, end - qualifier[0].length, -1) + before;
  const heading = CITATION_HEADING.exec(window);
  if (!heading) return before;
  const reference = nearby(text, end - heading[0].length, -1);
  return CITATION_ORDINAL.test(reference) ? reference + before : before;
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
    const before = nearby(text, start, -1);
    const frames = termsByWord.get(word)!;
    const citation = frames.some(frame => frame.referencePrefix) ? beforeCitation(text, start, before) : before;
    const matchesBefore = (frame: Usage) => (frame.before ?? SAME_CLAUSE_NOUN).test(frame.referencePrefix ? citation : before);
    if (!frames.some(matchesBefore)) continue;
    while (tokenIndex < tokens.length && tokens[tokenIndex].end <= start) tokenIndex++;
    const token = tokens[tokenIndex];
    const right = start + word.length;
    const following = nearby(text, right, 1);
    const boundary = text[right + following.length] ?? '';
    const after = following + boundary;
    const entry = frames.find(frame => matchesBefore(frame) && (!frame.after || frame.after.test(after)));
    if (!entry) continue;
    if (token && token.start <= start && token.end >= right && token.posDetail1 === '固有名詞' &&
        !(entry.standaloneProperNoun && token.start === start && token.end === right)) continue;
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
