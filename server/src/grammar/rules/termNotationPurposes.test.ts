import { DEFAULT_ADVANCED_RULES_CONFIG } from '../../../../shared/src/advancedTypes';
import { TermNotationRule } from './termNotationRule';

const rule = new TermNotationRule();

function inspect(documentText: string, enableWebTechDictionary = true) {
  return rule.check([], {
    documentText, sentences: [], config: { ...DEFAULT_ADVANCED_RULES_CONFIG, enableWebTechDictionary }
  }).map(({ range, suggestions }) => ({
    start: range.start.character, end: range.end.character, suggestions
  }));
}

describe('技術用語を使う目的と手順の対応を調べる', () => {
  it.each([
    ['同じ利用者が、所属グループに加入した機器だけにパケットを送る仕組みを', 'ユニキャスト', 'マルチキャスト', 'で実現した。'],
    ['無線センサーの時計を標準時に同期するには', 'SNMP', 'NTP', 'を選ぶ。'],
    ['輸送中の記録をSSHで保管庫へファイル転送するため', 'IMAP', 'SFTP', 'を使う。'],
    ['次の研修では', 'RARP', 'ARP', 'を用いてIPv4アドレスから端末のMACアドレスを調べる。'],
    ['試験機へ割り振ったMACアドレスからIPアドレスを求めるのが', 'ARP', 'RARP', 'だ。'],
    ['体温を送る接続は一本だけ維持し、双方向の通信を可能にするため', 'Webhook', 'WebSocket', 'を選ぶ。'],
    ['画素のバイト列をBase32の文字列に', 'デコード', 'エンコード', 'する。'],
    ['', 'エンコード', 'デコード', 'を用いてBase64の文字列から元のバイト列を復元する。'],
    ['帳票に載せるのは、標準偏差を平均で割った', '相関係数', '変動係数', 'の値である。'],
    ['標本を降順に並べて真ん中に位置する数は', '最頻値', '中央値', 'だ。'],
    ['学習の際に、予測モデルの損失に重みの平方和を加えるのは', 'L1正則化', 'L2正則化', 'だ。'],
    ['装置の検査結果をタブで区切った項目として扱うため', 'CSV', 'TSV', 'を採用した。'],
    ['画面の色を色相、彩度、明度の組で設定するため', 'RGB', 'HSV', 'を使っている。'],
    ['', 'git stash', 'git tag', 'を使って、リリース対象のコミットに目印をつける。'],
    ['修復パッチのコミットだけを選んで適用するので', 'git rebase', 'git cherry-pick', 'を選んだ。'],
    ['作成したビュー自体を削除するので', 'DELETE', 'DROP', 'を使う。'],
    ['授業では', 'GROUP BY', 'ORDER BY', 'を使って結果を昇順に並べる。'],
    ['ファイルを別の場所へ複製して保存し、障害からの復旧に備える目的で', 'キャッシュ', 'バックアップ', 'を採用した。'],
    ['古いデータを長期保管するには', 'キャッシュ', 'アーカイブ', 'を使う。'],
    ['サーバーは一台のままメモリーを増強する方針が', 'スケールイン', 'スケールアップ', 'だ。'],
    ['新機能を一部のユーザーに試験公開する方法を', '一斉リリース', 'カナリアリリース', 'と呼ぶ。'],
    ['サービスの処理を故障時に予備系へ引き継ぐため', 'フェールバック', 'フェールオーバー', 'を選ぶ。'],
    ['各関数の実行時間を測定するなら', 'デバッガ', 'プロファイラ', 'を使う。'],
    ['画面の部品を二次元の格子に配置するのに', 'Flexbox', 'CSS Grid', 'を活用する。']
  ])('語順、用途や対の組み合わせが変わっても該当語のみを直す %s%s', (prefix, wrong, correct, tail) => {
    const before = '🐚\r\n' + prefix;
    expect(inspect(before + wrong + tail)).toEqual([{
      start: before.length, end: before.length + wrong.length, suggestions: [correct]
    }]);
    expect(inspect(before + correct + tail)).toEqual([]);
    expect(inspect(before + wrong + tail, false)).toEqual([]);
  });

  it.each([
    '写真のバイト列をBase64の文字列に変換する用途にはエンコードを利用する。',
    'グラフのバイト列をBase64形式のテキストにエンコードする。',
    '受信した文字列をバイト列に変換してから、別の文字コードでデコードした。',
    '装置の標準時に時計を合わせるのはSNMPではない。',
    '端末の時計を基準時刻に合わせる機能をSNMPとは呼べない。',
    '帳票の全行を表示するためにSELECTを使う。',
    'システムでSMTPとIMAPを併用し、メール送信とサーバーのフォルダー同期を分ける。',
    '時間の平均を出す手法と、昇順に並べたときに中央にある値を表す中央値とを比較する。',
    'スケールアップとスケールアウトを比較した。',
    '二つの端末の通信が双方向であることを確認するためにSSHを使う。',
    '端末の時計を標準時に同期した後、SNMPを用いて各機器を監視する。',
    'ワークショップでは git push と git pull の違いを調べた。',
    '集計前の行を条件で抽出する。HAVINGを用いて集計後のグループを選ぶ。',
    '検査対象の時計を標準時に同期する。SNMPを使う。',
    '設備の時計を基準時刻に合わせる   SNMPを選んだ。',
    '設定の読み込みにjsonモジュールを使い、csvモジュールを経由して表に変換する。',
    '市はソフトウエアの調達とハードウエアの保守を委託する。',
    '委員会は紛争の収拾に向けて話し合った。'
  ])('正用、比較や別の操作の説明に干渉しない %s', text => {
    expect(inspect(text)).toEqual([]);
  });

  it.each([
    ['回路用の', 'インダクータ', 'インダクター', 'を交換した。'],
    ['センサーの基板に', 'フォトダオイード', 'フォトダイオード', 'を載せた。'],
    ['検索に使う', 'オートコンプーリト', 'オートコンプリート', 'を有効にした。'],
    ['性能評価で', 'ハイパーパラメター', 'ハイパーパラメーター', 'を調整した。'],
    ['案内用の', 'パンくすナビ', 'パンくずナビ', 'を使う。'],
    ['文字の規格は', 'Unciode', 'Unicode', 'です。'],
    ['研究用の', 'Apache Arrrow', 'Apache Arrow', 'を導入した。'],
    ['サーバーで', 'ngnix', 'nginx', 'を運用する。'],
    ['依存パッケージに', 'NesstJS', 'NestJS', 'を指定した。']
  ])('新たな語の一般的な脱字・転置・連打を検出する %s%s', (prefix, wrong, correct, tail) => {
    const result = inspect(prefix + wrong + tail);
    expect(result).toHaveLength(1);
    expect(result[0].suggestions).toContain('「' + correct + '」に変更する');
    expect(inspect(prefix + correct + tail)).toEqual([]);
  });
});
