// 語義辞書。意味カテゴリと格の組合せで候補を選び、文そのものは登録しない。
export const HOMOPHONE_CATEGORIES = {
  deity: /神(?:々|様)?|仏(?:様)?|観音|地蔵|聖人|祖霊/u,
  worship: /祭り|祭礼|祭祀|信者|参拝|礼拝|崇拝|祈り|祈願|教義|宗教|入信/u,
  travel: /進捗|進路|行進|進展|渋滞|進行方向|進行速度/u,
  editorial: /表記|誤字|誤植|初校|再校|三校|校了|草稿|原稿|ゲラ|校正刷り|版下|刊行|刷り|印刷|出版|編集者|雑誌/u,
  text: /本文|見出し|巻末|目次|訳文|脚注|参考文献|注釈|会報|表記|原稿|文章|文面|文言|記述|台本|用字|字幕|誤植|誤字|誤記|脱字|資料|原文|初校|再校|三校|校正刷り|ゲラ|版下/u,
  composableText: /原稿|文章|文面|文言|記述|台本|字幕|資料|誌面|紙面|章|段落|原文/u,
  fairness: /公平|公明|中立|偏り|差別|不公平|審査|選挙/u,
  work: /仕上げ|塗装|組み立て|組立|成形|加工|溶接|切削|製造|建設|施工|改築|工事|下地|生産|部品|建材|建屋|塗料|工程表/u,
  schedule: /ずら|遅らせ|繰り上げ|変更|前倒し|調整|組み直|順序|組替|短縮/u,
  procedureOverview: /実演|再現|図解|見学|振り返|紹介|記録|省略|説明|通覧|見直|たど/u,
  travelCourse: /旅行|遠征|道のり|周遊|旅程|行程表|山歩き|縦走/u,
  regulation: /物価|価格|歩合|規格|公定書|法令|官報|条文|省令|条例|法律|規則|施行日|公布/u,
  sediment: /土砂|砂(?:粒|泥)?|泥|堆積物|火山灰|沈殿物|汚泥|泥土|砂利|底質|粒子/u,
  waterway: /河口|三角州|砂州|河床|川底|湖底|水底|海底|水路|河川|水辺|港湾|水槽|水面/u,
  volume: /容積|三次元|立方|寸法|質量/u,
  rainwater: /雨水|雪解け水|湧き水|水たまり|水溜まり|豪雨|大雨|雨どい|雨樋/u,
  drainage: /口|管|路|溝|弁|枡|桝|ポンプ|設備|トラップ|ホース/u,
  effluent: /廃液|汚水|工場廃水|生活廃水|汚染水|処理水|排水処理|下水処理/u,
  rail: /線路|レール|鉄道|新幹線|電車|列車|モノレール|軌条|点検車|保守車|道床|脱線|まくら木|枕木|分岐器/u,
  orbit: /人工衛星|衛星|探査機|周回|公転|惑星|月面|飛翔/u,
  geometry: /ゆが|歪|ずれ|傾き|曲が|ゆれ|補正|変更|変形|ひずみ|精度|修正|狂い/u,
  pathLocation: /上(?:で|を|に)|沿い(?:で|を|に)|内(?:で|を|に)/u,
  railMotion: /止ま|停ま|停止|停車|立ち往生|発進|走行|走[っらりるれ]|通過|進[まみむめ]|進入|運行|乗り上げ|脱線/u,
  maneuver: /機動隊|作戦|部隊|戦術|機動力|迅速/u,
  restContext: /山小屋|休憩(?:所|室)?|ベンチ|宿舎|宿泊先|控え室|控室|疲れ|疲労|足休め|仮眠|寝不足|長旅|夜勤|一息|休み時間|選手|試合|競技|練習|稽古|訓練|登山|山行|行軍|長距離走|マラソン|荷運び|リハーサル|公演/u,
  take: /取(?:[っらりるれ]|ります)|と[っらりるれ]|得[たてる]|確保/u,
  speed: /充電|冷凍|冷却|上昇|成長|拡大|加速/u,
  drinkingWater: /井戸水|水道水|地下水|飲料水|湧き水|原水|源泉|ミネラルウォーター|水質|軟水|硬水|水/u,
  waterQuality: /石けん|せっけん|石鹸|泡立ち|ミネラル|マグネシウム|カルシウム|スケール|軟水|硬水|水質/u,
  level: /高[いかくけ]|低[いかくけ]|測[っらりるれ]|計測|測定|基準|値/u,
  altitude: /標高|飛行|上空|海抜|高度計/u,
  notice: /位置|場所|時刻|日程|日時|集合時間|集合場所|手順|方針|規則|規定|制度|予定|情報|内容|概要|要旨|要点|要領|変更|決定|中止|注意事項|注意点|危険箇所|避難経路|地図|案内|留意点|期限|要件|基準|連絡事項|申請方法|方策|方針案|決まり/u,
  audience: /来場者|参加者|受講者|出席者|聴講者|聴衆|職員|従業員|社員|利用者|関係者|住民|全員|保護者|児童|生徒|学生|会員|担当者|初心者|経験者|高齢者|新入生|希望者|求職者|志願者|申込者|親子|家族|メンバー|スタッフ|乗客|客|各部署|各校|町内|一同/u,
  shame: /恥じ|恥ずかし|恥辱|羞恥心|屈辱|自尊心/u,
  school: /[小中高]学校|高校|小中学校|学校|小学校|旧校舎|校舎|学び舎|分校|大学|専門学校|学園|幼稚園/u,
  schoolPeople: /児童|生徒|学生|園児|校長|教員/u,
  yardAction: /集ま|整列|出[たてる]|駆け|走[っらりる]|体育|遊[ばびぶん]/u,
  mine: /炭鉱|炭坑|鉱山|採鉱|採掘|坑道|坑口|鉱石/u,
  baseball: /投手|打者|捕手|マウンド|イニング|ブルペン|ピッチャー|バッター|ストライク|ボールカウント|野球|奪三振|一球/u,
  enterAction: /入[っらりるれ]|移[っらりるれ]|取りかか|取り掛か|始[まめ]|再開|集中|備え/u,
  rank: /階級|ランク|格付け|級別|分類|級位|等級表|クラス分け|上位|下位/u,
  testClaim: /確かめ|検証|実証|立証|反証|実験|再現|検討|比較|検定|立て|裏付け|支持/u,
  construction: /足場|囲い|仮設住宅|仮設校舎|テント|仮設棟|工事現場|仮設トイレ/u,
  tide: /満潮|干潮|潮汐|潮の満ち引き|高潮|潮目|検潮|潮流|干満|海面|静水面|海水面/u,
  measure: /変化|記録|推移|図表|観測|計測|測定|調べ|高さ|最[高低]値|推定/u,
  condolences: /追悼|葬儀|遺族|哀悼|弔辞|黙とう|黙祷|告別式|香典/u,
  ridge: /峰|稜線|尾根|連峰|山頂|山脈|峠|山岳|登山道|山並み/u,
  ensemble: /楽器|楽譜|演奏|四重奏|合奏|弦楽|管楽|旋律|譜面/u,
  organism: /酵母|細胞|菌(?:株)?|乳酸菌|微生物|大腸菌|真菌|菌糸|組織片|プランクトン|藻類|バクテリア|麹菌|カビ|アメーバ/u,
  culture: /培地|シャーレ|寒天|培養槽|培養液|発酵槽|インキュベーター|組織培養|菌糸瓶/u,
  quantity: /配合|分量|倍数|投与量|増量|半量|粉末|添加量/u,
  equipment: /機器|機材|装置|測定器|観測器|器材|計器|端末|センサー|プローブ|ロボット|部品|設備|採集器|探査機|計測器|検出器/u,
  recoveredPlace: /船上|船内|母船|甲板|陸上|岸|岸壁|地上|河岸|陸地|作業船/u,
  retrieval: /引き揚げ|引き上げ|ロープ|回収網|海底|水底|沈ん|浚渫|潜水|河床|地中|拾い上げ/u,
  repair: /工事|補修|修繕|老朽|改築|リフォーム|耐震/u,
  institutionPrefix: /屋内|屋外|公共|商業|医療|福祉|研修|文化|観光|児童|複合|保養|冷凍|物流|宿泊|周辺|避難|給食|運動|体育|競技|スポーツ|水泳|教育|学習|研究/u,
  facilityAction: /開[いくかき]|開館|開業|開設|でき|建[てっつ]|建設|整備|完成|新設|移転|改装|閉鎖/u,
  facilityAmenity: /遊具|園庭|遊び場|給水所|運動場|トイレ|休憩所|調理室|談話室|設備|機械室|水飲み場|駐輪場|駐車場/u,
  facilityUse: /体操|練習|習[っわいる]|受講|研修|講習|水泳|競技|競泳|観戦|講演|実習|実演|診察|宿泊|避難|展示|公開|見学/u,
  private: /私設(?:図書館|文庫|秘書|応援団|警察|取引)|個人運営|私財/u,
  measurementEquipment: /(?:計測|測定|検出|測距)(?:器|機|装置|系)|計器|センサー|顕微鏡|温度計|流量計|秤|はかり|距離計|調整器|解析装置|測量機/u,
  improve: /上げ|向上|高め|落ち|改善|引き上げ|低下|下が|比べ|比較/u,
  policy: /議会|法制度|助成|条例|法案|施行|行政手続|補助金/u,
  evaluation: /効果|仮説|誤差|仮定|因果関係|真偽|妥当性|再現性|有効性|影響|安全性|性能|信ぴょう性|結論|推測|挙動|結果/u,
  prize: /応募|賞品|賞金|当選|抽選|公募|景品|懸賞金/u,
  achievement: /功績|功労|偉業|業績|功労者/u,
  bridge: /橋桁|橋げた|橋脚|橋台|床版|主桁|上部構造|下部構造|跨線橋|高架橋|鉄橋/u,
  structure: /変形|腐食|変位|摩耗|き裂|亀裂|劣化|膨張|交換|寸法|点検|塗替|撤去|据え付け|設置/u,
  obstruction: /支障(?:が|を)(?:出|生じ|来し)|通行止め|妨害|不都合|支障なく/u,
  performingArt: /短編|映画|映像|番組|音楽|作品|広告|舞台|歌曲|脚本|絵本|美術|アニメ|動画|ポスター/u,
  creativeWork: /執筆|編集|表現|シナリオ|台詞|脚本|演出|絵コンテ|作画|彩色/u,
  manufacturing: /試作品|金型|実機|治具|台車|筐体|基板|装置|機器|部品|車両|模型|製品/u,
  fabrication: /切削|組立|組み立て|旋盤|溶接|鋳造|製造|工作|加工|成形|板金/u,
  testRun: /実験|試験|テスト|試運転|試験運用|試験導入|試験開放|試験公開|手続|運用|手順|サービス|アルゴリズム/u,
  testingEvidence: /試験的|限定的|仮運用|一時的|短期間|評価用|評価試験|検証用|負荷試験|実験的|パイロット/u,
  government: /県|市|町|区|政権|政府|自治体|省|省庁|国会|行政|役所/u,
  food: /煮物|焼き魚|焼き肉|魚|肉|麺|米|食事|弁当|餃子|豆|おかず|寿司|刺身|サラダ|皿|ご飯|茶碗|食卓|食堂/u,
  eating: /食べ|つま|摘ま|はさ|挟|持ち上げ|取り分け|ほぐ|口に運/u,
  crossing: /渡[っらりるれ]|通行|横断|渡航/u,
  river: /川|運河|対岸|河川|渓谷|峡谷|谷底|高架|渓流|水路/u,
  edge: /紙|ページ|布|机|道路|歩道|通路|テーブル|チラシ|手帳|用紙|封筒/u,
  edgeAction: /寄[っらりるれ]|揃え|そろえ|折[っらりるれ]|立[ったちつ]|切[っらりるれ]|押さえ|並べ/u,
  visitors: /会議|式典|講演|授業|講義|食事会|懇親会|演説/u,
  ambassador: /外交|親善|交渉|外務|首脳|各国|大使館|国交|条約/u,
  dispatch: /派遣|送[っらりるれ]|迎え|出[しすせ]|訪問|招[いかきく]/u,
  participation: /教室|講座|研修|講習会|講演会|体験会|学習会|交流会|セミナー|案内会|説明会|ワークショップ|見学会|上映会|公募|募集|検診|相談会/u,
  offerEvent: /開[いかきく]|開講|開設|開催|企画|行[いっう]|実施|新設|設け|催[しす]/u,
  contrast: /対照群|比較群|実験群|統制群|治療群|無投薬|未処置|未介入|比較対象|比較研究|対比|較べ|比べ|比較|対照実験/u,
  symmetry: /左右|上下|前後|中心線|中心点|鏡像|点対称|線対称/u,
  expenses: /宿泊費|旅費|出張費|交通費|運賃|代金|飲食費|食事代|機材費|購入費|会場費|立替金|立替分|払い戻し分|不足分|費用|経費/u,
  reimbursement: /立て替え|立替|出張|領収書|仮払|実費|払い?戻し|差額|過不足|小口現金|経費申請|出先/u,
  taxAmount: /所得税|税額|消費税|住民税|源泉税|納付額|関税|給与税|予定納税|源泉徴収分/u,
  taxAdjustment: /還付|過不足|追加徴収|差額|前払[い金]?|過払い|年末調整|仮徴収|過納|確定申告|仮払|仮計算/u,
  settlement: /解散|廃業|閉店|債権|債務|借金|未払[い金]?|清算人|破産|残余財産|滞納|貸借|関係を終/u,
  assessment: /状況|様子|位置|時刻|現況|動き|推移|利用数|金額|経路|個数|件数|事実|詳細|現状|実態|値|数量|座標|距離|寸法/u,
  assessAction: /把握|分析|記録|計測|測定|数え|読み取|判定|判断|確認|算出|表示|理解|説明|報告|推定/u,
  measurementObject: /振幅|寸法|幅|深さ|高さ|長さ|厚さ|奥行き|距離|間隔|面積|周長|半径|直径|速度|角度|傾き|勾配|温度|気温|水深|濃度|電流|電圧|波形|変位|残量|水位|視力|血圧|脈拍|標高/u,
  measurementInstrument: /計器|定規|ものさし|物差し|計測器|センサー|温度計|レーザー|測量機|気圧計|顕微鏡|メジャー|ノギス|測定器|距離計|分光器|マイクロメーター/u,
  weighingObject: /重さ|重量|質量|容量|体積|分量|容積/u,
  weighingInstrument: /はかり|秤|秤量器|計量器|天秤|てんびん|計量カップ|容器|メスシリンダー|計量スプーン/u,
  timingObject: /時間|所要時間|運転時間|記録時間|経過時間|通過時刻|秒数|分数|タイム/u,
  timingInstrument: /時計|ストップウォッチ|タイマー|計時器|砂時計|クロノグラフ/u,
  improvementGoal: /改善|向上|回復|安定|導入|削減|実現|防止|短縮|促進|効率化|省力化|解決|便宜|軽減|普及|確保/u,
  deliberation: /委員会|審議会|協議会|評議会|議会|会議|専門部会|検討会|審査会|有識者|意見を求|諮問/u,
  outdoorLighting: /日没|日が沈|夜道|夕暮れ|夕闇|薄暗|暗[いくさ]|照明|明かり|灯り|段差が見え|防犯灯|電球|ランプ|光源/u,
  lightingWork: /新設|増設|設置|取り付け|取付|据え付け|交換|点灯|消灯|撤去/u,
  streetActivity: /演説|街宣|ビラ配|署名活動|募金|デモ|インタビュー/u,
  infrastructure: /水道管|排水管|送水管|配水管|ガス管|配管|電線|配電盤|電柱|瓦|舗装|歩道|外壁|屋根|側溝|橋脚|信号機/u,
  siteWork: /交換する|取り替える|取り外す|張り替える|塗り替える|撤去する|据え付ける|敷設する|補修する|修繕する|更新する|移設する|直す/u,
  workSchedule: /の日(?:程|時|付)?|の予定|の期間|の通知|日程|予定|期間|計画/u,
  fermentation: /発酵|麹菌|こうじ菌|醸造|味噌|味そ|甘酒|塩麹|米麹|米こうじ|酒粕|種麹/u,
  requestRecipient: /\p{Script=Han}{2,6}(?:店|工房|工務所|センター|工業所|事務所)|取引先|仕入れ先|販売店|業者|配送会社|委託先|代理店|担当者|担当部署|専門家|職人|弁護士|税理士|技術者|制作会社|印刷所|整備士|修理店|研究室/u,
  requestTask: /交換|取り替え|取替え|取替|設置|清掃|改修|工事|検査|輸送|配送|送付|再送|搬入|搬送|手配|運搬|調査|見積(?:もり|り)?|修理|修繕|補修|製作|作成|設計|点検|書類|修正|編集|追加作業|印刷|代行|翻訳|取り付け|申請|確認/u,
  startingEvent: /入社|創業|開業|発足|開設|上京|退院|開店|卒業|発表|着任|設立|導入/u,
  clinicalRole: /当直|当番|夜勤|救急外来|診察室|病棟|担当|内科|外科|小児科|医療機関|病院|診療所|クリニック/u,
  clinicalCare: /病院|医療|診療|受診|診察|検査結果|投薬|処方|症状|医薬品|紹介状|通院|救急|クリニック|主治医|患者/u,
  eventVenue: /映画館|劇場|ホール|会館|展示場|競技場|博物館|美術館|体育館|展覧会|発表会|講演会|ライブハウス|演奏会/u,
  openingTime: /時刻|時間(?!帯)|予定時刻|予定時間/u,
  seating: /上映|開演|入場|着席|受付|客席|開幕|扉|開館|開園/u,
  venueBooking: /貸館|貸し会場|予約枠|利用時間|使用時間|設営時間|撤収時間/u,
  digitalAsset: /写真|画像|動画|音源|連絡先|電話帳|データ|ファイル|アプリ|アカウント|設定|ブックマーク|履歴|保存先/u,
  digitalEnvironment: /端末|機種|パソコン|スマートフォン|スマホ|携帯電話|サーバー|タブレット|クラウド|ストレージ|記憶装置|システム|データベース/u,
  completion: /済ま|終え|完了|片付け|やり直|中断|再開|開始/u,
  collectible: /用紙|資料|書類|答案|チラシ|配布物|落とし物|落ち葉|空き缶|廃品|廃棄物|資源ごみ|容器|貸出品|試料|荷物/u,
  collectionCue: /散らば|飛び散|吹き飛|ばらま|転が|こぼれ|拾[いっわう]|集め|提出|使用済み|回収袋|リサイクル/u,
  itemCounting: /[枚本個点組冊]ずつ/u,
  congregation: /聖歌|聖職者|礼拝堂|祭壇|説教師|祈りの集会|宗教儀礼/u,
  conversion: /信仰|宗派|信者|入信|仏教|キリスト教|イスラム教|洗礼|帰依|読経|宗教/u,
  merchandise: /商品|製品|品物|機器|靴|部品|購入品|初期不良品|同等品|交換品/u,
  defect: /傷|壊れ|故障|破れ|欠け|割れ|破損|不具合|初期不良|不良品|欠陥|汚損|欠品|誤配送|型違い|サイズ違い|液漏れ/u,
  demand: /求め|要求|申し出|申し入れ|依頼|請求|申し込|申請|希望/u,
  records: /名簿|一覧|座席表|出席表|注文書|請求書|領収書|帳簿|台帳|記録|明細|控え|通知書|証明書|証票|伝票|数量|品番|番号|集計表|測定値/u,
  verificationPurpose: /取り違え|取り違い|突き合わ|照らし合|記載漏れ|記入漏れ|不一致|食い違|矛盾|誤記|再確認|転記ミス/u,
  titleAward: /名誉|表彰|博士号|勲章|授与|受章|段位|二つ名/u,
  moderatedEvent: /(?:同窓|発表|記念|祝賀|歓迎|送別|研究|説明|懇談|演奏)会|大会|式典|会議|懇親会|総会|講演会|結婚式|分科会|対談|討論会|座談会|番組|発表会|シンポジウム|セミナー|交流会|授賞式|文化祭|イベント/u,
  takeRole: /務め|つとめ|担当|引き受け|受け持|任[させ]|担[いう]|依頼|お願い|頼[まみむめ]/u,
  municipalAssembly: /市議会|市議|議員|議長|議会選|市政|条例審議/u,
  dentalCare: /歯科|虫歯|むし歯|歯周|口腔|歯列|歯の治療|歯の検診/u,
  proofingEvidence: /誤字|脱字|誤植|誤記|赤字|表記揺れ|表記ゆれ|校了|ゲラ|版下|初校|再校|文字化け/u,
  doWork: /済ま|行[いっう]|依頼|進[まみむめ]|終え|始め|お願い|見直|続け|任せ|頼[まみむめ]/u,
  fireEmergency: /(?:炎|火|火の粉)を消|消し止め|消し損|火元|避難訓練|火災|出火|初期消火|消防|火事|発火|延焼|黒煙|防災|燃え|火の手/u,
  extinguisherWork: /持ち出|持って|運[びぶん]|構え|探[すし]|準備|手渡|使[いわうえ]|用い|噴射|放射|取り出|手に取|設置|配備|備え|交換|作動|点検|取り付け|置[いかきくけ]/u,
  extinguisherFixture: /(?:の)?(?:置き場|設置場所|設置位置|点検表|点検票|格納箱|保管箱|格納庫|使用手順)/u,
  indoorLocation: /廊下|階段|校舎|館内|建物|倉庫|玄関|厨房|施設|機械室|体育館|工場|売り場|ロビー|教室|通路|入口|出入口/u,
  digestiveCare: /内視鏡|胃腸|消化管|胃液|食道|大腸|小腸|消化液|臓器|診療|健診|胃カメラ|腸内/u,
  wording: /言い回し|語順|語尾|冗長|分かりやす|わかりやす|読みやす|読み返|書き直|言葉を選|不自然な表現|同じ表現|文章を練/u,
  companionAnimal: /犬|愛犬|飼い犬|ペット|子犬|飼い主/u,
  parkFeatures: /すべり台|滑り台|ブランコ|遊具|砂場|芝生|広場|ベンチ|花壇|噴水|池|樹木|植え込み/u,
  parkRecreation: /散歩|ピクニック|遊[ばびぶん]|花見|犬を連れ|ジョギング|ランニング|ボール遊び/u,
  parkVisit: /遊[ばびぶん]|散歩|移設|設置|集ま|立ち寄|向か|足を運|出かけ|走[っらりるれ]|行[いっう]/u,
  speechEvent: /講演者|登壇|聴講|講師|講義|受講|演題|講演内容|質疑応答|聴衆/u,
  administrativeUnits: /部署|部門|支店|営業所|事業所|支所|窓口|担当課|担当室|拠点/u,
  assignment: /説明会|講習|審査|訓練|採用|支給|給付|補助|申込み|提出|配布|研修|実施|調査|通知|集計|要回答|受講|選定|申請|依頼|連絡|権限|案内|アンケート|範囲|割り当て/u,
  commissionedWork: /(?:作業|工事|対応)を(?:[^、，をにへ]{1,16}[にへ])?(?:依頼|発注|頼[まみむめ]|委託)/u,
  travelMode: /徒歩|自転車|乗換|乗り換え|登山|下山|歩行|歩き|順路|縦走|周遊|車で|バス区間|乗船|寄り道/u,
  travelSchedule: /地図|道順|経由地|里程|道のり|コース|行き先|到着地|所要時間|距離|区間|所要|日程|経路|到着|休憩|キロ|片道|往復|坂道|歩[いかきくけ]|長[いかくけ]|短[いかくけ]/u,
  itineraryAction: /確認|見直|記録|組[みむ]|変更|短縮|延長|決め|確かめ|たど|計画|調整/u,
  weighableItem: /荷物|荷箱|梱包|手荷物|貨物|車体|積載物|装置|部品|機器|器材|試料|ケーブル|車両|機体|荷台|本体|袋|商品|作品|製品/u,
  measureWeight: /計測|測定|量[っらりるれ]|計量|測[っらりるれ]|比較|確認|記録/u,
  weightUnits: /[0-9０-９]+(?:kg|ｋｇ|㎏|g)|キログラム|キロ|グラム|トン/u,
  usageBilling: /課金|料金|契約|定額|従量制|プラン|ガス代|電気代|使用量|通信量/u,
  railwayPremises: /駅|停留所|ターミナル|駅舎|車両基地/u,
  stationOperations: /忘れ物|落とし物|落とし主|落ちて|拾[いうっわえ]|遺失物|届け物|改札|ホーム|乗換|乗り換え|駅員|案内|通路|放送|売店|発券|切符|巡回|清掃|工事|歩[いかきく]|移動|待ち合|券売機/u,
};

export type HomophoneCategory = keyof typeof HOMOPHONE_CATEGORIES;
export type HomophoneRole = 'near' | 'left' | 'right' | 'object' | 'subject' | 'goal' | 'comparison' | 'medium' | 'modifier' |
  'prefix' | 'suffix' | 'lastObject' | 'afterCase' | 'afterCaseObject' | 'afterCasePredicate' | 'afterCaseGoal' |
  'afterCaseGoalPredicate' | 'afterState';
export type HomophoneCue = readonly [HomophoneRole, HomophoneCategory];
export type HomophoneForm = 'action' | 'nominal' | 'object' | 'subject' | 'goal' | 'meansOrPlace' |
  'compound' | 'state' | 'proposition' | 'measure' | 'adverb' | 'inflected';

interface SenseFrame {
  form: HomophoneForm;
  needs: readonly HomophoneCue[];
}

export interface HomophoneSense {
  word: string;
  meaning: string;
  reading?: string;
  frames?: readonly SenseFrame[];
  counterevidence?: readonly HomophoneCue[];
  uncertain?: boolean;
}

export interface HomophoneGroup {
  reading: string;
  senses: readonly HomophoneSense[];
  inflection?: 'godanRa';
}

function sense(
  word: string,
  meaning: string,
  form: HomophoneForm,
  needs: readonly HomophoneCue[],
  options: Pick<HomophoneSense, 'counterevidence' | 'uncertain'> = {}
): HomophoneSense {
  return { word, meaning, frames: [{ form, needs }], ...options };
}

export const HOMOPHONE_SEMANTIC_GROUPS: readonly HomophoneGroup[] = [
  { reading: 'シンコウ', senses: [
    sense('信仰', '神仏などを信じ、敬う意味', 'nominal', [['goal', 'deity'], ['near', 'worship']]),
    { word: '進行', meaning: '物事や移動が先へ進む意味', counterevidence: [['near', 'travel']] },
    { word: '振興', meaning: '産業や文化を盛んにする意味' },
    { word: '親交', meaning: '親しく交わる意味' },
  ] },
  { reading: 'コウセイ', senses: [
    {
      word: '校正', meaning: '印刷前などに文章の誤りを点検し、正す意味',
      frames: [
        { form: 'action', needs: [['object', 'text'], ['near', 'editorial']] },
        { form: 'action', needs: [['object', 'measurementEquipment'], ['near', 'measure']] },
        { form: 'object', needs: [['left', 'editorial'], ['near', 'proofingEvidence'], ['afterCase', 'doWork']] },
      ],
    },
    { word: '公正', meaning: '公平で偏りがない意味', counterevidence: [['near', 'fairness']] },
    { word: '構成', meaning: '要素を組み立てる意味', counterevidence: [['object', 'composableText']] },
    { word: '更生', meaning: '立ち直る意味' },
  ] },
  { reading: 'コウテイ', senses: [
    {
      word: '工程', meaning: '作業を進める手順や段階の意味',
      frames: [
        { form: 'object', needs: [['left', 'work'], ['right', 'schedule']] },
        { form: 'object', needs: [['left', 'work'], ['afterCase', 'procedureOverview']] },
      ],
    },
    sense('校庭', '学校の屋外の敷地の意味', 'goal', [['left', 'schoolPeople'], ['afterCase', 'yardAction']]),
    { word: '公定', meaning: '公に定める意味', counterevidence: [['suffix', 'regulation']] },
    {
      word: '行程', meaning: '移動の距離や道のりの意味', uncertain: true,
      counterevidence: [['prefix', 'work']],
      frames: [
        { form: 'object', needs: [['left', 'travelMode'], ['afterCase', 'itineraryAction']] },
        { form: 'nominal', needs: [['left', 'travelMode'], ['right', 'travelSchedule']] },
        { form: 'object', needs: [['left', 'travelCourse'], ['afterCase', 'procedureOverview']] },
      ],
    },
    { word: '肯定', meaning: 'そのとおりだと認める意味' },
    { word: '皇帝', meaning: '帝国の君主' },
  ] },
  { reading: 'タイセキ', senses: [
    {
      word: '堆積', meaning: '砂や泥などが積もる意味', counterevidence: [['near', 'volume']],
      frames: [
        { form: 'action', needs: [['subject', 'sediment'], ['near', 'waterway']] },
        { form: 'action', needs: [['subject', 'sediment']] },
      ],
    },
    sense('退席', '出席者がその場を離れる意味', 'action', [['subject', 'audience'], ['left', 'visitors']]),
    { word: '体積', meaning: '物体が占める空間の大きさ', counterevidence: [['near', 'volume']] },
  ] },
  { reading: 'ハイスイ', senses: [
    sense('排水', 'たまった水などを外へ流す意味', 'compound', [['suffix', 'drainage'], ['near', 'rainwater']], {
      counterevidence: [['near', 'effluent']], uncertain: true,
    }),
    { word: '廃水', meaning: '利用後に捨てる水', counterevidence: [['near', 'effluent']] },
  ] },
  { reading: 'キドウ', senses: [
    {
      word: '軌道', meaning: '線路や移動経路を指す意味',
      frames: [
        { form: 'measure', needs: [['near', 'rail'], ['right', 'geometry']] },
        { form: 'measure', needs: [['near', 'orbit'], ['right', 'geometry']] },
        { form: 'compound', needs: [['left', 'rail'], ['suffix', 'pathLocation'], ['right', 'railMotion']] },
      ],
    },
    { word: '機動', meaning: '状況に応じて素早く動く意味', counterevidence: [['near', 'maneuver']] },
    { word: '起動', meaning: '機械やソフトウェアを動作させる意味' },
  ] },
  { reading: 'キュウソク', senses: [
    sense('休息', '休んで心身を休める意味', 'object', [['left', 'restContext'], ['afterCase', 'take']]),
    { word: '急速', meaning: '進み方がきわめて速いこと', counterevidence: [['suffix', 'speed']] },
  ] },
  { reading: 'コウド', senses: [
    sense('硬度', '水に含まれる無機塩類などに関わる指標を指す意味', 'subject', [
      ['subject', 'drinkingWater'], ['right', 'level'], ['near', 'waterQuality'],
    ]),
    { word: '高度', meaning: '高低や程度の高さを指す意味', counterevidence: [['near', 'altitude']] },
  ] },
  { reading: 'シュウチ', senses: [
    sense('周知', '情報や変更を関係者に知らせる意味', 'action', [['object', 'notice'], ['goal', 'audience']]),
    { word: '羞恥', meaning: '恥ずかしく思う気持ち', counterevidence: [['near', 'shame']] },
    { word: '衆知', meaning: '多くの人の知恵' },
  ] },
  { reading: 'ハイコウ', senses: [
    sense('廃校', '学校を廃止する意味', 'state', [['afterState', 'school']], { counterevidence: [['near', 'mine']] }),
    { word: '廃坑', meaning: '鉱山の坑道を使わなくする意味', counterevidence: [['near', 'mine']] },
    { word: '廃港', meaning: '港を廃止する意味' },
  ] },
  { reading: 'トウキュウ', senses: [
    sense('投球', '投手が球を投げる意味', 'goal', [['left', 'baseball'], ['afterCase', 'enterAction']], {
      counterevidence: [['near', 'rank']], uncertain: true,
    }),
    { word: '等級', meaning: '性質などによる区分や段階', counterevidence: [['near', 'rank']] },
  ] },
  { reading: 'カセツ', senses: [
    sense('仮説', '確かめるために仮に立てた説明を指す意味', 'proposition', [['right', 'testClaim']], {
      counterevidence: [['near', 'construction']],
    }),
    { word: '仮設', meaning: '仮に施設や設備を設ける意味', counterevidence: [['near', 'construction']] },
  ] },
  { reading: 'チョウイ', senses: [
    sense('潮位', '潮の満ち引きによる海面の高さを指す意味', 'measure', [['near', 'tide'], ['right', 'measure']], {
      counterevidence: [['near', 'condolences']],
    }),
    { word: '弔意', meaning: '人の死を悼む気持ち', counterevidence: [['near', 'condolences']] },
  ] },
  { reading: 'ジュウソウ', senses: [
    sense('縦走', '峰や尾根を伝って歩く意味', 'action', [['object', 'ridge']], { counterevidence: [['near', 'ensemble']] }),
    { word: '重奏', meaning: '複数の奏者が別のパートを同時に演奏する意味', counterevidence: [['near', 'ensemble']] },
    { word: '重曹', meaning: '炭酸水素ナトリウムの通称' },
  ] },
  { reading: 'バイヨウ', senses: [
    sense('培養', '細胞や微生物を育てる意味', 'action', [['object', 'organism'], ['medium', 'culture']], {
      counterevidence: [['near', 'quantity']],
    }),
    // 「倍量」は近音の取り違え。読みが一致する未知表記への一般化には用いない。
    { word: '倍量', reading: 'バイリョウ', meaning: 'もともとの量の倍を指す意味', counterevidence: [['near', 'quantity']] },
  ] },
  { reading: 'カイシュウ', senses: [
    {
      word: '回収', meaning: '物を取り戻す、または引き揚げる意味', counterevidence: [['near', 'repair']],
      frames: [
        { form: 'action', needs: [['object', 'equipment'], ['goal', 'recoveredPlace'], ['left', 'retrieval']] },
        { form: 'action', needs: [['object', 'collectible'], ['left', 'collectionCue']] },
        { form: 'action', needs: [['left', 'collectible'], ['left', 'collectionCue'], ['prefix', 'itemCounting']] },
      ],
    },
    { word: '改修', meaning: '壊れた箇所などを修理し改める意味', counterevidence: [['near', 'repair']] },
    { word: '改宗', meaning: '信仰している宗教を変える意味', counterevidence: [['near', 'conversion']] },
    { word: '会衆', meaning: '礼拝や集会などに集まった人々を表す意味', counterevidence: [['near', 'congregation']] },
  ] },
  { reading: 'シセツ', senses: [
    {
      word: '施設', meaning: '活動のために設けた建物や設備の意味',
      frames: [
        { form: 'object', needs: [['prefix', 'institutionPrefix'], ['afterCase', 'facilityAction']] },
        { form: 'subject', needs: [['left', 'facilityAmenity'], ['afterCase', 'facilityAction']] },
        { form: 'meansOrPlace', needs: [['prefix', 'institutionPrefix'], ['left', 'facilityAction']] },
        { form: 'meansOrPlace', needs: [['prefix', 'institutionPrefix'], ['right', 'facilityUse']] },
      ],
    },
    sense('使節', '外交などのために派遣する人を指す意味', 'object', [['left', 'ambassador'], ['afterCase', 'dispatch']]),
    { word: '私設', meaning: '私人や民間の団体が設ける意味', counterevidence: [['near', 'private']] },
  ] },
  { reading: 'セイド', senses: [
    sense('精度', '計測や処理の精密さを指す意味', 'object', [['modifier', 'measurementEquipment'], ['afterCase', 'improve']]),
    { word: '制度', meaning: '社会の仕組みや決まりを指す意味', counterevidence: [['near', 'policy']] },
  ] },
  { reading: 'ケンショウ', senses: [
    sense('検証', '効果や事実の有無を確かめる意味', 'action', [['object', 'evaluation']], { counterevidence: [['near', 'prize']] }),
    sense('顕彰', '功績や業績を広く知らせてたたえる意味', 'action', [['object', 'achievement']], { uncertain: true }),
    { word: '懸賞', meaning: '当選者などに賞を与える意味', counterevidence: [['near', 'prize']] },
  ] },
  { reading: 'シショウ', senses: [
    sense('支承', '橋桁などを受けて支える部材の意味', 'measure', [['left', 'bridge'], ['afterCase', 'structure']]),
    { word: '支障', meaning: '物事の進行を妨げる事情', counterevidence: [['near', 'obstruction']] },
    { word: '師匠', meaning: '技芸などを教える人' },
  ] },
  { reading: 'シコウ', senses: [
    sense('施行', '法令を実施する意味', 'action', [['object', 'regulation'], ['near', 'government']]),
    sense('施工', '建設工事を行う意味', 'action', [['object', 'work'], ['near', 'fabrication']]),
    sense('試行', '試しに実施する意味', 'action', [['object', 'testRun'], ['near', 'testingEvidence']]),
    { word: '思考', meaning: '考える意味' },
    { word: '嗜好', meaning: '好みを指す意味' },
    { word: '志向', meaning: 'ある方向を目指す意味' },
  ] },
  { reading: 'セイサク', senses: [
    sense('制作', '創作物を作る意味', 'action', [['object', 'performingArt'], ['near', 'creativeWork']], { uncertain: true }),
    sense('製作', '部品や装置などを作る意味', 'action', [['object', 'manufacturing'], ['near', 'fabrication']], { uncertain: true }),
    { word: '政策', meaning: '政治や行政などの方針' },
  ] },
  { reading: 'ハシ', senses: [
    sense('箸', '食べ物をつまむ道具を指す意味', 'meansOrPlace', [['left', 'food'], ['afterCase', 'eating']]),
    sense('橋', '川や谷を横切るための構造物を指す意味', 'object', [['near', 'river'], ['afterCase', 'crossing']]),
    sense('端', '物や場所の縁を指す意味', 'goal', [['modifier', 'edge'], ['afterCase', 'edgeAction']]),
  ] },
  { reading: 'タイショウ', senses: [
    {
      word: '対象', meaning: '講習や案内などが及ぶ相手や範囲を表す意味', uncertain: true,
      counterevidence: [['near', 'contrast']],
      frames: [
        { form: 'adverb', needs: [['lastObject', 'audience'], ['afterCaseObject', 'participation'], ['afterCasePredicate', 'offerEvent']] },
        { form: 'state', needs: [['lastObject', 'audience'], ['afterState', 'participation']] },
        { form: 'compound', needs: [['suffix', 'administrativeUnits'], ['near', 'assignment']] },
        { form: 'state', needs: [['afterState', 'administrativeUnits'], ['near', 'assignment']] },
      ],
    },
    { word: '対照', meaning: '二つのものを比べ合わせる意味', counterevidence: [['near', 'contrast']] },
    { word: '対称', meaning: '線や点を基準に形や位置が対応する意味', counterevidence: [['near', 'symmetry']] },
  ] },
  { reading: 'セイサン', senses: [
    {
      word: '精算', meaning: '立替分や仮払分を計算して過不足を調整する意味', uncertain: true,
      counterevidence: [['near', 'settlement']],
      frames: [
        { form: 'action', needs: [['object', 'expenses'], ['near', 'reimbursement']] },
        { form: 'action', needs: [['object', 'taxAmount'], ['near', 'taxAdjustment']] },
        { form: 'nominal', needs: [['modifier', 'expenses'], ['near', 'reimbursement']] },
        { form: 'nominal', needs: [['modifier', 'taxAmount'], ['near', 'taxAdjustment']] },
        { form: 'nominal', needs: [['prefix', 'expenses'], ['near', 'reimbursement']] },
      ],
    },
    { word: '清算', meaning: '資産や債務を整理して関係を終える意味', counterevidence: [['near', 'settlement']] },
    { word: '生産', meaning: '物を作り出す意味' },
  ] },
  { reading: 'セイカク', senses: [
    sense('正確', '事実や数値を誤りなく把握する意味', 'adverb', [['object', 'assessment'], ['afterCase', 'assessAction']]),
    { word: '性格', meaning: '性質や人柄を指す意味' },
    { word: '正格', meaning: '標準的な形式や等級を指す意味' },
  ] },
  { reading: 'ハカル', inflection: 'godanRa', senses: [
    {
      word: '測る', meaning: '距離や温度などを測定する意味', uncertain: true,
      frames: [
        { form: 'inflected', needs: [['object', 'measurementObject'], ['medium', 'measurementInstrument']] },
        { form: 'inflected', needs: [['lastObject', 'measurementObject']] },
      ],
    },
    sense('量る', '重さや分量を計量する意味', 'inflected', [['object', 'weighingObject'], ['medium', 'weighingInstrument']]),
    sense('計る', 'かかった時間を計時する意味', 'inflected', [['object', 'timingObject'], ['medium', 'timingInstrument']], { uncertain: true }),
    { word: '図る', meaning: '工夫して目的を実現する意味', counterevidence: [['object', 'improvementGoal']] },
    { word: '諮る', meaning: '人の意見を求める意味', counterevidence: [['near', 'deliberation']] },
    { word: '謀る', meaning: 'たくらむ意味' },
  ] },
  { reading: 'ガイトウ', senses: [
    {
      word: '街灯', meaning: '路上を照らすために設置する照明の意味',
      frames: [
        { form: 'subject', needs: [['near', 'outdoorLighting'], ['afterCase', 'lightingWork']] },
        { form: 'object', needs: [['near', 'outdoorLighting'], ['afterCase', 'lightingWork']] },
      ],
    },
    { word: '街頭', meaning: '通りや広場などの街なかを表す意味', counterevidence: [['near', 'streetActivity']] },
  ] },
  { reading: 'コウジ', senses: [
    sense('工事', '設備や建物などを直したり設けたりする作業の意味', 'nominal', [
      ['left', 'infrastructure'], ['prefix', 'siteWork'], ['suffix', 'workSchedule'],
    ], { counterevidence: [['near', 'fermentation']] }),
    { word: '麹', meaning: '穀物に麹菌を繁殖させた発酵材料の意味', counterevidence: [['near', 'fermentation']] },
  ] },
  { reading: 'イライ', senses: [
    sense('依頼', '人や団体に仕事などを頼む意味', 'action', [['object', 'requestTask'], ['goal', 'requestRecipient']]),
    { word: '以来', meaning: 'ある出来事を起点として今までを表す意味', counterevidence: [['prefix', 'startingEvent']] },
  ] },
  { reading: 'イシ', senses: [
    {
      word: '医師', meaning: '診療や処方を行う職業の人を表す意味', uncertain: true,
      frames: [
        { form: 'goal', needs: [['modifier', 'clinicalRole'], ['near', 'clinicalCare']] },
        { form: 'subject', needs: [['modifier', 'clinicalRole'], ['right', 'clinicalCare']] },
      ],
    },
    { word: '石', meaning: '岩のかけらや石材などを指す意味' },
    { word: '意思', meaning: '考えや意向を表す意味' },
    { word: '意志', meaning: '何かをしようとする気持ちを表す意味' },
  ] },
  { reading: 'カイジョウ', senses: [
    sense('開場', '観客が入れるよう会場を開ける意味', 'compound', [
      ['modifier', 'eventVenue'], ['suffix', 'openingTime'], ['near', 'seating'],
    ], { counterevidence: [['near', 'venueBooking']], uncertain: true }),
    { word: '会場', meaning: '催し物などを行う場所を指す意味' },
    { word: '海上', meaning: '海の表面やその上を指す意味' },
  ] },
  { reading: 'イコウ', senses: [
    {
      word: '移行', meaning: 'データや設定などを新しい機器や環境へ移す意味',
      frames: [
        { form: 'object', needs: [['modifier', 'digitalAsset'], ['left', 'digitalEnvironment'], ['afterCase', 'completion']] },
        { form: 'action', needs: [['object', 'digitalAsset'], ['goal', 'digitalEnvironment']] },
      ],
    },
    { word: '以降', meaning: 'ある時点から後を表す意味' },
    { word: '意向', meaning: 'どうするつもりかを表す意味' },
    { word: '遺構', meaning: '昔の土木工事や建物などの跡の意味' },
  ] },
  { reading: 'コウカン', senses: [
    {
      word: '交換', meaning: '不良品などを別の品に取り替える意味', uncertain: true,
      frames: [
        { form: 'object', needs: [['modifier', 'merchandise'], ['left', 'defect'], ['afterCase', 'demand']] },
        { form: 'object', needs: [['modifier', 'merchandise'], ['left', 'defect'], ['afterCaseGoal', 'requestRecipient'], ['afterCaseGoalPredicate', 'demand']] },
        { form: 'compound', needs: [['suffix', 'commissionedWork'], ['near', 'requestRecipient']] },
      ],
    },
    { word: '好感', meaning: '良い印象を抱く気持ちを表す意味' },
    { word: '交歓', meaning: '互いに親しみを深めて楽しむ意味' },
  ] },
  { reading: 'ショウゴウ', senses: [
    {
      word: '照合', meaning: '二つの記録などを照らし合わせて確かめる意味',
      frames: [
        { form: 'action', needs: [['object', 'records'], ['comparison', 'records']] },
        { form: 'action', needs: [['object', 'records'], ['left', 'verificationPurpose']] },
      ],
    },
    { word: '称号', meaning: '地位や資格などを示す呼び名を指す意味', counterevidence: [['near', 'titleAward']] },
    { word: '商号', meaning: '会社などが商取引に用いる名称の意味' },
  ] },
  { reading: 'シカイ', senses: [
    sense('司会', '会や番組を進行する役割の意味', 'object', [['near', 'moderatedEvent'], ['afterCase', 'takeRole']], { uncertain: true }),
    { word: '視界', meaning: '視線を向けた方向に見える範囲の意味' },
    { word: '市会', meaning: '市の議会を表す意味', counterevidence: [['near', 'municipalAssembly']] },
    { word: '歯科医', meaning: '歯や口腔を診療する専門職の意味', counterevidence: [['near', 'dentalCare']] },
  ] },
  { reading: 'ショウカキ', senses: [
    {
      word: '消火器', meaning: '火を消すための器具を指す意味',
      frames: [
        { form: 'object', needs: [['near', 'fireEmergency'], ['afterCase', 'extinguisherWork']] },
        { form: 'object', needs: [['goal', 'indoorLocation'], ['afterCase', 'extinguisherWork']] },
        { form: 'compound', needs: [['suffix', 'extinguisherFixture'], ['near', 'fireEmergency']] },
        { form: 'nominal', needs: [['suffix', 'extinguisherFixture'], ['near', 'fireEmergency']] },
      ],
    },
    { word: '消化器', meaning: '食物の消化・吸収にかかわる器官の意味', counterevidence: [['near', 'digestiveCare']] },
  ] },
  { reading: 'スイコウ', senses: [
    {
      word: '推敲', meaning: '文章がよりよく伝わるよう表現を練り直す意味',
      frames: [
        { form: 'action', needs: [['object', 'composableText'], ['near', 'wording']] },
        { form: 'action', needs: [['left', 'composableText'], ['lastObject', 'wording']] },
        { form: 'object', needs: [['modifier', 'composableText'], ['near', 'wording'], ['afterCase', 'doWork']] },
      ],
    },
    { word: '遂行', meaning: '任務・計画などをやり遂げる意味' },
    { word: '水耕', meaning: '土を使わず、水や養液で作物を育てる意味' },
  ] },
  { reading: 'コウエン', senses: [
    {
      word: '公園', meaning: '休憩や遊びに利用できる公共の場所を指す意味',
      frames: [
        { form: 'goal', needs: [['left', 'parkFeatures'], ['afterCase', 'parkVisit']] },
        { form: 'goal', needs: [['left', 'parkRecreation'], ['afterCase', 'parkVisit']] },
        { form: 'meansOrPlace', needs: [['right', 'parkFeatures'], ['right', 'parkRecreation']] },
        { form: 'meansOrPlace', needs: [['right', 'companionAnimal'], ['right', 'parkRecreation']] },
      ],
    },
    { word: '講演', meaning: '聴衆の前で話をする意味', counterevidence: [['near', 'speechEvent']] },
    { word: '公演', meaning: '芝居や音楽などの作品を観客の前で演じる意味', counterevidence: [['near', 'performingArt']] },
    { word: '後援', meaning: '活動を後ろから支援する意味' },
  ] },
  { reading: 'ジュウリョウ', senses: [
    {
      word: '重量', meaning: '物の重さを表す意味',
      frames: [
        { form: 'object', needs: [['modifier', 'weighableItem'], ['afterCase', 'measureWeight']] },
        { form: 'nominal', needs: [['modifier', 'weighableItem'], ['right', 'weightUnits']] },
      ],
    },
    { word: '従量', meaning: '使用した量に応じる意味', counterevidence: [['near', 'usageBilling']] },
  ] },
  { reading: 'コウナイ', senses: [
    {
      word: '構内', meaning: '駅や施設などの敷地の内側を表す意味',
      frames: [
        { form: 'nominal', needs: [['modifier', 'railwayPremises'], ['near', 'stationOperations']] },
        { form: 'compound', needs: [['modifier', 'railwayPremises'], ['suffix', 'stationOperations']] },
      ],
    },
    { word: '校内', meaning: '学校の建物や敷地の内側を表す意味' },
    { word: '口内', meaning: '口の内側を指す意味' },
    { word: '坑内', meaning: '坑道や鉱山の内部を表す意味' },
  ] },
];
