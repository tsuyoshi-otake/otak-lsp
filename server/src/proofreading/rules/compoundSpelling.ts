import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';
import { relatedCharacters } from './kanjiSpellingFamilies';

// 読みや字形の近い文字を方向付きで登録する。「受診」「開場」など、別の意味が
// 成立する組合せはここで扱わず、述語や項が分かる同音異義語の規則に委ねる。
export const confusions: Readonly<Record<string, string>> = {
  動: '働', 納: '脳', 子: '士了', 末: '未', 検: '険', 換: '感', 荷: '可苛',
  先: '咲崎', 監: '観', 成: '正', 列: '烈', 関: '管', 文: '分', 入: '人',
  挿: '掃', 除: '徐', 新: '心', 旧: '厩', 害: '涯', 度: '土席', 幅: '服',
  縮: '宿', 開: '会', 信: '進', 理: '里', 管: '菅', 施: '市', 時: '自',
  限: '現', 囲: '以', 当: '等', 担: '短', 間: '感', 給: '究', 練: '恋錬',
  館: '感官管棺', 線: '綿泉', 散: '参', 順: '純', 験: '険', 習: '週翌集', 認: '任', 査: '差',
  設: '説', 備: '微', 請: '清', 返: '変', 示: '視', 徴: '微',
  未: '末', 休: '体', 体: '休', 付: '仕', 持: '待', 待: '持', 千: '干', 干: '千',
  白: '自', 自: '白', 太: '大', 大: '犬', 土: '士', 浜: '兵', 清: '精晴', 天: '夭',
  緑: '録', 録: '緑', 銀: '根', 果: '菓課', 察: '案', 段: '投', 貸: '貨', 貨: '貸',
  貝: '見', 鳥: '烏', 遠: '園', 池: '地', 聞: '間', 午: '牛', 玉: '王', 傘: '笠',
  札: '礼', 教: '救', 会: '合', 挙: '拳', 筆: '笹', 晴: '清', 版: '板', 論: '輪',
  明: '朋', 蔵: '臓', 電: '雷', 書: '暑', 場: '揚状', 園: '遠圃円', 器: '噐', 機: '幾気',
  便: '使', 断: '段', 証: '正', 役: '没', 署: '暑', 院: '員',
  案: '安', 援: '緩', 根: '恨', 足: '是', 旅: '族', 歩: '渉捗', 題: '提', 刻: '劾',
  橋: '矯', 靴: '鞄', 絵: '給', 識: '織', 課: '果', 税: '説',
  雨: '宇', 貯: '著', 両: '量', 賃: '沈珍', 料: '科', 活: '括',
  車: '東', 行: '衍', 財: '材才', 帽: '冒', 計: '訂討系', 真: '直', 菜: '莱采', 糖: '唐', 切: '功',
  植: '直殖', 物: '勿', 鉄: '失', 濯: '曜躍', 族: '旅', 船: '沿', 菓: '果', 箱: '相笛',
  紙: '氏低', 椅: '奇', 机: '肌', 服: '報', 票: '標', 欄: '蘭', 宿: '縮', 街: '衛',
  予: '余預', 門: '問間', 校: '効交', 駅: '訳', 道: '導', 窓: '総', 陽: '揚',
  飲: '飯', 飯: '飲', 風: '凧', 洋: '羊', 科: '料', 配: '酉', 議: '義',
  本: '木', 丁: '庁', 棚: '硼', 内: '肉', 底: '低', 券: '巻', 鍋: '渦', 賀: '加', 画: '我',
  告: '黒', 提: '堤', 式: '氏', 祭: '際', 買: '貝', 約: '役', 資: '姿', 購: '講',
  育: '有', 暖: '緩', 観: '感', 問: '門', 注: '柱', 質: '室', 病: '柄', 舞: '無',
};
const terms = [
  '花束 花瓶 花壇 花畑 花屋 花見 花粉 花火 植木 植木鉢',
  '起動 作動 移動 活動 変動 格納 納入 収納 端末 週末 月末 行末 文末 検索 検証 点検 検査 変換 交換',
  '拡張子 識別子 演算子 端子 負荷 出荷 宛先 送信先 参照先 接続先 保存先 勤務先 連絡先 振込先',
  '監視 監査 構成 作成 編成 生成 配列 系列 関数 関係 構文 論文 公文書 挿入 入力 削除 更新 復旧',
  '障害 被害 災害 解像度 精度 速度 増幅 圧縮 短縮 展開 開始 開発 送信 発信 管理 処理 整理',
  '所管 保管 管轄 実施 実験 体験 試験 経験 時刻 期限 上限 制限 範囲 担当 担任 分担 負担 期間 時間',
  '補給 給付 供給 訓練 練習 児童館 体育館 美術館 図書館 飛散 分散 着順 手順 順序 講習 研修 予習',
  '確認 承認 調査 審査 設備 設定 整備 準備 申請 要請 返信 表示 掲示 特徴',
  '未満 未定 未来 未着 未完成 未使用 年末 期末 末尾 休憩 休日 休息 昼休 休暇 休業 休校',
  '体育 体操 身体 体重 体調 体温 受付 付近 送付 配付 持参 持続 所持 持込 待合室 待機 期待',
  '千円 千人 千万 干物 干潮 白紙 白線 白色 空白 自転車 自動車 自宅 自由 自然 自信 自習',
  '大切 大型 大事 大学 大会 大雨 太陽 太平洋 太鼓 土曜日 土地 土産 土台 砂浜 海浜 浜辺',
  '清掃 清潔 清算 清水 清涼 晴天 天気 天候 天井 天体 緑色 緑地 緑茶 記録 録音 録画 収録',
  '銀行 銀行員 銀座 結果 成果 果物 効果 荷物 貨物 手荷物 観察 警察 診察 視察 考察',
  '階段 手段 段階 値段 段落 温度 湿度 角度 高度 態度 制度 程度 強度 貸出 貸切 貨幣',
  '貝殻 小鳥 野鳥 遠足 遠方 電池 池畔 新聞 午前 午後 正午 玉子 傘立 改札 教室 教育',
  '会議 会計 開会 閉会 選挙 鉛筆 出版 印刷版 結論 議論 理論',
  '博物館 資料館 科学館 水族館 映画館 公民館 遊園地 動物園 植物園 保育園 幼稚園',
  '駐車場 駐輪場 運動場 飛行場 野球場 体育祭 競技場 交差点 地下鉄 新幹線 高速道路',
  '携帯電話 固定電話 電話番号 電子書籍 電子辞書 電子機器 電話帳 充電器 充電池 乾電池',
  '冷蔵庫 冷凍庫 冷房機 洗濯機 炊飯器 掃除機 加湿器 換気扇 洗面所 玄関先 食料品',
  '説明書 証明書 請求書 申請書 報告書 領収書 契約書 診断書 参考書 作業所 事務所',
  '小学校 中学校 大学院 就職活動 研究室 説明会 展示会 講演会 発表会 図書室',
  '販売機 自動販売機 券売機 精算機 改札機 複写機 印刷機 乾燥機 食洗機 発電機',
  '地平線 水平線 境界線 停止線 車線 直線 曲線 赤外線 紫外線 信号線 地下道',
  '記念館 本館 別館 会館 大使館 領事館 音楽館 図書館分館 資料室 展示室 講義室',
  '遊歩道 自転車道 歩道橋 横断歩道 信号機 消火器 火災報知器 防災用品 救急車',
  '市役所 区役所 町役場 村役場 郵便局 郵便番号 郵便物 郵便受 消防署 警察署 税務署',
  '診断 健康診断 診断結果 診療所 総合病院 大学院生 証明写真 証明手続 証明番号',
  '身分証 本人確認書 身分証明書 在学証明書 在職証明書 卒業証明書 納税証明書',
  '公共施設 公共交通機関 運転免許証 住民基本台帳 電子申請書 利用申請書 登録申請書',
  '案内 提案 立案 起案 原案 法案 応援 支援 援助 救援 後援 屋根 根元 根拠 根本 大根',
  '不足 満足 足跡 手足 旅行 旅館 旅費 旅客 旅券 散歩 徒歩 歩道 歩行 歩数 進歩',
  '宿題 課題 問題 話題 出題 題名 表題 検討課題 説明 解明 照明 証明 明確 判明',
  '遅刻 刻印 彫刻 時刻表 橋脚 鉄橋 革靴 絵本 絵画 意識 知識 標識 課税 納税 税金 消費税',
  '春休 夏休 秋休 冬休 朝休 夜休 中休 運動会 天気予報 天気図 週間予報 研究発表 公園 庭園 庭園灯',
  '図鑑 郵便 野球 眼鏡 番組 手袋 運動 発表 図書 文具 衣服 洋服 切手 給食',
  '電車 列車 客車 貨車 鉄道 乗車 下車 停車 車内 車外 車庫 乗車券 飛行機 飛行船 航空機 船舶 客船',
  '旅行者 宿泊 旅先 街灯 商店街 駅前 交番 歩行者 通学路 街路樹',
  '時計 腕時計 置時計 計量 計算 統計 合計 家計 財布 財産 財務 財源 教材 材料 親切 丁寧',
  '写真 写真館 記念写真 写真集 真夏 真冬 真夜中 誕生日 記念日 祝日 卒業式 入学式',
  '植物 動物 家族 親族 野菜 根菜 菜園 白菜 砂糖 糖分 糖質 菓子 和菓子 弁当 弁当箱 紙袋 用紙',
  '帽子 毛糸 制服 洗濯 洗濯物 椅子 机上 本棚 筆箱 下駄箱 郵便箱',
  '予報 予想 予算 予約 予告 予備 予防 変更 報告 警報 雨雲 雷雨 台風 通知',
  '正門 校門 東門 西門 北門 南門 裏門 門前 門番 門限 開門 閉門 入門 学校 校庭 校舎 校内 校外',
  '駅長 駅員 駅名 終着駅 停車駅 乗車駅 最寄駅 道路 車道 坂道 国道',
  '飛行 旅客機 輸送機 送風機 受信機 扇風機 食器 飲料 飲食 朝食 昼食 夕食',
  '朝飯 夕飯 食事 料理 食料 飲食店 食堂 洋食 和食 洋風 洋室 和室 窓口 窓際 窓辺 配送 配達',
  '降雨 降雨日数 降雨量 雨量 貯水 貯水槽 貯水池 貯蔵 貯蓄 車両 両側 運賃 賃金 家賃 入場 退場 入場券',
  '送付先 提出先 申請先 相談先 届出先 発送先 配送先 移転先 手数料 使用料 利用料 授業料 受講料 有効期間 受付期間 登録期間',
  '入園式 卒園式 開会式 閉会式 始業式 終業式 入社式 成人式 結婚式 表彰式 入学式典',
  '定期券 回数券 乗船券 整理券 宿泊券 通行券 観覧券 優待券 商品券 食事券 利用券 引換券',
  '文庫本 絵本 読本 見本 標本 手本 動画 画像 映画 録画 映像 観光 観戦 参観 見学 徹底',
  '企画書 提案書 議事録 連絡帳 報告 申告 事前資料 資料 集計表 時間割 予定表 送迎',
  '学習机 食器棚 靴箱 道具箱 救急箱 貯金箱 工具箱 郵便受 包丁 菜切包丁 片手鍋 両手鍋 圧力鍋 土鍋',
  '案内状 年賀状 招待状 返信用封筒 地図帳 学習帳 手帳 本棚 日用品 整理棚 洋服棚 寝具',
  '注文 購入 予約 発注 発売 到着 出発 出張 出席 退席 年始 期日 予定日 期限日',
].join(' ').split(' ');

// 変換候補は起動時に一度だけ作る。複数の復元先を持つものは自動で棄却する。
const variants = new Map<string, string | null>();
function* spellings(word: string) {
  for (let i = 0; i < word.length; i++) {
    for (const wrong of confusions[word[i]] ?? '') {
      yield word.slice(0, i) + wrong + word.slice(i + 1);
    }
    if (i + 1 < word.length) {
      const left = word.slice(0, i);
      const right = word.slice(i + 1);
      if (word[i] !== right[0]) yield left + right[0] + word[i] + right.slice(1);
      if (i > 0) yield left + word[i] + word[i] + right;
    }
  }
}

function index(indexed: Map<string, string | null>, word: string, documentWord = false) {
  function addVariant(key: string) {
    const previous = indexed.get(key);
    indexed.set(key, previous === undefined || previous === word ? word : null);
  }
  for (const key of spellings(word)) addVariant(key);
  // 原稿内で同じ格を取る反復語なら、未知の見出しでも語頭と語末が残る中抜けを検査できる。
  if (documentWord) {
    for (let i = 1; i < word.length - 1; i++) addVariant(word.slice(0, i) + word.slice(i + 1));
  }
}
for (const word of terms) index(variants, word);
// 識別子や帳票の前の「登録」で末尾だけを落とした形。一字の補完を任意の名詞に広げない。
for (const ending of ['番号', '記号', '証明書', '申請書', '年月日', '情報', '内容', '手続']) {
  variants.set('登' + ending, '登録' + ending);
}
for (const word of terms) variants.set(word, null);
const lengths = [...new Set([...variants.keys()].map(word => word.length))].sort((a, b) => b - a);

// 単独で成立する語や、長い複合語の境界にできる別語を誤記と決め付けない。
const ambiguous = new Set('作働 観視 送進 変信 収脳 人力 発進 時感 期感 管数 自間 字間 設微 王子 干人 干万 合計 合議 自線 白信 士地 白由 正果 清天 白綿 本官 別官 会官 計時 園庭 税課'.split(' '));
const suffix = /^(?:者|先|中|済|元|時|日|月|率|数|側|用|性|等|課|表|書|部|版|後|前|内|外|点|欄|式|法|型|値|量|館|祭|札|室|券|所|員|台|色|車|名|事項|項目|内容|条件|業務|方法|情報|機能|装置|形式|処理|間隔|予定|結果|時期|手続|計画|対象|状況|場所|設定)/u;
const boundary = /^(?:$|[をはにでとがのへもやかだなさ、。！？「」『』（）\s]|から|まで|し[たてまなかそ]|する|され|でき|だけ|あれ)/u;
const nounEnd = /^[をはにでとがのへもや]/u;

/** 他の辞書と同じ修正を重ねないため、正語が一つに決まる一般辞書の候補を返す。 */
export function knownCompoundCorrection(word: string): string | undefined {
  return ambiguous.has(word) ? undefined : variants.get(word) ?? undefined;
}

// 一字ずつに分かれた熟語の復元用。字音が同じ全候補の組合せは作らず、
// 入力の一字を伏せた形が見出しと一致した場合にだけ、字音・字形を比較する。
const commonNouns = [
  '志望 希望 志願 応募 志向 要項 要望 願書 理由 内容 目標 条件 資格 職種 研究 進路 進学 受験 面接 意見 返事 了解 回答',
  '感想 感覚 印象 感動 記憶 記念 思想 想像 発想 印刷 記事 特集 紹介 説明 発行 記述 伝記 感想文 作品 文学 小説 詩集 文集 全集 冊子 原稿 入稿 方言',
  '授業 指導 相談 質問 復習 学期 学年 卒業 修了 入学 来歴 成績 実績 題材 難問 例題 実習 問答 練習 自習 演習 運営 発声 音楽 合唱 演奏 楽器',
  '住所 地図 道順 場所 位置 目印 看板 標識 右折 左折 直進 方向 前方 後方 座席 窓側 通路 玄関 会場 集合 宿泊 会館 職場 劇場 講堂 入口 出口',
  '時間 時代 年代 最近 最後 最初 前列 後列 最中 今回 前回 日時 状態 状況 様子 変化 異常 異変 変速 連続 継続 予定 変更 移動 開始 完了 終了 到着',
  '写真 撮影 画像 動画 動作 行動 機能 連絡 通知 情報 通信 電話 電子 電源 電灯 電球 懐中電灯 装置 機械 設置 調整 撤去 修理 修繕 故障 損傷',
  '生活 身分 名前 家族 親子 友人 子供 手紙 用紙 紙面 文書 書類 書式 誤記 表記 文字 言葉 数字 数量 番号 住所 記入 用件 受付 依頼 郵送 送信',
  '食事 食欲 弁当 給食 食品 調理 飲料 材料 食材 素材 飲食 料理 台所 健康 病院 入院 通院 医療 介護 入浴 診断 治療 検診 健診',
  '試合 優勝 敗退 逆転 先制 勝利 挑戦 得点 勝負 選手 競技 応援 拍手 観客 得意 大会 入賞 鉄棒 体力 運動',
  '学校 施設 利用 使用 利点 対象 費用 金額 料金 代金 価格 税額 税率 領収 請求 納付 支払 負担 課税 減額 免除 補助 助成 支給 申込 申請 登録 予約',
  '事業 計画 方針 施策 事務 予算 決算 資料 組織 団体 個人 一般 外国 人口 住民 地域 地区 制度 手順 方法 課題 対策 議題 検討 議事 提出 規則 期限',
  '議会 総会 集会 会合 面談 懇談 委員 役員 会長 議長 会員 職員 司書 代表 就任 再任 任命 応募 選考 評価 実施 業務 担当 協力 開催 参加 募集 専門',
  '工事 道路 通行 交通 路線 運行 区間 期間 一覧 表示 掲示 緊急 点検 通学 通勤 安全 注意 禁止 事故 防災 誘導 通報 防止 公報 広報 情勢 把握',
  '資源 回収 廃棄 分別 可燃 不燃 再生 清掃 管理 区域 公共 共用 紛失 遺失 拾得 所持 支所 番号 案内 住所 郵便 行政 観光 旅行 修学 宿泊 搭乗 乗車',
  '地形 地名 山道 林道 坂道 登山 河原 海岸 岩石 砂浜 積雪 吹雪 井戸 景色 風景 背景 展望 石段 石垣 城門 本丸 城壁 歴史 伝統 文化 模様 経緯',
  '商品 製品 加工 製造 構造 展示 出品 工芸 手芸 和紙 花瓶 質感 皿鉢 急須 書道 収穫 栽培 生産 農業 大豆 小豆 大麦 小麦 玄米 水田 水槽 金魚 生態 幼鳥 成鳥',
].join(' ').split(' ');
const vocabulary = new Set([...terms, ...commonNouns, '座席数', '席数', '連絡船', '貨物船', '客船', '利用量', '使用量', '使用日', '利用日']);
const formsByStem = new Map<string, string[]>();
const headLengths = new Set<number>();
for (const [heads, tail] of [
  ['指定 自由 予約 優先 観客 客室 特別 空 窓側 通路側', '席'],
  ['搭乗 乗車 乗船 回数 定期 指定 整理 優待 招待 予約 観覧 参加 利用', '券'],
  ['入学 入園 受験 出願 募集 開催 申込', '要項'],
  ['入学 入園 受験 出願 入所', '願書'],
  ['事業 活動 工事 予算 規則 契約 条例 計画 契約書 企画書 計画書', '案'],
  ['登録 確認 受付 投票 調査 入場 受験 住民 連絡', '票'],
  ['利用 受講 資料 学習 教育 旅 交通 通学 生活 介護 医療 給食 入院 工事 検査 参加 事業', '費'],
  ['住民 市民 区民 村民 県民 町民 消費 所得 固定資産 自動車 法人 相続', '税'],
  ['美術 芸術 作品 写真 企画 特別 書道 絵画 資料 物産', '展'],
  ['専門 研究 歴史 芸術 作曲 演奏 建築 写真', '家'],
  ['掲示 案内 表示 伝言 黒 白 電光掲示', '板'],
  ['貸出 返却 申込 応募 利用 納付 支払 支給 申請 予約 受付 通知 確認', '方法'],
]) {
  for (const head of heads.split(' ')) vocabulary.add(head + tail);
}
for (const term of vocabulary) {
  headLengths.add(term.length);
  for (let i = 0; i < term.length; i++) {
    const stem = term.slice(0, i) + '*' + term.slice(i + 1);
    const candidates = formsByStem.get(stem) ?? [];
    candidates.push(term);
    formsByStem.set(stem, candidates);
  }
}
const nounLengths = [...headLengths].sort((a, b) => b - a);
const extraSuffix = /^(?:展|案|票|費|税|家|人|道|席|番|口|店|誌|日程|費用|料金|手順|窓口|書類|担当|時間|期間|要項|証明|申請|利用|方法|条件|活動|相談|募集|会議|開催|予定|変更|発表|会場|案内|作品|番号|確認|通知|事業)$/u;

function recoverCompound(run: string, start: number, right: string, boundaries: ReadonlySet<number>,
  known: ReadonlyMap<number, number>, names: ReadonlySet<number>) {
  if (vocabulary.has(run) || ambiguous.has(run) || run.length > 14 ||
      /(?:健診|検診|[日量船回]|[一-龯]{2}[上間])$/u.test(run) ||
      !/^(?:[はがをにへのもとでや、。]|する|した|して|し[まな]|され|でき|から|まで|について|です)/u.test(right)) return;
  let selected: string | undefined;
  for (let left = 0; left < run.length - 1; left++) {
    if (!boundaries.has(start + left)) continue;
    for (const length of nounLengths) {
      const end = left + length;
      if (end > run.length || (end < run.length && (!boundaries.has(start + end) ||
          !extraSuffix.test(run.slice(end))))) continue;
      const form = run.slice(left, end);
      if (vocabulary.has(form) || ambiguous.has(form) || knownCompoundCorrection(form)) continue;
      for (let i = 0; i < length; i++) {
        const changed = start + left + i;
        if (known.has(changed) && !names.has(changed)) continue;
        if (names.has(changed) && (length < 3 && (left || end !== run.length))) continue;
        const candidates = formsByStem.get(form.slice(0, i) + '*' + form.slice(i + 1));
        if (!candidates) continue;
        for (const term of candidates) {
          if (!relatedCharacters.get(term[i])?.has(form[i]) && !confusions[term[i]]?.includes(form[i])) continue;
          const result = run.slice(0, left) + term + run.slice(end);
          if (selected && result !== selected) return;
          selected = result;
        }
      }
    }
  }
  return selected;
}

/** 既に用途を特定できた範囲を除いて、分割された熟語を字音・字形から復元する。 */
export function* readingCompounds(text: string, tokens: readonly Token[], matched: ReadonlySet<number>) {
  const starts = new Set<number>();
  const known = new Map<number, number>();
  const names = new Set<number>();
  for (const token of tokens) {
    starts.add(token.start);
    if (token.posDetail1 === '固有名詞' && token.surface.length === 1) names.add(token.start);
    if (token.posDetail1 !== '固有名詞' && !(token.isNoun() && token.surface.length >= 2 &&
        token.reading && token.reading !== '*')) continue;
    for (let i = token.start; i < token.end; i++) known.set(i, token.end);
  }
  for (const match of text.matchAll(/[一-龯]{2,}/gu)) {
    const run = match[0], start = match.index!, end = start + run.length;
    if (run.length > 14 || /^(?:さん|さま|ちゃん|くん)/u.test(text.slice(end, end + 3))) continue;
    let occupied = false;
    for (let i = start; i < end; i++) if (matched.has(i)) { occupied = true; break; }
    if (occupied) continue;
    const preferred = recoverCompound(run, start, text.slice(end, end + 6), starts, known, names);
    if (preferred) yield { start, length: run.length, preferred };
  }
}

// 正語の末尾（施設・交通手段・器具などの種類）が残る脱字だけを索引化する。
// 「会」「機」など一字だけでは根拠が弱いので、同じ文の用途・動作も必要とする。
const omissionDomains: readonly [RegExp, RegExp][] = [
  [/書$/u, /添付|申請|提出|交付|発行|郵送|同封|送付|保管|写し|控え|記入|作成|封筒|受理|原本|署名|押印|印刷|書類|修正/u],
  [/電話$/u, /番号|着信|連絡|通話|充電|携帯|紛失|警察|画面|機種|買い替|電話/u],
  [/(?:館|園|場|室|院|局|署|所)$/u, /建|開|入|行|通|訪|寄|見学|展示|利用|屋内|室内|公演|開催|会場|収容|年間券|遠足|飼育|動物|水槽|魚|鳥|獣|遊具|公園|図書|本を|蔵書|貸出/u],
  [/学校$/u, /通|学|校|生徒|児童|先生|授業|卒業|教師|建|教育|進学/u],
  [/(?:歩道|道路|橋|交差点)$/u, /道|路|車|橋|渡|通|信号|歩|交差|手前|白線|横断|標識|塗|舗装/u],
  [/(?:車|飛行機|航空機|船|地下鉄)$/u, /移動|空|飛|発車|列車|駅|乗|走|押|止|停|運転|台|旅|離陸|着陸|便|船|席|機内|切符|搭乗/u],
  [/(?:庫|機|器|扇)$/u, /洗|服|脱水|乾燥|掃除|衣類|台所|家電|電源|回す|動|届|置|買|設置|炊|加湿|冷|開け|閉め|入れ|出す|食|料理|野菜|卵|牛乳/u],
  [/(?:会|式|祭|記念日|誕生日)$/u, /祝|贈|記念|誕生|迎|歳|家族|兄|姉|弟|妹|父|母|娘|息子|子供|子ども|自分|ケーキ|催|行事|参加|見学|開催|延期|延び|日程|会場|式典|弁当|学校|校庭|競技|競走|綱引/u],
];
const omissions = new Map<string, { word: string; cue: RegExp }[]>();
for (const word of terms) {
  if (word.length < 3) continue;
  const domain = omissionDomains.find(([pattern]) => pattern.test(word));
  if (!domain) continue;
  // 「動車」「行機」のような語頭落ちは、乗り物の文脈がある場合だけ扱う。
  for (let i = /(?:車|飛行機|航空機|船)$/u.test(word) ? 0 : 1; i < word.length - 1; i++) {
    const input = word.slice(0, i) + word.slice(i + 1);
    if (variants.has(input)) continue;
    const options = omissions.get(input) ?? [];
    options.push({ word, cue: domain[1] });
    omissions.set(input, options);
  }
}

function completeCompound(text: string, start: number, input: string): string | undefined {
  const options = omissions.get(input);
  if (!options) return;
  const end = start + input.length;
  const left = text.slice(Math.max(0, start - 24), start).split(/[。！？\s「」『』（）]/u).pop() ?? '';
  const right = text.slice(end, end + 24).split(/[。！？\s「」『』（）]/u)[0];
  if (!/^(?:[をはにでとがのへもやだ]|から|まで)/u.test(right) || /[\w・]$/u.test(left)) return;
  const context = left + ' ' + right;
  let result: string | undefined;
  for (const { word, cue } of options) {
    if (!cue.test(context)) continue;
    // 冷凍・冷蔵の両方が考えられるとき、保存温度を特定できる情報を優先する。
    if (word === '冷凍庫' && !/冷凍|凍|氷|アイス/u.test(context)) continue;
    if (word === '冷蔵庫' && /冷凍|凍|氷|アイス/u.test(context)) continue;
    if (result && word !== result) return;
    result = word;
  }
  return result;
}

// 同じ文書で同じ助詞を伴う普通名詞が複数回出たときだけ、未知の熟語にも候補を作る。
// 二字の転置で「社会」と「会社」のように別の語になる場合は既知語の保護を優先する。
function documentVariants(ctx: ProofreadingRuleContext, tokens: readonly Token[]) {
  const counts = new Map<string, number>();
  const local = new Map<string, Map<string, string | null>>();
  for (let i = 1; i < tokens.length; i++) {
    const word = tokens[i - 1], particle = tokens[i];
    if (!particle.isParticle() || particle.surface.length !== 1 || !nounEnd.test(particle.surface) || word.end !== particle.start ||
        !word.isNoun() || word.posDetail1 !== '一般' && word.posDetail1 !== 'サ変接続' ||
        !/^[一-龯]{2,4}$/u.test(word.surface) || !ctx.text.startsWith(word.surface + particle.surface, word.start) ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(word.start, ctx.bracketRanges)) continue;
    const key = word.surface + particle.surface;
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count !== 2) continue;
    const map = local.get(particle.surface) ?? new Map();
    index(map, word.surface, true);
    map.set(word.surface, null);
    local.set(particle.surface, map);
  }
  return local;
}

export function checkCompoundSpelling(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const { text, bracketDetector, bracketRanges, checkInBrackets, offsetToPosition } = ctx;
  const result: ProofreadingDiagnostic[] = [];
  const local = documentVariants(ctx, tokens);
  // 既知語の各位置からその終了位置を引けば、文字の保護と語境界の判定を兼ねられる。
  const protectedOffsets = new Map<number, number>();
  const singleNames = new Set<number>();
  const beforeSuffix = new Map<number, number>();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.posDetail1 !== '固有名詞' && !(token.isNoun() && token.surface.length >= 2 &&
        token.reading && token.reading !== '*')) continue;
    // 熟語の中間が人名や別の名詞になることがある。復元候補が接尾辞の末尾に
    // 一致する場合だけ、前後に分割された名詞を一つの語として扱う。
    const left = tokens[i - 1], right = tokens[i + 1];
    if (token.posDetail1 === '固有名詞' && token.surface.length === 1) singleNames.add(token.start);
    if (left?.isNoun() && left.end === token.start &&
        right?.posDetail1 === '接尾' && right.start === token.end &&
        (token.surface.length === 1 && /^(?:書|館|場|室|機|器|庫|局)$/u.test(right.surface) ||
          // 「郵／使番／号」のように未登録の一字と接尾辞が残った場合。
          token.surface.length === 2 && token.posDetail1 === '一般' && left.baseForm === '*' &&
          left.surface.length === 1 && /^(?:号|館|室|局|書)$/u.test(right.surface) ||
          // 「正明」が人名になる場合、証明の種類または書類の取り扱いを表す文脈を要求する。
          token.surface === '正明' && right.surface === '書' && left.posDetail1 !== '固有名詞' &&
          (/^(?:身分|在学|在職|卒業|納税|所得|資格|残高|登録|居住|就労|出生|本人|加入|受講|発行)$/u.test(left.surface) ||
            /^[のを](?:提出|交付|発行|有効期限|申請|取得|提示|原本)/u.test(text.slice(right.end, right.end + 6))))) {
      beforeSuffix.set(token.start, right.end);
    }
    // 既知語を横切る二字を避ける。送り仮名を含む別語も分割しない。
    for (let p = token.start; p < token.end; p++) protectedOffsets.set(p, token.end);
  }
  function report(start: number, end: number, preferred: string, message: string) {
    if (!checkInBrackets && bracketDetector.isInsideBracket(start, bracketRanges)) return;
    result.push({ code: 'kana-usage', severity: DiagnosticSeverity.Information, message,
      range: { start: offsetToPosition(start), end: offsetToPosition(end) }, suggestions: [preferred] });
  }

  // 「混む」は自動詞。目的語に続く連用形や、内部へ向かう複合動詞では「込む」を検討する。
  for (let i = 1; i < tokens.length; i++) {
    const first = tokens[i - 1], second = tokens[i], particle = tokens[i - 2];
    // 一字の残りだけでは名詞か脱字か区別できない。格と後続の活用、行動の場面を確認する。
    if (first.end === second.start && first.isParticle() && /^(?:人|日|傘)$/u.test(second.surface) &&
        text.startsWith(first.surface + second.surface, first.start)) {
      const before = text.slice(Math.max(0, first.start - 28), first.start).split(/[。！？\s]/u).pop() ?? '';
      const after = text.slice(second.end, second.end + 12);
      if (second.surface === '人' && /^[にへ]$/u.test(first.surface) && /^(?:る|った|りま[すせし]|らな|れば)/u.test(after)) {
        report(second.start, second.end, '入', '場所や集団の中へ移る意味なら「入る」と書きます。');
      }
      if (second.surface === '日' && /^(?:に|ずつ|で|も|は)$/u.test(first.surface) &&
          /(?:毎日|毎晩|毎朝|一行|寝る前|一日の終わり|出来事)/u.test(before) &&
          /^を(?:つけ|付け|書[くいきか])/u.test(after)) {
        report(second.start, second.end, '日記', '日々の出来事を書き留めるものなら「日記」と書きます。');
      }
      if (second.surface === '傘' && /(?:雨|夕立|雷|軒下|店先|屋根|木陰|高架下)/u.test(before) &&
          /^宿り(?:を|し|す|の|に)/u.test(after)) {
        report(second.start, second.end, '雨', '雨を避けて一時的にとどまることは「雨宿り」と書きます。');
      }
    }
    if (second.baseForm !== '混む' || !second.isVerb() || first.end !== second.start ||
        !text.startsWith(first.surface + second.surface, first.start)) continue;
    const transitive = particle?.surface === 'を' && particle.end === first.start &&
      first.isVerb() && first.conjugationForm === '連用形' && /\p{Script=Han}/u.test(first.surface);
    if (transitive || /^(?:読み|書き|打ち|取り|吸い|差し|組み|振り|申し|踏み|滑り|投げ|引き|飛び|走り|入り|押し|埋め|煮|黙り|閉じ|落ち)$/u.test(first.surface)) {
      report(second.start, second.start + 1, '込', '複合動詞で中に入れることや動作の程度を表す場合は「込む」と書きます。');
    }
  }

  for (const match of text.matchAll(/[一-龯]{2,}/gu)) {
    const run = match[0], start = match.index!, end = start + run.length;
    const right = text.slice(end, end + 6);
    const holiday = /[春夏秋冬朝昼夜中]体$/u.test(run);
    if (!boundary.test(right) && !(holiday && right.startsWith('み'))) continue;
    if (/^(?:さん|さま|ちゃん|くん)/u.test(right)) continue;
    // 二字の残りが一つの既知語や名前なら保つ。長い語は片方が辞書語でも、
    // 「横／歩道」のように途中で分割された場合に限り補完できる。
    if ((!protectedOffsets.has(start) || run.length >= 3 && protectedOffsets.get(start) === end - 1 &&
        /[話書会]$/u.test(run)) && !singleNames.has(end - 1) && !local.get(right[0])?.has(run)) {
      const completed = completeCompound(text, start, run);
      if (completed) {
        report(start, end, completed, '前後の内容から、熟語の漢字が一字抜けていないか確認してください。');
        continue;
      }
    }
    // 「計時」は競技などで使う独立した名詞。時刻を示す器具の種類が付くときに限る。
    if (run.endsWith('計時') &&
        /(?:掛け|置き|目覚まし|目覚し|目ざまし|腕|懐中|柱|壁|砂|鳩|花|大)計時$/u.test(text.slice(Math.max(0, end - 8), end))) {
      report(end - 2, end, '時計', '時刻を示す器具の名称なら「時計」と書きます。');
      continue;
    }
    // 複合名詞の語尾と助詞の間での二度打ち。地名・期間・数詞や畳語を除く。
    const last = run.slice(-1);
    if (run.length >= 3 && last === run[run.length - 2] && /^[をがのはへにもでと]/u.test(right) &&
        !/[一二三四五六七八九十百千万億兆年月日時分秒人県市区町村郡国島駅大小中上下左右前後各倍半々]/u.test(last) &&
        !protectedOffsets.has(end - 1) && !/[一二三四五六七八九十百千万億]$/u.test(run.slice(-3, -2))) {
      report(end - 2, end, last, '複合語の末尾の漢字が重複していないか確認してください。');
      continue;
    }
    for (let i = 0; i < run.length - 1; i++) {
      for (const size of lengths) {
        if (i + size > run.length) continue;
        const word = run.slice(i, i + size);
        const preferred = variants.has(word) ? knownCompoundCorrection(word) :
          i === 0 && size === run.length ? local.get(right[0])?.get(word) : undefined;
        if (!preferred || ambiguous.has(word)) continue;
        // 「展会を開催」のように会の開催を明示していれば、動作の語尾「開」とは解釈しない。
        if (word.endsWith('会') && preferred.endsWith('開') && word.length + i === run.length &&
            /^を(?:開催|開[きいく]|延期|中止)/u.test(right)) continue;
        // 語末が次の既知語の一部なら、その語を途中で切らない（「搬人／場所」の「人場」など）。
        const wordEnd = start + i + size;
        if (i + size < run.length && (protectedOffsets.get(wordEnd - 1) ?? 0) > wordEnd) continue;
        // 「水平面」とも読める場合は、海や空の描写でのみ「水平線」を提案する。
        if (word === '水平綿') {
          const context = (text.slice(Math.max(0, start - 20), start).split(/[。！？\s]/u).pop() ?? '') +
            text.slice(end, end + 20).split(/[。！？\s]/u)[0];
          if (!/海|沖|船|波|港|岬|浜|空|夕日|朝日|太陽|彼方|島影/u.test(context) ||
              /垂直|角度|平行|傾き|交差|投影|測量/u.test(context)) continue;
        }
        // 「負担等」「試験等」など、既知の名詞に付いた列挙の接尾辞を保持する。
        if (word.endsWith('等') && protectedOffsets.has(start + i)) continue;
        if (i + size < run.length && !suffix.test(run.slice(i + size, i + size + 5)) && run.slice(i + size, i + size + 1) !== '役') continue;
        const offset = [...word].findIndex((c, k) => c !== preferred[k]);
        const changed = start + i + offset;
        if ((word === '入状' || word === '車量') && protectedOffsets.has(start + i) && !singleNames.has(start + i)) continue;
        if (preferred.length > size && (protectedOffsets.has(start + i) || singleNames.has(start + i + size - 1))) continue;
        const repeated = word.length > preferred.length;
        // 重複した二文字のうち一方だけが既知語に属する場合、余分な方だけを除く。
        const internal = preferred.length > size ||
          beforeSuffix.get(changed) === start + i + size && (offset > 0 || word === '正明書');
        // 一字だけ人名として切り出された場合は、独立した熟語として助詞や活用が続くか調べる。
        const splitName = i === 0 && size === 2 && size === run.length && offset === 1 && singleNames.has(changed) &&
          !protectedOffsets.has(start) && (!start || /[をはにでとがのへもやいた、。]/u.test(text[start - 1])) &&
          (nounEnd.test(right) || /^(?:だ|する|し[てたま])/u.test(right));
        const splitSuffix = size >= 3 && i + size === run.length && nounEnd.test(right) &&
          (!protectedOffsets.has(start + i) && /(?:[場館園室]|日数|園地)$/u.test(preferred) ||
           offset === size - 1 && singleNames.has(changed) && /[場館園室]$/u.test(preferred));
        if (!internal && !splitName && !splitSuffix && protectedOffsets.has(changed) && (!repeated || protectedOffsets.has(changed - 1))) continue;
        if (!repeated && word[offset + 1] !== preferred[offset + 1] &&
            !splitSuffix && size === preferred.length && protectedOffsets.has(changed + 1)) continue;
        report(start + i, start + i + size, preferred, '熟語の漢字や文字の順序、重複を確認してください。');
        i += size - 1;
        break;
      }
    }
  }
  return result;
}
