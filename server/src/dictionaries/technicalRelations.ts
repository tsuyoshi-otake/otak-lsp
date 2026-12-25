import { informationDefinitions } from './technicalInformation';
import { scientificDefinitions } from './technicalScience';

// 動作・対象・方向など、独立した特徴のすべてが
// 同じ説明にあることを要求し、目的語の名前や修飾語の長さ、語順に依存し過ぎないようにする。
type Relation = Readonly<Record<string, readonly RegExp[]>>;
const control = /処理|実行|タスク|作業|応答|関数|呼び出|要求|ジョブ|操作|命令|完了/u;
const remote = /(?:サーバー?|クラウド|ネット上|サイト|リモート|オンラインストレージ|遠隔地|ホスト|配信元)/u;
const local = /(?:端末|手元|ローカル|自分の|パソコン|スマートフォン|スマホ|PC|クライアント|携帯電話)/u;
const data = /情報|データ|中身|内容|ファイル|文書|画像|記録|書庫|容量|サイズ|元の|元通り|元どおり/u;
const functionName = /メソッド|関数|呼出|呼び出|プログラム|手続き|サブルーチン|プロシージャ|コールバック|API/u;
const bits = /ビット|バイト|桁|けた|情報|記憶|表現|表す|表せ|デジタル|二進|2進/u;
const network = /通信|受け取|返す|送る|送信|応答|要求|依頼|提供|要求元|要請|サービス/u;
const groups: Relation[] = [
  ...informationDefinitions,
  ...scientificDefinitions,
  {
    アップロード: [remote, local, new RegExp(remote.source + '(?:側|上|内)?(?:へ|に)|' + local.source + '(?:側|上|内)?から', 'u'), /送|転送|置く|移す|保存|登録|転記|公開|コピー|格納/u],
    ダウンロード: [remote, local, new RegExp(remote.source + '(?:側|上|内)?から|' + local.source + '(?:側|上|内)?(?:に|へ)', 'u'), /取得|受け取|保存|落と|取り込|取り寄せ|転送|コピー|移す|取って|複製/u]
  },
  {
    引数: [functionName, /(?:呼び出[すし]|実行|起動|関数|メソッド).{0,16}(?:渡|指定|与え|入力|受け取)|引き渡|外から渡/u, /値|データ|情報|数|変数|パラメータ|オブジェクト/u],
    戻り値: [functionName, /返(?:す|され|却|した)|返って|呼び出し元(?:に|へ)(?:戻|渡)/u, /結果|値|データ|情報|数|オブジェクト/u]
  },
  {
    同期: [control, /(?:完了|終了|応答|結果|終わ|返って).{0,16}(?:待つ|待って|待ち続け|待機|先に進めな|進まない)/u],
    非同期: [control, /待た(?:ず|ない|なく)|待つ必要がない|終わる前に.{0,8}(?:進|次|再開)|完了を待てずに/u]
  },
  {
    直列: [control, /順番に|一つずつ|ひとつずつ|一件ずつ|逐次|終えてから次/u],
    並列: [control, /同時に|同時実行|並行して|一斉に/u, /複数|コア|スレッド|プロセッサ|同時実行/u]
  },
  {
    認証: [/本人|身元|本人性|正当な利用者|本人確認|誰なのか|誰であるか|本人かどうか|なりすまし/u, /確かめ|確認|証明|判定|検証|識別|特定|照合|防ぐ/u],
    認可: [/許可|権限|アクセス権|実行してよい|操作してよい|してよいか/u, /判断|決定|チェック|検査|確認|与え|付与|判定|制御|許す|許可する/u]
  },
  {
    入力: [/外部から|外から|利用者から|装置に|機器に|システムに|プログラムに/u, /受け取|与え|取り込|読み込|送り込|渡され/u],
    出力: [/外部へ|外へ|外に|外部に|処理結果|計算結果|実行結果/u, /出す|送り出|表示|書き出|渡す|返す|取り出|生成|印刷/u]
  },
  {
    インポート: [/外部|別の|他の|ファイル|他社|他製品|他形式|既存|外から/u, /取り込|取り入れ|読み込|読み取|移し入|読み入/u],
    エクスポート: [/外部|別の|他の|ファイル|他製品|他形式|外へ|外に/u, /書き出|出力|保存|取り出|送り出/u]
  },
  {
    クライアント: [network, /(?:要求|リクエスト|依頼|要請)(?:を|する|を出す)(?:送|出|側|端末|機器|装置|ソフト|プログラム)|サービスを利用する側/u],
    サーバー: [network, /(?:要求|リクエスト|依頼|要請)(?:に応じ|を受け)|サービスを提供する側/u]
  },
  {
    リクエスト: [network, /(?:サーバー?|提供側)(?:へ|に)|クライアント(?:側)?から/u, /要求|依頼|要求する|問い合わせ|要請/u],
    レスポンス: [network, /(?:クライアント|要求元|呼び出し元)(?:へ|に)|サーバー?(?:側)?から/u, /応答|返答|返す|結果|返信|返却/u]
  },
  {
    DNS: [/ドメイン名|ホスト名|名前解決|FQDN/u, /IPアドレス|名前解決|アドレスに変換|名前を解決/u],
    DHCP: [/IPアドレス|ネットワーク設定/u, /貸し出|自動.{0,12}(?:付与|配布|設定|割り当て)|動的に.{0,8}割り当て/u]
  },
  {
    レイテンシ: [/遅れ|遅延|時間|待ち時間/u, /(?:送|要求|依頼|入力|操作|リクエスト).{0,24}(?:応答|受信|受け取|到着|返|表示|反応)/u],
    スループット: [/単位時間|毎秒|秒間|時間あたり|時間当たり/u, /データ量|処理量|処理数|件数|転送量|通信量|何件|処理できる量/u]
  },
  {
    圧縮: [data, /小さく|縮め|減ら|削減|小さくまとめ|節約/u, /サイズ|容量|データ量|記憶領域|ファイル/u],
    展開: [data, /圧縮|アーカイブ|書庫|ZIP/iu, /元に戻|元の.{0,12}(?:復元|取り出|戻)|解凍|取り出す/u]
  },
  {
    可逆圧縮: [data, /完全に|一切失わ|損失なく|一字一句|全く同じ|まったく同じ|そのまま|一ビットも|欠落なく/u, /復元でき|戻せ|再現でき|復元する|戻る/u],
    非可逆圧縮: [data, /復元できな|再現できな|完全には戻せな|戻らな|失われる|元に戻せず/u]
  },
  {
    キャッシュ: [data, /高速|速く|速度|短縮|効率|再利用/u, /一時|頻繁|よく使|繰り返し|再度|次回/u],
    バックアップ: [data, /復旧|復元|障害|故障|災害|破損|消失|紛失|失われ/u, /備え|複製|複写|コピー|別の場所|控え/u]
  },
  {
    揮発性: [/電源|通電|電力/u, /切|止|絶/u, /消える|消失|失われ|保持できな|残らな/u],
    不揮発性: [/電源|通電|電力/u, /切|止|絶/u, /消えな|保持され|保持できる|残る|失われない|保存され/u]
  },
  {
    ビット: [bits, /最小の?単位|最小の?情報|[0０零](?:または|又は|と|か|もしくは)[1１一](?:の|で|を|だけ)/u],
    バイト: [bits, /[8８八](?:個の|桁の|つの)?ビット(?:分|を|で|から|に|の)|オクテット/u]
  },
  {
    平均値: [/(?:合計|総和|足し合わせ|足した|総計|すべて足|全て足)/u, /(?:個数|件数|人数|データ数|標本数|要素数|数|回数)で割/u],
    中央値: [/並べ|整列|ソート|昇順|降順|大小順/u, /中央|真ん中|真中|まんなか|中央付近/u],
    最頻値: [/最も|もっとも|一番|最高|最多/u, /よく現れ|よく出|多く現れ|多く出|多い|頻度|度数|出現数|出現回数|出てくる回数/u]
  },
  {
    周期: [/繰り返|振動|一周|サイクル|波形|往復/u, /一回|[1１]回|一周|[1１一]サイクル|元の状態/u, /時間|秒|かかる|要する/u],
    周波数: [/振動|繰り返|波形|サイクル/u, /単位時間|秒間|毎秒|秒あたり|秒当たり/u, /回数|何回|ヘルツ|Hz|振動数/u]
  }
];
const byConcept = new Map<string, Relation[]>();
for (const group of groups) for (const name of Object.keys(group)) {
  const family = byConcept.get(name) ?? [];
  family.push(group);
  byConcept.set(name, family);
}
const orderNames = new Set(['先入れ先出し', '後入れ先出し', 'FIFO', 'LIFO', 'キュー', 'スタック']);
export const relationTerms = [...byConcept.keys(), ...orderNames];

// 入れた時期と取り出す時期の組合せで、先入れ先出しと後入れ先出しを区別する。
function retrievalOrder(description: string): string | undefined {
  const insertion = /(先|最初|早く|後|あと|遅く|最後|直近|最新)(?:から|に|で)?(?:追加|到着|届|格納|受け付け|登録|積|入れ|挿入|保存|投入|受信|入っ|プッシュ)/u.exec(description);
  if (!insertion) return;
  const tail = description.slice(insertion.index + insertion[0].length);
  const retrieval = /(?:から|を|が)(先|最初|優先|最後|後|あと)?(?:順|順番|的)?(?:に|して)?(?:取り出|出て|処理|削除|取得|取り除|使|出す|読み出|渡|ポップ)/u.exec(tail);
  if (!retrieval || !retrieval[1] && !retrieval[0].startsWith('から')) return;
  const enteredFirst = /先|最初|早く/u.test(insertion[1]);
  const removedFirst = !/後|あと|最後/u.test(retrieval[1] ?? '');
  return enteredFirst === removedFirst ? 'キュー' : 'スタック';
}

function sortOrder(description: string): string | undefined {
  if (!/並べ|整列|ソート|配列|並び|並ぶ|順番/u.test(description)) return;
  const direction = /(小さ|低|古|安|少な|短|早|大き|高|新し|多|長|遅)(?:い|な|かった).{0,10}?(から|を先|が先|を前|順|を後|が後|を末尾)/u.exec(description);
  if (!direction) return;
  const small = /^(?:小さ|低|古|安|少な|短|早)$/u.test(direction[1]);
  return small === !/後|末尾/u.test(direction[2]) ? '昇順' : '降順';
}

const naming = /^(?:と(?:呼|名付|い[いう]|言|表現|定義|称|記|訳|して(?:扱|数え|記録|分類|登録|保存))|に(?:あた|当た|該当|等し|なる|なり|相当)|で(?:ある|す)|だ|を(?:意味|表す|指す|示す)|の(?:定義|特徴))/u;
const operation = /^(?:を(?:行|使|利用|採用|押|選|実行|指定|適用|取|求め)|で(?:表す|測る|測定|記録|対応|実現|処理)|が(?:得られ|求ま|必要)|に(?:設定|して|する|切り替え)|し(?:ま|て|た)|する|化(?:し|す))/u;
const separated = /(?:その後|それから|続いて|次いで|した後|したあと|一方で|例として|例えば|たとえば|と似た|に似た|の例|という名前|という名称|と仮定|ような|呼ばない|とは違う|選んだ|と呼ぶのは誤|については|の場合を除|に変換して)/u;

function storageOrder(word: string, left: string, right: string, reversed: boolean): string | undefined {
  const forward = /^(?:に(?:ため|積|格納|登録|入れ|追加)|を(?:使|利用|選)|で(?:処理|管理))/u.test(right);
  if (!reversed && !forward && !naming.test(right) && !/^(?:方式|構造|を採用|の(?:順|形式))/u.test(right)) return;
  const direction = forward || reversed ? right : left;
  if (separated.test(direction) || /(?:ではなく|ではない|ない|せず|ずに|禁止|一方)/u.test(direction)) return;
  const order = retrievalOrder(direction.replace(/[、， ]/gu, ''));
  if (!order) return;
  if (word === 'FIFO' || word === 'LIFO') return order === 'キュー' ? 'FIFO' : 'LIFO';
  if (word.endsWith('先出し')) return order === 'キュー' ? '先入れ先出し' : '後入れ先出し';
  return order;
}

// 記述内で「Aは～で、Bは～」と説明が切り替わる場合は、該当する側だけを根拠にする。
function explanation(left: string, right: string, reversed: boolean): string {
  const boundary = /(?:であり|で|だが|一方|なのに|けれども|に対し)[、，](?=[^、，]{0,14}[はが])/u;
  const description = reversed ? right.split(boundary)[0] : left.split(boundary).pop() ?? left;
  return description.replace(/[、， ]/gu, '');
}

/** 定義文のほか、操作や選択の対象が明示されたときに語義を照合する。 */
export function relationConcept(word: string, left: string, right: string, reversed: boolean): string | undefined {
  if (orderNames.has(word)) return storageOrder(word, left, right, reversed);
  if (!reversed && !naming.test(right) && !operation.test(right)) return;
  // 「A から読み込んで B へ出力」のような連続操作は、前の動作の名称を説明していない。
  if (!reversed && !naming.test(right) &&
      (/^(?:インポート|エクスポート|送信|受信|入力|出力|シリアライズ|デシリアライズ)$/u.test(word) &&
       !/(?:ときは|場合は|ために|方法として|操作は|処理は|機能は|逆の|反対の)$/u.test(left) ||
       /(?:てから|した後|したあと|して、?|んで、?|取り込み、|読み込み、|書き出し、|したデータを|したファイルを)$/u.test(left))) return;
  if (!reversed && !/(?:[をがはにの、，でるすたば]|すなわち|つまり|いわゆる|[:：＝=])$/u.test(left) &&
      !(word.endsWith('結合') && /と$/u.test(left))) return;
  if (word.length === 1 && !reversed && !naming.test(right)) return;
  const description = explanation(left, right, reversed);
  if (separated.test(description)) return;
  if (word === '昇順' || word === '降順') return sortOrder(description);
  const families = byConcept.get(word);
  if (!families) return;
  // 「Aの出力がBの入力」のように観測側が切り替わる場合は専用の判定に任せる。
  if (/^(?:入力|出力)$/u.test(word) && /(?:の|にとっての)$/u.test(left)) return;
  let inferred: string | undefined;
  for (const family of families) for (const term of Object.keys(family)) {
    if (!family[term].every(feature => feature.test(description))) continue;
    if (inferred && inferred !== term) return;
    inferred = term;
  }
  return inferred;
}
