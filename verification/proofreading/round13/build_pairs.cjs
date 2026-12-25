// 書き換える語とその格・意味を固定し、目的語や述語、活用、節を組み合わせる。
// 校正器やその辞書は読み込まず、試験のための入力だけを組み立てる。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = process.argv[2];
const original = sub => fs.readFileSync(path.join(__dirname, '..', sub, 'pairs.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
const sources = [...original('round10'), ...original('round12')];
const used = new Set(sources.flatMap(r => [r.bad, r.good]));
const out = [];
const words = s => s.trim().split(/\s+/u);
function add(category, family, bad, good, preset = 'G') {
  assert.notEqual(bad, good);
  if (used.has(bad) || used.has(good)) return;
  used.add(bad);
  used.add(good);
  const id = preset + '_' + String(out.length+1).padStart(5,'0');
  out.push({id, category, family, bad, good});
}
const nounCases = `
原稿 現行 連載 小説 論文 新刊 読み物 推敲 修正 提出 校正 入稿
辞典 事典 漢和 国語 英和 和英 類語 参照 編集 購入 検索 校訂
出典 出店 引用文 図表 統計資料 写真 掲載作品 明記 確認 調査 記載 追記
構成 校正 論文 章 番組 組織 物語 検討 変更 再考 確認 分析
公演 講演 楽団 劇団 バレエ 人形劇 歌劇団 鑑賞 企画 延期 予約 中止
講師 格子 研修 講座 講習会 セミナー 補習授業 招聘 募集 選定 紹介 手配
講義 抗議 大学 心理学 法学 専門科目 建築学 受講 録音 聴講 配信 再開
解答 回答 小テスト 入試問題 練習問題 試験問題 算数の問題 採点 解説 記入 提出 訂正
課程 過程 修士 博士 教職 養成 専門 修了 履修 新設 再編 短縮
単位 短衣 必修科目 選択科目 実習 語学科目 卒業研究 取得 修得 認定 申請 確認
資金 至近 開業 運転 事業 研究 建設 確保 調達 融資 管理 運用
決算 決裁 年度 中間 四半期 連結 本年度の 確定 公表 報告 承認 監査
収支 終始 事業 家計 部門別の 月別の 会計年度の 計算 確認 集計 改善 報告
債権 再建 貸付金 売掛金 取引先への 未回収の 銀行の 回収 保全 譲渡 取得 管理
保証 補償 製品 品質 延長 無償 修理 提供 継続 終了 追加 申請
価格 科学 市場 販売 小売 仕入れ 入札 設定 改定 確認 公表 調査
条約 跳躍 平和 通商 講和 友好 国際 締結 批准 公布 改正 破棄
条例 条令 市の 県の 自治体の 景観 環境保護 制定 改正 公布 施行 廃止
法案 放案 政府提出の 議員立法の 税制改革の 規制緩和の 予算関連の 審議 可決 提出 修正 否決
証拠 証古 物的 状況 犯行の 現場の 裁判の 収集 保存 提出 保全 確認
選挙 占拠 市長 県知事 地方 国政 市議会議員 実施 管理 監視 延期 報道
政党 正当 与党系の 野党系の 地域 新しい 少数派の 支持 結成 推薦 批判 応援
議案 義眼 提出済みの 緊急の 理事会の 総会の 予算関連の 審議 採決 提出 撤回 承認
規制 帰省 輸入 交通 排出 建築 騒音 強化 緩和 実施 撤廃 検討
気象 起床 山岳 海上 航空 地域の 上空の 観測 予測 調査 分析 研究
降水 香水 年間 月間 昨年の 一日の 各地の 観測 記録 比較 分析 予測
震度 深度 各地の 最大 地震の 観測地点の 予想 記録 発表 観測 公表 確認
水位 睡意 河川の ダムの 貯水池の 湖の 運河の 測定 観測 記録 監視 確認
診察 視察 患者の 外来 小児科の 内科の 予約制の 開始 終了 予約 再開 担当
検診 献身 がん 胃がん 乳がん 肺がん 歯科 実施 予約 受診 推奨 案内
治療 地量 虫歯の 病気の けがの 入院 薬物 開始 終了 継続 中断 再開
手術 手述 心臓の 眼科の 骨折の 緊急 外科 予定 実施 延期 担当 記録
症状 賞状 風邪の 患者の アレルギーの 皮膚の 発熱などの 確認 観察 記録 緩和 報告
感染 観戦 ウイルス 院内 集団 細菌 二次 予防 防止 確認 報告 警戒
運航 運行 定期船の 航空機の 旅客機の フェリーの 国際線の 再開 中止 継続 管理 停止
運行 運航 路線バスの 地下鉄の 高速バスの 列車の 臨時電車の 再開 中止 継続 管理 停止
車線 射線 走行 追越し 対向 右折専用 左折専用 規制 閉鎖 増設 確認 開放
航路 香炉 定期船の 船舶の フェリーの 海上の 国際 開設 変更 確認 廃止 維持
工事 公示 道路 補修 建設 改修 耐震補強 計画 実施 発注 延期 中止
発車 発射 始発電車の 終電の 高速バスの 列車の 臨時便の 確認 記録 延期 案内 予告
`;

for (const line of nounCases.trim().split('\n')) {
  const [right, wrong, ...parts] = words(line);
  assert.equal(parts.length, 10, line);
  for (const noun of parts.slice(0,5)) for (const action of parts.slice(5)) {
    for (const ending of ['した。','する方針だ。','する必要がある。','したことを報告した。','するための準備を進めている。']) {
      const render = word => noun + word + 'を' + action + ending;
      add('名詞の誤変換',right,render(wrong),render(right));
    }
  }
}
// 連体節を含む格関係を、前後の語彙と時制を変えて確認する。
const verbCases = `
弾 引 ピアノを チェロを ビオラを 三味線を オルガンを く
書 描 便りを 葉書を 手紙を 住所を 氏名を く
描 書 風景画を 肖像画を 家の絵を 水彩画を 自画像を く
聞 効 噂を 説明を 足音を 講演を 雷鳴を く
効 聞 薬が 麻酔が 鎮痛剤が 特効薬が 予防策が く
解 溶 方程式を 謎を 問題を 暗号を 難問を く
履 穿 革靴を 長靴を スニーカーを 上履きを サンダルを く
咲 裂 桜が 花が 白梅が 水仙が アサガオが く
開 空 窓を 扉を 引き出しを ふたを 雨戸を ける
掛 賭 鍵を 錠を 上着を カーテンを 眼鏡を ける
下 降 値段を 室温を 温度を 価格を 水位を げる
閉 締 門を 扉を 窓を 店を 図書館を める
締 閉 ネクタイを ボルトを ねじを 帯を ベルトを める
集 厚 資料を 記録を 証拠を 情報を 写真を める
止 留 自動車を エンジンを 列車を バスを 時計を める
始 初 授業を 掃除を 準備を 会議を 練習を める
建 立 校舎を 家を 倉庫を 病院を 工場を てる
立 建 予定を 方針を 目標を 計画を 仮説を てる
伸 延 背筋を 腕を 髪を 手を 足を ばす
延 伸 期限を 期間を 締め切りを 返済期日を 滞在期間を ばす
治 直 けがを 病気を 虫歯を 腰痛を 風邪を す
直 治 誤字を 時計を 機械を 自転車を 故障を す
返 帰 借りた本を 借りた鍵を 借りた傘を 借金を 図書館の本を す
写 映 住所を 黒板の文字を 式を 見本を 手本を す
映 写 映像を 映画を 字幕を 動画を ニュースを す
押 推 ボタンを ドアを 乳母車を スイッチを 台車を す
貸 課 傘を 辞書を 本を 自転車を 車を す
指 差 行き先を 北を 方角を 現在地を 地図上の場所を す
降 振 雪が 雨が あられが ひょうが みぞれが る
振 降 手を 旗を 指揮棒を バットを うちわを る
鳴 成 笛が ベルが 電話が 警報が 雷が る
切 着 紙を 糸を ロープを 枝を 髪を る
乗 載 列車に 船に バスに 飛行機に 自転車に る
折 織 紙を 千羽鶴を 枝を 新聞紙を 折り鶴を る
掘 彫 穴を 井戸を トンネルを 溝を 地面を る
撮 取 写真を 記念写真を 映画を 動画を 自画像を る
釣 吊 アユを ヤマメを ニジマスを イワナを タイを る
測 図 距離を 水深を 標高を 身長を 長さを る
計 図 時間を 所要時間を 秒数を 経過時間を 作業時間を る
登 上 雪山に 山頂に 岩山に 崖に 高山に る
`;
const tenses = {く:['く','いて','いた','かない','けば'],る:['る','って','った','らない','れば'],す:['す','して','した','さない','せば']};
for (const line of verbCases.trim().split('\n')) {
  const [right,wrong,...args] = words(line);
  const ending = args.pop();
  assert.equal(args.length,5);
  const stem = ending.slice(0,-1);
  const forms = tenses[ending] ?? (ending.endsWith('す') ? tenses['す'].map(s=>stem+s) : [ending,stem+'て',stem+'た',stem+'ない',stem+'れば']);
  for (const noun of args) for (const [j,form] of forms.entries()) {
    const suffix = [
      ['ときの注意点を教えてください。','方法を調べた。','前に確認した。','まで待つ。','場面を想像した。'],
      ['いる。','いた。','いるところを見た。','いるらしい。','いたことを思い出した。'],
      ['。','のは昨日だ。','後の様子を記録した。','ことを確認した。','そうだ。'],
      ['。','日もある。','場合もある。','ことがある。','理由が分かった。'],
      ['よい。','どうなるだろう。','分かる。','問題はない。','状況が変わる。']
    ][j];
    for (const tail of suffix) add('同訓異字',right+ending,noun+wrong+form+tail,noun+right+form+tail);
  }
}

// 慣用句は語幹を活用させ、誤りの位置を保ったまま引用や連体修飾も試す。
const idioms = `
耳を傾け 耳を片向け る
目を凝ら 目を枯ら す
気を配 気を組ば る
力を注 力を濯 ぐ
足を運 足を学 ぶ
頭を抱え 頭を数え る
手を焼 手を役 く
腕を磨 腕を研 く
胸を張 胸を貼 る
顔を出 顔を足 す
腰を据え 腰を添え る
心を砕 心を抱 く
肩を落と 肩を戻 す
骨を折 骨を織 る
身を粉にして働 身を子にして働 く
気を引き締め 気を引き閉め る
舌を巻 舌を蒔 く
息をの 息を込 む
首を長くして待 首を永くして待 つ
二の足を踏 二の足を組 む
腹を決め 腹を締め る
腕を振る 腕を震 う
手ぐすねを引 手ぐすねを巻 く
腹を割って話 腹を割って放 す
手に汗を握 手に水を握 る
先陣を切 先人を切 る
水を差 水を刺 す
釘を刺 釘を指 す
心を奪 心を歌 う
話に花を咲か 話に鼻を咲か す
苦汁をなめ 苦渋をなめ る
雪辱を果た 雪辱を晴ら す
的を射 的を入 る
口火を切 口日を切 る
脚光を浴び 脚行を浴び る
図に乗 図に載 る
縁を切 円を切 る
群を抜 軍を抜 く
感銘を受け 感名を受け る
一矢を報い 一糸を報い る
`;
const past = {く:'いた',ぐ:'いだ',す:'した',ぶ:'んだ',む:'んだ',う:'った',つ:'った',る:'った'};
function pastOf(stem, end) {
  return end === 'る' && /[えめびい射け]/u.test(stem.slice(-1)) ? 'た' : past[end];
}
for (const line of idioms.trim().split('\n')) {
  const [right,wrong,end] = words(line);
  for (const actor of words('彼 彼女 監督 新人 部長')) for (const focus of words('今回も この件では 結局 大会では 仕事でも')) {
    for (const [j,tail] of ['ことがある。','場面もあった。','。','のは意外だった。','と聞いた。'].entries()) {
      const render = w => focus + '、' + actor + (j===1 || j===3 ? 'が' : 'は') + w + (j<2 ? end : pastOf(right,end)) + tail;
      add('慣用句',right+end,render(wrong),render(right));
    }
  }
}
// 活用の種類と直前の目的語を変えた音便、誤字、余分な文字。
const actions = `
読 む 本 小説 記事 新聞 論文
頼 む 案内 配達 修理 見積もり 点検
編 む 手袋 帽子 かご マフラー セーター
包 む 本 弁当 贈り物 荷物 商品
運 ぶ 書類 材料 机 いす 機材
選 ぶ 代表 会場 作品 日程 写真
学 ぶ 語学 日本語 歴史 数学 物理
結 ぶ 靴ひも 帯 ひも ネクタイ リボン
書 く 記事 返事 報告書 手紙 論文
聞 く 説明 講演 意見 結果 話
描 く 似顔絵 地図 図面 風景画 設計図
磨 く 歯 窓 床 靴 鏡
買 う 米 野菜 教科書 お茶 車
使 う ペン 道具 辞書 機械 教材
払 う 代金 会費 運賃 料金 参加費
洗 う 手 野菜 靴 食器 車
持 つ 資料 傘 時計 切符 荷物
待 つ 連絡 返事 発表 列車 友人
撮 る 映像 写真 動画 映画 記念写真
取 る 資格 記録 メモ 休暇 許可
`;
for (const line of actions.trim().split('\n')) {
  const [stem,end,...nouns] = words(line);
  const stemI = {む:'み',ぶ:'び',く:'き',う:'い',つ:'ち',る:'り'}[end];
  for (const noun of nouns) for (const actor of words('先輩 友人 後輩 彼女 彼')) {
    for (const [j,tail] of ['。','そうだ。','のを見た。','ことが分かった。','らしい。'].entries()) {
      const render = (s,p='を') => actor+(j===2||j===3?'が':'は')+noun+p+stem+s+tail;
      add('音便',stem+end,render(stemI+'た'),render(past[end]));
      const other = (p) => actor + (j===2||j===3?'が':'は') + '自分で' + noun + p + stem + past[end] + tail;
      add('誤字脱字',stem+end,other(['をを','お','をを','をを','お'][j]),other('を'));
    }
  }
}

// 既存テストに現れる技術名を種に、脱字・隣接転置・文字の重複を再現する。
const tech = original('round12').filter(r=>r.kind==='製品名等の英字表記');
const contexts = words('を利用する。 を活用した。 を試した。 を紹介した。 を選択した。 の設定を確認した。 の仕様を調べた。 の用語を整理した。 の使い方を解説した。 の概要を説明した。');
for (const {good} of tech) {
  const name = good.match(/[a-zA-Z0-9+.\- ]+/u)[0].trim();
  const errors = [...name].map((ch,i) => {
    const left=name.slice(0,i),right=name.slice(i+1);
    if (!/[a-z]/iu.test(ch)) return name + name;
    return [left+right,left+ch+ch+right,right.length ? left+right[0]+ch+right.slice(1) : left+ch+ch][i%3];
  }).filter(s=>s!==name && s!==name+name && s.trim()===s);
  for (const actor of words('開発者 担当者 利用者 講師 学生')) for (const tail of contexts) {
    const prefix = actor + 'は';
    const wrong = errors[(out.length + 1) % errors.length];
    add('技術表記',name,prefix+wrong+tail,prefix+name+tail,'T');
  }
}
// 公文書の無加工標本と重ならない法令文に1箇所だけ誤りを加える。
const edits = [
  ['重複',/([をにがで])(?=[一-龯]{2})/u,s=>s+s],
  ['脱字',/なければならない|とする。|ものとする。|において|による。/u,s=>s.slice(0,1)+s.slice(2)],
  ['同音語',/規定|期間|機関|対象|適用|基準|施行|申請|指定/u,s=>({
    規定:'既定',期間:'機関',機関:'期間',対象:'対称',適用:'摘要',基準:'機準',施行:'施工',申請:'新生',指定:'師弟'
  })[s]],
  ['誤変換',/者|場合|条|限り|定め|認め|届け|手続|事項/u,s=>({
    者:'社',場合:'場台',条:'状',限り:'眼り',定め:'走め',認め:'忍め',届け:'由け',手続:'手読',事項:'事頂'
  })[s]]
];
const reserved = fs.readFileSync(path.join(dir,'secondary.jsonl'),'utf8').trimEnd().split('\n').map(JSON.parse);
for (const [i,[type,pattern,change]] of edits.entries()) {
  const target = 25000 + 1250 * (i + 1);
  for (const {text} of reserved) {
    if (out.length>=target) break;
    if (!pattern.test(text)) continue;
    const bad=text.replace(pattern,change);
    add('公文書への誤り挿入',type,bad,text,'P000');
  }
  assert.equal(out.length,target);
}
assert.equal(out.length,30000);
assert.equal(new Set(out.flatMap(r=>[r.good,r.bad])).size,60000);
console.log([...new Set(out.map(r=>r.category))].map(c=>[c,out.filter(r=>r.category===c).length]));
fs.writeFileSync(path.join(dir,'stress.jsonl'),out.map(r=>JSON.stringify(r)).join('\n')+'\n', {flag:'wx'});
