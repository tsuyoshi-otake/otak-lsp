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
  statutoryWork: /規定により|規定に基づ|[法令条項]第[一二三四五六七八九十百千0-9０-９]+|準用する/u,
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
  household: /一家|世帯|家族|暮らし|家計|育児|子育て|家事|家電|電気製品|主婦|共働き/u,
  householdWaste: /^(?:から|で)(?:出[たる]|排出され[たる]|生じ[たる]|発生(?:した|する))[^、，]{0,8}(?:ごみ|ゴミ|生ごみ|野菜くず|廃油|廃棄物|排水)/u,
  homeCompound: /菜園|教師|訪問|料理|用品|教育|環境|学習|ごみ|ゴミ|裁判所|科(?:室|の授業)/u,
  process: /形成|発達|進化|成長|製造|生産|調理|解体|処理|分解|焼却|発酵|熟成|加工|変化|制作|審議|選考|準備|検討|交渉|合意形成|意思決定|成立|解決|復旧|普及|発生/u,
  processBoundary: /から|で/u,
  development: /追[いうっ]|記録|観察|追跡|分析|たど|辿|図示|説明|示[すし]|調べ|検証/u,
  educationalStage: /博士|修士|大学院|学士|専門|高等|教職|通信制|全日制|定時制|養成|初等教育|中等教育/u,
  academicAction: /修了|履修|卒業|在籍|進学|入学|進[みむん]|学[ばびぶん]|終え/u,
  interest: /寄せ|持[たちつっ]|示[さしす]|引[いかきく]|集め|抱[いかきく]|高め|喚起|深め|惹[いかきく]|向け/u,
  curryFavor: /買[いうっわ]|得[たてる]/u,
  impression: /述べ|語[っらりる]|聞[いかきく]|書[いかきく]|伝え|寄せ|送[っらりる]|尋ね|求め|話[さしす]|教え|共有|交換|発表/u,
  impressionTopic: /読書|読後|鑑賞|観劇|試食|体験|見学|上映会|作品|映画|小説|授業|研修|講座|イベント|旅行|試合|公演|参加者|利用者|観客|視聴者|読者/u,
  longRace: /マラソン|駅伝|ハーフ|長距離走|競走|レース|全区間|全コース|トライアスロン|完走者/u,
  cheers: /上げ|あげ|送[っらりる]|浴び|呼[ばびぶん]|聞[いかきく]|受け/u,
  cheeringCrowd: /客席|観客|観衆|会場|スタンド|応援団|ファン|沿道|歓喜|ゴール|決勝|逆転|優勝/u,
  cheeringSound: /響[いかきく]|沸[いかきく]|湧[いかきく]|上が|あが|起[きこ]|聞こえ|鳴り響|飛[ばびぶん]/u,
  celebration: /祝[いうっわ]|記念|待[たちつっ]|楽しみ/u,
  disease: /ウイルス|細菌|病原体|感染症|インフルエンザ|風邪|結核|麻疹|肺炎|コロナ|病気/u,
  contagion: /経路|拡大|予防|防止|対策|リスク|者数|症|力|源|率/u,
  sportsMatch: /試合|決勝戦|準決勝|開幕戦|決勝|野球|サッカー|ラグビー|バスケットボール|バレー|大相撲|競技|レース|大会/u,
  payment: /代金|料金|利用料|購入費|取引代金|代価|代金引換|買い物|会計|支払[い額]?|残金|残額/u,
  paymentMethod: /カード|現金|振込|電子マネー|コード|スマホ|キャッシュレス|クレジット|口座|決済端末|モバイル|オンライン/u,
  approval: /稟議書|りん議書|起案書|決裁書|申請書|議案|予算案|人事案|企画案|企画書|稟議|承認案/u,
  // 「決済を受ける」「決済を待つ」「決済を取り消す」は代金支払いでも使う。
  authorize: /仰[いがぎぐ]|得[たてる]|下[さしす]|経[たてる]/u,
  manager: /上司|上長|責任者|社長|所長|部長|課長|取締役|本部長|理事長|局長|首長|長官|役員/u,
  effect: /発揮|もたら[さしす]|実感|高め|生[じみむん]|検証|期待|発生|実証|測定|得[たてる]/u,
  effectSource: /対策|治療|薬|投薬|運動|訓練|施策|広告|宣伝|投資|節約|学習|予防|導入|改善|実験|節電/u,
  coinMachine: /券売機|自動販売機|自販機|精算機|貯金箱|両替機|さい銭箱|賽銭箱|投入口|財布|小銭入れ|金額|円玉|お釣り/u,
  cashHandling: /投入|入れ|落と|数え|両替|取り出|投げ入れ|集め|拾[いうっわ]/u,
  singing: /歌[いうっわ]|斉唱|合唱|演奏|口ずさ|奏で/u,
  informationChannel: /ウェブサイト|公式サイト|ホームページ|インターネット|ネット上|オンライン|動画サイト|ＳＮＳ|SNS|特設サイト|特設ページ|美術館|博物館|劇場|映画館/u,
  mediaContent: /映像|映画|作品|記事|動画|写真|資料|報告書|計画|データ|画像|調査結果|議事録|情報|ソースコード|統計|論文|記録|予告編/u,
  atSea: /船舶|航路|航海士|船長|乗組員|船員|船旅|海域|海上|太平洋|大西洋|船出|出航|入港|寄港/u,
  journey: /続け|終え|再開|開始|断念|経[たてる]|行[いうっわ]|振り返/u,
  clothes: /衣服|衣類|衣装|洋服|普段着|下着|シャツ|靴下|くつ下|タオル|シーツ|洗濯物|制服|カーテン|毛布|寝具|作業着/u,
  laundry: /汚れ|泥|汗|濡れ|ぬれ|洗剤|柔軟剤|漂白剤|洗濯機|洗濯物|干[しす]|すす[いぐ]/u,
  options: /方法|選択肢|経路|講座|科目|項目|言語|コース|プラン|手段|ファイル|方式|メニュー|進路|候補|回答|選手|機能|サイズ|形式|日付|範囲|色|ボタン/u,
  askForReply: /質問|問い合わせ|問合せ|照会|アンケート|調査票|要望|苦情|確認事項|依頼|質問状|質問票|質疑/u,
  exam: /試験|入試|テスト|問題集|練習問題|問題用紙|答案|模試|受験|採点|配点|数学|算数|正解/u,
  examSheet: /欄|用紙|例|時間|者|速報|番号/u,
  frozenFood: /冷凍食品|冷凍(?:の|した)?(?:肉|魚|野菜|米飯|ご飯|パン|ごはん|生地|餃子|うどん)|凍った(?:肉|魚|パン|食材)|凍結試料|氷漬けの食材/u,
  civilRights: /人権|権利|言論の自由|表現の自由|信教の自由|自由権|生存権|選挙権|基本的人権|平等|機会均等|最低限度の生活/u,
  quality: /品質|性能|動作|動作環境|精度|正確性|耐久性|信頼性|真正性|身元|返金|本物であること/u,
  collect: /情報|資料|データ|標本|切手|証拠|意見|事例|ごみ|ゴミ|資源物|廃棄物|サンプル|統計|アンケート|空き缶/u,
  confusion: /混乱|事態|紛争|騒ぎ|騒動|混乱状態|トラブル|収拾不能|混迷/u,
  retrieveControl: /つか|つい|つけ|付[いかけ]/u,
  ventilate: /室内|車内|空気|部屋|教室|会議室|浴室|台所|居室|寝室|病室|厨房|作業場|地下室|体育館/u,
  alert: /注意|関心|危機感|警戒心|興味|購買意欲|需要|意欲|好奇心|記憶/u,
  habit: /生活|食|読書|運動|睡眠|飲酒|喫煙|学習|早起き|就寝|食事|歯磨き|歯みがき/u,
  habitAction: /身に(?:付|つ)け|変え|改め|見直|改善|続け|やめ|維持|付け|つけ|絶[ちつ]|断[ちつ]/u,
  systemMethod: /体制|制度|仕組み|手順|手法|方法|技術|地位|方針|システム|基盤|信頼関係|ブランド|関係性|理論/u,
  odds: /当選|成功|発生|出現|降水|降雨|命中|生存|合格|当たり|故障|勝利|死亡|再発|遭遇|感染|落雷/u,
  probability: /計算|求め|推定|算出|予測|見積|調べ|上げ|下げ|高め|減ら|低く/u,
  opportunity: /逃[さしす]|逸[しす]|創出|うかが|窺[いうっわ]/u,
  machinery: /故障|点検|整備|分解|修理|稼働|操作|運転|停止|作動|据え付け|設置|組み立て/u,
  aircraft: /航空機|飛行機|ヘリコプター|旅客機|ドローン|機首|主翼|胴体|着陸|離陸|墜落|操縦士|パイロット/u,
  expectations: /裏切|抱[いかきく]|寄せ|背負|集め|担[いうっわ]|込め|上回|超え|膨らま/u,
  fulfill: /応え|沿[いえっう]|添[いえっう]/u,
  bodyMatter: /液体|固体|気化|蒸発|凝縮|水蒸気|酸素|窒素|二酸化炭素|水素|圧力|体積|分子/u,
  gasAction: /圧縮|冷却|加熱|膨張|集め|閉じ込め|発生|充填|注入/u,
  forms: /申請|応募|申込|申し込み|記入|提出|印刷|投票|解答|回答|注文|届出|調査|専用|原稿|コピー|Ａ４|A4|所定/u,
  paperAction: /記入|書[いかきく]|印刷|記載|氏名|必要事項|住所|名前|署名|押印|日付|番号|回答/u,
  summary: /論文|報告|会議|発表|講演|研究|議論|答弁|意見|説明|発言|提案|主張/u,
  summarize: /まとめ|纏め|述べ|紹介|伝え|要約|説明|把握|記[しす]|整理/u,
  adoptive: /迎え|迎[いえ]|縁組|入[りるっ]/u,
  talent: /応募者|候補者|受賞者|参加者|出場者|入賞者|採用者|作品|代表選手|メンバー|選手|入選者/u,
  study: /法学|経済学|文学|史学|教育学|語学|言語学|化学|哲学|心理学|工学|物理学|生物学|数学|社会学|音楽|建築|医学|美術|情報科学|考古学|日本史|世界史|芸術/u,
  bookContent: /小説|雑誌|教科書|辞書|書籍|参考書|マニュアル|手引書|冊子|原稿|文章|目次|本文|原案|文言|記述|版|規程集|解説書/u,
  workplace: /部署|営業所|事業所|勤務地|本社|支店|支社|支所|部門|海外拠点|課|研究所|出向先|支局|本部/u,
  personnel: /人事|辞令|転勤|転任|昇進|配属|配置換え|転属|定期人事/u,
  appointment: /配置|任命|検討|伝え|命じ|発令|打診|希望|通達|通知/u,
  duration: /日間|か月|年間|期限|開始日|終了日|締め切り|延長|短縮|満了/u,
  question: /試験問題|練習問題|問題集|出題|クイズ|数学の問題|計算問題|入試問題/u,
  foodHeat: /電子レンジ|冷蔵庫|室温|流水|自然解凍|調理|常温|加熱/u,
  frozen: /冷凍|凍結|凍った|冷蔵|凍らせ/u,
  documentRelease: /一般|無料|先行|限定|全世界|初|一斉|期間限定/u,
  constraint: /拘束|束縛|苦痛|重圧|不安|緊張|恐怖|悩み|苦しみ|ストレス|抑圧|支配|奴隷|監禁/u,
  freeUse: /一般|無料|特別|一時|全面|地域住民に|市民に/u,
  openSpace: /校庭|体育館|運動場|公園|屋上|広場|敷地|施設|駐車場|会議室|庭園|教室|プール|図書室|会場|窓|扉|門|通路|道路/u,
  homecoming: /実家|故郷|ふるさと|郷里|地元|田舎|生家/u,
  homecomingSeason: /正月|年末年始|お盆|盆休み|連休|夏休み|冬休み|春休み|休暇|里帰り|久しぶり/u,
  restriction: /交通|通行|立ち入り|立入|入場|速度|営業|騒音|排出|輸出|輸入|入国|出国|移動|駐車|使用|開発/u,
  tightening: /強化|緩和|撤廃|解除|設け|廃止|実施|見直し/u,
  period: /募集|受付|申請|実施|開催|契約|保存|有効|試用|研修|滞在|検査|運用|展示|返済|試験|対象|工事|申込|公開|応募/u,
  organization: /研究|金融|行政|医療|交通|報道|教育|捜査|公的|専門|関係|第三者|国際|実施|監督|公的研究/u,
  agencyTask: /勤[めま]|務[めま]|委託|相談|問い合わせ|通報|依頼|報告|受診|派遣|連携|協力|検査|捜査/u,
};

export type HomophoneCategory = keyof typeof HOMOPHONE_CATEGORIES;
export type HomophoneRole = 'near' | 'left' | 'right' | 'object' | 'subject' | 'goal' | 'comparison' | 'medium' | 'modifier' |
  'prefix' | 'suffix' | 'lastObject' | 'afterCase' | 'afterCaseObject' | 'afterCasePredicate' | 'afterCaseGoal' |
  'afterCaseGoalPredicate' | 'afterState' | 'lastGoal' | 'lastSource';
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
    sense('施工', '建設工事を行う意味', 'action', [['object', 'work'], ['near', 'fabrication']],
      { counterevidence: [['near', 'statutoryWork']] }),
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
      // 計測対象が質量や容積でも、測定一般を表す「測る」は許容する。
      counterevidence: [['object', 'weighingObject']],
      frames: [
        { form: 'inflected', needs: [['object', 'measurementObject'], ['medium', 'measurementInstrument']] },
        { form: 'inflected', needs: [['lastObject', 'measurementObject']] },
      ],
    },
    {
      word: '量る', meaning: '重さや分量を計量する意味', uncertain: true,
      frames: [
        { form: 'inflected', needs: [['object', 'weighingObject'], ['medium', 'weighingInstrument']] },
        { form: 'inflected', needs: [['lastObject', 'weighingObject']] },
      ],
    },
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
  { reading: 'カテイ', senses: [
    {
      word: '家庭', meaning: '家族が生活する場を指す意味', frames: [
        { form: 'compound', needs: [['suffix', 'homeCompound']] },
        { form: 'nominal', needs: [['right', 'householdWaste']] },
      ], uncertain: true,
    },
    {
      word: '過程', meaning: '物事が進み、結果に至るまでの道筋を指す意味', frames: [
        { form: 'object', needs: [['modifier', 'process'], ['afterCase', 'development']] },
        { form: 'object', needs: [['prefix', 'process'], ['afterCase', 'development']] },
        { form: 'nominal', needs: [['prefix', 'process'], ['suffix', 'processBoundary']] },
        { form: 'nominal', needs: [['modifier', 'process'], ['suffix', 'processBoundary']] },
      ], counterevidence: [['near', 'household']], uncertain: true,
    },
    sense('課程', '学校などで定められた学習のまとまりを指す意味', 'nominal',
      [['prefix', 'educationalStage'], ['afterCase', 'academicAction']]),
    { word: '仮定', meaning: '事実かどうかを問わず仮に前提を置く意味' },
  ] },
  { reading: 'カンシン', senses: [
    sense('関心', 'ある物事への興味や注意を指す意味', 'object', [['afterCase', 'interest']]),
    sense('歓心', '人に喜ばれ、気に入られる意味', 'object', [['afterCase', 'curryFavor']], { uncertain: true }),
    { word: '感心', meaning: '物事のすばらしさに心を動かされる意味' },
  ] },
  { reading: 'カンソウ', senses: [
    sense('感想', '何かを見聞きしたときの思いを指す意味', 'object',
      [['near', 'impressionTopic'], ['afterCase', 'impression']]),
    sense('完走', '定められた道のりを最後まで走る意味', 'action', [['lastObject', 'longRace']]),
    { word: '乾燥', meaning: '水分を失うことや乾かす意味' },
    { word: '間奏', meaning: '歌と歌の間の演奏を指す意味' },
  ] },
  { reading: 'カンセイ', senses: [
    {
      word: '歓声', meaning: '喜んで上げる声を指す意味', frames: [
        { form: 'object', needs: [['near', 'cheeringCrowd'], ['afterCase', 'cheers']] },
        { form: 'subject', needs: [['near', 'cheeringCrowd'], ['afterCase', 'cheeringSound']] },
      ],
    },
    sense('完成', '物事が仕上がる意味', 'object', [['afterCase', 'celebration']]),
    { word: '感性', meaning: '物事を感じ取る能力を指す意味' },
    { word: '慣性', meaning: '運動の状態を維持する性質を指す意味' },
    { word: '管制', meaning: '系統的に指揮や制御をする意味' },
  ] },
  { reading: 'カンセン', senses: [
    {
      word: '感染', meaning: '病原体が体内に入る意味', frames: [
        { form: 'action', needs: [['lastGoal', 'disease']] },
        { form: 'compound', needs: [['near', 'disease'], ['suffix', 'contagion']] },
      ],
    },
    sense('観戦', '試合や競技を見て楽しむ意味', 'action', [['lastObject', 'sportsMatch']]),
    { word: '幹線', meaning: '主要な交通や通信の経路を指す意味' },
  ] },
  { reading: 'ケッサイ', senses: [
    {
      word: '決済', meaning: '代金などを支払って取引を終える意味', frames: [
        { form: 'action', needs: [['object', 'payment'], ['medium', 'paymentMethod']] },
        { form: 'action', needs: [['lastObject', 'payment']] },
        { form: 'nominal', needs: [['prefix', 'paymentMethod']] },
      ],
    },
    {
      word: '決裁', meaning: '権限を持つ人が案の可否を決める意味', frames: [
        { form: 'action', needs: [['lastObject', 'approval']] },
        { form: 'object', needs: [['modifier', 'manager'], ['afterCase', 'authorize']] },
      ],
    },
  ] },
  { reading: 'コウカ', senses: [
    sense('効果', '働き掛けによって得られる結果を指す意味', 'object',
      [['near', 'effectSource'], ['afterCase', 'effect']]),
    sense('硬貨', '金属で作られた貨幣を指す意味', 'object', [['near', 'coinMachine'], ['afterCase', 'cashHandling']]),
    sense('校歌', '学校を象徴する歌を指す意味', 'object', [['near', 'school'], ['afterCase', 'singing']]),
    { word: '高価', meaning: '値段が高いという意味' },
    { word: '降下', meaning: '下に降りる意味' },
  ] },
  { reading: 'コウカイ', senses: [
    {
      word: '公開', meaning: '資料や作品を広く人に見せる意味', frames: [
        { form: 'action', needs: [['object', 'mediaContent'], ['medium', 'informationChannel']] },
        { form: 'action', needs: [['object', 'mediaContent'], ['prefix', 'documentRelease']] },
      ], uncertain: true,
    },
    sense('航海', '船で海を渡る意味', 'object', [['near', 'atSea'], ['afterCase', 'journey']]),
    { word: '後悔', meaning: '過去の行いを悔やむ意味' },
  ] },
  { reading: 'センタク', senses: [
    sense('洗濯', '衣類などを洗う意味', 'action', [['lastObject', 'clothes'], ['near', 'laundry']], { uncertain: true }),
    sense('選択', '複数のものから選び出す意味', 'action', [['lastObject', 'options']]),
  ] },
  { reading: 'カイトウ', senses: [
    sense('回答', '質問や照会に返事をする意味', 'action', [['lastGoal', 'askForReply']]),
    {
      word: '解答', meaning: '問題を解き、答えを示す意味', frames: [
        { form: 'action', needs: [['lastGoal', 'question']] },
        { form: 'compound', needs: [['near', 'exam'], ['suffix', 'examSheet']] },
      ], uncertain: true,
    },
    {
      word: '解凍', meaning: '凍っている食品などを元の状態に戻す意味', frames: [
        { form: 'action', needs: [['lastObject', 'frozenFood']] },
        { form: 'action', needs: [['left', 'frozen'], ['medium', 'foodHeat']] },
      ],
    },
  ] },
  { reading: 'ホショウ', senses: [
    sense('保障', '権利や自由を守る意味', 'action', [['lastObject', 'civilRights']]),
    sense('保証', '品質や身元などを確かだと請け合う意味', 'action', [['lastObject', 'quality']]),
    { word: '補償', meaning: '生じた損害を埋め合わせる意味' },
  ] },
  { reading: 'シュウシュウ', senses: [
    sense('収集', '情報や物を集める意味', 'action', [['lastObject', 'collect']]),
    {
      word: '収拾', meaning: '混乱した状態を落ち着かせる意味', frames: [
        { form: 'action', needs: [['lastObject', 'confusion']] },
        { form: 'subject', needs: [['near', 'confusion'], ['afterCase', 'retrieveControl']] },
      ],
    },
  ] },
  { reading: 'カンキ', senses: [
    sense('換気', '閉じた空間の空気を入れ替える意味', 'action', [['lastObject', 'ventilate']]),
    sense('喚起', '意識や感情を呼び起こす意味', 'action', [['lastObject', 'alert']]),
    { word: '歓喜', meaning: '心から喜ぶ意味' },
    { word: '寒気', meaning: '冷たい空気を指す意味' },
  ] },
  { reading: 'シュウカン', senses: [
    sense('習慣', '日頃から繰り返す行いを指す意味', 'object', [['prefix', 'habit'], ['afterCase', 'habitAction']]),
    { word: '週間', meaning: '週を単位とした期間を指す意味' },
    { word: '週刊', meaning: '毎週発行する意味' },
  ] },
  { reading: 'カクリツ', senses: [
    sense('確立', '物事の仕組みや基盤を確かなものにする意味', 'action', [['lastObject', 'systemMethod']]),
    {
      word: '確率', meaning: 'ある出来事が起きる可能性を数値で表す意味', frames: [
        { form: 'object', needs: [['prefix', 'odds'], ['afterCase', 'probability']] },
        { form: 'object', needs: [['modifier', 'odds'], ['afterCase', 'probability']] },
      ],
    },
  ] },
  { reading: 'キカイ', senses: [
    sense('機会', '行動するのに適した時やきっかけを指す意味', 'object', [['afterCase', 'opportunity']], { uncertain: true }),
    sense('機械', '部品を組み合わせた装置を指す意味', 'object', [['afterCase', 'machinery']], { uncertain: true }),
  ] },
  { reading: 'キタイ', senses: [
    {
      word: '期待', meaning: '望ましい結果を心待ちにする気持ちを指す意味', frames: [
        { form: 'object', needs: [['afterCase', 'expectations']] },
        { form: 'goal', needs: [['afterCase', 'fulfill']] },
      ],
    },
    sense('機体', '航空機の本体を指す意味', 'object', [['near', 'aircraft'], ['afterCase', 'machinery']]),
    sense('気体', '一定の体積や形を持たない物質の状態を指す意味', 'object',
      [['near', 'bodyMatter'], ['afterCase', 'gasAction']]),
  ] },
  { reading: 'ヨウシ', senses: [
    sense('用紙', '記入や印刷などに使う紙を指す意味', 'goal', [['prefix', 'forms'], ['afterCase', 'paperAction']]),
    sense('要旨', '話や文章の要点を指す意味', 'object', [['modifier', 'summary'], ['afterCase', 'summarize']]),
    sense('養子', '縁組で子となる人を指す意味', 'goal', [['afterCase', 'adoptive']]),
    { word: '容姿', meaning: '人の顔つきや姿を指す意味' },
  ] },
  { reading: 'センコウ', senses: [
    sense('選考', '審査をして人や作品を選ぶ意味', 'action', [['lastObject', 'talent']]),
    sense('専攻', '特定の学問分野を専門に学ぶ意味', 'action', [['lastObject', 'study']]),
    { word: '先行', meaning: '他より先に進む意味' },
    { word: '線香', meaning: '火をつけて香りを楽しむ細長い香を指す意味' },
  ] },
  { reading: 'カイテイ', senses: [
    sense('改訂', '書物や文書の内容を改める意味', 'action', [['lastObject', 'bookContent']], { uncertain: true }),
    { word: '改定', meaning: '従来の取り決めを改める意味' },
    { word: '海底', meaning: '海の底を指す意味' },
  ] },
  { reading: 'イドウ', senses: [
    {
      word: '異動', meaning: '職務や配属が変わる意味', uncertain: true, frames: [
        { form: 'object', needs: [['prefix', 'personnel'], ['afterCase', 'appointment']] },
        { form: 'action', needs: [['lastGoal', 'workplace'], ['left', 'personnel']] },
      ],
    },
    { word: '移動', meaning: '場所を移る意味' },
  ] },
  { reading: 'キカン', senses: [
    sense('期間', '始まりから終わりまでの時間を指す意味', 'object',
      [['prefix', 'period'], ['afterCase', 'duration']]),
    sense('機関', 'ある目的を持って活動する組織を指す意味', 'goal',
      [['prefix', 'organization'], ['afterCase', 'agencyTask']]),
    { word: '器官', meaning: '生物の体の中で機能を担う部分を指す意味' },
    { word: '帰還', meaning: '元の場所へ帰る意味' },
  ] },
  { reading: 'カイホウ', senses: [
    sense('解放', '束縛や苦しみから自由になる意味', 'action', [['lastSource', 'constraint']]),
    sense('開放', '場所を一般の利用に供する意味', 'action', [['object', 'openSpace'], ['prefix', 'freeUse']]),
    { word: '会報', meaning: '会の活動や連絡を伝える刊行物を指す意味' },
    { word: '介抱', meaning: '病人などの世話をする意味' },
  ] },
  { reading: 'キセイ', senses: [
    sense('帰省', '故郷に帰る意味', 'action', [['lastGoal', 'homecoming'], ['near', 'homecomingSeason']]),
    sense('規制', '行動を定めた範囲に制限する意味', 'object', [['prefix', 'restriction'], ['afterCase', 'tightening']]),
    { word: '寄生', meaning: 'ほかの生物に依存して生きる意味' },
    { word: '既製', meaning: '既に製造されている意味' },
  ] },
];
