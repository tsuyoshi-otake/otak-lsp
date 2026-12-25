/**
 * 名詞列の中で、語を分けると指す対象や単位が変わるまとまりを認識する。
 * 名称の前半（地名・事業分野・機器の用途）は未知でもよい。
 */
import { Token } from '../../../../shared/src/types';

// 組織・役職などの中心語は末尾にある場合だけ保護する。
// 例: 「…事業者」自体と「…事業者情報変更承認依頼」は区別する。
const ORGANIZATION = /(?:委員会|協議会|審議会|連絡会|対策本部|事務局|研究所|出張所|センター|支所|事業[場所者]|事務所|訪問団|調査団|法人|施設|銀行|公庫|政党|基金|都道府県|市町村)$/u;
const OFFICE = /(?:局長|部長|課長|室長|係長|次長|所長|館長|事務官|審議官|専門官|技術官|専門員|指導員|相談員|調査員|担当者|責任者|管理者|従事者|受給者|対象者|(?:担当|特命|主務)大臣|(?:管理|代理|後見|保証|補佐)人)$/u;
const FUNDING = /(?:(?:支援|補助|交付|奨励|給付|助成|補償|負担|納付|還付|拠出|積立)(?:金|費|事業)|手当(?:金)?|(?:借入|貸付|預託|保証|出資|準備|引当)金)$/u;
// 「第」は接頭詞になる場合と名詞列に含まれる場合がある。分野名は限定しない。
const GRADED_QUALIFICATION = /^(?:[\p{Script=Han}\p{Script=Katakana}ー]{2,12}(?:設計|工事|管理|監理|施工|検査))?第?(?:[0-9０-９一二三四五六七八九十]{1,3}|特)(?:級|種)[\p{Script=Han}\p{Script=Katakana}ー]{2,24}(?:士|師|主任者|技術者|技能者|免許|資格)証?$/u;
const CREDENTIAL = /(?:認定|登録|免許|受給者|資格者|従事者|専門員|指導員|職員)証$|(?:士|師|主任者|技術者|指導員|資格)(?:試験|講習)$|[士師者員]免状$/u;
const PROGRAM = /(?:推進|基本|整備|振興|実施|保全|促進|支援|防止)(?:計画|方針|会議|事業|地域)$|制度$|(?:重点|指定|特別|対象|保護)地域$|(?:基礎|実態|統計|動向)調査$|関連情報$|(?:課税|扶養|対象)世帯$|(?:共済|保険|公益|福祉)事業$/u;
const TECHNICAL_HEAD = /(?:システム|ネットワーク|データベース|プラットフォーム|センサー|装置|機器|規格|方式|プロトコル|アルゴリズム|モジュール|警戒(?:報|アラート))$/u;
const MEASURE = /(?:合計|総|基準|負担|支給|控除|課税|限度)(?:額|量|率)$|(?:摂取|排出|消費|使用|供給|生産|処理|貯蔵)量$/u;
const OFFICE_UNIT = /(?:省|庁|都|府|県|市|区|町|村|局|部|本部|委員会).+(?:局|部|室|課|係|班|支部)$/u;
const DISTRICT = /(?:禁止|制限|規制|指定|保護|対象|重点|調整|促進)(?:区域|地区)(?:内|外)?$/u;
const DESIGNATED_SHOP = /^(?:指定|登録|認定|公認|委託).+店$/u;
// 法令・制度で定義される団体、資格者、業務や文書。末尾に別の作業名が続く場合は含めない。
const LEGAL_ENTITY = /(?:連合会|組合|協会|広域連合|団体|機関|機構|事業団|組織|署長|安定所|当局|委員|職員|主任者|従業者|保険者|営業者|技術者)$/u;
const LEGAL_DOCUMENT = /(?:(?:事業|業務|実行|改善|運営|調査|区域|地区|地域)計画|(?:算定|設置|技術|管理|会計)基準|(?:登録|管理|記録|原)簿|台帳|(?:添付|参考|関係)書類|(?:計算|明細|決算|収支)書|(?:財務諸|貸借対照|損益計算)表|証明書|証書|資格者証|許可証|申請書|申込書|届出書|請求書|通知書|手引書)$/u;
// 規程などの変更を申請する書式は「変更」「申請」を含めて一つの手続名となる。
const APPLICATION = /(?:規程|規則|規約|約款|定款|計画)(?:変更|更新)(?:認可|認定|許可|承認)申請書$/u;
const REGULATED_ACTIVITY = /(?:設備|設備工事|専用道路|事務|給付金|一時金|賦課金|電磁的記録|確認情報|適合証明)$/u;
// 完成形の記録や文書は「記録」「作成」だけで終わる作業列と区別する。
const RECORD = /(?:登録|必要|届出|記載|識別)情報$|(?:作成|提出|交付|添付)書面$|(?:記載|記録|表示)部分$|(?:要録|議事録|目録)$/u;
const STRUCTURE = /(?:構造物|置場|貯蔵所|保管庫|(?:対象|指定|有害|危険|基準)物質|性(?:同位)?元素|(?:不明|指定|対象|所有|利用)土地)$/u;
const ORGANIZATION_KIND = /(?:諮問|連絡|調整|代表者)会議$|(?:持株|株式|有限|合同|合資|合名)会社$/u;
// 権利自体と、その権利を持つ者や権利を表す証券を同系列の語として扱う。
const ENTITLEMENT = /(?:請求|担保|抵当|利用|運営|受給|決定|実施|予約|譲渡|所有|執行|質|受益|債)権(?:者(?:表|集会)?|証券|付社債)?$/u;
const LEGAL_PARTY = /(?:相続|受贈|設立|保証|代理|企画)人$|(?:徴収義務|加入|受益|資格|扶養|届出|契約|権利|出資)者$|(?:検察|審査|調査|監督|研究|指導|推進|議)員$|(?:所管大臣|長官|検事長|監督署|審査会|調査会|分科会|中央会|関係者会議)$/u;
const COMPANY = /(?:設置|上場|運営|保険|信託|外国|相互|適用|専門|構成|同族|高度化等|型)会社$|(?:保険|取扱|製造|販売|運送|輸入|輸出)業者(?:グループ)?$/u;
const FORM = /(?:登記|名|内訳|成果)簿$|(?:申告|内訳|説明|指定|確認|命令|方法|基準|準備|配慮|願|届)書$|(?:結果|一覧|成績)表$|(?:検査|免許|認定)証$|委任状$/u;
// 期間や会計区分を修飾する場合も、末尾に算定対象と単位の両方を要求する。
const FISCAL_HEAD = /(?:調整|按分|資産割|含有|変動|負担|加算|減少)(?:率|額)$|(?:帰属|基礎|均等割|投資|援助|資産|損失|必要|収入|残余|費用|療養費|留保金)額$|(?:貸与|補給|割賦|分担|掛|調整|納入)金$|(?:保険料|療養費|医療費|購入費|改修費|特別会計)$/u;

// 法令の指標や期間は前に置く事業名・算定対象にかかわらず末尾で区別する。
const LEGAL_METRIC = /(?:(?:調整|換算|減額|増額|控除|負担|適用)率|(?:累計|積算|相当|換算)額|(?:済|免除|加入|適用|対象|算定|在職|猶予|納付)期間|(?:開始|終了|満了|適用|施行|発生)日)$/u;
const LEGAL_HEAD = /(?:(?:事業|実施|運営|技術|管理|基本)指針|報告書|(?:実施|特別|対象|指定)(?:地区|地域|区域)[内外]|(?:電気|通信|運送|提供|指定)役務|(?:建設|災害|復旧|改修|整備|防災|河川|海岸|道路|維持)工事|(?:危険|汚染|有害|指定|規制|廃棄|化学)物質?|(?:支援|利用|生活|就労|給付)援助|(?:放水|消火|防災|救命|救助)(?:砲|器具|機材|機械))$/u;

// 作業や手続を重ねた列まで、末尾が役職や装置というだけで許容しない。
const PROCESS = /(?:作業|手順|変更|確認|申請|承認|決裁|依頼|検討|作成|報告|結果|提出|実績|通知|指示|要請|連絡先)/gu;

// 引用内では、表記揺れや仮名の地名による形態素の分割にかかわらず題名全体を照合する。
export function isQuotedPolicyTitle(title: string): boolean {
  return title.length <= 48 &&
    /^[\p{L}\p{N}]{2,}(?:計画|戦略|構想|方針|基準)(?:[0-9０-９〇一二三四五六七八九]{4}(?:年度?)?版?)?等?$/u.test(title) &&
    (title.match(PROCESS)?.length ?? 0) < 2;
}

// 分野や名称の末尾が未知でも、直前の根拠規定や直後の指定・適用などで
// 制度上の呼称と分かる場合がある。文書全体ではなく候補の両端だけを使う。
const REFERENCE_LEFT = /(?:(?:[条項号欄表]|[条項号]の[0-9０-９一二三四五六七八九十百]+|次|以下|別紙|別記)に(?:規定する|定める|掲げる|列記する|記載する)|(?:の規定|の定めるところ)による|(?:条例|政令|省令|府令|規則)で定める|(?:改正|施行)[前後]の)$/u;
const NOMINAL_END = /^(?:[はがのをにでともへや、，。）」』]|から|まで|及び|並びに|若しくは|又は|その他|[（(]|第[0-9０-９一二三四五六七八九十百]|$)/u;
const PROCEDURAL_END = /(?:手順|作業|依頼|連絡先|一覧|確認|承認|申請|検討|報告|実績|結果|提出|作成|対応|方法|編集|修正|変更|整理|集計|手続き?)$/u;
const CLASSIFIED_NAME = /^(?:当該|認定|登録|対象|指定|特定|管轄|所轄|一般|特別|第?[0-9０-９一二三四五六七八九十]{1,3}種)/u;

// 定義された呼称の再出現だけを同じ文書内で扱う。単に列挙・引用した語は記憶しない。
export function isDefinedTerm(name: string, before: string, after: string): boolean {
  if (name.length > 48 || PROCEDURAL_END.test(name) || (name.match(PROCESS)?.length ?? 0) >= 2) return false;
  return (/^[（(][^（）()。！？\r\n]{1,96}を(?:いう|言う)(?=[。）)])/u.test(after) ||
    (/^(?:とは|[」』]とは)[、，]?[^。！？\r\n]{1,96}を(?:いう|言う)/u.test(after) &&
      (!/^[」』]/u.test(after) || /[「『]$/u.test(before))) ||
    (/[「『]$/u.test(before) && /^[」』]と(?:いう|称する)(?=[。）)])/u.test(after)));
}

function isNameInContext(name: string, before: string, after: string): boolean {
  if (PROCEDURAL_END.test(name)) return false;
  // 「～をいう」「～に限る」等を含む括弧書き。単なる括弧や引用だけでは除外しない。
  if (/^[（(][^（）()。！？\r\n]{1,96}(?:を(?:含む|除く)|に限る|を含まない|とする)(?=[。）)])/u.test(after) ||
      /^[（(](?:以下|次|前|この|第)[^。！？（）()\r\n]{0,64}(?:同じ|同様|という)(?=[。）)])/u.test(after)) return true;
  if (/[「『]$/u.test(before) &&
      /^[」』](?:と(?:いう|する|ある|読み替え|称する)|を[「『]|にいう|の規定)/u.test(after)) return true;
  if (/^(?:を(?:いう|含む|除く)|に限る)(?=[。）)])/u.test(after) && /[（(][^（）()。\r\n]{0,60}$/u.test(before)) return true;
  if (!NOMINAL_END.test(after)) return false;
  if (REFERENCE_LEFT.test(before)) return true;
  // 指定・認定・法的な見なしの対象、権利や給付の算定対象。
  if (/^(?:の(?:用に供|例によ|適用|指定|認定|認可|給付|支給|交付|算定|総?額|上限額|有効期間|設置|所管|権限)|を(?:適用|指定|認定|認可|支給|交付|算定)|に(?:該当|係る|準ずる|相当する)|と(?:みなす|見なす))/u.test(after)) return true;
  // 当該・指定等を冠した名詞句や、「等」「以外」を伴う同類の列挙。
  if (CLASSIFIED_NAME.test(name) && /^(?:に(?:ついて|関する|対し|おける|おいて)|[（(]|の(?:名称|種類|範囲|区分|所在地|対象)|を(?:除く|含む|いう)|又は|若しくは|及び|並びに|その他)/u.test(after)) return true;
  // 名詞の内部に用途・型式・資格の区分があり、さらに指示語または制度上の格を伴う。
  if (/[\p{Script=Han}ァ-ヺ]{2,}(?:用|型|式|等|別|対象|専用|特例)[\p{Script=Han}ァ-ヺー]{2,}$/u.test(name) &&
      (/^(?:当該|指定|認定|特定)/u.test(name) || /(?:に係る|に関する|に基づく|における)$/u.test(before) ||
       /^(?:に(?:対し|関する|おける|おいて)|[（(]|その他)/u.test(after))) return true;
  return /(?:法|法律|令|規則|条例|規程|要綱|基準|協定)(?:附則)?(?:別表|別紙|別記|様式|付表|附表)?$/u.test(name) &&
    /^(?:第[０-９0-9一二三四五六七八九十百]|(?:の|を)(?:適用|廃止|施行|準用|改正|公布)|に(?:規定|定め|基づ|掲げ)|の一部を|の附則|の規定|附則|別表)/u.test(after);
}

// 「計画」「区域」だけでは正式名称とは限らない。指定を示す語や区分、後続の手続も確かめる。
function isRegulatedName(name: string, after: string): boolean {
  // 人名・担当分野を冠した役職や、設置・所掌の対象となる官署や会議体。
  if (/(?:大臣|政務官|副大臣)$/u.test(name) && /^(?:[はがのに]|を務め)/u.test(after)) return true;
  if (/(?:庁|省|局|本部|会議)$/u.test(name) && /^(?:の(?:所掌|所管)|を(?:設置|置く|開催))/u.test(after)) return true;
  // 相談先・加入先は、後ろの格と行為を合わせて判定する。
  if (/窓口$/u.test(name) && /^(?:[にへで](?:相談|申請|届出|連絡|提出|問い?合)|の(?:所在地|受付時間))/u.test(after)) return true;
  if (/(?:保険|共済)$/u.test(name) && /^(?:に(?:加入|切り替)|の(?:加入|契約|給付|保障|補償|情報|内容)|を(?:契約|更新|解約))/u.test(after)) return true;
  // 「一覧」の前が既知の組織・担当者・書式の種類なら、一覧自体が一つの資料。
  if (name.endsWith('一覧') && NOMINAL_END.test(after)) {
    const listed = name.slice(0, -2);
    if (ORGANIZATION.test(listed) || OFFICE.test(listed) || LEGAL_ENTITY.test(listed) ||
        LEGAL_DOCUMENT.test(listed) || FORM.test(listed)) return true;
  }
  if (/(?:組合員|加入者|被保険者|在職者|職員)等?期間$/u.test(name)) return true;
  if (/(?:入所|在籍|就学|入院|通所)等?(?:児童|生徒|学生|幼児|利用者)$/u.test(name)) return true;
  if (/(?:担保|弁済|賠償|保証)責任$|(?:付|対象|積立|定期|普通)(?:預貯金|預金|貯金)$/u.test(name)) return true;
  if (/(?:情報|登録|記録|台帳)ファイル$|(?:利用|活用)計画$|認証書$/u.test(name)) return true;
  if (/証$/u.test(name) && /^(?:の用紙|[をの](?:交付|発行|返納|提示))/u.test(after)) return true;
  if (/(?:道路|工事|事業|建設|施設|公共|鉄道)用地$|用(?:ため池|貯水池|資産)$/u.test(name)) return true;
  if (/(?:対応|耐震|防火|免震|防音|適合|保護)構造$|(?:断面|表面|床面|投影面)積$/u.test(name)) return true;
  // 法令の題名に含まれる「…の…に関する法律」は「の」で名詞列が途切れる。
  if (/^(?:の[\p{Script=Han}\p{Script=Katakana}ー]{1,16})?に関する(?:法律|政令|省令|条例|規則|(?:臨時|特別|緊急)?措置法)/u.test(after)) return true;
  // 組織を定める法令名、組織の構成員、複数の組織の関係を示す「…間」。
  if (/(?:法|間)$/u.test(name) && ORGANIZATION.test(name.slice(0, -1))) return true;
  const entity = name.replace(/(?:員(?:期間)?|間|相互)$/u, '');
  if (name !== entity && LEGAL_ENTITY.test(entity)) return true;
  // 中黒の前に法人種別、後ろに組織名の末尾がある場合は同一の組織。
  if (/法人.+$/u.test(name) && /^[・･][\p{Script=Han}\p{Script=Katakana}ー]{1,24}(?:機構|法人|協会|大学|研究所|センター)/u.test(after)) return true;
  if (/(?:記録|書面|書類)$/u.test(name) && /^の(?:保存|保管|閲覧|開示|内容|写し|有効期間)/u.test(after)) return true;
  if (/(?:株式|債券|証券|出資)等?(?:配当|利息|分配金)$/u.test(name)) return true;
  if (/(?:発行|取得|保有|交付|譲渡|対象)(?:株式|社債|債券|証券)$/u.test(name)) return true;
  if (/(?:上場|種類|会社|登録|保有)株式$|(?:関連|リース|デリバティブ)取引$/u.test(name)) return true;
  if (/(?:会計|工事|資金|基金|引当金|交付金)勘定(?:積立金)?$/u.test(name)) return true;
  if (/(?:交付|譲渡|保険|貸借|信託|組合|運送|供給)契約$/u.test(name)) return true;
  if (/(?:取扱|製造|販売|給油|供給)(?:業|所)$|(?:高度|効率)化等?事業$|(?:総合|予定|業務|指定)区域$/u.test(name)) return true;
  if (/(?:職業|教育|連携)(?:課程|訓練|学科)$|(?:定期|養成|従事者)(?:研修|講習)$|(?:管理者|主任者|受験者)試験$/u.test(name)) return true;
  if (/(?:情報|給付|受給|許可|防護|管理|運行)(?:者|対象)?(?:符号|番号|番号標|証明書|資格者証)$/u.test(name)) return true;
  // 媒体を明記した広告や、委託関係を示す当事者名は取引の種類が長くなり得る。
  if (/(?:放送|郵便|新聞|雑誌|メール|通信|書面|動画|音声|印刷物)広告$/u.test(name)) return true;
  if (/(?:委託|受託|代理|取扱)(?:者|業者)$/u.test(name) && /^(?:に係る|に対し|に関する|の義務|が行う)/u.test(after)) return true;
  if (/(?:容器|設備|装置|施設|区域|敷地|保管庫|建屋)[内外]$/u.test(name)) return true;
  if (/(?:系|指定|特定).+技術$/u.test(name)) return true;
  if (/[東西南北](?:航路|経路|水路|路線)$/u.test(name)) return true;
  // 年次を冠した基準名の途中で「軽」「高」などが接頭詞になり、名詞列が途切れることがある。
  if (/^\p{Script=Han}{0,2}[0-9０-９元〇一二三四五六七八九十]{1,4}年/u.test(name) &&
      /^[\p{Script=Han}\p{Script=Katakana}ー0-9０-９]{1,36}(?:基準|規格|指針)(?:に(?:適合|準拠|定め|基づ)|を満た)/u.test(name + after)) return true;
  // 「Aその他省令で定めるB」のAは、定められた分類の一例。
  if (/^その他(?:の)?\p{Script=Han}{0,10}(?:法律|政令|省令|府令|規則|条例)で(?:定め|指定)/u.test(after)) return true;
  const classified = CLASSIFIED_NAME.test(name) || name.includes('型');
  if (classified && /業(?:許可|免許|登録|者)$/u.test(name)) return true;
  if (classified && /(?:販売|貸与|貸付|給付)$/u.test(name) && /^の(?:提供|いずれか|対象)/u.test(after)) return true;
  if (classified && /(?:計画|(?:区域|地区)[内外]?|事業|業務|営業|事業者|事業所|取引|契約|施設|介護|支援|サービス|学校|病院|園|ホーム|マンション|住宅|工場|対象物|建築物|工作物)$/u.test(name)) return true;
  if (classified && /(?:貸与|貸付|譲渡|給付)$/u.test(name) && /^に(?:係る|関する|要する)/u.test(after)) return true;
  if (classified && /(?:車両|自動車|自転車|輸送船|航行船|事業用資産|有価証券|暗号資産|投資信託|企業年金|医療機器|医薬品|放射性物質|燃料物質|対象物質|河川流域|専用施設)$/u.test(name)) return true;
  if (/(?:型|式|付|製)[\p{Script=Han}\p{Script=Katakana}ー]{1,12}(?:計|機|槽|装置|器具)$/u.test(name)) return true;
  // 契約は後続の締結・解除等を、技術用語は用途を示す「用」を手掛かりにする。
  if (/契約$/u.test(name)) return /^(?:[をの](?:締結|更新|解約|解除|履行)|に(?:係る|基づ|従))/u.test(after);
  if (/用[\p{Script=Han}\p{Script=Katakana}ー]{0,12}(?:炉|栓|弁|機器|器具|工作物|建築物|車両|物品|資材|部品|封筒|用紙|容器)$/u.test(name)) return true;
  if (/計画$/u.test(name)) return /^(?:[をの](?:作成|変更|実施|策定)|を定め|に(?:従|係る|記載))/u.test(after);
  if (/事業$/u.test(name)) return /^(?:を(?:実施|行|経営)|の実施|に(?:係る|要する|伴う))/u.test(after);
  return /区域[内外]?$/u.test(name) && /^(?:[をの](?:指定|管理)|にお(?:ける|いて)|を管轄)/u.test(after);
}

// 業務や行為に接尾辞が付く役職・部署・業種名を扱う。
// 「作業」の末尾を「業」として切り出さない。「検査官」のように一語になる官職もある。
function hasActivityHead(tokens: Token[], name: string, after: string): boolean {
  let end = tokens.length - 1;
  // 「等」「以外」を取り除いた名称の末尾に対応する形態素を調べる。
  const limit = (tokens[0]?.start ?? 0) + name.length;
  while (end >= 0 && tokens[end].end > limit) end--;
  const head = tokens[end]?.surface ?? '';
  // 「研修生」のように接尾辞まで一語になるときは、人を対象とする動作も確認する。
  if (tokens[end]?.posDetail1 === '一般' && /^\p{Script=Han}{2,4}生$/u.test(head) &&
      /^を(?:募集|受け入れ|受入|採用|選考|派遣|育成)/u.test(after)) return true;
  // 「…上必要である」の末尾は述語の語幹。「…型温度計」の「計」は測定機器の接尾辞。
  if (tokens[end]?.posDetail1 === '形容動詞語幹' && tokens[end - 1]?.surface === '上' && /^(?:で|だ|な)/u.test(after)) return true;
  if (head === '計' && tokens[end]?.posDetail1 === '接尾' && /(?:型|式|用)/u.test(name)) return true;
  if (/^(?:税額|料額)$/u.test(head) || /(?:見込|見積|予定|予算|決算)額$/u.test(name)) return true;
  // 「税」「所」「器」は独立した語か接尾辞のときだけ扱い、「納税」「場所」まで含めない。
  if (head === '税' || (tokens[end]?.posDetail1 === '一般' && /^\p{Script=Han}{2,}税$/u.test(head))) return true;
  if (head === '先' && /^(?:勤務|就業|就職|出向|派遣|赴任|委託|配属)$/u.test(tokens[end - 1]?.surface ?? '')) return true;
  // 「…提供等業務」のように、対象の行為と中心語の間に「等」が入ることがある。
  const activity = tokens[tokens[end - 1]?.surface === '等' ? end - 2 : end - 1];
  // 「指定…等作業」は分類・行為・列挙がそろうときに限り一つの業務名とする。
  if (head === '作業' && tokens[end - 1]?.surface === '等' && activity?.posDetail1 === 'サ変接続' &&
      CLASSIFIED_NAME.test(name) && NOMINAL_END.test(after)) return true;
  // 「者・員・人」は人物、金額や割合は算定の対象。接尾辞に加えて
  // 前置された制度区分か、その種類に固有の後続表現を必要とする。
  if (tokens[end]?.posDetail1 === '接尾' && activity && !PROCEDURAL_END.test(activity.surface)) {
    // 行為に付く「生」と、「…型…制」の対になった接尾辞は前半の地域・分野を問わない。
    if (head === '生' && activity.posDetail1 === 'サ変接続' && NOMINAL_END.test(after)) return true;
    if (head === '制' && NOMINAL_END.test(after) &&
        tokens.slice(1, end - 1).some(token => token.surface === '型' && token.posDetail1 === '接尾')) return true;
    const classified = CLASSIFIED_NAME.test(name) && NOMINAL_END.test(after);
    if (/^(?:者|員|人|士|師|官|長)$/u.test(head) && activity.posDetail1 !== '数' &&
        (classified || /^(?:に(?:対し|委嘱|任命|選任)|を(?:置く|選任|任命|委嘱)|の(?:任期|資格|氏名|職務|責務|権限))/u.test(after))) return true;
    if (/^(?:額|率|費|料|金|量|数)$/u.test(head) && (classified ||
        /^(?:を(?:定め|控除|計算|乗じ|合算|加算|算出|納付)|の(?:合計|総額|算出|計算|納付)|に(?:満た|相当))/u.test(after))) return true;
  }
  return /^\p{Script=Han}{2,4}官$/u.test(head) ||
    (/^(?:業|業者|事業|業務|者|許可|免許|認可|契約|官|室|課|局|班|所|場|器)$/u.test(head) &&
     activity?.posDetail1 === 'サ変接続');
}

export function isNamedCompound(tokens: Token[], chain: string, after = '', before = ''): boolean {
  // 判定範囲を限定し、極端に長い説明や単語間に空白のある列はそのまま検出する。
  if (chain.length > 48 || /\s/u.test(chain)) return false;
  // 書類の部数・ページ番号を除く場合でも書類名の判定と手続の重複チェックを通す。
  const name = chain.replace(/(書|書面|証書)[0-9０-９一二三四五六七八九十]{1,4}(?:通|ページ目?|頁目?)$/u, '$1')
    .replace(/(?:等|ら|ごと|毎|たる者|以外){1,2}$/u, '');
  const application = APPLICATION.exec(name);
  const regulated = application !== null || isRegulatedName(name, after) || isNameInContext(name, before, after);
  const head = regulated || ORGANIZATION.test(name) || OFFICE.test(name) || OFFICE_UNIT.test(name)
    || PROGRAM.test(name) || FUNDING.test(name) || TECHNICAL_HEAD.test(name) || MEASURE.test(name)
    || DISTRICT.test(name) || DESIGNATED_SHOP.test(name) || hasActivityHead(tokens, name, after)
    || ORGANIZATION_KIND.test(name) || RECORD.test(name) || STRUCTURE.test(name)
    || ENTITLEMENT.test(name) || COMPANY.test(name) || LEGAL_PARTY.test(name) || FORM.test(name) || FISCAL_HEAD.test(name)
    || LEGAL_ENTITY.test(name) || LEGAL_DOCUMENT.test(name) || REGULATED_ACTIVITY.test(name)
    || LEGAL_METRIC.test(name) || LEGAL_HEAD.test(name) || GRADED_QUALIFICATION.test(name) || CREDENTIAL.test(name);
  if (!head) return false;
  const prefix = application ? name.slice(0, application.index) : name;
  const steps = (prefix.match(PROCESS)?.length ?? 0) + (application ? 1 : 0);
  if (steps >= 2) return false;

  // 数字の各桁と接尾辞は独立した内容語に数えない。未知の地名や人名だけでは除外しない。
  let words = 0;
  for (const token of tokens) {
    if (token.posDetail1 !== '数' && token.posDetail1 !== '接尾') words++;
  }
  // 指定や類型の修飾を伴う名称では、その修飾部分も独立した名詞に分かれる。
  return words <= (regulated ? 12 : 8);
}

const AMOUNT = '[0-9０-９〇零一二三四五六七八九十百千万億兆]{1,18}';
const ADDRESS = new RegExp(
  `^[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}々ー]{0,24}` +
  `(?:${AMOUNT}丁目(?:${AMOUNT}番地?(?:${AMOUNT}号)?)?|${AMOUNT}番地?${AMOUNT}号)$`, 'u'
);
const COUNTER = '(?:人|名|件|個|枚|回|点|店(?:舗)?|円|台|本|戸|世帯|日|年|[箇ヶか]?月|週(?:間)?|時間|分|秒|度|単位(?:時間)?|歳|冊|箇所|ヶ所|(?:平方|立方)?[ァ-ヶー]{1,10}秒?|[a-zA-Z]{1,5})';
const QUANTITY = new RegExp(
  `^(?:\\p{Script=Han}{0,4}|総?[ァ-ヶー]{1,8}数|[\\p{Script=Han}とき]{1,10}(?:前|後|当たり|当り)|(?:うち)?それぞれ|うち|さ)${AMOUNT}${COUNTER}` +
  `(?:(?:当たり|当り|あたり|につき|以上|以下|未満)?${AMOUNT}${COUNTER})?(?:当たり|当り|あたり|以上|以下|以内|未満|超|程度|余り|ずつ|分|ごと)?$`, 'u'
);
// 「平均収容定員数百名」のように、長い項目名に数量が直接続く場合もある。
// 項目名の末尾・数詞・単位の三つを一組とし、単位の後の説明は含めない。
const MEASURED_FIELD = new RegExp(
  `^[\\p{Script=Han}\\p{Script=Katakana}ー]{1,20}(?:数|率|額|量|重|積|価|高|長|幅|径|深|定員|金額|容量|能力)` +
  `${AMOUNT}${COUNTER}(?:以上|以下|以内|未満|超|程度|当たり)?$`, 'u'
);
const COUNTER_LIMIT = /^(?:当たり|当り|以上|以下|以内|未満|超|程度|ずつ|ごと)$/u;

// 特殊な単位を列挙せず、辞書が助数詞と判定した語に直結する数詞を確認する。
function hasCountedTail(tokens: Token[]): boolean {
  let i = tokens.length - 1;
  if (COUNTER_LIMIT.test(tokens[i]?.surface ?? '')) i--;
  if (tokens[i]?.posDetail2 !== '助数詞' || tokens[i - 1]?.posDetail1 !== '数') return false;
  while (tokens[i - 1]?.posDetail1 === '数') i--;
  // 先頭は計量の対象。数詞を除いて長い説明文が残る場合は許容しない。
  return i <= 4 && (i === 0 || !PROCEDURAL_END.test(tokens[i - 1].surface));
}
const FRACTION = new RegExp(
  `^(?:年|月|日|縮尺)?${AMOUNT}分の${AMOUNT}(?:(?:以上|超)${AMOUNT}分の${AMOUNT})?(?:以上|以下|以内|未満)?$`, 'u'
);
const RATIO = new RegExp(`^${AMOUNT}(?:対${AMOUNT}){1,3}$`, 'u');
const RATE_CHANGE = new RegExp(`^${AMOUNT}(?:パーセント|％|%|割)(?:以上|以下|未満|程度)(?:増加|減少|上昇|低下|増減|拡大|縮小)$`, 'u');
// 二国間協議の呼称。数式を含む任意の名詞列には適用しない。
const BILATERAL = /^\p{Script=Han}{2}[0-9０-９]プラス[0-9０-９]$/u;
const DECIMAL_PLACE = new RegExp(`^小数(?:点以下|第)${AMOUNT}(?:位|桁)(?:未満|以下|以上|まで)?$`, 'u');
// 和文の小数点「・」は列挙の境界にもなるため、数字だけの部分は切り分けた後で扱う。
const DIGITS = /^[0-9０-９〇零一二三四五六七八九]+$/u;
// 「翌」などが接頭詞に分割されても、起点と長さの両方が同じ年度単位であることを確かめる。
const FISCAL_SPAN = new RegExp(
  `^(?:当該)?(?:当|同|本|次|翌々?|前々?)?((?:事業|会計|営業|財政)?年度)(?:以降|以後|前|後)${AMOUNT}\\1(?:間|内)?$`, 'u'
);
const RELATIVE_SPAN = new RegExp(
  `^(?:(?:最近|直近|過去|設立後|開始後|施行後)${AMOUNT}(?:連結)?(?:会計|事業|営業)?年度?|` +
  `(?:提出|申請|登録|施行|指定|認定|通知|開始)日以[前後]${AMOUNT}(?:年|月|日)|` +
  `(?:事業|会計|営業)年度(?:開始|終了)${AMOUNT}日[前後]|${AMOUNT}(?:日|年|月)目以(?:前|後|降))(?:内|間)?$`, 'u'
);
// 物品名に続く個数と、材料名に続く計量値。英字や小数点は名詞列の外に分かれることがある。
const ITEM_COUNT = new RegExp(
  `^[\\p{Script=Han}\\p{Script=Katakana}ー]{1,16}${AMOUNT}(?:個|枚|本|冊|組|点|台|袋|箱|部|着|脚|対|基)$`, 'u'
);
const METRIC_AMOUNT = /^[\p{Script=Han}\p{Script=Katakana}ー]{1,18}[0-9０-９]{1,10}(?:[.．][0-9０-９]{1,10})?(?:[mｍkｋcｃμµnｎ]?[gｇlｌLＬmｍ]|[㎎㎏㎜㎝㎖ℓ])(?=$|[^a-zA-Zａ-ｚＡ-Ｚ0-9０-９])/u;
// 方角と度を必須にする。分・秒は単位が続くときだけ座標に含める。
const ANGLE_COMPONENT = '[0-9０-９〇零一二三四五六七八九十百]{1,5}';
const ANGLE = `${ANGLE_COMPONENT}度(?:${ANGLE_COMPONENT}分(?:${ANGLE_COMPONENT}秒)?)?`;
const LATITUDE = `[北南]緯${ANGLE}`;
const LONGITUDE = `[東西]経${ANGLE}`;
const COORDINATE = new RegExp(
  `^(?:${LATITUDE}(?:${LONGITUDE})?|${LONGITUDE}(?:${LATITUDE})?)(?:以[東西南北])?$`, 'u'
);

/** 辞書が一桁ずつ分割する数量・分数・住居表示を一続きに扱う。 */
export function isQuantity(chain: string, after = '', tokens: Token[] = []): boolean {
  if (chain.length > 64) return false;
  if (QUANTITY.test(chain) || FRACTION.test(chain) || COORDINATE.test(chain) || DIGITS.test(chain)
      || RATIO.test(chain) || RATE_CHANGE.test(chain) || BILATERAL.test(chain)
      || DECIMAL_PLACE.test(chain) || FISCAL_SPAN.test(chain) || RELATIVE_SPAN.test(chain)) return true;
  if (chain.match(PROCESS)) return false;
  if (ADDRESS.test(chain) || ITEM_COUNT.test(chain) || MEASURED_FIELD.test(chain) || hasCountedTail(tokens)) return true;
  if (!/[0-9０-９]/u.test(chain)) return false;
  const measured = METRIC_AMOUNT.exec(chain + after);
  return !!measured && measured[0].length >= chain.length;
}
