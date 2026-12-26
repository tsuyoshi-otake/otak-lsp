import { technicalMeanings } from './technicalMeanings';

// 誤記例は登録しない。語義辞書からも片仮名で書く見出しと別名を取り込む。
// 短い名前は一般語と衝突しやすいため専用の語彙だけを使う。
const domainNames = technicalMeanings.flatMap(({ term, aliases }) => [term, ...(aliases ?? [])])
  .filter(name => /^[ァ-ヺー]{5,}$/u.test(name));
const vocabulary = new Set([...domainNames, ...`
  アルゴリズム アーキテクチャ アーキテクチャー インタフェース インターフェース
  コンピュータ コンピューター ハードウェア ソフトウェア ファームウェア ミドルウェア
  デバイス センサ センサー マイクロプロセッサ プロセッサ プロセッサー メモリ メモリー
  レジスタ レジスター キャッシュ ディスク ストレージ バッファ バッファー カーネル
  デスクトップ プロセス スレッド スケジューラ スケジューラー タスク ハンドル
  アプリケーション アプリ プログラム プログラミング ソースコード コード エディタ エディター
  パラメータ パラメーター オブジェクト インスタンス メソッド クラス プロパティ プロパティー
  コンストラクタ コンストラクター デストラクタ ポインタ ポインター コンパイラ コンパイラー
  コンパイル インタプリタ インタープリタ インタープリター スクリプト デバッグ デバッガ デバッガー
  ライブラリ ライブラリー フレームワーク モジュール コンポーネント パッケージ プラグイン
  バージョン リリース リポジトリ リポジトリー レポジトリ レポジトリー ブランチ コミット
  マージ コンフリクト プルリクエスト ワークフロー パイプライン ビルド デプロイ デプロイメント
  コンテナ コンテナー クラスタ クラスター クラウド サーバ サーバー クライアント ホスト
  ネットワーク インターネット イーサネット プロトコル パケット ルータ ルーター スイッチ
  ファイアウォール ファイアウオール ファイヤーウォール ゲートウェイ ゲートウエイ ソケット
  エンドポイント アドレス ドメイン プロキシ プロキシー セッション コネクション
  ダウンロード アップロード ストリーミング ストリーム スループット レイテンシ レイテンシー
  タイムアウト タイムスタンプ アクセス アカウント パスワード パスフレーズ ログイン ログアウト
  セキュリティ セキュリティー セキュリティホール マルウェア フィッシング サイバー
  ユーザ ユーザー グループ ロール トークン メッセージ イベント ログファイル
  データ データベース テーブル カラム レコード フィールド インデックス スキーマ ビュー
  クエリ クエリー トランザクション ロールバック バックアップ リストア スナップショット
  レプリケーション マイグレーション ロック デッドロック シャーディング パーティション
  スタック キュー リスト ハッシュ ハッシュテーブル グラフ ベクトル マトリックス
  ファイル ディレクトリ ディレクトリー フォルダ フォルダー アーカイブ フォーマット
  エンコード デコード エンコーディング デコーディング バイナリ バイナリー テキスト
  ブラウザ ブラウザー ウェブサイト ウエブサイト ウェブページ ホームページ
  ブックマーク ハイパーリンク リンク レンダリング スタイルシート テンプレート
  リクエスト レスポンス ヘッダ ヘッダー パラメタ クッキー セレクタ セレクター
  フロントエンド バックエンド フルスタック ユーザビリティ アクセシビリティ レイアウト
  ダイアログ ウィンドウ ウインドウ ボタン メニュー ツールバー スクロール カーソル
  ポップアップ ショートカット クリップボード チェックボックス スクリーンショット
  ダッシュボード モニタリング アラート ベンチマーク パフォーマンス パフォーマンスチューニング
  ライセンス ドキュメント マニュアル チュートリアル サンプル インストール アンインストール
  アップデート アップグレード ダウングレード インポート エクスポート システム サービス
  エラー エラーメッセージ フィルタ フィルター コマンド ターミナル コンソール シェル
  ニューラルネットワーク ディープラーニング データセット モデル パーセプトロン トランスフォーマー
  コーデック ビットレート フレームレート サンプリング ミキサー スピーカー アンプ
  シリアライズ デシリアライズ デリミタ デリミター バリデーション サニタイズ エスケープ
  プレフィックス サフィックス ワイルドカード キャレット ハイライト ステータス リビジョン
  サイドバー スクロールバー ドロップダウン プルダウン ラジオボタン バッジ アイコン
  プレースホルダ プレースホルダー カレンダー サムネイル プレビュー ツールチップ
  キーボード マウスポインタ マウスポインター タッチパネル バックライト トラックパッド
  マザーボード ドライブ コネクタ コネクター スキャナ スキャナー プリンタ プリンター
  アダプタ アダプター プロジェクタ プロジェクター バッテリ バッテリー ノイズフィルタ ノイズフィルター
  パッチ インストーラ インストーラー リンカ リンカー ブレークポイント スタックトレース
  コールバック ディスパッチャ イテレータ イテレーター ジェネレータ ジェネレーター
  ロードバランサ ロードバランサー アクセスキー ペイロード リダイレクト サブネット
  マルチキャスト ユニキャスト ブロードキャスト オーケストレーション ネームスペース
  レプリカ フェイルオーバー チェックサム ファイルシステム シンボリックリンク
  タスクバー アニメーション リカバリ リカバリー メンテナンス モード ルーティング
  メール スケジュール コンフィグレーション ルーティン スケジューリング
  インジケータ インジケーター ナビゲーション トラフィック ユーティリティ
  カタログ マネージャ マネージャー
  トランジスタ トランジスター ダイオード レギュレータ レギュレーター コンデンサ コンデンサー
  キャパシタ キャパシター インダクタ インダクター ゼネレータ ゼネレーター オシロスコープ
  マルチメータ マルチメーター ロジックアナライザ ロジックアナライザー スペクトラムアナライザー
  マイクロコントローラ マイクロコントローラー シフトレジスタ シフトレジスター フリップフロップ
  マルチプレクサ マルチプレクサー デマルチプレクサ デマルチプレクサー フォトカプラ フォトカプラー
  フォトダイオード トランス インバータ インバーター コンバータ コンバーター サーミスタ サーミスター
  アセンブラ アセンブラー プリプロセッサ プリプロセッサー エミュレータ エミュレーター
  シミュレータ シミュレーター シミュレーション プロファイラ プロファイラー リファクタリング
  ガベージコレクション ガベージコレクター マルチスレッド フォーマッタ フォーマッター
  オートコンプリート ページネーション パンくずリスト パンくずナビ パンくずナビゲーション
  アンサンブル ハイパーパラメータ ハイパーパラメーター ミニバッチ オプティマイザー
  パーティション パーティショニング シャーディング シャード ミラーリング ストライピング
  フェイルバック ロールバック コネクションプール コネクション トランスポート
  ダイアログボックス プログレスバー ファビコン ウィザード ウイザード カルーセル
  ハンバーガーメニュー サイドメニュー タブメニュー コンテキストメニュー ホワイトスペース
  レスポンシブデザイン クロスプラットフォーム ツリービュー ステータスバー タイトルバー
  フッター タスクトレイ システムトレイ ステータスコード モーダルダイアログ
  キャリブレーション サーボモータ サーボモーター アクチュエータ アクチュエーター
  コントローラ コントローラー マイクロフォン マイクロホン コネクションプール
  カプセル インヘリタンス ポリモーフィズム シングルトン ランタイム スーパークラス
  デストラクター デバッグログ アクセスログ エラーログ セキュリティーログ
  フレームバッファ キーフレーム ビューポート ヒストグラム グラフィックス
  レイヤ レイヤー ポリゴン ケーブル プロペラ オーディオ サンプリング リテラル リソース
  ショートカットキー キーコード キャプチャーボード スキャナー チャンネル チャネル
  サンプラー リサンプリング エフェクター モデリング マッピング テキストボックス
  キャッシュメモリー メモリーソケット メモリーモジュール アクセスポイント ファンクションキー
`.trim().split(/\s+/u)]);

// 1文字違いでも別の意味で使う語と、長音・外来語の許容表記は補正しない。
const accepted = new Set([...vocabulary, 'トレッキング', 'キュウ', 'メソード', 'データベイス', 'ウインドー',
  'ウィンドー', 'レジストリ', 'アプリケイション', 'バッター', 'コンテスト', 'サプリ', 'プロレス',
  'スキマ', 'カレンダ', 'マウス', 'カウント', 'ラベル', 'コード', 'コードレス', 'バッチ',
  'バケット', 'サンプル', 'ハンド', 'センター', 'メモル', 'タブ', 'ホスト', 'ゲスト', 'ギフト',
  'マネジャ', 'マネジャー', 'ソフトウエア', 'ハードウエア', 'ミドルウエア', 'ファームウエア',
  'コンポジット', 'フレームワークス', 'マテリアルズ', 'ライブラリィ', 'ファイアーウォール']);

const variants = new Map<string, string | null>();
function register(spelling: string, standard: string): void {
  if (spelling.length < 3 || accepted.has(spelling)) return;
  const previous = variants.get(spelling);
  // 短音・長音両方の候補に戻せる場合のみ、入力と末尾が揃う方を採る。
  if (previous && previous.replace(/ー$/, '') === standard.replace(/ー$/, '')) {
    if (standard.endsWith('ー') === spelling.endsWith('ー')) variants.set(spelling, standard);
    return;
  }
  variants.set(spelling, previous === undefined ? standard : null);
}

export const kanaConfusions = ['ツッ', 'イィ', 'エェ', 'ウゥ', 'アァ', 'オォ', 'ユュ', 'ヤャ', 'ヨョ',
  'カガ', 'キギ', 'クグ', 'ケゲ', 'コゴ', 'サザ', 'シジ', 'スズ', 'セゼ', 'ソゾ',
  'タダ', 'テデ', 'トド', 'ハバパ', 'ヒビピ', 'フブプ', 'ヘベペ', 'ホボポ',
  'ンソ', 'ツシ', 'タ夕', 'ト卜', 'カ力', 'ロ口', 'エ工', 'ニ二', 'チヂ', 'スヌ', 'ムミ', 'ルリ', 'トロ', 'ウワ',
  'ュェ', 'すず', 'かが', 'はばぱ'];
for (const term of vocabulary) {
  for (let i = 0; i < term.length; i++) {
    const head = term.slice(0, i);
    const char = term[i];
    const tail = term.slice(i + 1);
    register(head + char + char + tail, term);
    // 語末の音節の読み違い、または同じ子音を続けて打った場合。
    if (term.length >= 4 && !tail && char === 'ル') {
      register(head + 'ロ', term);
      register(head + 'ム', term);
    }
    if (term.length >= 4 && head && tail) register(head + head[head.length - 1] + tail, term);
    if (term.length >= 4 && char === 'ー' && /[オコソトノホモヨロ]$/u.test(head)) register(head + 'ウ' + char + tail, term);
    if (term.length >= 6 && char === 'ル' && /[アカサタナハマヤラワオコソトノホモヨロ]$/u.test(head)) register(head + 'ー' + tail, term);
    if (char === 'ン' && /^[プブム]/u.test(tail)) register(head + 'ム' + tail, term);
    // 長い語に限り、同じ行の打ち違いや長音の直前で母音を重ねた場合も扱う。
    if (term.length >= 5) {
      if (char === 'ウ' && tail.startsWith('ェ')) register(head + 'フ' + tail, term);
      if (char === 'ー' && /[ウクスツヌフムユル]$/u.test(head)) register(head + 'ウ' + char + tail, term);
      if ('ラリルレロ'.includes(char)) {
        for (const other of 'ラリルレロ') register(head + other + tail, term);
      }
      if (char === 'リ') register(head + 'ニ' + tail, term);
    }
    // 「ーション」等で、長音を拗音の後ろに移してしまう場合。
    if (char === 'ー' && /^.[ャュョ]/u.test(tail)) register(head + tail.slice(0, 2) + char + tail.slice(2), term);
    if ('ァィゥェォャュョ'.includes(char)) {
      const large = String.fromCharCode(char.charCodeAt(0) + 1);
      register(head + char + large + tail, term);
      // 拗音の直前の長音を省く表記でも、小書き文字の誤りを拾う。
      const short = head.replace(/ー(?=.$)/u, '');
      if (short !== head && accepted.has(short + char + tail)) register(short + large + tail, term);
    }
    if (char === 'ュ' && tail === 'ー') register(head + char + 'ウ' + tail, term);
    if (term.length >= 3 && tail && char !== tail[0]) {
      register(head + tail[0] + char + tail.slice(1), term);
    }
    if (i > 0 && (term.length >= 6 || (tail && (term.length >= 5 || /[ーッャュョェィァォゥ]/u.test(char))))) {
      if (tail || char !== 'ー') register(head + tail, term);
    }
    // 濁点・半濁点に加え、OCR で混同されやすい片仮名と漢字も扱う。
    for (const group of kanaConfusions) {
      if (!group.includes(char)) continue;
      for (const other of group) {
        register(head + other + tail, term);
        // 小書き文字の直前で、清音と濁音を両方入力した場合。
        if (/^[ァィゥェォャュョ]/u.test(tail) && char.normalize('NFD')[0] === other.normalize('NFD')[0]) {
          register(head + char + other + tail, term);
        }
      }
    }
  }
}

// 未登録の複合語にも、辞書語を一方に持つ境界でだけ置換候補を伝播する。
// 余分な一文字を除く場合は、長い用語または重複・小書き文字に限定する。
function component(word: string): string | undefined {
  if (accepted.has(word)) return;
  if (variants.has(word)) return variants.get(word) ?? undefined;
  if (word.length < 5) return;
  let candidate: string | undefined;
  for (let i = 1; i < word.length; i++) {
    if (word.length < 7 && !/[ァィゥェォャュョ]/u.test(word[i]) &&
        !/^[ナニヌネノ]{2}$/u.test(word.slice(i, i + 2)) &&
        ![word[i - 2], word[i + 2]].includes(word[i]) && !/^[ラリルレロ]{2}$/u.test(word.slice(i - 1, i + 1))) continue;
    const shortened = word.slice(0, i) + word.slice(i + 1);
    if (!vocabulary.has(shortened) || shortened.endsWith('ー') !== word.endsWith('ー')) continue;
    if (candidate && candidate !== shortened) return;
    candidate = shortened;
  }
  return candidate;
}

// 製品名・任意の例示名を分割しないよう、複合語を作る接頭・接尾要素だけを使う。
const modifiers = new Set(['メール', 'キーボード', 'ネットワーク', 'マージ', 'リモート', 'システム', 'データ', 'ファイル', 'バックアップ', 'サーバー',
  'コマンド', 'テキスト', 'タスク', 'ウェブ', 'ウエブ', 'ソース', 'パッケージ', 'デバイス']);
const heads = new Set(['テーブル', 'メニュー', 'リスト', 'モード', 'ツール', 'ファイル', 'サービス', 'ボタン', 'サーバー', 'ドライバー']);
function compound(word: string): string | undefined {
  if (accepted.has(word) || variants.has(word) || word.length < 7) return;
  let candidate: string | undefined;
  for (let i = 2; i <= word.length - 2; i++) {
    const first = word.slice(0, i);
    const last = word.slice(i);
    const tail = modifiers.has(first) && last.length >= 4 ? component(last) : undefined;
    const head = heads.has(last) && first.length >= 4 ? component(first) : undefined;
    const next = head ? head + last : tail ? first + tail : undefined;
    if (!next) continue;
    if (candidate && candidate !== next) return;
    candidate = next;
  }
  return candidate;
}

/** 複合語の一部や識別子を誤って切り出さず、候補が一つに決まる語だけ返す。 */
export function technicalKanaSpelling(text: string, start: number, word: string): string | undefined {
  if (word.length < 3 || word.length > 32 || (/[\w./@-]/.test(text[start - 1] ?? '') &&
      !/(?:^|[^\w./@-])(?:IP|MAC|URL|DNS|HTTP|USB|CPU|GPU)$/u.test(text.slice(Math.max(0, start - 6), start))) ||
      /[\w/@-]/.test(text[start + word.length] ?? '')) return;
  const candidate = component(word) ?? compound(word);
  if (!candidate) return;
  if (word.length <= 3) {
    // 短い語は一般語と衝突しやすい。分野を特定できない場合は置換しない。
    const before = text.slice(Math.max(0, start - 28), start).split(/[。！？\r\n]/u).pop() ?? '';
    const after = text.slice(start + word.length, start + word.length + 28).split(/[。！？\r\n]/u)[0];
    const technical = /実行|起動|設定|更新|通信|接続|処理|送信|受信|保存|画面|端末|機器|容量|負荷|再生|配信|適用|転送|検出|記録|未読|復元|監視|優先度|競合|疎通|識別子|エラー|システム|ログ|ソフト|データ|コード|プログラム|ファイル|ポート|シンボル|パケット|ネットワーク|パラメータ|バックアップ/u;
    if (!technical.test(before) && !technical.test(after) && !/出力|増幅|電源|回路|電圧|電流|音量/u.test(before + after)) return;
  }
  return candidate;
}
