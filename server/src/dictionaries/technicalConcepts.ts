import { definitionConcept, definitionTerms } from './technicalDefinitions';
import { explainsRole, relationConcept, relationTerms } from './technicalRelations';
import { calculationContrasts } from './technicalCalculations';
import { bindingContrasts } from './technicalBindings';
import { identifierContrasts } from './technicalIdentifiers';
import { trendConcept, trendTerms } from './technicalTrends';
import { storageUnitConcept, storageUnits } from './technicalQuantities';
import { glossaryContrasts } from './technicalGlossary';
import { purposeConcept, purposeTerms } from './technicalPurposes';

// 定義の特徴と混同しやすい用語の対応。対象語自体の正誤を断定しない。
// 一つの特徴で複数の語を区別できるようにし、説明が曖昧なら候補を返さない。
type Distinction = readonly [string, string, RegExp];
const distinctions: Distinction[] = [
  ['比較', '代入', /値.{0,6}(?:等し|一致|大小).{0,8}(?:判定|比較|調べ|確認)/u],
  ['代入', '比較', /変数に.{0,10}(?:値|結果|数値)を(?:格納|入れ|書き込|セット)/u],
  ['剰余', '除算', /(?:割り算|除算|割った).{0,5}(?:余り|あまり)/u],
  ['昇順', '降順', /(?:小さい|古い|少ない)(?:値|数|順|もの|データ|日時|日付).{0,4}(?:先|順|から)/u],
  ['降順', '昇順', /(?:大きい|新しい|最新)(?:の)?(?:値|数|順|もの|記事|データ|日時|日付).{0,4}(?:先|順|から)/u],
  ['集合', '配列|リスト', /順序.{0,5}(?:問わず|区別せず|関係なく).{0,5}重複.{0,3}許さ/u],
  ['スタック', 'キュー', /後入れ先出し|先に(?:入れた|積んだ|追加した).{0,8}最後に(?:取り出|出す)/u],
  ['キュー', 'スタック', /先に(?:届い|入れ|追加し)た.{0,8}から(?:順番に|順に)?(?:処理|取り出)/u],
  ['戻り値', '引数', /(?:関数|メソッド|呼び出し元).{0,10}返す(?:値|データ|結果)/u],
  ['引数', '戻り値', /(?:関数|メソッド|呼び出し先)(?:へ|に)渡す(?:値|データ|情報)/u],
  ['変数', '定数', /(?:実行中|繰り返し|何度も).{0,8}値を(?:書き換え|変更す|更新す)/u],
  ['定数', '変数', /値を(?:変更|更新|書き換え)(?:できな|させな)/u],
  ['コンストラクタ', 'デストラクタ', /(?:インスタンス|オブジェクト).{0,6}(?:初期化|生成時)/u],
  ['デストラクタ', 'コンストラクタ', /(?:インスタンス|オブジェクト).{0,4}(?:破棄|消滅|解放)時/u],
  ['オーバーライド', 'オーバーロード', /(?:親|基底|スーパー)クラス.{0,16}再定義/u],
  ['オーバーロード', 'オーバーライド', /引数.{0,4}(?:型|数).{0,5}(?:違う|異なる).{0,5}同名/u],
  ['デッドロック', 'ライブロック', /互いに.{0,12}(?:ロック|資源).{0,4}解放を待/u],
  ['認証', '認可', /本人(?:かどうか|であること).{0,3}(?:確認|検証|確かめ)/u],
  ['認可', '認証', /(?:操作|閲覧|実行|アクセス).{0,7}(?:よいか|権限があるか|許可するか).{0,4}(?:判断|確認|判定)/u],
  ['暗号化', '復号', /平文を暗号文に(?:変|し|する)/u],
  ['復号', '暗号化', /暗号文を(?:元の)?平文に(?:戻|変)/u],
  ['アクセス違反', 'アクセス反則', /(?:メモリ|領域).{0,4}(?:書き込|読み取|アクセス)/u],
  ['可用性', '完全性|機密性', /(?:故障|障害).{0,14}(?:利用|使用|稼働)できる(?:度合|割合|確率)/u],
  ['DNS', 'DHCP', /(?:名前|ドメイン|ホスト名)から.{0,6}IPアドレスを(?:調べ|取得|引|解決|求め)/u],
  ['DHCP', 'DNS', /IPアドレスを(?:自動で|自動的に|動的に)?(?:貸し出|割り当て|配布)/u],
  ['ping', 'nslookup', /エコー応答.{0,6}(?:到達|疎通|接続)/u],
  ['レスポンス', 'リクエスト', /(?:リクエスト|要求).{0,7}返す(?:データ|内容|メッセージ|応答)/u],
  ['リクエスト', 'レスポンス', /(?:ブラウザー?|クライアント)から.{0,11}(?:送る|送信する).{0,4}要求/u],
  ['ブロードキャスト', 'ユニキャスト|マルチキャスト', /(?:全端末|全ての端末|全ノード|全ホスト).{0,5}一斉(?:に)?送信/u],
  ['ユニキャスト', 'マルチキャスト|ブロードキャスト', /(?:一対一|1対1|１対１)の(?:通信|送信)/u],
  ['スループット', 'レイテンシ', /(?:秒|分|単位時間)(?:当たり|あたり).{0,8}(?:転送|処理).{0,6}(?:データ量|データの量|件数|バイト数)/u],
  ['レイテンシ', 'スループット', /(?:要求|送信).{0,8}応答.{0,8}までの(?:遅延|時間)/u],
  ['プロトコル', 'ポート', /通信.{0,5}(?:取り決め|規約|約束事)/u],
  ['ビット', 'バイト', /(?:一|1|１)オクテット(?:は|が|＝|=) *(?:八|8|８) *$/u],
  ['バイト', 'ビット', /(?:八|8|８)ビットを(?:一|1|１)単位/u],
  ['主キー', '外部キー', /(?:行|レコード)を一意に(?:特定|識別).{0,10}(?:列|キー|項目)/u],
  ['外部キー', '主キー', /(?:別|他)の(?:表|テーブル).{0,4}(?:主キー|一意キー)を参照/u],
  ['ロールバック', 'コミット', /(?:未確定|トランザクション).{0,9}(?:変更|更新).{0,5}(?:取り消|破棄)/u],
  ['コミット', 'ロールバック', /(?:取引|トランザクション|データベース).{0,8}(?:変更|更新)を確定/u],
  ['トランザクション', 'インデックス', /複数の(?:処理|操作|更新).{0,3}(?:一つ|ひとまとめ|ひとまとまり).{0,8}単位/u],
  ['正規化', '非正規化', /重複を(?:減ら|なく|除).{0,12}(?:表|テーブル)を(?:分解|分割)/u],
  ['非正規化', '正規化', /(?:検索|参照).{0,5}高速化.{0,14}重複させ/u],
  ['WHERE', 'ORDER BY|GROUP BY|HAVING', /(?:レコード|行)を(?:抽出|絞り込|選択).{0,2}条件/u],
  ['ORDER BY', 'GROUP BY|WHERE|HAVING', /(?:検索|抽出|取得|出力)結果の(?:並び順|ソート順|表示順)/u],
  ['HAVING', 'WHERE|GROUP BY|ORDER BY', /集計後.{0,6}(?:グループ|結果).{0,8}(?:絞|抽出)/u],
  ['UPDATE', 'INSERT|DELETE|DROP', /既存の(?:行|レコード|データ)を(?:書き換え|更新|変更).{0,6}SQL/u],
  ['INSERT', 'DELETE|DROP|UPDATE', /(?:表|テーブル)に(?:新しい|新規の)?(?:行|レコード)を(?:追加|挿入)/u],
  ['DELETE', 'DROP|INSERT|UPDATE', /条件に(?:合う|一致).{0,4}(?:行|レコード).{0,4}削除/u],
  ['反映', '反射', /(?:修正|変更|設定|編集内容)(?:点|内容)?を$/u],
  ['抽出', '抽象', /(?:条件|検索語).{0,6}(?:一致|合致).{0,5}(?:行|項目|レコード)(?:のみ|だけ)?を$/u],
  ['排他制御', '排気制御', /ロック|同時(?:書き込み|更新|アクセス)|競合/u],
  ['退避', '対比', /(?:ファイル|データ|設定値|内容).{0,6}(?:別|他)の(?:場所|領域|フォルダ|媒体)に$/u],
  ['復元', '復号', /(?:破損|削除|消失).{0,12}(?:バックアップ|控え|複製)から$/u],
  ['間隔', '感覚', /(?:[0-9０-９一二三四五六七八九十]+)(?:ミリ秒|秒|分|時間|日) *$/u],
  ['負荷', '付加', /(?:サーバー?|回線|ネットワーク|CPU|システム|処理)(?:へ)?の$/u],
  ['付加', '負荷', /(?:末尾|先頭).{0,10}(?:情報|コード|文字|番号|識別子)を$/u],
  ['同期', '非同期', /(?:処理|実行).{0,6}(?:完了|終了)するまで.{0,8}(?:待機|進まな)/u],
  ['非同期', '同期', /(?:応答|完了|終了)を待たず.{0,12}(?:進|続行|実行)/u],
  ['移行', '以降', /(?:データ|システム|サービス|環境).{0,10}(?:環境|基盤|サーバー?|端末|クラウド)へ$/u],
  ['照度', '輝度', /照度計で(?:測|計測)/u],
  ['転置', '転送', /(?:行と列|列と行)を(?:入れ替え|交換)/u],
  ['解像度', '色深度', /(?:横と縦|縦と横|縦横|幅と高さ).{0,5}(?:画素数|ピクセル数)/u],
  ['リフレッシュレート', '解像度', /(?:1|一|１)秒.{0,6}画面.{0,6}(?:何回更新|更新回数)/u],
  ['アスペクト比', 'コントラスト比', /(?:横幅と高さ|幅と高さ|縦と横|横と縦|縦横)の比(?:率)?/u],
  ['アルファ', '輝度', /(?:透明度|不透明度)を(?:記録|保存|保持|格納)/u],
  ['アンチエイリアシング', 'エイリアシング', /(?:輪郭|斜線|曲線|境界).{0,6}(?:滑らか|なめらか)/u],
  ['可逆圧縮', '非可逆圧縮', /(?:元の|圧縮前の).{0,6}完全に(?:戻せる|復元できる)/u],
  ['非可逆圧縮', '可逆圧縮', /(?:データ|情報).{0,5}(?:捨て|削り).{0,5}(?:戻せな|復元できな)/u],
  ['静的解析', '動的解析', /実行(?:せず|しないで).{0,8}(?:コード|ソース).{0,5}(?:調べ|検査|解析)/u],
  ['動的解析', '静的解析', /実行中の(?:プログラム|アプリ).{0,8}(?:観察|調査|解析)/u],
  ['単体テスト', '結合テスト', /(?:関数|クラス|モジュール).{0,9}(?:切り離し|単独で)/u],
  ['結合テスト', '単体テスト', /(?:モジュール|部品|機能)(?:同士|間)の(?:連携|結合|接続)/u],
  ['回帰テスト', '負荷テスト', /(?:以前|既存)の機能.{0,8}(?:更新後|変更後).{0,6}(?:動|使え)/u],
  ['負荷テスト', '回帰テスト', /(?:大量|多数)の(?:アクセス|リクエスト).{0,9}(?:性能|応答時間)/u],
  ['冗長化', '仮想化', /(?:故障|障害)に備え.{0,8}(?:装置|機器|サーバー?).{0,6}(?:複数|二台|2台)/u],
  ['仮想化', '冗長化', /(?:一台|1台)の(?:物理)?サーバー?.{0,6}複数の(?:仮想マシン|仮想環境)/u],
  ['スケールアウト', 'スケールアップ', /(?:サーバー?|ノード|仮想マシン)の(?:台数|数)を(?:追加|増)/u],
  ['スケールアップ', 'スケールアウト', /(?:一台|1台)(?:あたり|当たり).{0,6}(?:能力|性能|容量).{0,4}(?:上げ|向上|増)/u]
];

const byTerm = new Map<string, Distinction[]>();
for (const distinction of distinctions) {
  for (const term of distinction[1].split('|')) {
    const entries = byTerm.get(term) ?? [];
    entries.push(distinction);
    byTerm.set(term, entries);
  }
}
// 一文ごとに全定義を走査せず、取り違えの候補語から対応する定義のみを引く。
const terms = new RegExp([...new Set([...byTerm.keys(), ...definitionTerms, ...relationTerms, ...trendTerms, ...storageUnits, ...purposeTerms])].sort((a, b) => b.length - a.length).join('|'), 'gu');

export function* technicalContrasts(text: string) {
  yield* identifierContrasts(text);
  yield* calculationContrasts(text);
  yield* bindingContrasts(text);
  for (const match of text.matchAll(terms)) {
    const word = match[0];
    const start = match.index!;
    const end = start + word.length;
    // 欄名と数値範囲の引用は一まとまりとして扱い、別の引用や除外範囲まで越えない。
    const prefix = text.slice(Math.max(0, start - 96), start);
    const suffix = text.slice(end, end + 96);
    const quoted = /「(?:[0-9０-９一二三四五六七八九十以上]+)?$/u.test(prefix) && suffix.startsWith('」') ||
      prefix.endsWith('『') && suffix.startsWith('』');
    const left = (quoted ? prefix.replace(/[「『]([^「」『』]*)$/u, '$1') : prefix).split(/[。！？\r\n「」『』\x60]|[ \t]{2,}/u).pop() ?? '';
    const right = (quoted ? suffix.slice(1) : suffix).split(/[。！？\r\n「」『』\x60]|[ \t]{2,}/u)[0];
    // 長い複合語の一部、識別子、並列・否定・比較を伴う記述は根拠が弱い。
    if (/[ァ-ヺー]$/u.test(left) && /^[ァ-ヺー]/u.test(word)) continue;
    if (/[ァ-ヺー]$/u.test(word) && /^[ァ-ヺー]/u.test(right) && !/^(?:ボタン|メニュー|コマンド)(?![ァ-ヺー])/u.test(right)) continue;
    if (/^[a-zA-Z]/u.test(word) && (/[\w.\/@-]$/u.test(left) || /^[\w\/@-]/u.test(right))) continue;
    if (/(?:非|反|不|未|無|誤って|誤っても|でなく|との違い|とは異なり|ではなく|や|より)$/u.test(left)) continue;
    if (/(?:と|または|や|・)$/u.test(left) && /^(?:処理|方式|項目)?(?:の違い|の比較|について|を比べ|の区別)/u.test(right)) continue;
    if (/^(?:ではな|ではありま|でなく|と(?:は違|は異|区別|比較|呼ばな)|じゃな|以外|や|といった|を(?:避け|使わ|用いな|禁止|やめ|除|行わ))/u.test(right)) continue;
    if (/(?:とは呼ば|ではな|と呼ぶのは誤|と呼ぶべきでな|とは言えな|とは限ら|にあらず|に該当しな|にならな|と(?:仮定|誤解|勘違い)|という(?:誤り|誤解))/u.test(right)) continue;
    // 操作が失敗した報告や、入力を省略できないという制約は用語の否定とは区別する。
    if (right.includes('ません') && !/^(?:アップロード|ダウンロード|必須|任意)$/u.test(word)) continue;
    if (/(?:最[大小頻]値|平均値|中央値)/u.test(word) && /除い|除外|を除く|以外|含めず|無視し/u.test(left)) continue;
    if (/^(?:という(?:名(?!称)|商品|製品|ツール|アプリ|会社|例|語の例)|と名付けた|を例に|に似た|を使った(?:例|用例|製品)|として(?:利用|使用|格納|渡|登録|指定|与え|使))/u.test(right)) continue;
    const purpose = purposeConcept(word, left.trimEnd(), right.trimStart());
    if (purpose) {
      if (purpose !== word) yield {
        start, end, replacement: purpose,
        scopeStart: start - left.length - Number(quoted), scopeEnd: end + right.length + Number(quoted)
      };
      continue;
    }
    const reversed = explainsRole(word, right) ||
      /^(?:とは|というのは|という語は|の定義は|の意味は|が意味するのは|[：:＝=]|は、?.{1,40}(?:のこと|を指す|を意味|(?:仕組み|方式|処理|操作|動作|方法|値|構造|単位|機能|技術|手法)(?:です|である)))/u.test(right);
    const definition = reversed ? right : left;
    if (!definition && !/^(?:昇順|降順|圧縮|展開)$/u.test(word)) continue;
    if (/(?:とは異な|ではな|と違|比較(?!し(?:て|、))|区別(?!せず)|の代わり|に対して(?!返す|応答|返信)|と呼ばな|ではありま)/u.test(definition)) continue;
    if (/(?:たとえば|例えば|の例として|実例として|仮に|という名の|と呼ぶのは誤り)/u.test(definition)) continue;
    const trend = trendConcept(word, left, right);
    const unit = storageUnitConcept(word, left, right);
    const inferred = trend ?? unit ?? definitionConcept(word, left, right, reversed) ??
      relationConcept(word, left, right, reversed);
    if (inferred) {
      // 「縦一列」のような並び方の表現は列と行を比較する列挙ではない。
      const evidence = inferred === '列' ? definition.replace(/縦[1１一]列/u, '') : definition;
      if (inferred !== word && (trend || unit || !evidence.includes(inferred))) {
        yield {
          start, end, replacement: inferred,
          scopeStart: start - left.length - Number(quoted), scopeEnd: end + right.length + Number(quoted)
        };
      }
      continue;
    }
    const candidates = byTerm.get(word)?.filter(([correct, , meaning]) => {
      const evidence = meaning.exec(definition);
      if (!evidence || definition.includes(correct)) return false;
      // 説明の後で別の動作に移った場合、後続の用語にその説明を結び付けない。
      const between = reversed ? definition.slice(0, evidence.index) : definition.slice(evidence.index + evidence[0].length);
      return !/(?:その後|から、|た後|たあと|続いて|次に|一方|しかし|ただし|ものの|したら|たら、|[しきてで]、)/u.test(between);
    });
    if (candidates?.length !== 1) continue;
    const replacement = candidates[0][0];
    yield {
      start, end, replacement,
      scopeStart: reversed ? start : start - left.length,
      scopeEnd: reversed ? end + right.length : end
    };
  }
  // 位置と意味が確定した既存の候補を優先し、定義に未登録の用語も補う。
  yield* glossaryContrasts(text);
}
