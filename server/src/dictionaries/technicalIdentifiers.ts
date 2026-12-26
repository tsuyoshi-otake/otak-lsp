// 予約された識別子は文字の距離で直さず、数値・仕様名・操作の定義から逆引きする。
// 一つの説明が複数の候補に当てはまるときは提案しない。
type Definition = readonly [string, RegExp];
const commands: Definition[] = [
  ['clone', /リポジトリ.{0,20}(?:複製|丸ごとコピー|クローン)/u],
  ['init', /(?:リポジトリ|作業ディレクトリ).{0,12}(?:初期化|新規作成)/u],
  ['add', /(?:変更|ファイル|差分).{0,12}(?:ステージング|ステージに|インデックスに追加)/u],
  ['commit', /ステージ.{0,20}(?:変更|内容).{0,12}(?:履歴|記録|確定)/u],
  ['merge', /(?:ブランチ|枝).{0,28}(?:合流|統合|マージ)/u],
  ['rebase', /(?:ブランチ|コミット).{0,20}(?:付け替え|つなぎ替え|積み直|載せ替え)/u],
  ['push', /(?:変更|コミット|ブランチ).{0,12}リモート.{0,12}(?:送信|送る|反映|公開)/u],
  ['fetch', /リモート.{0,18}(?:履歴|変更|情報).{0,8}(?:取得|ダウンロード)(?:だけ|のみ|するだけ)/u],
  ['diff', /(?:変更|ファイル|コミット|バージョン).{0,16}(?:差分|違い).{0,8}(?:表示|確認|比較)/u],
  ['log', /コミット(?:の)?履歴.{0,8}(?:一覧|表示|確認|たどる)/u],
  ['status', /(?:作業ツリー|作業ディレクトリ|ステージング).{0,12}状態.{0,8}(?:表示|確認)/u],
  ['stash', /(?:作業中|未コミット|作業ツリー).{0,15}(?:一時(?:的に)?退避|一時保存)/u],
  ['cherry-pick', /(?:特定|指定|選択).{0,12}コミット.{0,12}(?:だけ|のみ).{0,10}(?:取り込|適用)/u]
];

// 製品名と操作対象が明示されるときは、日本語の操作名にも同じ意味を用いる。
const commandNames = new Map([
  ['clone', 'クローン'], ['merge', 'マージ'], ['rebase', 'リベース'], ['commit', 'コミット'],
  ['push', 'プッシュ'], ['fetch', 'フェッチ'], ['stash', 'スタッシュ'], ['cherry-pick', 'チェリーピック']
]);
export const gitOperations: Readonly<Record<string, RegExp[]>> = Object.fromEntries(
  commands.flatMap(([name, pattern]) => {
    const label = commandNames.get(name);
    return label ? [[label, [/\bGit\b|リポジトリ|バージョン管理/iu, pattern]]] : [];
  })
);

// ステータスコードと英語の説明の対応。Not Found を含むだけのエラーログは対象外。
const httpStatus = new Map([
  ['ok', '200'], ['created', '201'], ['accepted', '202'], ['no content', '204'],
  ['moved permanently', '301'], ['found', '302'], ['not modified', '304'],
  ['temporary redirect', '307'], ['permanent redirect', '308'],
  ['bad request', '400'], ['unauthorized', '401'], ['forbidden', '403'], ['not found', '404'],
  ['method not allowed', '405'], ['conflict', '409'], ['gone', '410'], ['too many requests', '429'],
  ['internal server error', '500'], ['bad gateway', '502'], ['service unavailable', '503'],
  ['gateway timeout', '504']
]);

// 実際に返ってきた値ではなく、仕様上の意味が説明されたときだけ参照する。
const statusMeanings: Definition[] = [
  ['201', /リソース.{0,10}(?:新規作成|作成された|作成に成功)/u],
  ['204', /成功.{0,12}(?:本文|ボディ|コンテンツ).{0,5}(?:なし|ない|含まない)/u],
  ['304', /(?:リソース|キャッシュ).{0,15}(?:変更されていな|更新されていな|変更なし)/u],
  ['400', /(?:リクエスト|要求).{0,12}(?:構文|書式|形式).{0,6}(?:不正|誤り|エラー)/u],
  ['401', /(?:認証情報|認証資格情報).{0,6}(?:不足|無効|必要|欠け|ない|未指定)/u],
  ['403', /(?:権限|許可).{0,8}(?:不足|ない|拒否)|アクセス.{0,6}禁止/u],
  ['404', /(?:リソース|ページ|ファイル|対象).{0,10}(?:見つからな|存在しな|未検出)/u],
  ['405', /(?:メソッド|要求方法).{0,8}(?:許可されな|許されな)/u],
  ['429', /(?:要求|アクセス|リクエスト).{0,12}(?:多すぎ|回数制限|上限.{0,4}超)/u],
  ['500', /サーバー?内部.{0,6}(?:エラー|異常|障害)/u],
  ['503', /(?:一時的|メンテナンス|過負荷).{0,12}(?:利用できな|利用不可|応答できな)/u],
  ['504', /(?:上流|ゲートウェイ).{0,16}(?:タイムアウト|時間切れ)/u]
];

function identify(word: string, meaning: string): string | undefined {
  if (/^git /u.test(word)) {
    if (!commands.some(([name]) => name === word.slice(4))) return;
    if (!/コマンド|サブコマンド|操作/u.test(meaning) || /リモート.{0,15}(?:取り込|統合)|マージせず|競合|取り消/u.test(meaning)) return;
    const matches = commands.filter(([, test]) => test.test(meaning));
    return matches.length === 1 ? 'git ' + matches[0][0] : undefined;
  }
  if (word.startsWith('IPv')) {
    if (!/(?:IP|インターネット|アドレス)/u.test(meaning) || /プレフィックス|サブネット|マスク|ヘッダー?|末尾|先頭/u.test(meaning)) return;
    const lengths = [...meaning.matchAll(/(?:^|[^\d])([1-9]\d{0,2})\s*(ビット|バイト|オクテット)/gu)];
    if (lengths.length !== 1) return;
    const [length] = lengths;
    const bits = Number(length[1]) * (length[2] === 'ビット' ? 1 : 8);
    return bits === 128 ? 'IPv6' : bits === 32 ? 'IPv4' : undefined;
  }
  if (word.startsWith('UTF')) {
    if (!/Unicode|符号位置|コードポイント|符号化/u.test(meaning)) return;
    if (/(?:固定長|一律|常に)/u.test(meaning) && /(?:4バイト|32ビット)/u.test(meaning)) return 'UTF-32';
    // NFKC で全角チルダは ASCII の ~ に、波ダッシュはそのままになる。
    if (/(?:2\s*(?:[~〜]|から|または|又は|か|ないし)\s*4バイト|16ビット.{0,12}サロゲート)/u.test(meaning)) return 'UTF-16';
    if (/(?:1\s*(?:[~〜]|から|ないし)\s*4バイト|ASCIIと(?:互換|同一))/u.test(meaning)) return 'UTF-8';
    return;
  }
  if (!/HTTP|ステータスコード|応答コード/iu.test(meaning)) return;
  const labels = [...meaning.matchAll(/[「『“"]([A-Za-z ]{2,32})[」』”"]/gu)];
  if (labels.length === 1) return httpStatus.get(labels[0][1].toLowerCase());
  if (!labels.length && /(?:意味|示す|表す|定義|指す|割り当て)/u.test(meaning) &&
      !/実際|ログ|例外|設定|代わり|偽装|隠す|意図的|観測|本来|独自|[「」『』]/u.test(meaning)) {
    const matches = statusMeanings.filter(([, pattern]) => pattern.test(meaning));
    if (matches.length === 1) return matches[0][0];
  }
}

const identifiers = /(?<![\w./-])(?:git [a-z]+(?:-[a-z]+)?|IPv[46]|UTF-(?:8|16|32)|[1-5]\d\d(?!\s*(?:ビット|バイト|オクテット)))(?![\w./-])/gu;
const boundary = /[。！？\r\n\x60]|[ \t]{2,}/u;

export function* identifierContrasts(text: string) {
  for (const match of text.matchAll(identifiers)) {
    const word = match[0];
    const start = match.index!;
    const end = start + word.length;
    const left = text.slice(Math.max(0, start - 72), start).split(boundary).pop() ?? '';
    const right = text.slice(end, end + 72).split(boundary)[0];
    // 例示、比較、否定や識別子の列挙は定義と見なさない。
    if (/例えば|たとえば|(?<!差分を)比較|違い|誤り|ではな|ではありま|に対して|異な|変換元|移行/u.test(left + right) ||
        left.search(identifiers) !== -1 || right.search(identifiers) !== -1) continue;
    const forward = /(?:は|が|を|[:：＝=])[、， ]?[「『]?$/u.test(left) &&
      /^[」』]?(?:です|である|だ|と(?:呼|言|い[いう]|表記)|を指|[、，]|$)/u.test(right);
    const reverse = /^(?:とは|の定義は|の意味は|は、?.{1,48}(?:方式|規格|コマンド|アドレス|を表す|を指す))/u.test(right);
    if (forward === reverse) continue;
    const meaning = (forward ? left : right).normalize('NFKC');
    const replacement = identify(word, meaning);
    if (replacement && word !== replacement) {
      yield { start, end, replacement, scopeStart: start - left.length, scopeEnd: end + right.length };
    }
  }
}
