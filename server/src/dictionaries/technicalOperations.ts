// 送受・変換は同じ二つの対象が現れても、目的語と到達点を入れ替えると向きが変わる。
// 直前の一操作に関係する入力、出力、目的の根拠を集め、逆向きの根拠と競合すれば保留する。
type Operation = {
  readonly pair: readonly [string, string];
  readonly infer: (before: string, after: string) => readonly [boolean, boolean];
};

// 未登録の機器名が括弧で添えられても、格助詞はその前の役割に係る。
// 括弧の中の文や注釈、対応しない括弧には広げない。
const deviceLabel = /(?:（[a-zA-Z0-9._-]{1,24}）|\([a-zA-Z0-9._-]{1,24}\))?(?:側|上|内)?/u;
const remote = new RegExp(/(?:サーバー?|クラウド|ネット上|サイト|リモート|オンラインストレージ|遠隔地|ホスト|配信元|共有ストレージ|ポータル|遠隔の?保存先)/u.source + deviceLabel.source, 'u');
const local = new RegExp(/(?:端末|手元|ローカル|パソコン|スマートフォン|スマホ|PC|クライアント|携帯電話)/u.source + deviceLabel.source, 'u');
const target = new RegExp(remote.source + '(?:に|へ)(?:の|[^をにへ、]{1,12}を)?$', 'u');
const origin = new RegExp(remote.source + '(?:から|より)(?:の|[^をにへ、]{1,12}を)?$', 'u');
const fromDevice = new RegExp(local.source + '(?:から|より|の).{0,18}' + remote.source + '(?:へ|に)', 'u');
const toDevice = new RegExp(remote.source + '(?:から|より|の).{0,18}' + local.source + '(?:へ|に)', 'u');
const remoteToRemote = new RegExp(remote.source + '(?:から|より).{0,18}' + remote.source + '(?:に|へ)', 'u');
const sending = new RegExp(remote.source + '(?:へ|に)(?:送|転送|置く|移す|保存|登録|公開|コピー|格納)', 'u');
const receiving = new RegExp(remote.source + 'から.{0,18}(?:取得|受け取|落と|取り込|取り寄せ|複製|保存)', 'u');

const archive = /書庫|アーカイブ|圧縮(?:済|され|した|データ|ファイル|形式)|ZIP/iu;
const storage = /サイズ|容量|データ量|通信量|記憶領域|保存領域|領域|バイト数/u;
const reduced = /小さく|縮め|減ら|削減|小さくまとめ|節約|縮小|少な(?:い|く)/u;
const coded = /符号化|符号列|バイト列|バイト配列|バイナリ|エンコード済/u;
const original = /(?:元の|元に|元へ|元通り|元どおり|復元|再生|文字列)/u;
const codedInput = new RegExp('(?:' + coded.source + ')(?:を|から|済み|した|された|の)', 'u');
const software = /ソフト|アプリ|パッケージ|プログラム|拡張機能|ドライバー?|モジュール/u;
const removeSoftware = new RegExp('(?:' + software.source + ')(?:を|の)[^を、，]{0,12}(?:削除|取り除|消去|除去)', 'u');
const recipient = /宛先|受信者|送信先|メールのアドレス/u;
const copyMail = /写し|コピー|同報|控え/u;
const external = /(?:外部|別の|他の|他社|他製品|他形式|外から|ファイル|既存)/u;

const operations: Operation[] = [
  {
    pair: ['インストール', 'アンインストール'],
    infer: before => [
      software.test(before) && /新たに導入|新規に導入|使えるように|使用可能に|利用可能に/u.test(before),
      removeSoftware.test(before) && /使わな|不要|使用しな|端末から|パソコンから|環境から/u.test(before)
    ]
  },
  ...[['Cc', 'Bcc'], ['CC', 'BCC']].map(([copy, hidden]): Operation => ({
    pair: [copy, hidden],
    infer: before => [
      recipient.test(before) && copyMail.test(before) && /公開する|見せる|知らせる|見えるように/u.test(before),
      recipient.test(before) && copyMail.test(before) && /隠す|伏せ|非公開|知らせず|知らせな|見えない|見せな|表示せず/u.test(before)
    ]
  })),
  {
    pair: ['アップロード', 'ダウンロード'],
    infer: before => remoteToRemote.test(before) || /(?:手元の|ローカル(?:の)?|自機の)(?:サーバー?|ホスト)/u.test(before) ? [false, false] : [
      target.test(before) || fromDevice.test(before) || sending.test(before),
      origin.test(before) || toDevice.test(before) || receiving.test(before)
    ]
  },
  {
    pair: ['インポート', 'エクスポート'],
    infer: (before, after) => [
      external.test(before) && /取り込|取り入れ|読み込|読み取|移し入|読み入/u.test(before) ||
        /(?:書き出|出力|作成|保存)した.{1,12}を.{0,12}(?:アプリ|ソフト|システム|環境)(?:に|へ)$/u.test(before) ||
        /(?:別の|他の|外部の)(?:アプリ|ソフト|システム|ツール)で(?:作った|作成した|保存した).{1,12}を$/u.test(before) ||
        external.test(before) && /(?:一覧|リスト|表|台帳|データベース)(?:に|へ).{1,12}(?:追加|登録)/u.test(after),
      /(?:外部|ファイル|形式|外へ|外に|他製品|別の).{0,18}(?:書き出|出力|取り出|送り出|外に出|保存する)/u.test(before) ||
        /(?:一覧|表|アプリ|システム)から.{0,12}ファイル(?:に|へ)$/u.test(before) ||
        /(?:生成|作成|出力)されたファイル|ファイルが(?:生成|作成|出力)|出力(?:形式|先)(?:を|の)/u.test(after)
    ]
  },
  {
    pair: ['エンコード', 'デコード'],
    infer: (before, after) => [
      /(?:符号列?|バイト列|バイト配列|バイナリ|圧縮形式|配信用の?形式)(?:に|へ)(?:変換|直|$)/u.test(before) ||
        /(?:文字列?|テキスト)を/u.test(before) && coded.test(after),
      codedInput.test(before) && (original.test(before.slice(before.search(codedInput))) || original.test(after)) ||
        /(?:バイト列|符号列).{0,12}文字コードで$/u.test(before)
    ]
  },
  {
    pair: ['圧縮', '展開'],
    infer: (before, after) => [
      storage.test(before) && reduced.test(before) || storage.test(after) && reduced.test(after),
      archive.test(before) && (/(?:元の|元に|元へ|取り出|復元|解凍|(?:フォルダー?|ディレクトリー?)(?:に|へ)$)/u.test(before) ||
        /(?:元の|元に|復元|取り出|解凍)/u.test(after))
    ]
  }
];

const byOperation = new Map<string, Operation>();
for (const op of operations) for (const term of op.pair) byOperation.set(term, op);
export const operationTerms = [...byOperation.keys()];

const nextAction = /(?:してから|した後|したあと|の後で|てから|る前に|その後|続いて|次に|[しきてでみ][、，])/u;
const completedAction = /(?:取り出|取得|受信|読み込|送信|送|取り込|受け取|復元|変換)(?:した|んだ|った)/u;
const direct = /^(?:し(?:て|ま|た|、|$)|する|でき|(?:処理|機能|操作|ボタン|コマンド|メニュー)?を(?:使|押|選|実行|行|指定|利用)|が(?:完了|必要)|には|の(?:方法|手順)|先(?:に|へ|は)|欄[へに]|率は|前より)/u;
const result = /^(?:して(?!から)|すると|し[、，]|前より|率は)/u;

export function operationConcept(word: string, left: string, right: string, definition: boolean): string | undefined {
  const op = byOperation.get(word);
  if (!op || !definition && !direct.test(right)) return;
  const clause = left.split(nextAction).pop() ?? '';
  // 「受け取った書庫を…」では書庫が対象。「書庫から取り出した画像を…」
  // では画像が対象で、書庫は前の操作に属する。操作先の説明は元の節全体を参照する。
  const before = definition || right.startsWith('先') ? clause : clause.split(completedAction).pop() ?? '';
  const after = result.test(right) ? right.split(/次に|その後|続いて|してから|した後/u)[0] : '';
  if (!before && !after || /(?:して|(?<!選)んで|た後に|てから|[しきてで]、)$/u.test(left)) return;
  if (word.endsWith('インストール') && !definition &&
      (!/(?:するには|するため|したい場合|するとき|する方法|したいとき)/u.test(before) || /再度|再び|もう一度|し直|入れ直/u.test(before + right))) return;
  if (/^し(?:てはいけな|ない|ません)|(?:のは|というのは)(?:誤|間違)/u.test(right)) return;
  if (/(?:や|との|と|または|・|を除く|逆に|しな|せずに)$/u.test(before) ||
      /(?:ではなく|とは違|ではない|とは限ら|しない|せずに|誤り|とは呼ば)/u.test(after)) return;
  if (op.pair.some(term => after.includes(term))) return;
  const [first, second] = op.infer(before, after);
  return first === second ? undefined : op.pair[first ? 0 : 1];
}
