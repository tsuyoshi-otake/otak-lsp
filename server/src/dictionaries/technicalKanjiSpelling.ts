// 手順書や画面表示で使う見出し語。複合語の一部や正しい別の熟語を置換しない。
const headwords = new Set(`
  起動 停止 開始 終了 再開 中断 再起動 初期化 待機 復帰 休止 進捗 進行 継続 実行 完了 準備 失敗 成功 結果
  登録 設定 確認 検索 検知 検出 挿入 削除 編集 追加 保存 保管 廃棄 破棄 変更 更新 印刷 取消 発行 指定
  表示 非表示 表記 通知 解除 選択 操作 説明 参照 閲覧 入力 出力 転送 文字 数字 記号 空白 改行 文字列
  列名 項目 一覧 集計 合計 件数 個数 回数 変換 並列 昇順 降順 順序 優先 適用 取得 収集
  通信 接続 切断 送信 受信 配信 配線 経路 速度 遅延 測定 計測 間隔 安定 不安定 負荷 軽減 分散 集中
  交換 構成 制御 端末 機器 装置 電源 電流 電圧 充電 画面 画像 映像 音声 再生 録音 輝度 解像度 検査
  権限 制限 期限 有効期限 上限 下限 限定 許可 禁止 拒否 利用 使用 無効 有効 認証 検証 証明 証明書
  識別 識別子 固有 共有 公開 暗号 署名 保護 管理 管理者 利用者 履歴 情報 記録 整合性 保存先 転記
  格納 領域 容量 確保 圧縮 展開 階層 媒体 複製 復元 復旧 索引 集合 抽出 形式 内容 詳細 複数 作成
  処理 計算 演算 条件 分岐 定義 定数 関数 引数 変数 例外 依存 監視 監査 保守 障害 故障 原因 調査
  試験 評価 評価値 動作 修正 対象 範囲 作業 予定 現状 状態 再現 再現手順 手順 機能 性能 配布 導入
  開発 設計 運用 本番 環境 構築 方法 改善 対応 資料 資源 文書 製品 品質 制作 提供 一時 常時
  初期 低温 高温 製造 受付 顔認証 互換性 拡張子 解凍 記憶 番号 配列 帯域 周波数
  警告 異常 正常 自動的 手動 手順書 仕様書 倍率 直後 直前 日時 応答 照合 精度 解析
  頻度 比率 効率 圧縮率 使用率 利用率 稼働率 占有率 成功率 失敗率 変換率
  正規表現 論理式 数式 条件式 計算式 代入式 演算式
  主記憶 補助記憶 冷却 加熱 放熱 増幅 増幅器 変換器 測定器 検出器 計測器
`.trim().split(/\s+/u));

// 字形や部首を取り違える組み合わせ。実在する語や複数候補がある場合は判定を保留する。
export const kanjiConfusions = [
  '示時', '除徐余', '棄器', '認忍', '録緑', '索素', '定低走', '加化', '入人', '更便', '消悄',
  '字宇', '白自', '順願頂純', '動働乍', '始姶', '了子', '機幾', '理埋', '果菓', '開聞', '続読',
  '信倌', '度変', '延廷', '配敗', '限眼艮', '路露', '権催', '子予', '有右', '歴暦', '域城',
  '納内', '量畳', '保歩', '宿縮', '層曾', '製性', '体休', '存損', '成戌', '数教', '件牛',
  '算箕', '行衍', '験研', '因囚', '正止', '範反', '状壮', '旧日', '未末', '回囘', '持特',
  '木本', '集隻', '組祖', '計討', '配酉', '力刀', '能熊', '目日',
  '設没', '下卞', '発登', '検険', '管官', '報幸', '積績', '再両', '性姓', '許計', '証症正',
  '存在', '定亭', '害外', '集拾', '索策', '力カ', '張帳', '送装', '凍東', '止上',
  '了量', '信進伸真', '号呉', '化花', '性牲', '境鏡', '憶億', '測則', '像象', '量最',
  '元源', '常賞', '告古', '的敵', '書所', '様用', '列烈',
  '率律', '頻瀕', '限減', '現見', '式識', '域或戎', '置直値', '器期', '幅副'
];
// 技術語とは別の意味を持つ語は、単独でも接辞を伴う場合でも候補の生成対象から外す。
const accepted = new Set([...headwords, '製作', '発信', '性質', '収録', '収拾', '計画',
  '人力', '入刀', '度数', '両生', '回教', '正明', '失配']);
const variants = new Map<string, string | null>();
for (const term of headwords) {
  for (let i = 0; i < term.length; i++) {
    const head = term.slice(0, i);
    const tail = term.slice(i + 1);
    const candidates = [head + term[i] + term[i] + tail];
    for (const group of kanjiConfusions) {
      if (group.includes(term[i])) for (const other of group) candidates.push(head + other + tail);
    }
    for (const candidate of candidates) {
      if (accepted.has(candidate)) continue;
      const previous = variants.get(candidate);
      variants.set(candidate, previous === undefined || previous === term ? term : null);
    }
  }
}

// 熟語を無条件で分割せず、接辞または既知の見出し語を伴う場合だけ複合語も調べる。
const prefixes = new Set(['未', '再', '非', '各', '全', '毎', '初', '新', '旧', '前', '次']);
const suffixes = new Set(['時', '後', '前', '中', '先', '元', '時刻', '数', '済', '用', '者', '欄', '別', '音', '値']);

export function technicalKanjiSpelling(text: string, start: number, word: string): string | undefined {
  if (word.length > 6 || /[\w./@-]/.test(text[start - 1] ?? '') ||
      /[\w/@-]/.test(text[start + word.length] ?? '') || accepted.has(word)) return;
  // 漢字列の先頭は語頭とは限らない。「き電＋電流」のような混ぜ書きでは、
  // 直前が仮名で助詞による区切りも確認できなければ、重複入力と判定しない。
  const previous = text[start - 1] ?? '';
  if (word[0] === word[1] && /[ぁ-んァ-ヺー]/u.test(previous) && !/[はがをのにへとでもや]/u.test(previous)) return;
  const candidate = lookup(word);
  if (!candidate) return;
  // 実在する名称・他分野の用語に衝突し得る語には、同じ節の操作・対象の根拠を求める。
  // 「期」は時期の意味にもなるので、機器を指すと判別できる場合に限り「器」を勧める。
  const device = word.length === candidate.length && word.includes('期') &&
    [...word].some((char, i) => char === '期' && candidate[i] === '器');
  if (device || /転装|復源|初期花|異賞|解東/u.test(word)) {
    const boundary = /[。！？\r\n「」\x60]|[ \t]{2,}/u;
    const before = text.slice(Math.max(0, start - 28), start).split(boundary).pop() ?? '';
    const after = text.slice(start + word.length, start + word.length + 28).split(boundary)[0];
    const evidence = device
      ? /端子|配線|接続|回路|信号|出力|電源|電流|電圧|取り付け|取り外|設置|ケーブル/u
      : /ファイル|データ|画像|メール|通信|回線|圧縮|保存|領域|復旧|設定|記録|変数|電圧|温度|検知|装置|端末|バックアップ|アーカイブ|フォルダ/u;
    if (!evidence.test(before + ' ' + word + ' ' + after)) return;
  }
  return candidate;
}

function lookup(word: string): string | undefined {
  if (variants.has(word)) return variants.get(word) ?? undefined;
  let result: string | undefined;
  for (let i = 1; i < word.length; i++) {
    const first = word.slice(0, i);
    const last = word.slice(i);
    const head = variants.get(first);
    const tail = variants.get(last);
    const candidate = head && (suffixes.has(last) || headwords.has(last)) ? head + last :
      tail && (prefixes.has(first) || headwords.has(first)) ? first + tail : undefined;
    if (!candidate) continue;
    if (result && candidate !== result) return;
    result = candidate;
  }
  return result;
}
