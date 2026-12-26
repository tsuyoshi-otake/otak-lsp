import { Token } from '../../../../shared/src/types';
import { ProofreadingRuleContext } from './proofreadingRuleTypes';
import { typingVariants, voicingVariants } from './kanaSpellingIndex';

// 日常の普通名詞。固有名詞や製品名は文書内での反復を根拠にする。
const vocabulary = [
  'エレベーター エスカレーター マンション アパート ベランダ バルコニー インターホン エントランス',
  'カーテン カーペット クッション ソファー テーブル ベッドルーム キッチン トイレットペーパー',
  'シャンプー ドライヤー タオルケット ハンカチ カレンダー リモコン ストーブ エアコン',
  'スーツケース リュック ランドセル アクセサリー ネックレス イヤリング ブレスレット サングラス',
  'スニーカー ジャケット セーター スカート ワンピース パジャマ エプロン ヘルメット',
  'バッテリー ハンドル ブレーキ オートバイ トラック タクシー バスケット バスターミナル',
  'スーパーマーケット コンビニエンスストア レストラン コーヒーショップ カフェテリア デパート',
  'メニュー ドレッシング デザート アイスクリーム チョコレート キャラメル ビスケット',
  'ドーナツ ホットケーキ シュークリーム プリン アーモンド チーズケーキ ヨーグルト',
  'オムレツ オムライス ハンバーグ ハンバーガー ホットドッグ サンドイッチ スパゲッティ',
  'カレーライス ソーセージ コロッケ ブロッコリー アスパラガス カリフラワー アボカド',
  'グレープフルーツ パイナップル オレンジ レモネード ミネラルウォーター',
  'オリーブオイル マヨネーズ ケチャップ マーガリン フライパン オーブン トースター',
  'アレルギー リハビリ リハビリテーション クリニック インフルエンザ ストレス カウンセリング',
  'トレーニング ウォーキング ジョギング サッカー バドミントン バスケットボール バレーボール',
  'ラケット ユニフォーム スタジアム グラウンド オリンピック マラソン キャンプ テント',
  'オーケストラ コンサート クラシック バイオリン トランペット サックス フルート チケット',
  'クリスマス ハロウィーン パーティー バースデー プレゼント サプライズ イベント アルバム',
  'ボランティア サークル ワークショップ アンケート ディスカッション プレゼンテーション',
  'コミュニケーション シミュレーション シミュレーター デモンストレーション リハーサル',
  'スケジュール カリキュラム セミナー パンフレット ポスター チラシ アナウンス メッセージ',
  'ジャーナリスト ニュース インタビュー アナウンサー テレビジョン ドキュメンタリー',
  'リュックサック バックパック ハンドバッグ トートバッグ ショルダーバッグ ポシェット',
  'コインロッカー パスポート ストラップ カメラマン グラスファイバー トッピング',
  'ティッシュ ティッシュペーパー キッチンペーパー ペーパータオル ウェットティッシュ',
  'ラップフィルム アルミホイル ポリバケツ ビニールシート ビニールテープ ハンドソープ',
  'タンブラー コーヒーメーカー ジューサー オーブントースター ミキサー ドライバー',
  'クレジットカード キャッシュカード ショッピングカート スマートフォン イヤホン',
  'ホワイトボード ブラックボード キーボード スコアボード テーブルクロス スクリーン',
  'スキャナー カートリッジ コンセント タッチパネル プロジェクター ディスプレイ',
  'デジタルカメラ ビデオカメラ カメラケース コーヒーカップ ティーカップ マグカップ',
  'ビニールバッグ ボールペン クリップボード ファイルケース リングファイル',
  'トンネル ガードレール バイパス ロータリー モノレール プラットホーム',
  'スプーン フォーク ナプキン トレイ テーブルマット ソーサー ポット',
  'マフラー スカーフ ネクタイ ブラウス カーディガン レインコート サンダル',
  'ハーモニカ オルガン クラリネット シンバル タンバリン ピアニカ',
  'スーパー コンビニ ホテル ガソリンスタンド ショッピングセンター',
  'スリッパ カバン タオル マスク ハンガー ハンカチーフ パンツ',
  'コーヒー ミルク ココア カフェラテ レモンティー ミルクティー ハーブティー エスプレッソ カプチーノ',
  'ジュース ソーダ サイダー オレンジジュース スムージー レモンスカッシュ',
  'ピーマン トマト キュウリ キャベツ レタス ニンジン トウモロコシ タマネギ ジャガイモ',
  'バナナ メロン レモン イチゴ キウイ マスカット ブルーベリー',
  'チーズ バター ジャム スープ シチュー カレー ラーメン サラダ パスタ グラタン',
  'レシート レジスター クーポン ポイント ショッピング セール コーナー ショップ',
  'レジャー ハイキング サイクリング ピクニック スキー スケート プール スイミング',
  'バランス エネルギー カロリー ビタミン カルシウム ミネラル アルコール',
  'リサイクル リユース リデュース ペットボトル プラスチック アルミニウム ガラス ビニール',
  'コミュニティ パトロール サービス サポート センター スタッフ グループ チーム',
  'アドバイス アイデア インフォメーション アクセス ガイドブック ハンドブック',
  'バスタオル ハンドタオル フェイスタオル ショッピングバッグ ストッキング スウェット',
  'オートマチック タイヤ ワイパー ウインカー アクセル シートベルト',
  'アルバイト スタジオ スタート ゴール エントリー キャンセル チェックイン チェックアウト',
  'ノート ブラシ シャープペンシル ホチキス ファイル バインダー テープ セロハンテープ',
  'スマホ タブレット ラジオ テレビ パソコン プリンター デジカメ ビデオ',
  'シャワー サウナ バスタブ バスルーム トイレ タイル マット スポンジ ミラー',
  'レンタカー レンタサイクル カーシェアリング ナンバープレート エンジン ガソリン ハイブリッド',
  'カーナビ カーナビゲーション ドライブレコーダー ドライブイン パーキング ターミナル',
  'プラネタリウム クレーター オーロラ ロケット スペースシャトル テレスコープ ギャラリー',
  'エレクトーン アコーディオン ドラムセット サクソフォン ピッコロ トロンボーン チェロ',
  'クッキー バウムクーヘン シロップ クロワッサン フランスパン ワッフル',
  'メモリー パスワード インターネット ブラウザー ダウンロード アプリケーション オンライン',
  'ワクチン アレルゲン サプリメント カウンセラー カウンター ユニバーサル バリアフリー',
  'シール ラベル マーカー ポストカード クリアファイル クリップ カッター',
  'ハイキングコース サイクリングロード ウォーキングコース グラウンドゴルフ マラソンコース',
  'キャビネット シェルフ サイドボード ロッカー クローゼット ベッド フロアマット ブラインド',
  'ステンレス ジュラルミン セラミック シリコーン ポリエステル ナイロン',
  'ピーラー フライヤー ケトル キッチンタイマー トースト コーヒーポット',
  'ワイヤレス デジタル リモート スマートスピーカー スマートウォッチ パソコンケース',
  'パッチワーク ステンドグラス クラフト ペーパークラフト ビーズアクセサリー クロスステッチ アップリケ',
  'バラエティー バラエティ ドキュメンタリー ニュース スポーツ アニメーション ミュージカル',
  'アップロード プリント スクリーンショット トリミング コピーアンドペースト リサイズ',
  'マンホール メーター ポンプ フィルター コンプレッサー ボイラー ヒーター センサー モーター',
  'パーカー コート ブレザー ベスト ダウンジャケット ダウンコート ジャンパー ウインドブレーカー',
  'ベーグル バゲット フォカッチャ ブリオッシュ バターロール チョココロネ カステラ マドレーヌ',
  'カボチャ ホウレンソウ サツマイモ ダイコン ハクサイ タケノコ ラディッシュ カリフラワー',
  'ファゴット オーボエ トロンボーン サクソホン チューバ ユーフォニアム ティンパニ エレキギター',
  'ビーグル ダックスフント チワワ ポメラニアン シェパード コーギー レトリバー プードル ブルドッグ',
  'シュナウザー パピヨン マルチーズ ダルメシアン パグ テリア スパニエル ラブラドール',
  'クレヨン パレット キャンバス スケッチブック コンパス スケッチ マスキングテープ カッターナイフ ホッチキス',
  'ストレッチ スクワット ランニング ダンベル バーベル プッシュアップ フィットネス ヨガマット',
  'ゴーグル シュノーケル ラッシュガード ライフジャケット ウェットスーツ フィン ボンベ パドル',
  'コンディショナー トリートメント リンス ヘアピン クレンジング ローション デオドラント',
  'ヘッドホン スピーカー モニター ケーブル ルーター ヘッドライト ウェブカメラ',
  'アクアマリン アメシスト ガーネット サファイア エメラルド オパール ダイヤモンド ターコイズ',
  'トパーズ トルマリン シトリン ペリドット ラピスラズリ ムーンストーン アレキサンドライト',
  'アンティーク ガーデニング ガレージ スペース オープンスペース ウッドデッキ ジャングルジム ブランコ シーソー',
  'ペダル チェーン サドル ハーネス トロフィー メダル ジャージ ポケット キッチンワゴン ボックス',
  'ページ ホームページ コンサートホール エピソード コメント サービス トラブル レジャーシート',
].join(' ').split(' ');

// 終端の長音や「サンドウィッチ」等、表記の選択であるものは補わない。
const accepted = new Set([...vocabulary, 'サンドウィッチ', 'サンドイチ', 'スパゲティ',
  'スパゲッティー', 'スパゲッテイ', 'グランド', 'ドーナッツ', 'ハロウィン', 'ヴァイオリン',
  'スキャナ', 'ディスプレー', 'プロジェクタ', 'キイボード', 'ホワイトボート', 'プードル', 'オーボーエ',
  'サクソフォン', 'レトリーバー', 'ダックスフンド', 'ウィンドブレーカー', 'パーカ', 'バケット',
  'ダイアモンド', 'アメジスト', 'ヘッドフォン', 'ウエットスーツ', 'スノーケル', 'ホチキス', 'サファイヤ']);
const small = 'ァィゥェォャュョッ';
const large = 'アイウエオヤユヨツ';
function* spellings(word: string) {
  yield* typingVariants(word);
  yield* voicingVariants(word);
  // 長音符を直前の母音で打った場合。末尾の長音の省略や別表記とは区別する。
  if (word.endsWith('ー')) {
    for (const vowels of ['アカガサザタダナハバパマヤラワャ', 'イキギシジチヂニヒビピミリィ',
      'ウクグスズツヅヌフブプムユルュ', 'エケゲセゼテデネヘベペメレェ', 'オコゴソゾトドノホボポモヨロョ']) {
      if (vowels.includes(word[word.length - 2])) yield word.slice(0, -1) + vowels[0];
    }
  }
  // ラ行の語尾は子音が同じ。末尾の母音の打ち違いを調べる。
  if (word.length <= 4 && /[ラリルレロ]$/u.test(word)) {
    for (const end of 'ラリルレロ') {
      if (!word.endsWith(end)) yield word.slice(0, -1) + end;
    }
  }
  for (let i = 1; i < word.length; i++) {
    if (word[i] === 'ジ' || word[i] === 'ズ') {
      for (const replacement of word[i] === 'ジ' ? 'ヂヅ' : 'ヅジ') {
        yield word.slice(0, i) + replacement + word.slice(i + 1);
      }
    }
    const index = small.indexOf(word[i]);
    if (index >= 0) yield word.slice(0, i) + large[index] + word.slice(i + 1);
    // 手書きや文字認識で形が近い文字も、元の語に一意に戻るときだけ扱う。
    for (const pair of ['ンソ', 'シツ', 'クワ', 'スヌ', 'ム厶', 'ワウ', 'リソ', 'スソ', 'ケク', 'レル']) {
      const pos = pair.indexOf(word[i]);
      if (pos >= 0) yield word.slice(0, i) + pair[1 - pos] + word.slice(i + 1);
    }
  }
}

function indexWord(index: Map<string, string | null>, word: string, minimum = 4) {
  for (const variant of spellings(word)) {
    if (variant.length < minimum || accepted.has(variant)) continue;
    const previous = index.get(variant);
    index.set(variant, previous === undefined || previous === word ? word : null);
  }
}
const standard = new Map<string, string | null>();
for (const word of vocabulary) indexWord(standard, word);
// 複合語の前半と後半の双方に同じ打ち間違いを適用し、語境界をまたぐ転置も扱う。
function compose(prefixes: string, endings: string) {
  for (const left of prefixes.split(' ')) {
    for (const right of endings.split(' ')) {
      const word = left + right;
      accepted.add(word);
      indexWord(standard, word);
    }
  }
}
compose('トイ ミニチュア スタンダード', 'プードル');
compose('ミニチュア スタンダード', 'ダックスフント シュナウザー');
compose('ゴールデン ラブラドール', 'レトリバー レトリーバー');
compose('テナー アルト バリトン ソプラノ', 'サックス サクソフォン リコーダー');
compose('カレー チーズ レーズン メロン クリーム コーン ジャム バター チョコ フランス ミルク サンド', 'パン');
compose('デジタル ビデオ コンパクト フィルム', 'カメラ レコーダー');
compose('バター チョコ ミルク チーズ', 'クリーム クッキー ケーキ トースト');
compose('ハンド ボディ フェイス リップ ヘア', 'クリーム オイル');
compose('ハンド ボディ フェイス', 'ソープ ローション');
compose('ヘア メイク ボディ ネイル', 'ブラシ');
compose('サーフ スノー スケート', 'ボード');
compose('マリン ビーチ スポーツ', 'シューズ サンダル');
compose('ダイビング スイミング', 'マスク ゴーグル');
compose('ヘッド テール フラッシュ', 'ライト');
compose('ペン カード スマホ タブレット', 'ケース');

// 三文字に縮んだ語や短い普通名詞は人名にもなりやすいので、用途を示す語を要求する。
interface ShortNoun {
  preferred: string;
  cue: RegExp;
  // 辞書の人名とも一致する場合は、物を特定する修飾語とその用途の両方が必要。
  modifier?: RegExp;
  action?: RegExp;
}
const shortNouns = new Map<string, ShortNoun | null>();
function shortTerms(words: string, cue: RegExp, modifier?: RegExp, action?: RegExp) {
  for (const preferred of words.split(' ')) {
    accepted.add(preferred);
    const forms = new Set(spellings(preferred));
    // 末尾の長音の有無は、表記の選択なので扱わない。
    if (preferred.length === 4 && !preferred.endsWith('ー')) forms.add(preferred.slice(0, -1));
    for (const variant of forms) {
      if (accepted.has(variant) || variant.length !== 3 &&
          !(preferred.length === 3 && variant.length === 4) &&
          !(variant.length === 2 && modifier)) continue;
      const previous = shortNouns.get(variant);
      if (previous && previous.preferred === preferred) {
        // 野菜のように買い物・調理・栽培で共通する語は、異なる用途でも同じ候補を保つ。
        previous.cue = new RegExp(previous.cue.source + '|' + cue.source, 'u');
        previous.modifier ??= modifier;
        previous.action ??= action;
      } else {
        shortNouns.set(variant, previous !== undefined ? null : { preferred, cue, modifier, action });
      }
    }
  }
}
shortTerms('ピアノ ギター ドラム ラッパ', /音|楽|奏|曲|弾|鍵盤|習|練習|演|教室|調律|舞台|部屋|教え/u);
shortTerms('チェーン ブレーキ ペダル サドル タイヤ ライト', /車輪|自転車|自動車|異音|確認|安全|調整|点検|修理|交換|動き|整備|踏|後輪|前輪/u);
shortTerms('シーソー ブランコ ボックス', /公園|遊具|遊び|安全|児童|幼児|広場|遊[びぶん]|収納|荷物|配達|宅配|回収|設置/u);
shortTerms('ジャージ ポケット キッチン シーツ カーテン シート ケトル', /衣類|家具|棚|洗|汚れ|破れ|ほこり|取替|交換|濡れ|拭|服|床|生地|台所|手入れ|布|食器|電気|故障|動[かいく]/u);
shortTerms('ミカン リンゴ ブドウ イチゴ', /旬|畑|果樹|食|切|育|採|収穫|出荷|栽培|実|売り場|産地/u);
shortTerms('メール ページ サイト サービス', /市|県|案内|利用|掲載|通知|送付|問[い合]|登録|公開/u,
  /(?:電子|公式|専用|連絡|紹介|情報|案内|広報|予約|登録|観光|申請|特設|募集|相談)$/u, /^[をでにのへは]/u);
shortTerms('ボール', /箱|梱包|荷物|古紙/u, /段$/u, /^(?:箱|紙|製|を|に|の)/u);
shortTerms('データ', /音声|映像|写真|画像|記録|保存|送信|整理|情報|削除|復元|入力/u,
  /(?:音声|画像|数値|測定|観測|記録|動画|映像|統計)$/u, /^[をにがのは]/u);
shortTerms('ブラシ メイク ヘアピン リンス', /髪|毛先|歯|化粧|洗|顔|落と|とかす|梳か|磨|洗面|入浴|手入れ|使い方/u,
  /(?:歯|洗顔|化粧|頭皮|毛先|洗髪|清掃|掃除)(?:用の?|用)?$/u, /^(?:で(?:洗|磨)|を(?:使|買|交換|洗)|の(?:毛|交換|使い方))/u);
shortTerms('モニター テレビ マウス カメラ ゲーム', /新品|中古|電源|配線|設定|接続|画面|薄型|液晶|電池|携帯|充電|放送|音量|録画|撮影|映像|操作|機器|機能/u);
shortTerms('バッグ ゴーグル パドル ボンベ', /水中|海岸|海水|潜|泳|水泳|酸素|空気|防水|持ち物|荷物|装着|水面|海辺|船|漕/u);
shortTerms('ゴム ブラシ マーカー ケース', /絵|紙|描|消し|書き|筆箱|文房具|画材|工作|太字|細字|油性|水性/u);
shortTerms('ルビー パール オパール', /鉱物|光沢|宝石|原石|指輪|装飾|加工|細工|鑑定|輝き|宝飾/u);
shortTerms('タオル ハンカチ シャツ コート ズボン エプロン スリッパ マフラー', /洗|干|ぬら|濡|絞|拭|掛|巻|着|脱|畳|風呂|衣類|布|入浴|首|手拭|清潔|洗面|ポケット|振|ぬぐ|涙/u);
shortTerms('レモン バナナ トマト メロン', /果|野菜|皮|食|味|切|刻|煮|焼|炒|冷|甘|酸|畑|農/u);
shortTerms('レシート クーポン スーパー ポイント', /買|売|購入|店舗|会計|配布|受取|レジ|精算|領収|会員|金額|割引|値引|商品|支払|品物|食材/u);
shortTerms('コーヒー ジュース ソーダ サイダー ケーキ カレー ラーメン スープ パン チーズ バター', /飲|食|注|煮|焼|皿|注文|料理|店|昼|朝|夕|甘|好物|味|熱|冷|杯|メニュー/u,
  /(?:焼きたて|手作り|朝食|給食|弁当|おやつ|料理|バター|小麦|生地|チョコ|チーズ|砂糖|ジャム)[のにをがも]?$/u,
  /^を(?:食|焼|切|温め|挟|塗|味わ|買|作|注文|ひと口)/u);
shortTerms('コーナー トイレ シャワー サウナ', /会場|会館|受付|階|入口|展示|施設|建物|劇場|ホテル|センター|開放|休憩|閉鎖|利用|浴室|入浴|洗|設置/u,
  /(?:閲覧|展示|相談|販売|案内|体験|休憩|受付|読書|図書|物販|特設|試食)[用の]?$/u,
  /^を(?:開|閉|設|利用|移転|改修|増設|撤去|休止|運営)/u);
shortTerms('シール ラベル ペン ノート ホチキス クリップ テープ', /文具|文房具|貼|印刷|台紙|用紙|書類|紙|文字|手帳|封筒|手紙|机|引き出し|筆箱|留め|とじ|綴/u);
shortTerms('アプリ マップ サイト メール ツール ガイド チラシ', /公開|配布|地図|散策|利用|公式|通知|情報|案内|掲載|閲覧|登録|更新|配信|端末|スマホ|スマートフォン|画面|ダウンロード|ウェブ|防災|観光|便利/u);
shortTerms('スマホ カメラ レンズ ビデオ ドローン', /撮|写真|動画|映像|記録|画面|通話|携帯|電話|充電|録音|録画/u);
shortTerms('チワワ パグ コーギー シェパード ビーグル テリア', /犬|子犬|首輪|散歩|動物|飼|連れ|動物病院|走|尻尾|しっぽ|訪問|来客|庭|玄関|吠|鳴|飛び起き|飛び出|驚|寄って/u);
shortTerms('ビオラ ホルン オーボエ サックス フルート チューバ チェロ', /楽器|手に|奏|音色|吹|響|練習|舞台|公演|音楽|弾|習|演|聴/u);
shortTerms('ドラマ アニメ クイズ', /番組|出演|放送|見[るたて]|再生|俳優|歌手|司会|録画|放映|主演|テレビ|映画|視聴|途中|再放送|今週|昨夜/u);
shortTerms('シャツ ウール ベスト ニット', /衣類|糸|縫|繕|服|ほつれ|防寒|毛糸|着|脱|厚手|帽|手袋|靴下|裏地|衣装|コート|ワッペン/u);
shortTerms('ポンプ パック タンク バルブ', /設置|交換|回収|水道|給水|排水|異常|配水|分別|収集|点検|故障|修理|紙/u);
shortTerms('カボチャ トマト キャベツ キュウリ', /採れ|畑|栽培|野菜|収穫|買|使|育て|旬|皿|食|切|煮|炒め|料理|選び/u,
  /(?:旬の|地元の|収穫した|採れた|野菜の|新鮮な|畑の)$/u, /^(?:を|の選び方|の収穫|の料理)/u);
shortTerms('ボウル トレイ カップ ラップ ミトン ポット ケトル コンロ', /台所|料理|食|皿|棚|調理|洗|混ぜ|切|使|古い|買|片付|処分|器具|調味|計量|道具|収納/u,
  /(?:計量|測定|コーヒー|ティー|紙|陶器の|持ち手付きの)$/u, /^[をのにが]/u);
shortTerms('ホール センター ロビー フロア サロン', /会場|会館|施設|文化|市民|交流|活動|受付|開館|休館|閉館|開場|公演|展示|会議|案内|開設|入場/u,
  /(?:文化|交流|市民|多目的|音楽|会議|講演|大|小)$/u, /^(?:の(?:開|休|閉|利用|貸|予約)|を(?:予約|利用|開|借))/u);
shortTerms('ケース ボール ポーチ バッグ ベルト', /眼鏡|めがね|保管|入れ|収納|手荷物|道具|運動|学校|練習|球場|試合|拾|紛失|忘れ/u,
  /(?:眼鏡|めがね|楽器|筆記具|名刺|定期|書類|鍵|小物|印鑑|時計)[用の]?$/u,
  /^(?:を|に|が|の)/u);
shortTerms('カード レター', /手紙|便り|封筒|送|書|読|祝|記念|切手|誕生日|配布/u,
  /(?:誕生日|お祝い|記念|会員|招待|贈り物|クリスマス|メッセージ)[の用]?$/u,
  /^を(?:書|送|贈|発行|読|渡|受け取|開|添え|作)/u);

// 生物名は、同じ表記の人名・地名や製品名が多い。名詞の用途が確認できたときだけ照合する。
const species = new Map<string, string | null>();
for (const word of (
  'スズメ ツバメ カラス ハト キジ ツグミ セキレイ ハクセキレイ キセキレイ セグロセキレイ ' +
  'ウグイス メジロ ヒヨドリ ムクドリ キジバト シジュウカラ ヤマガラ エナガ コゲラ モズ ' +
  'カワセミ アオサギ コサギ サギ カルガモ マガモ オシドリ カモメ ウミネコ ミサゴ ' +
  'サクラ タンポポ ヒマワリ アジサイ コスモス ツツジ スイセン チューリップ スミレ ' +
  'ネモフィラ サルビア マリーゴールド アサガオ ペチュニア ベゴニア パンジー スイートピー ' +
  'ラベンダー ゼラニウム ガーベラ ビオラ ハイビスカス シクラメン ポインセチア ' +
  'カブトムシ クワガタ アゲハチョウ モンシロチョウ テントウムシ アブラゼミ ミンミンゼミ ' +
  'グッピー メダカ ベタ コリドラス テトラ ミツバチ コオロギ オニヤンマ トンボ カマキリ ' +
  'ハクチョウ チドリ カイツブリ カワウ ガン マガン アヒル ムラサキ ヒバリ オオルリ ' +
  'イワシ サンマ サバ カツオ マグロ カンパチ シシャモ ホッケ タチウオ ヒラメ サケ ブリ アジ ' +
  'タイ マダイ キンメダイ ダイ アサリ シジミ ハマグリ ムール ホタテ カキ サザエ アワビ ' +
  'エビ イカ タコ スルメイカ ズワイガニ タラバガニ ケガニ イセエビ クルマエビ'
).split(' ')) {
  accepted.add(word);
  indexWord(species, word, word.length <= 2 ? 2 : 3);
}
const observation = /野鳥|双眼鏡|望遠|観察|図鑑|生息|分布|見かけ|写真|撮影|専門書|の姿|鳴き声|さえず|止ま[るっ]|飛[ぶびん]|花壇|開花|咲[くいき]|飼育|採集|昆虫|花|園芸|鉢|育て|植え|苗|種|庭|水やり|絵柄|模様|押し花/u;

// 色・原料・サイズを示す語に限って複合語の後半を照合する。任意の名称を切り分けない。
const qualifier = /^(?:ホワイト|ブラック|ミルク|ビター|ダーク|スイート|ナッツ|フルーツ|バニラ|チョコレート|チョコ|ストロベリー|マンゴー|イチゴ|レモン|ミント|キャラメル|ココア|コーヒー|ソフト|ミニ|ジャンボ|キッズ|ベビー|スポーツ|アウトドア|オフィス|ポータブル|デジタル|ハンド)/u;

// 短い語の転置や促音の脱落は、修飾語と組み合わさる場合だけ調べる。
const shortBases = new Map<string, string | null>();
for (const word of ['カメラ', 'カップ', 'バッグ', 'パック', 'ボード', 'マット', 'ラック', 'ケース']) {
  indexWord(shortBases, word, 3);
}

function compoundSpelling(word: string): string | undefined {
  const prefix = qualifier.exec(word)?.[0];
  if (!prefix) return;
  const tail = word.slice(prefix.length);
  const base = standard.has(tail) ? standard.get(tail) : shortBases.get(tail);
  return base ? prefix + base : undefined;
}

// 辞書に別表記でも載る濁点は普通名詞としての表記に限定する。
const voiced = new Map([['バトミントン', 'バドミントン']]);

/** 普通名詞の候補を単語全体で一意に決める。文書内の造語は checkRepeatedTerms が扱う。 */
export function* katakanaSpellings(ctx: ProofreadingRuleContext, starts: ReadonlyMap<number, Token>) {
  // 長音やカタカナを、形の近い漢字として読み取った場合。語中の一字だけを復元する。
  const similar: Record<string, string> = { 口: 'ロ', 一: 'ー', 二: 'ニ', 力: 'カ', 工: 'エ', 夕: 'タ', 卜: 'ト' };
  for (const match of ctx.text.matchAll(/[ァ-ヶー]{1,14}([口一二力工夕卜])[ァ-ヶー]{1,14}/gu)) {
    const word = match[0], start = match.index!;
    const preferred = word.replace(match[1], similar[match[1]]);
    if (word.length < 4 || !accepted.has(preferred) || !starts.has(start) ||
        !/^[をはがのでもにとへ]/u.test(ctx.text[start + word.length] ?? '') ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    yield { start, word, preferred };
  }
  // 「と」は並列の助詞にもなるため、末尾までが既知語で、直前が単独の名詞でない場合に絞る。
  for (const match of ctx.text.matchAll(/[ァ-ヶー]{3,16}[卜と]/gu)) {
    const word = match[0], start = match.index!;
    const preferred = word.slice(0, -1) + 'ト';
    const tail = ctx.text.slice(start + word.length, start + word.length + 4);
    if (!accepted.has(preferred) && !accepted.has(preferred.replace(/^(?:ウェブ|オンライン|デジタル|ミニ|チャリティー)/u, ''))) continue;
    if (word.endsWith('と') && (!/^(?:[をがはのにもで]|用紙|調査|結果|回答|会場)/u.test(tail) ||
        starts.get(start)?.baseForm === word.slice(0, -1))) continue;
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    yield { start, word, preferred };
  }
  for (const match of ctx.text.matchAll(/[ァ-ヶー厶]{2,}/gu)) {
    const word = match[0], start = match.index!;
    if (word.length > 16 || accepted.has(word) ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    let speciesName = species.get(word);
    const short = shortNouns.get(word);
    let specificUse = false;
    if (short || speciesName) {
      const left = ctx.text.slice(Math.max(0, start - 20), start).split(/[。！？\s「」『』]/u).pop() ?? '';
      const right = ctx.text.slice(start + word.length, start + word.length + 20).split(/[。！？\s「」『』]/u)[0];
      if (!/^(?:[をがのはにもとでへ]|番組|用|向け|帽|編み|細工|貝|機|落とし|箱|紙|製)/u.test(right)) continue;
      const seafood = /鮮魚|魚介|魚屋|貝|鮮度|干物|漁獲|市場|水揚げ|旬の|刺し身|刺身|切り身|煮付け|焼き魚|海産|塩焼き|寿司|釣り|煮魚|魚料理/u.test(left + ' ' + right);
      if (speciesName && !observation.test(left + ' ' + right) && !seafood) speciesName = undefined;
      if (!speciesName && short) {
        if (!short.cue.test(left + ' ' + right)) continue;
        specificUse = !!short.modifier?.test(left) && !!short.action?.test(right);
        if (word.length === 2 && !specificUse) continue;
      } else if (!speciesName) continue;
    }
    // 促音や長音符を一つ余分に入力すると未知語になる。挿入位置を全辞書に展開せず、
    // 入力から記号だけを一つ外して正用形に戻る場合に限る。
    let reduced: string | undefined;
    if (word.length >= 5 && /[ッー]/u.test(word)) {
      for (let k = 1; k < word.length; k++) {
        if (!/[ッー]/u.test(word[k])) continue;
        const form = word.slice(0, k) + word.slice(k + 1);
        if (!accepted.has(form)) continue;
        if (reduced && reduced !== form) { reduced = undefined; break; }
        reduced = form;
      }
    }
    const preferred = speciesName ?? short?.preferred ?? voiced.get(word) ?? (standard.has(word) ? standard.get(word) : compoundSpelling(word) ?? reduced);
    if (!preferred) continue;
    // 呼吸音などにもなる短い店名は、場所・営業・買い物を表す場合に限る。
    if (preferred === 'スーパー') {
      const left = ctx.text.slice(Math.max(0, start - 18), start).split(/[。！？\s]/u).pop() ?? '';
      const right = ctx.text.slice(start + word.length, start + word.length + 18).split(/[。！？\s]/u)[0];
      if (!/店|売|買|寄|近く|駅前|向かい|荷物|営業|開い|閉ま|安い|安か|食品|野菜|果物/u.test(left + right) ||
          !/^(?:[をがのはにもでへ]|から|まで)/u.test(right)) continue;
    }
    const token = starts.get(start);
    if (!token || !token.isNoun() && token.pos !== '接頭詞') continue;
    if (token.surface !== word) {
      const next = starts.get(token.end);
      if (!next || next.posDetail1 === '固有名詞' || token.surface + next.surface !== word) continue;
      // 一字落ちた色名が人名に分割されても、残る普通名詞と正式な複合語が一致する場合は補える。
      const prefix = qualifier.exec(preferred)?.[0];
      const lostPrefixLetter = prefix && token.surface.length + 1 === prefix.length &&
        standard.has(word) && next.isNoun() && prefix + next.surface === preferred;
      // 複合語の前半の末尾を一字落とすと、前後とも既知の名詞に分かれる場合がある。
      const lostJoin = token.surface.length >= 2 && next.surface.length >= 2 &&
        token.posDetail1 === '一般' && next.posDetail1 === '一般' && preferred.length === word.length + 1 &&
        preferred.startsWith(token.surface) && preferred.endsWith(next.surface);
      const splitEnding = short && next.surface.length === 1 && preferred.startsWith(token.surface);
      // 脱字で先頭一字が接頭詞になり、残りが別の普通名詞になる場合。
      const splitPrefix = token.pos === '接頭詞' && token.surface.length === 1 && next.isNoun() &&
        preferred.length === word.length + 1 && preferred.startsWith(token.surface) &&
        /^[をがはのでに]/u.test(ctx.text.slice(next.end, next.end + 1));
      const use = ctx.text.slice(next.end, next.end + 14).split(/[。！？\s]/u)[0];
      const splitVariant = next.posDetail1 === '一般' &&
        (speciesName && (token.posDetail1 === '一般' || /^(?:を育て|が咲|の(?:花|苗|開花|鳴き声))/u.test(use)) ||
         token.posDetail1 !== '固有名詞' && (short ||
          token.surface.endsWith(next.surface[0]) && token.surface + next.surface.slice(1) === preferred && /手に|奏|演|音|楽|吹/u.test(use) ||
          preferred.length === word.length && /[ャュョィェッ]/u.test(preferred) && /会場|展示|市民|施設|開館|休館|観覧|参加|縫|繕|糸|ほつれ/u.test(use)));
      if (!lostPrefixLetter && !lostJoin && !splitEnding && !splitPrefix && !splitVariant && (token.posDetail1 === '固有名詞' ||
          !(token.surface === preferred || token.posDetail1 === '代名詞' ||
            token.surface === prefix && next.baseForm === '*'))) continue;
    } else {
      // 未知語の道具が固有名詞に推定されても、「で拭く」など道具の格を確認できる。
      const instrument = short && token.baseForm === '*' &&
        /^で(?:拭|ふ[くい]|ぬぐ|磨|包|奏|弾|叩)/u.test(ctx.text.slice(token.end, token.end + 5));
      if (!specificUse && (token.posDetail1 === '固有名詞' && !instrument || token.baseForm !== '*' && !voiced.has(word))) continue;
    }
    if (/[A-Za-z0-9_・]$/u.test(ctx.text[start - 1] ?? '') ||
        /^(?:[A-Za-z0-9_・]|さん|氏|様|選手|社長|株式会社)/u.test(ctx.text.slice(start + word.length, start + word.length + 5))) continue;
    yield { start, word, preferred };
  }
}
