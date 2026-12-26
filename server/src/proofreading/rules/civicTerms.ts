import { Token } from '../../../../shared/src/types';
import { confusions, knownCompoundCorrection } from './compoundSpelling';
import { relatedCharacters as related } from './kanjiSpellingFamilies';

// 公用語を「語幹＋接辞」として登録し、文書での用途は接辞の側で確認する。
// 例えば「案内書」「案内所」はどちらも正しく、送付するのか開設するのかで区別する。
type Usage = (before: string, after: string) => boolean;
interface Candidate {
  term: string;
  changed: number;
  usage: Usage;
}

const forms = new Map<string, Candidate[]>();
const accepted = new Set<string>();
const lengths = new Map<string, Set<number>>();

function add(form: string, term: string, changed: number, usage: Usage) {
  // 汎用の熟語検査が同じ表記を扱う場合、二つ目の候補を登録しない。
  if (knownCompoundCorrection(form) === term) return;
  const loan = /(?:タクシー|センター|タンク)$/u.exec(term);
  if (loan && changed >= loan.index) return;
  if (term.endsWith('済証') && knownCompoundCorrection(form.slice(0, -2)) === term.slice(0, -2)) return;
  if (term.endsWith('員') && knownCompoundCorrection(form.slice(0, -1)) === term.slice(0, -1)) return;
  // 語頭の修飾語が無傷で、後半が丸ごと一般辞書の診断になる場合も重ねない。
  if (form.length > 3 && form.length >= term.length) {
    for (let i = 1; i <= changed && i < form.length - 1; i++) {
      if (knownCompoundCorrection(form.slice(i)) === term.slice(i)) return;
    }
  }
  // 「通知＋書」のように語幹だけで同じ訂正になる帳票は、一般辞書に任せる。
  if (form.endsWith('書') && term.endsWith('書') &&
      knownCompoundCorrection(form.slice(0, -1)) === term.slice(0, -1)) return;
  const entries = forms.get(form) ?? [];
  entries.push({ term, changed, usage });
  forms.set(form, entries);
  const sizes = lengths.get(form[0]) ?? new Set<number>();
  sizes.add(form.length);
  lengths.set(form[0], sizes);
}

function register(stems: string, suffix: string, usage: Usage, composed = false) {
  for (const stem of stems.split(' ')) {
    const term = stem + suffix;
    accepted.add(term);
    for (let i = 0; i < term.length; i++) {
      // 語順の逆転と語中の重複も、字音の取り違えと同じ用途の制約で検査する。
      if (i && (composed || /[一-龯ァ-ヶー]/u.test(term[i]) && /[一-龯ァ-ヶー]/u.test(term[i - 1])) && term[i] !== term[i - 1]) {
        add(term.slice(0, i - 1) + term[i] + term[i - 1] + term.slice(i + 1), term, i - 1, usage);
        // サ変名詞と「者」の間の重複は、形態素を見て判定する repeatedTermAdjacent が担当する。
        if (i < term.length - 1 && term[i + 1] !== '者' &&
            !(term.includes('の') && /[ぁ-ゖ]/u.test(term[i + 1]))) {
          add(term.slice(0, i) + term[i] + term.slice(i), term, i + 1, usage);
        }
      }
      // 役割を示す接尾辞と用途の両方がある場合に限り、複合語の内部での欠字や
      // 語頭の二度打ちを調べる。短い接尾辞だけが残る欠字には適用しない。
      if (composed && i > 0 && i < term.length - 1 && term.length >= 3) {
        add(term.slice(0, i) + term.slice(i + 1), term, i, usage);
      }
      if (composed && i === 0) add(term[0] + term, term, 0, usage);
      const alternatives = new Set(related.get(term[i]));
      if (composed && /[ぁ-ゖ]/u.test(term[i])) {
        const group = ['けげ', 'かが', 'くぐ', 'ちぢ', 'とど', 'ひびぴ', 'ふぶぷ', 'てで', 'こご'].find(letters => letters.includes(term[i]));
        if (group) for (const c of group) if (c !== term[i]) alternatives.add(c);
      }
      for (const c of confusions[term[i]] ?? '') alternatives.add(c);
      for (const c of alternatives) add(term.slice(0, i) + c + term.slice(i + 1), term, i, usage);
    }
  }
}

const documentUse = (_: string, after: string) =>
  /^(?:[はがを][、，]?[^、，]{0,16}(?:受理|受け付け|受付|見当たら|同封|保管|郵送|提出|添付|印刷|写し|紛失)|に[^、，]{0,18}(?:不備|記入|記載|署名|押印)|の(?:控え|修正|提出|不備|記入|訂正|作成|添付|手続|様式|受付|原本|受理|発行|用紙|書き方|配布|再発行))/u.test(after) ||
  /^(?:を(?:ご|御)?(?:提出|添付|送付|作成|発行|交付|郵送|同封|受理|持参|記入|配布|印刷|返送|添え|ダウンロード)|に(?:署名|押印|記載|記入)|の(?:様式|書式|写し|原本|記載|提出|記入|[一-龯]{1,10}欄)|[はが][、，]?[^、，]{0,18}(?:配布|交付|発行|必要|ダウンロード))/u.test(after);
register('申請 申告 申込 届出 計画 報告 同意 承諾 許可 依頼 変更 確認 契約 誓約 推薦 証明 請求 見積 領収 納品 通知 登録 調査 検査 決定 受領 納付 申立 意見 嘱託 委託 承認 調停 取下 診断 委任 照会 回答 陳述 勧告 説明 要望 仕様 提案 企画 予算 決算 精算 経歴', '書', documentUse);
register('提出 必要 申請 応募 関係 添付 申込 審査 登録 確認 証明 交付', '書類', documentUse);
register('実績 収支 経過 調査 決算 事業 活動 業務', '報告書', documentUse);
register('収支 補正 当初', '予算書', documentUse);
register('転入 転出 転居 異動 出生 婚姻 離婚 死亡 休業 開業 廃業 変更 喪失 取得 紛失 住所変更 辞退 辞任 退職 就任 開始 完了', '届',
  (before, after) => documentUse(before, after) || /^(?:の(?:提出|受理|届出)|で(?:申請|変更|届け出)|を(?:出す|出して|受け付け))/u.test(after));
register('住民 受験 受講 投票 投薬 検診 検査 入場 整理 抽選 通知 入院 出生', '票',
  (before, after) => documentUse(before, after) || /^(?:の(?:交付|写し|抄本|謄本)|を(?:取得|提示|発行|持参|請求|印刷)|で(?:本人|住所|氏名|確認|証明))/u.test(after));
register('本人 資格 身分 住所 身元 在籍 所得 残高 登録 支払 納税 在職 居住', '確認',
  (_, after) => /^(?:書類|資料|証明|手続|のため|を(?:行|求め|お願い)|が必要)/u.test(after));
register('代理 受取 代表 保証 申立 証 相続 管理 引受 責任 保護 補助 使用 法定代理', '人',
  (_, after) => /^(?:による(?:申請|手続|請求|受領|届出|代理|提出|登録)|の(?:氏名|住所|選任|委任|本人確認|署名)|を(?:立て|選任|指定)|が(?:申請|手続|受領))/u.test(after));
register('配偶 扶養 納税 労働 保護 相続 保険 権利 義務 納付 受給 代理 管理 同居 後見', '者',
  (_, after) => /^の(?:所得|収入|氏名|住所|生年月日|本人確認|資格|証明|署名|同意|申告|扶養|委任)/u.test(after));

const meetingUse = (_: string, after: string) =>
  /^(?:の(?:様子|模様|決定|審議|議決|委員|案内|前[にの]|後[にの])|で(?:使用|使[うっ]|の発表)|において[^、，]{0,14}(?:審議|検討|決定|協議)|[をがもは][、，]?[^、，]{0,12}(?:開[きくい]|予定|延期|中止|開催|向け|実施|招集))/u.test(after) ||
  /^を(?:次|下記|別紙|以下|予定)の?(?:とおり|通り)(?:開催|実施|開[きくい])/u.test(after) ||
  /^(?:の(?:出品|出展|出場|見学|観覧|傍聴|司会|運営|募集|概要|開催)|[にはが][はが]?[、，]?[^、，]{0,16}(?:参加|申込|応募|出席|開催|楽し|集ま|出場))/u.test(after) ||
  /^(?:を(?:開催|実施|開[きいく]|延期|中止|設置|招集|発足)|に(?:参加|出席|出場|申し?込|申請|提出|付議|諮問)|で(?:審議|協議|検討|決定|議決|採決|発表|説明|報告)|の(?:日程|日時|会場|資料|議事|議題|会議|事務局|委員|答申|開催|開会|決定|選考|参加|出席|申込|案内|設置))/u.test(after);
register('審議 協議 審査 評議 役員 理事 総代 幹事 委員 自治 町内 説明 体験 研修 講演 講習 見学 報告 相談 発表 展示 交流 懇談 意見交換 研究 連絡 演奏 観察 運動 競技 討論 譲渡 展覧 品評 鑑賞 観賞 上映 読書 懇親 販売 座談 内覧', '会', meetingUse);
register('定例 臨時 総合 即売 直売 特売 交換 試食 試飲 展示即売 講評 表彰 検討 音楽 反省 保護者 懇親 同窓 朗読', '会', meetingUse);
register('連絡 代表者 検討 対策 企画 事業評価 調整 定例 合同 運営', '会議', meetingUse);
register('合唱 演劇 文化 芸術 音楽 体育', '祭', (_, after) =>
  /^(?:があ[りるっ]|について|の(?:前|後|開催|案内|予定|練習|会場)|で[^、，]{0,12}(?:演奏|会[うっ]|披露))/u.test(after));
register('講座 教室 大会 催事', '', (before, after) =>
  /(?:創業|文化|音楽|起業|学習|研修|講習|運動|体験|料理|工作|実験|親子|市民|手話|競技|体育|観察|花火|防災|入門|公開|記念|全国|地区|県|市|町|ダンス|マラソン|パソコン|スポーツ|オンライン)$/u.test(before) &&
  meetingUse(before, after));
register('文化 芸術 収穫 豊年 産業 市民 農業 体育 音楽 映画 学園 記念 交流 納涼', '祭',
  (before, after) => meetingUse(before, after) || /^で(?:は)?[^、，]{0,22}(?:販売|開催|披露|展示|演奏|並[ぶび]|にぎわ|上演|配布|楽し)/u.test(after));
register('運営 実行 選考 検討 編集 審査 企画 管理 調査 評価 選挙管理 教育 監査 調整', '委員会', meetingUse);

const facilityUse = (_: string, after: string) =>
  /^(?:の(?:職員|休館|開館|入館|利用|展示|改修|見学)|で[^、，]{1,15}(?:実施|開[きいく]|開催|上映|配布|待ち合わ)|[はが][、，]?[^、，]{0,14}(?:開館|休館|閉館|休業|開設|移転))/u.test(after) ||
  /^で(?:は[、，]?)?[^、，]{0,20}を(?:展示|公開|上映|開催|配布|販売|貸し?出|受け?付|紹介|体験|披露)/u.test(after) ||
  /^(?:を(?:ご|御)?(?:開設|設置|設け|閉鎖|休止|移転|利用|予約|開放|再開|臨時休|休館|改修)|の(?:場所|所在地|受付|開設|営業時間|開館|閉館|利用|予約|駐車|貸出|展示|設備|入口|案内図)|に(?:変更|お?問い?合|ご?連絡|お越し|集合|設置|移転)|で(?:は|受け?付|開催|行[いうっ]|申請|配布)|まで(?:は|の|お問)|へ(?:は|の|お越し))/u.test(after);
register('会 資料 図書 博物 科学 公民 児童 文化 体育 美術 記念 歴史 水族 交流', '館', facilityUse);
register('市民 町民 区民 住民 福祉 文化 労働 産業 県民', '会館', facilityUse);
register('料理 絵画 体験 健康 工作 音楽 陶芸 実験 文化 交流 手話 運動 英会話 水泳', '教室', meetingUse);
register('相談 申請 受付 案内 臨時 総合 専用 予約 交付 収納 支払 登録', '窓口', facilityUse);
register('案内 相談 休憩 事務 連絡 出張 診療 避難 受付 投票', '所', facilityUse);
register('授乳 休憩 閲覧 研修 会議 講習 展示 相談 調理 図書 資料 自習 更衣 音楽 多目的', '室', facilityUse);
register('支援 相談 交流 福祉 文化 予約 管理 活動 情報 健康 防災', 'センター', facilityUse);
register('交流 多目的 自由 運動 防災 芝生 駅前 市民 中央', '広場', facilityUse);
const structureUse: Usage = (before, after) => facilityUse(before, after) ||
  /^(?:が(?:完成|開通|整備|新設)|を(?:新設|整備|建設|増設)|の(?:建設|改修|整備|工事))/u.test(after);
register('展望 観測 気象 見晴 天文 監視 作業', '台', structureUse);
register('小学 中学 高等 義務教育 特別支援 専門 専修', '校', (before, after) =>
  facilityUse(before, after) || /^(?:に(?:広が|通[いうっ]|入学|進学|配布)|の(?:児童|生徒|教員|校庭|体育館|授業|校舎)|を卒業)/u.test(after));

const recruiting: Usage = (_, after) => /^(?:の(?:追加|再)?(?:募集|選考|決定|応募|選出|発表|登録|名簿|候補|役割|職務|採用|任期|委嘱|報酬|任命|人選|公募)|を(?:追加|再)?(?:募集|任命|選任|委嘱)|を対象と[しす]|に(?:就任|応募|任命|選任))/u.test(after);
register('運営 実行 企画 選考 研修 評価 検討 選挙管理 審査 監査 相談 専門 市民 住民 公募 民生 児童 教育 調停 調査 選挙 協議会', '委員', recruiting);
register('事務 技術 清掃 作業 補助 調理 支援 指導 相談 調査 検査 審査 監視 警備 保育 受付 配送 案内 研究 管理 運転 技能 巡回 連絡 事務職', '員', recruiting);
register('福祉 介護 児童 学習 就労 生活 交通 安全 保育 看護 調理 図書 地域 文化財', '', (_, after) =>
  /^(?:補助|支援|指導|相談|調査|作業|連絡)員/u.test(after) && recruiting('', after.slice(3)));
register('投票 開票 選挙 契約 検査', '立会人', recruiting);
register('住民 市民 地域 地区 団体 企業 利用者', '代表', recruiting);
// 役割を示す接尾辞と、その項目を実際に扱う述語の両方から用途を絞る。
const identifier: Usage = (_, after) =>
  /^(?:[をがはに][、，]?[^、，]{0,18}(?:入力|記入|記載|確認|通知|発行|お知らせ|表示|印字|忘れ|控え|未記入|空欄|[0-9０-９]+桁)|の(?:記入|入力|変更|発行|確認|記載|照会|通知|登録|末尾|下[一二三四五0-9０-９]桁))/u.test(after);
register('整理 管理 識別 申請 受付 登録 納付 許可 受験 受理 契約 個人 会員 予約 利用者 顧客 確認 照会 口座 証書 伝票 免許 申込 問合せ 郵便 記号 整理券', '番号', identifier);
const warning: Usage = (_, after) =>
  /^(?:[がはをの][、，]?[^、，]{0,10}(?:発表|発令|解除|発出|発信|発生|継続|切り替|警戒|伝達|確認|受け|出た|出され)|について|に(?:伴|関する|警戒|注意|切り替))/u.test(after);
for (const tail of ['注意報', '警報']) {
  register('気象 大雨 大雪 強風 暴風 暴風雪 風雪 洪水 高潮 波浪 津波 雷 濃霧 乾燥 融雪 低温 霜 着雪 着氷 雪崩 なだれ 高温 火災 噴火 地震', tail, warning);
}
register('警戒 注意 避難 防災 災害 地震 火山 気象 河川 洪水 暴風 予告 予測 被害', '情報', warning);
const transit: Usage = (_, after) =>
  /^(?:の(?:運行|運休|路線|車内|乗車|乗り|発着|時刻|利用|運賃|料金|停留所|定員|座席|運転|遅れ)|[はが][、，]?[^、，]{0,10}(?:発車|到着|運休|発着|停車|通過|走|混雑)|[にを](?:乗|降り|利用|運行|予約|待|乗車)|[でに]の(?:移動|通勤|通学)|停|乗り場)/u.test(after);
for (const tail of ['バス', 'タクシー']) {
  register('観光 循環 巡回 連絡 送迎 乗合 貸切 高速 路線 夜行 深夜 臨時 市営 町営 直通 無料 通学 通勤 周遊 支援 福祉 スクール コミュニティ シャトル', tail, transit);
}
register('送迎 巡回 連絡 福祉 移動', '車', transit);
for (const tail of ['列車', '電車']) {
  register('通勤 普通 快速 急行 特急 各駅停車 最終 始発 夜行 臨時 寝台 貨物 回送 観光 貸切 直通', tail, transit);
}
register('参加 申請 出演 出場 利用 登録 応募 出展 関係 受賞', '団体', recruiting);
register('参加 出展 出店 出演 受講 出場 入賞 当選 登録 申請 応募 受験 利用 来場 来館 入場 見学 受賞 希望 修了 合格 観覧 出席 傍聴 関係 対象', '者',
  (before, after) => recruiting(before, after) ||
    /^(?:[にはがをへ]|の(?:氏名|名簿|うち|皆|募集|受付|決定|発表))/u.test(after) &&
    (/(?:講座|教室|競技|大会|抽選|催し|会|展|受講|招待|登録|研修|講習|行事)の$/u.test(before) ||
     /^(?:の(?:氏名|名簿|うち|皆|募集|受付)|に(?:は[、，]?|限[りる]|[^、，]{0,10}(?:渡|通知|贈呈|送付))|が(?:決ま|集ま)|を(?:募集|対象|決定))/u.test(after)));
const feeUse: Usage = (_, after) =>
  /^(?:を(?:改定|徴収|変更|納付|支払|免除|負担|引き|払)|が(?:かか|掛か|必要|発生)|の(?:金額|額|一覧|改定|支払|減免|納付|免除|変更|返還|領収|見直し|払込|徴収)|[にはが][、，]?[^、，]{0,20}(?:円|無料|有料|不要|別途|窓口|支払|納付|払|徴収|受け?付|返し|含まれ|返金))/u.test(after);
register('使用 利用 受講 入場 授業 手数 参加 受験 観覧 入園 入館 登録 申請 駐車 駐輪 貸出 賃貸 入会 郵送 保険 講習 受検 通行 診察 拝観', '料', feeUse);
register('参加 受講 材料 交通 研修 経 生活 光熱 修繕 維持 管理 医療 運営 教材', '費', feeUse);
register('資料 教材 弁当 交通 郵送 材料 食事 宿泊 飲食', '代', feeUse);
register('利用 通話 使用 水道 電気 駐車 駐輪 入場 入館 通行', '料金', feeUse);
register('期限', '', (before, after) =>
  /^(?:を(?:延長|過ぎ|明記|守|変更|定め|設け|短縮|設定|厳守|超え)|が(?:近|迫|過ぎ|切れ)|の(?:延長|変更|翌日|末日)|[はが][、，]?[^、，]{0,16}(?:日|週|月|年|末|時|まで))/u.test(after) &&
  (/[一-龯]$/u.test(before) || /(?:手続|申請|納付|申込|回答|返却|応募|提出|有効|締切|支払|請求|登録|報告)の$/u.test(before)));

const doing = /^(?:す[るれべ]|し[てたまなよ、]|され|を(?:実施|開始|予定|中止|延期|行|希望|申請|依頼|お願い))/u;

// 案内や通知で同じ役割を担う語をまとめ、用語の後ろに手続きに固有の表現を求める。
// 見出しだけでは同音の商談・相談、開場・会場、資格の区分などを区別できない。
const appointment: Usage = (_, after) =>
  /^(?:の(?:会場|日程|開催|場所|日時|予約|対象|申込|案内|受付|申請|窓口|受診|受け方|結果|費用|実施|担当|申込み|時間|変更)|を(?:受け|予約|実施|開催|希望|利用)|[にはが][、，]?[^、，]{0,16}(?:実施|開催|必要|予約|相談員|受診|受付|受け付け|対象|会場)|に関する(?:質問|案内|相談))/u.test(after);
register('生活 法律 教育 住宅 健康 心理 年金 労働 行政 介護 進路 進学 就労 就職 経営 納税 交通事故 子育て 育児 福祉 消費生活 多重債務 人権 相続 結婚 移住 創業 発達', '相談', appointment, true);
register('健康 乳児 幼児 乳幼児 小児 歯科 妊婦 産婦 特定 成人 高齢者 定期 就学時', '健診', appointment, true);
register('歯科 眼科 結核 骨粗しょう症 肺がん 胃がん 子宮がん 子宮頸がん 乳がん 大腸がん 前立腺がん 肺癌 胃癌 乳癌 大腸癌', '検診', appointment, true);
register('健康 特定健康 乳幼児健康 歯科健康 妊婦健康', '診査', appointment, true);
const payment: Usage = (before, after) => feeUse(before, after) ||
  /^(?:の(?:納期|納付|金額|減免|口座|支払|振替|請求|徴収|税額|税率|申告|課税|引落|対象|通知|算定|決定|還付|払込)|を(?:納め|お?支払|口座|滞納|申告)|[はが][、，]?[^、，]{0,16}(?:納期|納付|口座|振替|支払|引き落|課税|還付))/u.test(after);
register('市民 町民 村民 区民 県民 都民 府民 住民 固定資産 所得 軽自動車 自動車 消費 国民健康保険 都市計画 相続 事業', '税', payment, true);
// 税目より広い総称や設備全体を指す短い語にも、そのままで通じる用法がある。
for (const word of ['市税', '町税', '村税', '区税', '県税', '都税', '府税', '配管', '水管', '消火設備', '排水設備', '給水設備']) accepted.add(word);
register('健康 国民健康 後期高齢者医療 介護 医療 雇用 年金', '保険料', payment, true);
register('給食 教材 保育 医療 教育 修学 学校給食', '費', payment, true);
register('水道 下水道 上下水道 ガス 電気', '料金', payment, true);
register('水道 下水道 公共下水道 施設', '使用料', payment, true);
register('家賃 保険料 納付金 受益者負担金', '', payment);
const residence: Usage = (_, after) =>
  /^(?:の(?:入居|空き|空室|家賃|退去|募集|申込|応募|居住|入居者|鍵|管理)|への?(?:入居|転居|申込|応募)|に(?:入居|応募|お住まい)|を(?:募集|退去|管理)|[はが][、，]?[^、，]{0,12}(?:募集|申込|対象|入居))/u.test(after);
register('市営 町営 村営 県営 府営 都営 区営 公営 公共 賃貸 公的賃貸 災害公営 地域優良賃貸 特定公共賃貸 復興 仮設 改良', '住宅', residence, true);
register('高齢者 子育て世帯 単身者 若者 若年世帯 新婚世帯 障害者 多子世帯', '向け住宅', residence, true);
const certification: Usage = (before, after) => documentUse(before, after) ||
  /^(?:の(?:取得|交付|再交付|請求|申請|提出|発行|写し|手数料|有効|確認|記載)|を(?:取得|請求|用意|持参|提出|添付|窓口)|[がは][、，]?[^、，]{0,12}(?:必要|窓口|交付|取得|発行))/u.test(after);
register('所得 課税 非課税 納税 所得課税 住民票記載事項 身分 在職 在籍 罹災 被災 就労 卒業 修了 受給 受理 登録 印鑑登録 住所 居住 支払 受講 婚姻 扶養', '証明書', certification, true);
register('戸籍 除籍 登記簿', '謄本', certification, true);
register('戸籍 除籍', '抄本', certification, true);
const procurement: Usage = (_, after) =>
  /^(?:に(?:ついて|関し|関する|係る|適合|従|基づ)|の(?:詳細|変更|確認|内容|公表|質問|説明|見直し|決定)|を(?:ご?確認|満た|変更|公表|説明|定め|記載|示)|は[、，]?[^、，]{0,16}(?:別紙|仕様|公告|ご覧|確認|参照|記載|とおり))/u.test(after);
for (const role of ['条件', '基準', '要件', '方法', '期間']) {
  register('契約 参加 応募 登録 調達 入札 選定 落札 審査 申請 納入 評価 選考 支払 受付 利用 配点 採択 資格', role, procurement, true);
}
register('調達 納入 製品 発注 機器 工事 契約', '仕様', procurement, true);
register('提出 応募 参加 支払 申請 申込 入札 登録 返却', '期限', procurement, true);
const venue: Usage = (_, after) =>
  /^(?:の(?:会場|位置|場所|一覧|所在地|変更|開設|案内|付近|入口|受付|確認|利用|地図|投票|記載|管理)|で(?:の|は|投票|記入|受け付け)|を(?:変更|確認|設置|開設|利用)|[にへ](?:は|お越し|お持ち|持参|入場|投票))/u.test(after);
register('投票 開票 不在者投票 期日前投票 相談 受付 申込 案内', '会場', venue, true);
register('投票 期日前投票 不在者投票 臨時投票 案内 受付 休憩', '所', venue, true);
register('不在者投票 期日前投票 開票 投票箱 投票記載台 選挙人名簿 受付窓口', '', venue, true);
for (const word of ['不在者投票', '期日前投票', '選挙人名簿', '投票用紙', '受付窓口', '選定基準', '参加要件', '支払期限']) {
  add(word.slice(0, -1), word, word.length - 2, /選挙|投票|受付/u.test(word) ? venue : procurement);
}
const maintenance: Usage = (before, after) => construction(before, after) ||
  /^(?:の(?:所有者|管理者|設置者|維持|不具合|改修|修理|撤去|安全|使用|運転)|を(?:撤去|廃止|改修|新設|使用|運転|修理)|で(?:の)?(?:点検|測量|調査|作業|清掃))/u.test(after) ||
  /^(?:の(?:点検|修理|検査|交換|取替|設置|故障|修繕|管理|破損|整備|工事|清掃|周辺|付近|位置)|に(?:異常|不具合|破損)|を(?:点検|交換|管理|確認|設置|清掃|破損))/u.test(after);
for (const suffix of ['管', '設備', '施設']) register('水道 給水 配水 排水 送水 下水道 汚水 消火 防火', suffix, maintenance, true);
register('受水槽 貯水槽 消火栓 給水栓 止水栓 防火水槽 浄化槽 排水口', '', maintenance, true);
register('貯水 浄水 取水 農業 公共 港湾 焼却 処理 廃棄物処理 福祉 発電 処分 共同利用 供給 貯蔵 排煙', '施設', maintenance);
register('分離 換気 変電 発電 電気 電源 給湯 衛生 空調 冷暖房 照明 警報 排煙 防災 避難 放送 通信 受電 機械', '設備', maintenance);
register('屋外 屋内 地下 貯蔵 給油 排水 貯水', 'タンク', maintenance);
const publicSpace: Usage = (before, after) => maintenance(before, after) || venue(before, after) ||
  /^(?:で(?:の|清掃|測量|調査|訓練|撮影|作業|取材|点検|工事)|の(?:一部|閉鎖|使用|管理者|補修|通行|整備|工事)|を(?:利用|閉鎖|通行|開放|横断))/u.test(after);
register('中央 市民 国立 県立 国営 自然 運動 河川 河川敷 海浜 児童 森林 防災 総合 城址 歴史 近隣 都市 交通', '公園', publicSpace);
register('歩行者 自転車 車両 地下 連絡 避難 管理 専用 横断 臨時 自由 共用', '通路', publicSpace);
register('専用 迂回 有料 管理 接続 自動車 高速 生活 市道 幹線 一般 公共', '道路', publicSpace);
register('地下道 横断歩道 歩道橋 駐輪場 駐車場 遊園地 広場 案内所 展望台 案内板 掲示板 敷地内', '', publicSpace);
register('卒業 修了 履修 学位 借用', '証書', certification);
register('登録 許可 検査済 認定 認可 免許 許可済 領収 会員 身分 入場 通行 受給 資格', '証', certification);
register('承諾 委任 招待 案内 依頼 推薦 通知 紹介 送付', '状', documentUse);
register('氏名 所在地 世帯 代表者 名称 住所 記載事項 事業所 内容 登録事項', '変更届', documentUse);
// 見学先や地域の活動は「何を見学・紹介するか」の格と、施設・活動の種類を照合する。
const fieldTrip: Usage = (_, after) =>
  /^(?:を(?:訪[れね]|見学|取材|紹介|案内|巡|見に)|で(?:働|勤務|活躍|体験|学|取材)|の(?:歴史|仕事|役割|活動|様子|施設|取組|取り組み|設備|見学|紹介|仕組み|働き|職員))/u.test(after);
register('食品 牛乳 製紙 自動車 自転車 機械 部品 製造 縫製 加工 製菓 印刷 製鉄 化学 組立 清掃', '工場', fieldTrip);
register('農業 林業 畜産 水産 工業 農林 産業 技術 果樹 園芸 海洋', '試験場', fieldTrip);
register('気象 地震 火山 海洋 天体 水質 環境', '観測所', fieldTrip);
register('新聞 通信 出版 放送 広告', '社', fieldTrip);
register('民間 航空 鉄道 運送 建設 旅行 保険 電力 ガス 交通 食品', '会社', fieldTrip);
register('消防 警察 税務', '署', fieldTrip);
register('放送 郵便 消防 水道 気象 運輸', '局', fieldTrip);
register('協同組合 車両基地 浄水場 処理場 管制塔 気象台 天文台 発電所 図書館 研究所', '', fieldTrip);
const engagement: Usage = (_, after) =>
  /^(?:に(?:向け|取り組|関する|ついて|参加|努め|貢献)|の(?:取組|取り組み|必要|意義|大切|成果|目的|重要|推進|活動)|を(?:進め|行|推進|紹介|目指|支援|考え|学))/u.test(after);
register('防災 防犯 防火 交通安全 環境 災害 地震 浸水 豪雨 避難 空き家', '対策', engagement);
register('環境 森林 自然 緑地 景観 水質 生態系 農地 河川', '保全', engagement);
register('まち 街 町 村 里 地域 森 庭 仲間 健康 体力 環境 居場所 組織', 'づくり', engagement, true);
register('まち 町 地域 公園 学校 緑地 河川 海岸 道路 水辺 街路 森林 里山 農地 野鳥 野生動物 文化財 空き家 資源', '',
  (_, after) => /^の(?:美化|緑化|整備|保護|再生|活用|保全|手入れ|管理|保存|利用)/u.test(after) && engagement('', after.replace(/^の[一-龯ぁ-ゖ]{2,3}?(?=[のにを])/u, '')));
const science: Usage = (_, after) =>
  /^(?:を(?:テーマ|題材|学|じっくり|紹介|観察|撮影|解説|調べ|見[るた])|に(?:関する|ついて|まつわる|興味)|の(?:観察|観測|様子|仕組み|位置|解説|動き|変化|見つけ方|自転|公転|黒点|満ち欠け))/u.test(after);
register('天体 星座 星空 衛星 銀河 太陽 地球 日食 月食 流星 銀河系 太陽系 流星群 天の川 北斗七星 大三角 惑星 恒星 彗星 星雲 星団', '', science);
register('月 星 星座 天体 惑星 太陽 地球 衛星', 'の動き', science, true);
register('月 金星', 'の満ち欠け', science, true);
const recycling: Usage = (_, after) =>
  /^(?:の(?:回収|収集|分別|出し方|処分|処理|排出|持込|再利用)|を(?:出[すし]|回収|分別|収集|処分|捨て)|[はが][、，]?[^、，]{0,20}(?:回収|収集|分別|処分|出し|捨て))/u.test(after);
register('金属製品 古布 古紙 古着 雑誌類 廃食用油 小型家電 不燃物 空き缶 空きびん 空き瓶 空き箱 紙類 資源物', '', recycling, true);
const resource: Usage = (_, after) =>
  /^(?:を(?:減ら|比較|調べ|節約|抑え|削減|確認|測定)|の(?:使用|変化|推移|節約|削減|増減|比較|内訳|量)|[はが][^、，]{0,16}(?:増|減|上昇|低下|使用|節約))/u.test(after);
register('水道 電気 電力 冷房 暖房 光熱 通信 燃料', '代', resource, true);
register('冷房 暖房 光熱 水道光熱 燃料 交通 通信', '費', resource, true);
register('電力 消費電力 使用量 消費量 排出量 発電量 水道使用量 電力使用量', '', resource, true);
register('撮影 印刷 拡大 縮小 編集 修正 反転 加工 複製 保存 回転 塗装 修理 補強 点検 調整 掃除 交換 休憩 到着 出発 洗濯 漂白 整理 清掃 洗浄', '',
  (before, after) => /(?:を|に|が|で|て|は|も|か|まで|ずつ|一度|再び|無事に)$/u.test(before) && /^し(?:た|て|ま|な|よ)/u.test(after));
register('確認 保管 保存 登録 利用 使用 収集 管理 提供 返却 交付 複写 取得 配布 処理', '',
  (before, after) => /(?:ため|範囲|目的|限り|限って|手続|資料|情報|者|書類|申請|書|証)(?:を|に|に限り|で|が|として)?$/u.test(before) && doing.test(after));
register('番組 連続小説 時代劇 音楽番組 報道番組 紀行番組 対談番組 旅番組 特別番組 教育番組', '',
  (_, after) => /^[はがのにを][^、，]{0,16}(?:見た|映像|放送|出演|録画|視聴|紹介|登場|司会|楽しみ|途中|再生|俳優|歌手)/u.test(after), true);
register('竹細工 木工細工 紙細工 竹工芸 編み物 切り絵 裁縫 木彫り', '',
  (_, after) => /^(?:の(?:作品|入門|基礎|道具|材料|教室|先生|技法)|を(?:習|教|始|楽|学|体験)|で[^、，]{0,10}作)/u.test(after), true);
register('小松菜 里芋 大根 白菜 長芋 玉葱 水菜 野菜 人参 食パン 塩パン あんパン くるみパン', '',
  (before, after) => /^(?:の(?:収穫|食べ|選び|栽培|旬|料理)|を(?:収穫|使|切|炒|煮|焼|育|選|食))/u.test(after) ||
    /(?:採れた|焼き上がった|旬の|地元の|畑の|朝市で|直売所で)$/u.test(before) && /^[をがのは]/u.test(after), true);
register('古民家 文化財 建造物 寺院 史跡 遺跡 城跡 古墳 石垣 石碑 神社 町並み 歴史的建造物', '', (_, after) =>
  /^(?:の(?:保存|保全|歴史|魅力|見学|調査|修復|散策|特徴)|を(?:守|歩|訪|巡|めぐ|見学|保存|紹介|調査|修復|探訪))/u.test(after), true);
register('入札 落札 公募 調達 選考 縦覧 閲覧 審査', '', (_, after) =>
  /^(?:を(?:実施|行|開始|中止|延期|予定)|に(?:供[すし]|付[すし]|応じ|参加)|の(?:公告|結果|手続|期間))/u.test(after));
register('使用 利用 通行 通過 進入 入場 閲覧 申請 予約 参加 登録', '', (_, after) =>
  /^(?:でき(?:[るれなま]|ず)|可能|不可|禁止|制限)/u.test(after));
register('変更 更新 訂正 移転 設定 登録', '', (before, after) =>
  /(?:住所|所在地|氏名|番号|連絡先|情報|内容|名称|条件|場所|会場|区間|日程|時刻|料金|金額|方法|制度)を$/u.test(before) && doing.test(after));
// 業務名は年度・番号・窓口等と結合する。対象の正式名称を列挙せず、接続先の役割で絞る。
const operation: Usage = (before, after) =>
  /^(?:日|年月日|番号|申請|通知|金額|請求|決定|予定|手続|書類|証明|期間|日時|開始|条件|方法|窓口|時間|場所|結果|予約|期限|対象|制度|業務|事務)(?:書|者|先|中|内|後|前|等|欄|を|の|が|で|に|について|は|と|から|まで)/u.test(after) ||
  /^(?:[はが][、，]?(?:予約制|必要|不要|無料|有料|可能|開始)|を(?:希望|申請|依頼|実施|受け|受理|行|予約|受付|受け付け)|に(?:応じ|関する|必要|係る))/u.test(after) &&
    /(?:の|に関する|による|についての|への|[一-龯]{2})$/u.test(before);
register('申請 申告 申込 届出 許可 取得 発行 発給 返却 交付 納付 受給 給付 還付 支払 支給 受取 振替 受理 受付 登録 相談 証明 変更 公開 確認 予約 提出 更新 決定 請求 受講 受験 交渉 募集 購入 紹介 審査 入札 開設 寄付 寄附 返還', '', operation);
register('還付 給付 交付 支給 寄付 返還 補助 助成 奨励 未納 負担 納付 申込 預入 支援 見舞 奨学 協力 寄附 報奨', '金',
  (_, after) => /^(?:[をはが][、，]?[^、，]{0,16}(?:円|支給|振込|支払|受け|振り込|納付|申請|交付|返還|口座|希望)|の(?:対象|額|支給|振込|支払|受取|申請|交付|返還|納付))/u.test(after));
register('交付 支給 給付 支払 受給 返還 還付 納付', '', (before, after) =>
  /(?:金|手当|助成|年金|費用|経費|給料|費|貸付|奨学金)[のを]$/u.test(before) &&
  /^(?:について|に(?:関|係|必要)|の(?:要件|条件|手続|対象|時期|決定)|を(?:受け|行|希望|決定)|し[たてま])/u.test(after));
// 通知・依頼の形を判定してから、処理の対象に対応する動詞を照合する。
register('公表 公開 通知 公告 告示 掲示 発表 決定 変更 報告 周知 指定 開示 公示 連絡', '', (before, after) =>
  /(?:別途|別紙|次|下記|以下|とおり|通り|により|に基づき|書面で|改めて|個別に|後日)$/u.test(before) && doing.test(after));
register('確認 記入 提出 記載 添付 持参 同封 送付 登録 明記 入力 訂正 連絡 申告 申請 返信 返送 報告', '', (before, after) =>
  /(?:を|に|ご|御|必ず|正確に|忘れずに|改めて|併せて|漏れなく)$/u.test(before) && /^(?:して)?(?:ください|下さ|願いま|いただ)/u.test(after));
register('紹介 解説 説明 案内 展示 募集 発信 報告 撮影 予約 注文 購入', '', (before, after) =>
  /を$/u.test(before) && /^(?:し[たてまな]|する|され)/u.test(after));
const construction: Usage = (_, after) =>
  /^(?:の(?:工期|開始|完了|終了|予定|ため|発注|施工|対象|実施|期間|進捗|入札)|を(?:予定|行|発注|実施|開始|延期|中止)|に(?:伴|関|ついて|当た))/u.test(after);
register('道路 河川 舗装 造成 拡幅 改修 改良 補修 増築 修繕 更新 交換 設置 撤去 整備 配管 耐震 電気 下水道 水道 建設 埋設 地中化 復旧', '工事', construction);
register('工事', '', (before, after) => /[一-龯]{2}$/u.test(before) && construction(before, after));
register('側溝 交差点 水道管 排水管 ガス管 配水管 下水管 電柱 防護柵 標識 横断歩道 道路 歩道 橋梁 排水路', '',
  (_, after) => /^の(?:改良|修繕|改修|拡幅|整備|交換|設置|更新|移設|補修|撤去|新設)工事/u.test(after));
register('給水所 救護所 避難所 避難先 避難場所 集合場所 避難経路 避難施設 給水施設 救護施設 収容施設', '',
  (_, after) => /^(?:の(?:安全|開設|場所|位置|一覧|地図|案内|変更|確保|運営|指定|閉鎖)|に(?:関|ついて|指定|避難)|を(?:変更|指定|開設|運営|閉鎖|確認|設置))/u.test(after));
register('農業 漁業 林業 工業 商業 織物 工芸 民芸 伝統芸能 芸能 伝統文化 食文化 文化財 特産品', '',
  (_, after) => /^(?:の(?:魅力|特色|特徴|歴史|文化|伝統|体験|発展|振興|担い手|紹介)|に関する(?:講座|教室|展示|資料|体験))/u.test(after));
register('延長 短縮 変更 延期 更新 設定', '', (before, after) =>
  /(?:日程|期間|時間|時刻|期日|期限|日|利用枠)(?:を|は)[^、，を]{0,10}(?:日|週間|月|か月|年|分|時間|まで|ずつ)?$/u.test(before) && doing.test(after));
register('封筒 切手 宛名 宛先 郵便 郵便物 返信', '', (before, after) =>
  /(?:返信|返送|送付|郵送|請求|申請|郵便|提出|同封|書類)(?:用|の|用の)?$/u.test(before) &&
  /^(?:には?[^、，]{0,12}(?:貼|記入|記載|入れ|封入)|を(?:同封|添付|用意|封入|ご?準備))/u.test(after));
register('団体 法人 企業 組合 組織', '', (before, after) =>
  /(?:交付|申請|利用|参加|加入|登録|助成|活動|応募|申込|出展|支援)[^、，]{0,10}(?:する|した|できる|希望の|対象の)$/u.test(before) &&
  /^(?:[にはが][はが]?[、，]?[^、，]{0,15}(?:申請|登録|相談|参加|照会|提出|担当|連絡|手続|必要)|の(?:名称|所在地|代表|担当))/u.test(after));
register('配布 配送 発送 送付 郵送 掲示 配信 添付 同封 提出 交付 発行 提示 記入 提供 公表 公開', '', (before, after) =>
  /(?:紙|誌|冊子|資料|お知らせ|広報|回覧|パンフレット|チラシ|ポスター|案内|用紙|書類|印刷物|通知|ニュース|会報|新聞|図|表|券|票|書|証|状|情報|写し|原本|コピー|データ|画像|写真|ファイル|文書|郵便物|申請内容|結果)を$/u.test(before) && doing.test(after));
register('設置 交換 点検 修理 取付 移設', '', (before, after) =>
  /(?:設備|機器|器具|装置|看板|標識|案内板|機械|防犯灯|照明|箱|台|机|椅子|ベンチ|カメラ|ポスト|パネル|フェンス|遊具|水槽|トイレ|信号|窓口)を$/u.test(before) && doing.test(after));
register('清掃 修繕 点検 補修 改修 整備', '', (before, after) =>
  /^(?:の(?:対象|日程|予定|お知らせ|期間|実施)|を(?:[^、，]{0,12}から)?(?:開始|実施|延期|中止|行|担当|依頼)|が(?:終了|完了|始ま)|作業|工事)/u.test(after) ||
  (/(?:面|床|壁|校舎|庁舎|建物|館|設備|室|階段|道路|公園|トイレ|手すり|施設)[のを]$/u.test(before) && doing.test(after)));
register('搬入 搬出 撤去 引渡し 受渡し 運搬 移送 移転 回収 収集 排出 引取 配達', '', (before, after) =>
  /^(?:日|時刻|作業|場所|日時|期間|方法|先|車|を(?:一時|臨時|当面)?(?:中止|延期|希望|開始|再開|依頼|申請|申し?込))/u.test(after) ||
  (/(?:ごみ|ゴミ|資源|資材|廃棄物|品|物|機材|設備|自転車|貨物|車両)[のを]$/u.test(before) && doing.test(after)));

const regulation = (_: string, after: string) =>
  /^(?:と(?:する|し[たまて])|の(?:対象|区域|区間|指定|標識|規制|解除|時間|場所)|を(?:解除|実施|指定|徹底|守|お願い)|に(?:変更|指定|な[りるっ]))/u.test(after);
register('駐車 停車 駐停車 駐輪 進入 右折 左折 追越し 通行 横断 立入 使用 利用 喫煙 撮影 投棄', '禁止', regulation);
register('一方 交互 片側交互 相互 対面 車両 歩行者 優先', '通行', regulation);
register('徐行 一時停止 迂回 通行止め 歩行者専用', '', regulation);
register('写真 記念写真 集合写真 映像 動画', '', (_, after) =>
  /^を(?:撮[りるっ]|撮影|印刷|現像|掲載|添付|投稿)/u.test(after));
register('反射 吸収 遮断 透過', '', (before, after) =>
  /(?:光|光線|ライト|音|熱|電波|紫外線)を$/u.test(before) && doing.test(after));
register('食 住 日常 家庭 社会 共同 学校 消費', '生活', (_, after) =>
  /^(?:について(?:の)?(?:相談|学|考え|話|講)|の(?:相談|改善|支援|注意|指導)|を(?:見直|改善|支援|送))/u.test(after));
register('干潟 砂浜 海岸 磯辺 水辺 河川 湖沼', '', (before, after) =>
  /(?:潮|海|自然|水質|生態|観察|清掃|野鳥)/u.test(before) && /^(?:の(?:生き物|生物|環境|自然|保全|清掃|観察)|で(?:観察|採取)|を(?:守|保全|観察))/u.test(after));
register('手仕事 手作業 手織り 手編み', '', (_, after) =>
  /^で(?:作|仕上げ|制作|製作|加工|織|編|一つずつ)/u.test(after));
register('名所 名勝 観光地 景勝地', '', (before, after) =>
  /の$/u.test(before) && /^として(?:にぎわ|賑わ|知[られ]|有名|人気|親しま)/u.test(after));

register('水 上水 下水 林 遊歩 散策 登山 専用 自転車 歩行者 市 街 県 国 高速 鉄 歩 車', '道',
  (before, after) => /^(?:に[^、，]{0,12}(?:設置|設け|新設|整備|完成)|の(?:歴史|利用|整備|通行|料金|沿線|工事|区間|改修)|を(?:整備|利用|歩|散策|通行|走|巡))/u.test(after) &&
    !/(?:寺|神社|寺院|料亭|店舗|会社|屋号|社名|商店)$/u.test(before));
register('文化 国有 公有 市有 共有 無形文化 有形文化 知的', '財',
  (_, after) => /^(?:を(?:巡|守|保護|保存|指定|見学|公開|管理|紹介)|の(?:保護|保存|公開|管理|指定|調査|見学|修理))/u.test(after));
register('給食 朝食 昼食 夕食 食事 献立 栄養', '', (before, after) =>
  /(?:学校|保育|幼稚園|病院|施設|児童|生徒|子供|市内|家庭|本日|園児|子ども)(?:の|向け)?$/u.test(before) &&
  /^(?:[でにはの][^、，]{0,10}(?:人気|献立|調理|野菜|栄養|提供|食材|料理|メニュー)|費(?:を|は|の))/u.test(after));
register('予防 対策 防止 防災 防犯 安全 啓発 推進 支援', '', (before, after) =>
  /[一-龯]{2}(?:の)?$/u.test(before) && /^(?:に(?:努め|取り組|役立|向け|関する)|を(?:推進|目的|図|支援|呼び)|のため|活動|運動|講座|事業)/u.test(after));
register('成果 結果 研究 実績 活動 作品', '', (before, after) =>
  /(?:訓練|練習|学習|調査|研究|活動|制作|開発|実験|事業|企画|取組|取り組み|努力|研修|実習|創作)の$/u.test(before) &&
  /^を(?:披露|発表|紹介|公表|公開|展示|報告|確認|共有|まとめ)/u.test(after));
register('交流 友好 連携 提携 協力 協定', '', (before, after) =>
  /(?:との|国際|地域|相互|文化|都市|市民|世代間|姉妹|友好)$/u.test(before) &&
  /^(?:[がは][^、，]{0,12}(?:年|周年|始ま|続い)|を(?:深め|促進|推進|図|行|続け|開始)|の(?:歴史|記念|促進))/u.test(after));
register('応急 救急 緊急 防災 避難 救命', '', (_, after) =>
  /^(?:手当|処置|対策|措置|訓練|通報|用品|救護|対応|活動|設備|電話|情報|搬送)(?:て|を|の|が|に|で|は|と)/u.test(after));
register('自由 自主 共同 合同 公開 特別 地域 課題 実証', '', (_, after) =>
  /^(?:研究|活動|講座|学習|調査|訓練|展示|体験|授業|発表|研修)(?:会|室|を|の|が|に|で|は|と)/u.test(after));
register('点字 活字 文字 音声 字幕', '', (_, after) =>
  /^(?:ブロック|案内|標識|表示|版|図書|資料|放送|ガイド|情報|データ|入力|機能)(?:を|の|が|に|で|は|と)/u.test(after));

register('便利 不便 有効 無効 有用 有益 安全 安心 手軽 気軽 快適 簡単 効果的 実用的 効率的 具体的 計画的 積極的 継続的 経済的 合理的', '',
  (before, after) => /^(?:です|だ[。っ]|な(?:[一-龯ァ-ヶ]|もの|こと)|に(?:な[りるっ]|[一-龯])|かを|期限|期間)/u.test(after) &&
    /(?:[をのがはにでもと、，たりるて]|限り|のみ|まで)$/u.test(before));
register('演奏 合唱 演劇 演技 合奏 上演 展示 展覧 公演 収穫 収穫祭 観察 栽培 体験 鑑賞', '',
  (before, after) => /^(?:を(?:ご?覧|見|鑑賞|披露|体験|初めて|楽し|紹介|実演|行|予定|開催)|の(?:内容|期間|時期|日|予定|会場|様子)|までの|[はが](?:終|始|人気|[^、，]{0,10}(?:まで|から))|し[またて])/u.test(after) &&
    (!/[一-龯]$/u.test(before) || /(?:生|特別|合同|常設|企画|野外|作品|写真|楽器|野菜|果物)$/u.test(before)));

// 脱字の補完は、二つの構成語のうち一方が丸ごと残り、もう一方にも
// 特徴的な字があるときに限定する。「道路課」のように成立する略称には補わない。
const department: Usage = (before, after) =>
  !/[一-龯々]$/u.test(before) &&
  /^(?:課|係|室|事務所|担当|窓口|センター|事業|制度)(?:に(?:ご?相談|お問|提出|送付|申請|連絡|確認)|まで(?:お問|ご連絡|提出)|で(?:は|受け?付|交付)|の(?:窓口|担当|連絡先|職員|利用|案内|受付)|が[一-龯]|を(?:設置|開設|利用|実施))/u.test(after);
const activity: Usage = (before, after) =>
  !/[一-龯々]$/u.test(before) &&
  /^(?:を(?:身近|体験|紹介|味わ|学|楽し|知|見|実際に|作|伝え|教え|実施)|に(?:興味|関心|親し|触れ|参加)|の(?:魅力|体験|歴史|実演|展示|講座|教室|催し))/u.test(after);
function complete(prefixes: string, tails: string, usage: Usage, drop: 'last' | 'first' | 'joint' | 'end' | 'beforeKana') {
  for (const left of prefixes.split(' ')) {
    for (const right of tails.split(' ')) {
      const term = left + right;
      const i = { first: 0, last: left.length - 1, joint: left.length, end: term.length - 1, beforeKana: left.length - 2 }[drop];
      accepted.add(term);
      add(term.slice(0, i) + term.slice(i + 1), term, i, usage);
    }
  }
}
complete('都市 地区 交通 防災 公園', '計画', department, 'joint');
complete('事業 年間 実施 運営 改善 作業 資金 防災 研修 開発 指導 行動 建設', '計画書', documentUse, 'joint');
complete('事業 年間 実施 運営 改善 作業 資金 防災 研修 開発 指導 行動 建設', '計画',
  (before, after) => after.startsWith('書') && documentUse(before, after.slice(1)), 'end');
complete('管理 保険 登録 印刷 清掃 手数 駐車', '料', (_, after) =>
  /^を(?:お?支払|納付|徴収|免除|改定|負担|払)/u.test(after), 'last');
complete('展示 講演 協議 交流 研修 審査 相談', '会',
  (before, after) => /の$/u.test(before) && meetingUse(before, after), 'last');
complete('道路 河川 公園 施設 住宅 財産 港湾', '管理', department, 'joint');
complete('環境 自然 森林 景観 水質', '保全', department, 'joint');
complete('農業 林業 漁業 商業 工業', '振興', department, 'last');
complete('子育て', '支援 推進 相談', department, 'last');
complete('伝統', '工芸 文化 産業 芸能 行事', activity, 'last');
complete('郷土', '料理 芸能 資料 歴史', activity, 'last');
complete('自然', '観察 体験 学習', activity, 'last');
complete('地域', '文化 産業 交流 活動', activity, 'first');
complete('野鳥 昆虫 植物 星空 生物 自然', '観察', activity, 'joint');
complete('見守り 声掛け 引継ぎ 貸出し 受入れ', '活動 事業 支援 運動', (_, after) =>
  /^(?:に(?:協力|参加|関する|取り組)|を(?:実施|支援|開始|行|紹介)|の(?:推進|案内|紹介))/u.test(after), 'beforeKana');
complete('住民 世帯 住所 人事 登録', '異動', (_, after) => /^届(?:[のをはでに]|書)/u.test(after), 'end');
complete('総合 臨時 申請 当日 予約 入場 会場 正面 事前 一般 専用 一時', '受付',
  (_, after) => /^(?:[にへ](?:お?持ち|お?越し|ご?連絡|持参|提出|申請)|で(?:受け?取|配布|お?渡し|交付|申請|確認)|の(?:場所|窓口|時間|担当))/u.test(after), 'end');
complete('利用 交付 許可 登録 更新 変更 減免 免除 受給 認定 承認 補助金', '申請',
  (before, after) => after.startsWith('書') && (documentUse(before, after.slice(1)) ||
    /^書を[^、，]{0,10}(?:配布|提出|受付|受け付け)/u.test(after)), 'end');
complete('受付', '番号 時間 窓口 場所 期間', (_, after) =>
  /^(?:が必要|を(?:ご?確認|記入|入力|通知|発行|変更)|[はが](?:次の|午[前後]|[0-9０-９])|の(?:確認|入力|通知|変更))/u.test(after), 'last');

// 名詞が辞書にない場合、直前の形態素が業務名で、直後の格や動作から
// 接尾辞の役割を推定できるか調べる。名称そのものと数量・時刻は置き換えない。
const guidance: Usage = (before, after) => /[一-龯]{2}$/u.test(before) &&
  /^[はをが][、，]?[^、，]{0,16}(?:紹介|掲載|案内|説明|ご覧|確認|記載|詳し|参照|次のとおり)/u.test(after);
register('方法 手順 案内 手段 内容', '', guidance);
const SUFFIX_ROLES: readonly [string, Usage][] = [
  ['書', (before, after) =>
    !/(?:警察|消防|監督|税務|保安|事務|支所|相談|事業|営業|役|研究|駅|出張)$/u.test(before) &&
    (documentUse(before, after) ||
     /^(?:[はを][、，]?[^、，]{0,14}(?:郵送|送付|受け付け|配布|添付|提出|同封))/u.test(after) ||
     /(?:同封|添付|別添|送付|配布|所定)の[一-龯]{2,8}$/u.test(before) && /^で(?:お?支払|納付|申請|払込)/u.test(after))],
  ['会', (before, after) => meetingUse(before, after) &&
    /^(?:を(?:開催|開[きいく]|招集)|の(?:議事|委員|議題|事務局|会場|議決|答申))/u.test(after)],
  ['室', (_, after) => /^(?:の(?:入室|設備|利用|予約)|を(?:利用|予約|設け|開設)|に(?:入室|移動|集合))/u.test(after)],
  ['料', (_, after) => /^(?:を(?:徴収|免除|納付|支払)|[がは](?:[、，]?[0-9０-９一二三四五六七八九十百万千]+円|かかり|無料|有料)|の(?:減免|支払|納付))/u.test(after)],
  ['日', (before, after) =>
    /(?:業|庁|館|校|園|催|行|付|入|了|始|設|認|定|注|売|給|施|検査|調査|申請|申込|提出|審査|発表|試験|受験|登録|支払|受取|締切|満了|発送|検診|選考|受付|予約|開催|完了)$/u.test(before) &&
    /^(?:[はが][、，]?(?:次の(?:とおり|通り)|別紙|毎週|毎月|[0-9０-９一二三四五六七八九十]+(?:月|日|曜日))|を(?:ご?確認|変更|記入|指定|決定)|の翌日)/u.test(after)],
  ['版', (before, after) => /(?:電子|印刷|冊子|音声|日本語|英語|中国語|外国語|多言語|改訂|普及|増補)$/u.test(before) &&
    /^(?:[はをで][、，]?[^、，]{0,16}(?:読[めむ]|閲覧|配信|発行|刊行|公開|掲載|ダウンロード|配布))/u.test(after)],
  ['方法', guidance],
];
const suffixes = new Map<string, { suffix: string; usage: Usage }[]>();
for (const [suffix, usage] of SUFFIX_ROLES) {
  const last = suffix.slice(-1);
  const alternatives = new Set([...(related.get(last) ?? []), ...(confusions[last] ?? '')]);
  if (suffix.length > 1) alternatives.add('');
  for (const c of alternatives) {
    const form = suffix.slice(0, -1) + c;
    const bucket = suffixes.get(form) ?? [];
    bucket.push({ suffix, usage });
    suffixes.set(form, bucket);
  }
}

function inferSuffix(text: string, noun: Token | undefined, token: Token, before: string, after: string) {
  if (!noun?.isNoun() || noun.end !== token.start || !/^(?:一般|サ変接続|形容動詞語幹)$/u.test(noun.posDetail1) ||
      !/^[一-龯々]{2,8}$/u.test(noun.surface) || text.slice(noun.start, token.end) !== noun.surface + token.surface) return;
  const form = noun.surface + token.surface;
  if (accepted.has(form) || knownCompoundCorrection(form)) return;
  let result: string | undefined;
  for (const { suffix, usage } of suffixes.get(token.surface) ?? []) {
    if (!usage(before, after) || !unambiguous(form, noun.surface + suffix, before, after)) continue;
    if (result) return;
    result = noun.surface + suffix;
  }
  return result;
}

// 「参加社」は企業の列挙にも使う。「氏名」のように個人だと判断できる場合に限る。
function unambiguous(form: string, term: string, before: string, after: string): boolean {
  // 証書は授与される文書そのもの、証明書は事実を証する書類。写しの提出だけでは区別できない。
  if (/(?:卒業|修了|学位|受賞|免許|合格|表彰|認定|資格|保険|借用|公正)証書$/u.test(form) && term.endsWith('証明書')) return false;
  if (/(?:貯蔵|保管|保育|休憩|営業|診療|事業|処理|給油|発電|作業|出張|支|派出|収集|投票|研究)所$/u.test(form) && term.endsWith('書')) return false;
  if (/(?:検診|健診)$/u.test(form) && /(?:検診|健診)$/u.test(term) && form.slice(-2) !== term.slice(-2)) return false;
  if (form.endsWith('社') && term.endsWith('者')) {
    return !/(?:法人|企業|出展|入札|取引|団体|会社)/u.test(before + after) &&
      (term === '出演者' && recruiting(before, after) ||
       /^(?:の氏名|のうち[^、，]{0,16}(?:欠席|出席|する方))/u.test(after) ||
       /(?:体験|市民|親子|子供|子ども|児童|小学生|育児)(?:講座|教室|行事|大会|研修|体験)の$/u.test(before));
  }
  if (form.endsWith('書') && term.endsWith('所')) {
    return /^(?:を(?:開設|閉鎖|休止|移転|設け)|の(?:受付時間|所在地|開設|場所)|[にへ](?:お?問い?合|ご?連絡|お越し|集合)|まで(?:は|の|お問))/u.test(after) ||
      /場所$/u.test(term) && /^に(?:関|ついて)/u.test(after) ||
      (term === '休憩所' && /^(?:をご?利用|では[^、，]{0,12}(?:飲|食|休|座))/u.test(after));
  }
  if (form.endsWith('回') && term.endsWith('会')) {
    return !/(?:連載|番組|放送|動画|シリーズ|第[一二三四五六七八九十0-9０-９]+回|前回|初回)/u.test(before + after);
  }
  return true;
}

// 既知の名詞の中を訂正するには、接辞以外にも対象を特定する根拠が必要。
function recognizedUse(form: string, term: string, before: string, after: string): boolean {
  if (term.length > 2 && /(?:工場|試験場|観測所|局|会社|署|基地|気象台|組合)$/u.test(term) && fieldTrip(before, after)) return true;
  if (term.length > 2 && /(?:対策|保全|づくり)$/u.test(term) && engagement(before, after)) return true;
  if (term.endsWith('番号') && identifier(before, after)) return true;
  if (/(?:警報|注意報|情報)$/u.test(term) && warning(before, after)) return true;
  if (/(?:電車|列車|送迎車|バス|タクシー)$/u.test(term) && transit(before, after)) return true;
  if (/(?:施設|設備|公園|通路|道路)$/u.test(term) && publicSpace(before, after)) return true;
  if (/(?:員|代表|立会人)$/u.test(term) && recruiting(before, after)) return true;
  if (term.endsWith('証明書') && certification(before, after) && form.endsWith('書')) return true;
  if (/診$|相談$/u.test(term) && appointment(before, after) && form.length >= 4) return true;
  if (term.endsWith('住宅') && residence(before, after) && form.length >= 4) return true;
  if (/(?:投票所|会場|名簿)$/u.test(term) && venue(before, after) && form.length >= 4) return true;
  if (term.endsWith('使用料') && payment(before, after) && form.endsWith('料')) return true;
  if (term === '漂白' && /(?:服|衣類|シャツ|布|タオル|下着|シーツ|ハンカチ|エプロン)を$/u.test(before)) return true;
  // 一方の構成語が正しい熟語として残る時は、用途に合う接辞または動詞も要求する。
  if (term.length >= 3 && term.slice(-1) === form.slice(-1)) {
    if (term.endsWith('館') && facilityUse(before, after) && /(?:市民|総合|市立|県立|中央|地域|郷土)$/u.test(before)) return true;
    if (/^(?:避難所|避難先|給水所)$/u.test(term) && /^(?:の(?:安全|位置|変更|開設)|を(?:変更|指定|設置|開設))/u.test(after)) return true;
    if (term.endsWith('金') && /^(?:の(?:申請|交付|対象)|を受け)/u.test(after)) return true;
    if (/[料費代]$/u.test(term) && feeUse(before, after)) return true;
    if (/(?:書|書類|届)$/u.test(term) && documentUse(before, after)) return true;
    if (/(?:委員会|協議会|審議会|会議|教室|講座)$/u.test(term) && meetingUse(before, after) &&
        !(form.endsWith('競技会') && !/(?:運営|地域|行政|事業|整備|福祉|推進)$/u.test(before))) return true;
    if (/(?:委員|団体|者)$/u.test(term) && recruiting(before, after)) return true;
    if (term.endsWith('会館') && facilityUse(before, after)) return true;
    if (term.endsWith('工事') && construction(before, after) &&
        /(?:橋|道路|道|路|施設|管|設備|街路|庁舎|公園|鉄道|建物|河川)の$/u.test(before)) return true;
  }
  if (/^(?:明記|入力|同封)$/u.test(term) && /(?:名前|名|名称|住所|連絡先|電話番号|氏名|事項|内容|番号|理由|写真|用紙|書類|写し|切手|封筒)を$/u.test(before)) return true;
  if (/^(?:公表|公開|公告|告示|公示|掲示)$/u.test(term) && /(?:とおり|通り)$/u.test(before)) return true;
  if (/^(?:支給|交付|給付)$/u.test(term) && /(?:金|手当)の$/u.test(before)) return true;
  if (term === '改修' && after.startsWith('工事') && /(?:橋|道路|歩道|校舎|建物|施設|車道)の$/u.test(before)) return true;
  // 「都＋会」が「都会」と解釈されたときも、行事名の終わりと開催の動詞が対応すれば回復する。
  if (term.endsWith('会') && form.endsWith('会') && form.length >= 3 &&
      /^(?:を(?:開催|開[きくい]|中止|延期)|の(?:出品|出展|会場|事務局))/u.test(after)) return true;
  if (term === '意見交換会') return form.startsWith('意見') && form.endsWith('会');
  if (term === '一方通行') return form.endsWith('通行');
  if (term === '収集') {
    return /(?:ごみ|ゴミ|廃棄物|資源|古紙|空き缶|粗大物|空き瓶)[をの]$/u.test(before) || /^(?:作業|車)[^、，]{0,6}[、，]?[^、，]{0,6}(?:収集車|収集員|回収車|ごみ)/u.test(after);
  }
  if (term === '補修') {
    return /(?:床面|舗装|舗装面|壁面|屋根|外壁|橋脚|橋|道路|路面|車道|歩道)の$/u.test(before) ||
      /^の対象[はが][、，]?[^、，]{0,12}(?:場|室|道路|舗装|階段|歩道|車道|壁|棟)(?:です|とし|[、。])/u.test(after);
  }
  return false;
}

// 名詞が連なるとき、一字だけ孤立した漢字がどちらの語にも必要かを調べる。
// 「会議／議長」「市／市民」のような語の境界、数量・地名・対の表現には適用しない。
function repeatedJoin(left: Token | undefined, single: Token, right: Token | undefined, tail: string): boolean {
  if (right?.start !== single.end || !right.isNoun() ||
      !/^[一-龯]$/u.test(single.surface) ||
      /^[一二三四五六七八九十百千万億兆年月日時分秒人県市区町村郡国島駅大小中上下左右前後各倍半々新旧同毎全本再別現]$/u.test(single.surface)) return false;
  const head = /^(?:委員|事務|職員|職種|職務|作業|支援|調査|案内|確認|補助|設備|施設|装置|管理|処理|申請|届出|証明|証書|番号|変更|登録|公園|遊園|工場|病院|会館|警報|注意報?|情報|通路|道路|路線|列車|電車|車両|送迎|運行|循環|運動|体操|練習|計画|地区|事業|協議|保全|活動|対策|試験|観測|交流|調理|撮影|放送|調整|時計|書籍|眼鏡|バス|タクシー|[一-龯ぁ-ゖ]{2,5}員)/u;
  const attached = left?.end === single.start && left.isNoun();
  const isolated = !attached || left.posDetail1 === '副詞可能';
  if (!isolated && (left.posDetail1 === '固有名詞' || left.posDetail1 === '数')) return false;
  if (right.surface.length >= 2 && right.surface.startsWith(single.surface) &&
      /^(?:一般|サ変接続)$/u.test(right.posDetail1) && right.baseForm !== '*') {
    // 右側が業務・機材・施設を表す名詞、またはその語幹。「電／電車」「調／調査／員」。
    if (isolated) return /^(?:[一-龯]{2,5})(?:設備|施設|公園|列車|電車|バス|運動|体操|警報|注意報|証書)/u.test(tail);
    return left.surface.length >= 2 && (head.test(tail) ||
      /^(?:[一-龯]{2,4})(?:員|届|書|車|機|器|設備|施設|公園|委員|番号)/u.test(tail));
  }
  if (!attached || !left.surface.endsWith(single.surface) || !/^(?:一般|サ変接続|接尾)$/u.test(left.posDetail1)) return false;
  if (left.surface.length === 1 && left.posDetail1 !== '接尾') return false;
  return head.test(tail) || /^(?:[員書届証券機器管課局刀剤表室]|済証|済書|用紙)[をはがにのへもでと]/u.test(tail);
}

export function* civicTerms(text: string, tokens: readonly Token[],
  nearby: (text: string, index: number, step: -1 | 1) => string) {
  let lastEnd = 0;
  for (const [index, first] of tokens.entries()) {
    const start = first.start;
    const noun = tokens[index - 1];
    // 「検査／査／報告」のように未知の一字が熟語と後続の名詞の間に孤立している。
    // 「会議／議長」「申請／請求」など後続語の語頭を削らない。
    const next = tokens[index + 1];
    if (start >= lastEnd && first.surface.length === 1 &&
        (next?.surface.startsWith(first.surface) || noun?.surface.endsWith(first.surface)) &&
        repeatedJoin(noun, first, next, text.slice(first.end, first.end + 9))) {
      const left = noun?.end === start && noun.surface.endsWith(first.surface) ? start - 1 : start;
      const compound = text.slice(noun?.start ?? start, next.end);
      if (text.slice(left, left + 2) === first.surface.repeat(2) &&
          !knownCompoundCorrection(compound) && !knownCompoundCorrection(text.slice(start, next.end))) {
        lastEnd = left + 2;
        yield { start: left, end: lastEnd, suggestion: first.surface, changed: start };
        continue;
      }
    }
    if (start >= lastEnd && first.surface.length === 1 && (first.baseForm === '*' || /^(?:接尾|数接続)$/u.test(first.posDetail1)) && noun?.end === start &&
        noun.posDetail1 === 'サ変接続' && noun.surface.length >= 2 && noun.surface.endsWith(first.surface) &&
        next?.start === first.end && /^(?:結果|日程|期間|報告|方法|対象|予定|時間|会場|書類|手続|番号|内容|記録|資料|担当|決定|通知|申請|保証|保険|講座|教室|研修)$/u.test(next.surface) &&
        text.slice(noun.start, next.end) === noun.surface + first.surface + next.surface) {
      lastEnd = first.end;
      yield { start: start - 1, end: first.end, suggestion: first.surface, changed: start };
      continue;
    }
    if (noun?.start >= lastEnd && suffixes.has(first.surface)) {
      const suggestion = inferSuffix(text, noun, first, nearby(text, start, -1), nearby(text, first.end, 1));
      if (suggestion) {
        lastEnd = first.end;
        yield { start: noun.start, end: first.end, suggestion, changed: start };
        continue;
      }
    }
    const sizes = lengths.get(text[start]);
    if (!sizes || start < lastEnd || first.surface[0] !== text[start]) continue;
    let selected: Candidate | undefined;
    let end = start;
    let ambiguous = false;
    for (const size of sizes) {
      const form = text.slice(start, start + size);
      const candidates = forms.get(form);
      if (!candidates) continue;
      const right = start + size;
      const before = nearby(text, start, -1);
      const after = nearby(text, right, 1);
      for (const candidate of candidates) {
        const { term, changed, usage } = candidate;
        if (!usage(before, after) || !unambiguous(form, term, before, after)) continue;
        if (noun?.end === start && knownCompoundCorrection(noun.surface + form) === noun.surface + term) continue;
        if (accepted.has(form) && !((form.endsWith('書') && term.endsWith('所')) ||
            (form.endsWith('所') && term.endsWith('書')))) continue;
        let token = first;
        for (let i = index + 1; i < tokens.length && token.end <= start + changed; i++) token = tokens[i];
        if (token.start > start + changed || token.end <= start + changed ||
            text.slice(token.start, token.end) !== token.surface) continue;
        if (term.length > size && first.surface === form && first.baseForm !== '*' && size === 2) continue;
        if (term.length === size && token.surface.length > 1 && token.reading && token.reading !== '*' &&
            !recognizedUse(form, term, before, after)) continue;
        if (token.posDetail1 === '固有名詞' && token.surface.length > 1) continue;
        // 短い業務名と接辞を含む表記の両方が同じ一字を直す場合、長い方を採用する。
        if (selected && (selected.term !== term || end !== right)) {
          const limit = Math.max(right, end);
          if (selected.term + text.slice(end, limit) !== term + text.slice(right, limit)) ambiguous = true;
          if (end >= right) continue;
        }
        selected = candidate;
        end = right;
      }
    }
    if (selected && !ambiguous) {
      lastEnd = end;
      yield { start, end, suggestion: selected.term, changed: start + selected.changed };
    }
  }
}
