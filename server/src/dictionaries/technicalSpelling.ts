import { TERM_NOTATION_DICTIONARIES } from './termNotationDictionary';
import type { AdvancedRulesConfig } from '../../../shared/src/advancedTypes';

// 一般語や識別子との衝突を避けるため、大小文字を保ち、短い名称には分野の手掛かりを要求する。
const terms = [
  'TypeScript', 'JavaScript', 'Python', 'Ruby', 'Rust', 'Kotlin', 'Vue.js', 'React',
  'Angular', 'Svelte', 'NumPy', 'pandas', 'FastAPI', 'GraphQL', 'SQLite', 'MariaDB',
  'Redis', 'GitHub', 'GitLab', 'Jenkins', 'Kubernetes', 'Prometheus', 'Grafana',
  'Terraform', 'Ansible', 'Elasticsearch', 'OpenSearch', 'Playwright', 'Ruff', 'CMake',
  'Pandoc', 'PostgreSQL', 'Docker', 'Webpack', 'Node.js', 'Django', 'Flutter', 'Swift',
  'Spring', 'Android', 'Windows', 'Gradle', 'Rustup', 'GitOps', 'OpenAPI', 'MongoDB',
  'FFmpeg', 'ImageMagick', 'Blender', 'QGIS', 'KiCad', 'LibreOffice', 'OpenStreetMap',
  'WebAssembly', 'Clojure', 'Erlang', 'Haskell', 'OCaml', 'Zig', 'gRPC', 'matplotlib',
  'JupyterLab', 'Kafka', 'DuckDB', 'LaTeX', 'OpenTelemetry', 'Inkscape', 'OpenCV',
  'PyTorch', 'TensorFlow', 'Jupyter', 'Polars', 'OpenLayers', 'RabbitMQ', 'OpenSSL',
  'ClickHouse', 'InfluxDB', 'Cassandra', 'Apache', 'Zigbee', 'OpenJDK', 'OpenGL',
  'ESLint', 'Prettier', 'Bitbucket', 'GitKraken', 'JetBrains', 'PyCharm', 'WebStorm',
  'IntelliJ', 'Xcode', 'TextMate', 'Homebrew', 'PowerShell', 'WordPress', 'Drupal',
  'macOS', 'iOS', 'iPadOS', 'watchOS', 'tvOS', 'FreeBSD', 'OpenBSD', 'NetBSD',
  'MySQL', 'DynamoDB', 'CockroachDB', 'Next.js', 'Nuxt.js', 'Express.js', 'Three.js',
  'SvelteKit', 'OpenStack', 'OpenShift', 'OpenSSH', 'OpenVPN', 'WebRTC', 'WebSocket',
  'WebGL', 'WebGPU', 'WebAuthn', 'OpenID', 'OAuth', 'OAuth2', 'Wi-Fi', 'Bluetooth',
  'Chromium', 'Firefox', 'Thunderbird', 'Cloudflare', 'CloudFront', 'CloudWatch',
  'SharePoint', 'PowerPoint', 'OneDrive', 'OneNote', 'YouTube', 'LinkedIn', 'TikTok',
  'JavaFX', 'WebDriver', 'Selenium', 'Puppeteer', 'Jest', 'Vitest',
  'PyPI', 'CPython', 'SciPy', 'Fastify', 'DataFrame', 'JupyterHub', 'Miniconda',
  'OpenType', 'TrueType', 'WebP', 'WebM', 'Markdown', 'CommonMark', 'AsciiDoc', 'PostScript', 'OpenEXR',
  'SwiftUI', 'Laravel', 'Ubuntu', 'Debian', 'Fedora', 'Linux', 'Podman', 'Helm',
  'CircleCI', 'Datadog', 'Firebase', 'BigQuery', 'Snowflake', 'WebKit',
  'WireGuard', 'CoreDNS', 'Wireshark', 'Arduino', 'Figma', 'Slack', 'Safari', 'Microsoft',
  'Vercel', 'Netlify', 'Logstash', 'Kibana', 'Hadoop', 'Splunk', 'Fastly',
  'CentOS', 'Alpine', 'Solidity', 'TensorBoard', 'Confluence', 'Conda',
  'Java', 'Scala', 'Groovy', 'Perl', 'Elixir', 'ClojureScript', 'Express', 'Flask',
  'Symfony', 'Bootstrap', 'Babel', 'Vite', 'Yarn', 'npm', 'pnpm', 'Vim', 'Emacs',
  'Eclipse', 'NetBeans', 'Oracle', 'Salesforce', 'Discord', 'Teams', 'Zoom', 'Dropbox',
  'Chrome', 'Opera', 'Brave', 'Vivaldi', 'Chromecast', 'Postman', 'Maven',
  'Lua', 'Julia', 'Fortran', 'Delphi', 'Prolog', 'Pascal', 'Deno', 'Bun', 'Gleam',
  'Alpine.js', 'Ember.js', 'Backbone.js', 'ExpressJS', 'Electron', 'Storybook', 'Rollup',
  'TypeORM', 'Sequelize', 'SQLAlchemy', 'Prisma', 'CouchDB', 'Firestore', 'Bigtable',
  'Dataflow', 'PostGIS', 'PostgREST', 'Memcached', 'TimescaleDB', 'ActiveRecord',
  'Neovim', 'PhpStorm', 'RubyMine', 'Atom', 'Notepad++', 'CodeMirror', 'Vimscript', 'Objective-C',
  'Vagrant', 'Istio', 'Rancher', 'Kustomize', 'OpenTofu', 'Buildkite', 'Fluentd',
  'DuckDuckGo', 'SeaMonkey', 'Waterfox', 'WebView2', 'GStreamer',
  'scikit-learn', 'Matplotlib', 'Keras', 'LightGBM', 'XGBoost', 'Seaborn', 'PyArrow',
  'Unicode', 'Ethernet', 'UTF-8', 'UTF-16', 'UTF-32', 'webpack', 'nginx', 'Brotli',
  'MessagePack', 'Protobuf', 'TimescaleDB', 'Neo4j', 'Firestore', 'Memcached',
  'Koa.js', 'NestJS', 'Alpine.js', 'Backbone.js', 'Ember.js', 'SolidJS', 'Vuex',
  'Photoshop', 'InDesign', 'Illustrator', 'Lightroom', 'Acrobat', 'VirtualBox', 'VMware'
];
const domainHints = new Map([
  ['Rust', /メモリ|実装|言語|コード|開発|コンパイ|ビルド|移植|プログラム|パッケージ|所有権|借用/],
  ['Ruby', /実行環境|スクリプト|言語|コード|開発|実装|プログラム|Rails|メソッド|ブロック|Gemfile/],
  ['React', /フック|画面|コンポーネント|アプリ|開発|実装|フロントエンド|ライブラリ/],
  ['Ruff', /検査|静的解析|Python|リンタ|フォーマッタ|チェック/],
  ['pandas', /集計|表|結合|分析|解析|Python|データ/],
  ['Spring', /開発|フレームワーク|Java|Boot/],
  ['Swift', /開発|言語|コード|実装|アプリ|iPhone|iOS|macOS|Xcode|Optional/],
  ['Zig', /メモリ|言語|コンパイ|ビルド|実装|ツール|コード/],
  ['Kafka', /Apache|メッセージ|キュー|トピック|ストリーム|クラスタ/],
  ['Blender', /描画|画面|光源|レンダ|モデリング|素材|アニメ|3D|立体|模型|曲面|ポリゴン|座標|三次元/],
  ['LaTeX', /組版|数式|論文|原稿|コンパイ|文書|パッケージ/],
  ['Cassandra', /データ|DB|クラスタ|ノード/],
  ['Apache', /サーバ|HTTP|設定|モジュール/],
  ['Jest', /テスト|実行|検証|モック/],
  ['DataFrame', /データ|列|結合|集計|pandas|Python/],
  ['Helm', /インストール|チャート|Kubernetes|クラスタ|デプロイ|パッケージ/],
  ['Linux', /環境|端末|サーバ|カーネル|起動|開発|ドライバ|OS|cgroups?|systemd|プロセス|ディストリビューション/],
  ['Safari', /ブラウザ|ウェブ|拡張機能|ページ|再生|ブックマーク|iOS|macOS/],
  ['Slack', /連携|メッセージ|チャンネル|チャット|通知|ワークスペース/],
  ['Alpine', /Linux|イメージ|コンテナ|Docker/],
  ['gRPC', /サービス間|プロトコル|ストリーミング|呼び出し|スタブ|通信|接続|チャネル|Protocol Buffers/],
  ...['Java', 'Scala', 'Groovy', 'Perl', 'Elixir', 'Flask', 'Express', 'Babel', 'Yarn', 'Vite', 'npm', 'pnpm', 'Bootstrap', 'Vim', 'Emacs', 'Eclipse', 'Maven', 'Postman'].map(
    term => [term, /言語|ライブラリ|コード|開発|パッケージ|エディタ|アプリ|ビルド|フレームワーク|実装|コマンド|ツール|プロジェクト|プログラム|クラス|モジュール|依存関係|グリッド|pom\.xml/] as const),
  ...['Chrome', 'Opera', 'Brave', 'Vivaldi', 'Chromecast'].map(
    term => [term, /ブラウザ|ウェブ|拡張機能|ページ|タブ|端末|アプリ|ブックマーク|検索|閲覧/] as const),
  ...['Oracle', 'Salesforce', 'Discord', 'Teams', 'Zoom', 'Dropbox'].map(
    term => [term, /会議|チャット|ファイル|共有|チャネル|業務|アプリ|データベース|クラウド|連携|通知/] as const),
  ...['Lua', 'Julia', 'Delphi', 'Pascal', 'Prolog', 'Gleam', 'Bun', 'Deno', 'Electron', 'Storybook', 'Rollup', 'Prisma', 'Atom'].map(
    term => [term, /言語|ソフト|パッケージ|フレームワーク|コード|実装|開発|エディタ|編集|コンパイル|ビルド|ライブラリ|実行環境|ツール/] as const),
  ...['Keras', 'Seaborn', 'Vagrant', 'Rancher', 'Istio', 'Bigtable', 'Dataflow'].map(
    term => [term, /データ|分析|学習|モデル|ツール|ライブラリ|クラウド|基盤|サーバ|運用|環境|コンテナ|サービス|構築|開発/] as const),
]);

const knownTerms = new Set(terms);
// 短い略語の一文字違いは別の用語にもなる。用途が分かる場合だけ候補を採用し、
// 同じ文に他分野の用法が現れた場合は、形式やファイルという語だけで判断しない。
const imageUse = /画像|写真|画質|透過|アイコン|図形|図版|図面|作図|地図|見取り図|路線図|ベクトル|ラスター?|ピクセル|写真素材|スキャン|撮影|イラスト|印刷|サムネイル|圧縮率|解像度|色深度|色空間|階調|画素|描画|入稿/u;
const fileUse = /^ ?(?:形式|ファイル|画像|文書|フォーマット|データ|圧縮|画質|(?:で|を|から|に|へ|として)(?:保存|配布|出力|入力|変換|圧縮|書き出|読み込|エクスポート|インポート))/u;
const acronymUsage = new Map<string, { evidence: RegExp; following?: RegExp; exclude?: RegExp }>([
  ['CSV', { evidence: /カンマ|区切り|表計算|一覧|台帳|集計|出力形式|売上|列名|行数|項目名/u, following: fileUse,
    exclude: /版管理|バージョン管理|リポジトリ|コミット|チェックアウト|コンビニ/u }],
  ['TSV', { evidence: /タブ|区切り|表計算|一覧|台帳|集計|出力形式|列名|行数/u, following: fileUse }],
  ['PDF', { evidence: /文書|配布|印刷|帳票|原稿|報告書|説明書|閲覧|電子署名/u, following: fileUse,
    exclude: /工程図|配管|プロセスフロー|救命胴衣/u }],
  ['XML', { evidence: /形式|ファイル|タグ|マークアップ|構文解析|スキーマ/u, exclude: /マクロ|Excel|暗号資産|楽譜|MusicXML/u }],
  ['PNG', { evidence: imageUse, following: fileUse, exclude: /棋譜|チェス|対局|将棋/u }],
  ['JPEG', { evidence: imageUse, following: fileUse }],
  ['TIFF', { evidence: imageUse, following: fileUse }],
  ['SVG', { evidence: imageUse, following: fileUse }],
  ['GIF', { evidence: /画像|アニメーション|透過|アイコン/u, following: fileUse }],
  ['CSS', { evidence: /スタイル|装飾|文字色|背景色|余白|セレクタ|レイアウト|フォント|ボタン/u, exclude: /二酸化炭素|CO2|貯留|回収|充電/u }],
  ['SQL', { evidence: /クエリ|問い合わせ|テーブル|データベース|集計|抽出条件|並べ替え|検索条件|SELECT/u }],
  ['SMTP', { evidence: /メール|送信|送付|サーバー?名|中継|リレー/u }],
  ['IMAP', { evidence: /メール|受信|接続先|フォルダー?の同期/u }],
  ['DNS', { evidence: /名前解決|ドメイン|ホスト名|ネームサーバ|逆引き|正引き|レコード|問い合わせ先/u, exclude: /ODBC|データソース|接続文字列|配信状態|配送状況/u }],
  ['TCP', { evidence: /データ転送|再送|接続状態|接続確立|コネクション|輻輳|パケット|ポート番号/u, exclude: /ベンチマーク|性能評価|トランザクション/u }],
  ['UDP', { evidence: /データグラム|データ送信|データの送信|ポート番号|パケット|マルチキャスト|コネクションレス|(?:接続|コネクション)(?:の|を)?確立(?:せず|しない|不要)/u }],
  ['DHCP', { evidence: /アドレス|リース期間|自動割り当て|ネットワーク/u }]
]);
// 固有名詞の分かち書きや区切りの脱落を、一般語の連結と区別して調べる。
const compoundNames = [
  'Ruby on Rails', 'Spring Boot', 'Docker Compose', 'Docker Desktop', 'Docker Hub',
  'IntelliJ IDEA', 'Android Studio', 'Visual Studio Code', 'VS Code', 'Visual Studio',
  'GitHub Actions', 'GitHub Copilot', 'GitHub Pages', 'GitLab Runner', 'Azure DevOps',
  'SQL Server', 'Red Hat', 'Google Cloud', 'Google Chrome', 'Google Drive', 'Google Play',
  'Microsoft Teams', 'Microsoft Edge', 'Microsoft Store', 'Windows Server', 'Power BI',
  'Apache Kafka', 'Apache Spark', 'Apache Tomcat', 'Open Source Initiative',
  'Amazon Web Services', 'Amazon Linux', 'Tailwind CSS', 'React Native',
  'Argo CD', 'New Relic', 'Raspberry Pi', 'Google Maps', 'Apache Hadoop', 'Travis CI', 'OpenID Connect',
  'Microsoft Excel', 'Microsoft Outlook', 'Microsoft Word', 'Google Workspace',
  'Google Meet', 'Google Colab', 'Google Sheets', 'Google Docs', 'Google Calendar',
  'Chrome OS', 'Microsoft Edge WebView2', 'Opera Mini', 'Firefox Focus', 'Tor Browser',
  'Brave Search', 'Dropbox Paper', 'Windows Terminal', 'Android SDK', 'Xcode Cloud',
  'Linux Mint', 'Arch Linux', 'Fedora CoreOS', 'Raspberry Pi OS', 'Sublime Text',
  'Emacs Lisp', 'Common Lisp', 'WebStorm IDE', 'IntelliJ Platform',
  'Flask SQLAlchemy', 'Laravel Mix', 'Spring Framework', 'Ansible Tower', 'Ansible Galaxy',
  'Apache Airflow', 'Apache Flink', 'Apache Beam', 'Apache Maven', 'Apache Parquet',
  'Cassandra Query Language', 'MariaDB Galera', 'Docker Swarm', 'Redis Cluster',
  'Protocol Buffers', 'Jupyter Notebook', 'Jupyter Book', 'Jupyter Server',
  'Apache Cassandra', 'Apache ZooKeeper', 'Apache Lucene', 'Apache Arrow', 'Apache Avro',
  'GitHub Enterprise', 'GitHub Codespaces', 'Apache HTTP Server', 'Windows PowerShell',
];
// ほかの技術分野で正式な名称は、酷似した語があっても誤記としない。
// 受理するだけで、無効な辞書から修正候補を追加することはしない。
const acceptedNames = new Set([
  // 仕様名やコマンドは通常の英語辞書にない。正規のつづりだけを受理し、近似検索の候補にはしない。
  'Flexbox', 'flexbox', 'GridLayout', 'Webhook', 'Webhooks', 'webhook', 'webhooks',
  'rebase', 'cherry-pick', 'submodule', 'submodules', 'worktree', 'worktrees', 'refspec',
  'cgroup', 'cgroups', 'syscall', 'syscalls', 'sysctl', 'namespaces', 'tmpfs',
  'proto', 'protobuf', 'protoc', 'gRPC', 'grpc', 'grpcurl', 'microservice', 'microservices',
  ...Object.values(TERM_NOTATION_DICTIONARIES).flat().map(([, name]) => name),
  ...compoundNames,
].flatMap(name => name.split(' ')));
const normalizedNames = new Map([...terms, ...compoundNames]
  .filter(term => /[a-z].*[A-Z]|[A-Z]{2}.*[a-z]|[ .-]/.test(term))
  .map(term => [term.replace(/[ .-]/g, '').toLowerCase(), term]));
const titleCaseNames = new Map(terms.filter(term => /^[A-Z][a-z]{5,}$/.test(term))
  .map(term => [term.toLowerCase(), term]));

// 名称の一部だけでは一般語にもなるため、複合名は全体を照合する。
const cloudNames = new Map<string, keyof Pick<AdvancedRulesConfig, 'enableAzureDictionary' | 'enableAWSDictionary'>>([
  ['Microsoft Entra ID', 'enableAzureDictionary'], ['Azure', 'enableAzureDictionary'],
  ['AWS Lambda', 'enableAWSDictionary'], ['Amazon EC2', 'enableAWSDictionary'],
  ['Amazon S3', 'enableAWSDictionary'], ['Amazon RDS', 'enableAWSDictionary'],
  ['DynamoDB Streams', 'enableAWSDictionary'], ['Amazon CloudWatch', 'enableAWSDictionary'],
  ['Azure Container Apps', 'enableAzureDictionary'], ['Azure Key Vault', 'enableAzureDictionary'],
]);
// 名称全体で一度だけ起こる、隣接転置・連打・文字の脱落を索引化する。
// 区切り記号そのものの欠落は technicalName が正規化して扱う。
function* mistypedNames(name: string): Iterable<string> {
  for (let i = 0; i < name.length; i++) {
    const current = name[i];
    if (!/[A-Za-z0-9]/.test(current)) continue;
    const head = name.slice(0, i);
    const tail = name.slice(i + 1);
    yield head + current + current + tail;
    // 大文字の切替が一打ずれたり、重ねるキーの位置が一文字ずれたりする。
    if (/[a-z]$/.test(head) && /[A-Z]/.test(current)) yield head + current.toLowerCase() + current + tail;
    if (head && current === tail[0] && (acronymUsage.has(name) || isMixedName(name))) yield head + head[i - 1] + tail;
    if (name.length >= 6 && current === 'f') yield head + 'ph' + tail;
    if (name.length >= 6 && current === 'p' && tail.startsWith('h')) yield head + 'f' + tail.slice(1);
    if (tail && tail[0] !== '.' && current !== tail[0]) {
      yield head + tail[0] + current + tail.slice(1);
      // 読みから補った母音・半母音と次の文字が入れ替わる場合。
      if (name.length >= 6 && /[a-z]/.test(tail[0])) {
        if (current === 'y') yield head + tail[0] + 'i' + tail.slice(1);
        if (current === 'u') yield head + tail[0] + 'w' + tail.slice(1);
      }
    }
    // 単数形と複数形を使い分ける識別子では、末尾の s がないことを誤記としない。
    if (!tail && current === 's' && isMixedName(name)) continue;
    // 短い名称の脱字は、分野を確認でき、かつ略語だけにならない場合に限る。
    if (name.length >= 5 || (name.length === 4 && domainHints.has(name) && /[a-z]/.test(head + tail))) {
      yield head + tail;
    }
  }
}

const phraseVariants = new Map<string, string | null>();
for (const name of [...compoundNames, ...cloudNames.keys()]) {
  if (cloudNames.has(name)) normalizedNames.set(name.replace(/ /g, '').toLowerCase(), name);
  for (const spelling of mistypedNames(name)) {
    const previous = phraseVariants.get(spelling);
    phraseVariants.set(spelling, previous === undefined || previous === name ? name : null);
  }
}

// 複合製品名の片方に余分な文字がある場合も、他の語が完全に一致するときに限る。
const compoundStandards = new Set(compoundNames);
function extraCompoundLetter(words: string): string | undefined {
  if (!words.includes(' ') || words.length < 9) return;
  let result: string | undefined;
  for (let i = 1; i < words.length - 1; i++) {
    if (!/[a-z]/u.test(words[i])) continue;
    const name = words.slice(0, i) + words.slice(i + 1);
    if (!compoundStandards.has(name)) continue;
    if (result && result !== name) return;
    result = name;
  }
  return result;
}

export function technicalName(
  words: string, config?: AdvancedRulesConfig, activeNames?: ReadonlyMap<string, string | null>
): string | undefined {
  if (words.length > 40 || !/^[a-zA-Z0-9]+(?:[. -][a-zA-Z0-9]+)*$/.test(words)) return;
  if (words.includes(' ') && activeNames?.has(words)) return activeNames.get(words) ?? undefined;
  const key = words.replace(/[ .-]/g, '').toLowerCase();
  const name = phraseVariants.get(words) ?? normalizedNames.get(key) ?? extraCompoundLetter(words) ??
    (/^[A-Z][a-z]+[A-Z][a-z]+$/.test(words) ? titleCaseNames.get(key) : undefined);
  const provider = name && cloudNames.get(name);
  if (provider && !config?.[provider]) return;
  if (!name || name === words || (words.includes('-') && !name.includes('-')) ||
      (words.includes('.') && !name.includes('.'))) return;
  return name;
}

// 別の意味でよく使われる英単語・略称を短い製品名に補完しない。
const commonWords = new Set(`
  auth window widows reds ring print make just lack lock shell store open share clang spark mark
  late press point rub rest rut panda riff cake decker dicker flatter sift sprang sprung sprig
  grade lender bender blander blinder blonder blunder polar apace pettier code oath est
  jet jets web elm hem sack slick plunk slunk spunk aline coda condo team zoo yarn earn
  java brae brave pearl pear perm pair flag flask gala sale scalar vary vine echo drop
  tom den juli jula julie ban bin prism delhi
`.trim().split(/\s+/u));
// 一般英単語でもある表記を補うには、技術分野を特定する根拠が必要。
const ambiguousWords = new Map([
  ['Ruts', /コンパイ|ソースコード|メモリ|処理系|プログラム|実装|言語|コード生成|開発環境|所有権|借用/u],
  ['Casandra', /分散|ノード|パーティション|データベース|クラスタ|NoSQL|CQL/u],
  ['ocker', /コンテナ|仮想環境|イメージ|レジストリ|Kubernetes|Dockerfile|デプロイ/u]
]);
const variants = new Map<string, string | null>();
function add(spelling: string, term: string, index = variants): void {
  if (commonWords.has(spelling.toLowerCase())) return;
  const previous = index.get(spelling);
  index.set(spelling, previous === undefined || previous === term ? term : null);
}
for (const term of terms) {
  variants.set(term, null);
  for (const spelling of mistypedNames(term)) add(spelling, term);
  for (let i = 0; i < term.length; i++) {
    const head = term.slice(0, i);
    const tail = term.slice(i + 1);
    const char = term[i];
    // 大文字の連続部分は、輪郭の似た字形の誤認も起こり得る。短い略語は除く。
    if (term.length >= 5 && /[A-Z]{2}/u.test(term) && /[QG]/u.test(char)) {
      add(head + (char === 'Q' ? 'G' : 'Q') + tail, term);
    }
    if (term.length >= 6 && !tail && /[mn]/u.test(char)) add(head + (char === 'm' ? 'n' : 'm'), term);
    // 母音の打ち違いは長い語か分野を確認できる固有名詞に限定する。
    if ((term.length >= 7 || domainHints.has(term)) && /[aeiou]/.test(char) && tail) {
      for (const vowel of 'aeiou') if (vowel !== char) add(head + vowel + tail, term);
    }
  }
}
// 同じ音の綴りや、大文字の連続部分で起きる例外。
add('SQlitee', 'SQLite');
add('MaraDB', 'MariaDB');
add('Pancod', 'Pandoc');
add('CMeak', 'CMake');

/**
 * 有効な辞書の正式名から綴りの誤記を推定する。辞書設定の単位で一度だけ作る。
 * 別の正式名と競合した場合は曖昧な候補として記録し、ほかの推定でも補完しない。
 */
export function activeTechnicalNames(names: Iterable<string>): ReadonlyMap<string, string | null> {
  const index = new Map<string, string | null>();
  const standards = new Set(names);
  for (const acronym of acronymUsage.keys()) standards.add(acronym);
  for (const name of standards) {
    // 略語の欠字は別の正式な頭字語になりやすいため、連打と転置に限定する。
    const acronym = /^[A-Z]{4,8}$/.test(name) || acronymUsage.has(name);
    // 複合名は個別の単語に分解しない。各語が大文字で始まり、全体が三語以内のもの。
    const phrase = name.length >= 8 && name.length <= 40 &&
      /^[A-Z][A-Za-z0-9]+(?: [A-Z][A-Za-z0-9]+){1,2}$/u.test(name);
    const title = isTitleName(name);
    if (knownTerms.has(name) || !(isMixedName(name) || acronym || phrase || title)) continue;
    index.set(name, null);
    for (const spelling of mistypedNames(name)) {
      if (acronym && spelling.length < name.length) continue;
      if (phrase || title) {
        // 「Cloud Apps」と「Cloud App」などの単複、別の正式名や短い略号の欠字は保留する。
        if (name.endsWith('s') && spelling === name.slice(0, -1)) continue;
        if (spelling.length < name.length && spelling.split(' ').some(part => part.length < 2)) continue;
        if (phraseVariants.has(spelling) && phraseVariants.get(spelling) !== name) {
          index.set(spelling, null);
          continue;
        }
      }
      if (isKnownTechnicalTerm(spelling) || standards.has(spelling)) continue;
      if (variants.has(spelling)) index.set(spelling, null);
      else add(spelling, name, index);
    }
  }
  return index;
}

// 長い名称では、余計な1文字を除けば辞書語になる場合も調べる。
// 複数の名称に戻せる入力、英語の複数形、製品名に続く版番号は除外する。
function removeExtraLetter(word: string): string | undefined {
  if (word.length < 6 || word.length > 32 || !/^[a-zA-Z]+$/.test(word)) return;
  let result: string | undefined;
  for (let i = 1; i < word.length; i++) {
    if (i === word.length - 1 && /[sA-Z]/.test(word[i])) continue;
    const candidate = word.slice(0, i) + word.slice(i + 1);
    if (!knownTerms.has(candidate) || word.length < 7 && !domainHints.has(candidate)) continue;
    if (result && result !== candidate) return;
    result = candidate;
  }
  return result;
}

// 技術名の説明では製品を操作する動詞が現れない。学習・解説の場面と、
// 名称の直後に来る説明対象を組み合わせ、単独の人名・地名・略称とは区別する。
function isTechnicalExplanation(before: string, after: string): boolean {
  if (!/^の(?:基本機能|使用例|使用方法|操作方法|活用法|導入|機能|対応環境|設定方法|仕様|用途|導入例|実装例|注意点|利点|欠点|特徴|歴史|基礎|仕組み|解説)/u.test(after)) return false;
  return /研修|講習|講座|実習|演習|技術|教材|手順書|授業|入門|講義|セミナー|説明会|研究会|勉強会|開発|解説|マニュアル|展示会|講演|発表/u.test(before) ||
    /^の(?:基本機能|使用例|使用方法|操作方法|対応環境|設定方法|仕様|導入例|実装例)/u.test(after);
}

export function technicalSpelling(
  text: string, start: number, word: string, config?: AdvancedRulesConfig,
  activeNames?: ReadonlyMap<string, string | null>
): string | undefined {
  if (word.length > 40 || isKnownTechnicalTerm(word) || /[\w./@-]/.test(text[start - 1] ?? '') || /[\w/@-]/.test(text[start + word.length] ?? '')) return;
  if (activeNames?.has(word)) {
    const active = activeNames.get(word);
    if (active && isTitleName(active) && !isProductUse(text, start, word.length)) return;
    if (!active || !/^[A-Z]+$/.test(active)) return active ?? undefined;
    const clause = text.slice(Math.max(0, start - 64), start).split(/[。！？\r\n`]|[ \t]{2,}/u).pop() ?? '';
    const tail = text.slice(start + word.length, start + word.length + 64).split(/[。！？\r\n`]|[ \t]{2,}/u)[0];
    if (/^(?:さん|氏|様|博士|教授|選手|社長|社の)/u.test(tail)) return;
    const usage = acronymUsage.get(active);
    const nearby = clause + ' ' + tail;
    if (usage) {
      if (usage.following && !usage.following.test(tail)) return;
      return usage.evidence.test(nearby) && !usage.exclude?.test(nearby) ? active : undefined;
    }
    if (active === 'HTML' && /見出し|段落|文書構造|フォーム|ページ|マークアップ|で(?:記述|書かれ)/u.test(nearby)) return active;
    return isTechnicalExplanation(clause, tail) ||
      /通信|形式|構文|仕様|配信|ファイル|変換|ブラウザ|プロトコル|データ|書式|開発|コード|タグ|ヘッダ|設定|研修|教材|授業|勉強会|ライブラリ|標準化|規格|機能|実装|互換|読み込|書き込|解析|使い方|利用例|活用例|普及/u.test(nearby)
      ? active : undefined;
  }
  const term = variants.has(word) ? variants.get(word) :
    technicalName(word, config) ?? removeExtraLetter(word);
  if (!term) return;
  const strictHint = ambiguousWords.get(word);
  const hint = strictHint ?? domainHints.get(term);
  if (hint) {
    const boundary = /[。！？\r\n`]|[ \t]{2,}/u;
    const before = text.slice(Math.max(0, start - 64), start).split(boundary).pop() ?? '';
    const after = text.slice(start + word.length, start + word.length + 64).split(boundary)[0];
    if (/^(?:さん|氏|様|博士|教授|選手|社長)/u.test(after)) return;
    if (!hint.test(before) && !hint.test(after) &&
        (strictHint || /^[A-Z]+$/.test(word) || !isTechnicalExplanation(before, after))) {
      // 三文字への短縮は分野が分かるか、製品特有の大文字と小文字の混在が残る場合だけ扱う。
      if (strictHint || (word.length < 4 && !/[a-z][A-Z]/.test(word))) return;
      const usage = /導入|インストール|開発|利用(?:環境|例|事例|方法|実績|状況)|普及|リリース|移行|セットアップ|設定|仕様|使い方|機能|教材|講習|研修|授業|勉強会|操作|活用|ユーザー?|ツール|(?:を|で)(?:利用|使用|使う|試す|試し|選択|実装|更新|起動|ビルド)/u;
      const description = /^(?:を(?:紹介|比較|採用|取り上げ|解説|検討)|の(?:概要|用語|解説|基礎|基本|入門|仕組み|特長|使い道|操作|機能|利点|用途|技術|特徴))/u;
      if (!usage.test(before) && !usage.test(after) && !description.test(after)) return;
    }
  }
  return term;
}

export function isKnownTechnicalTerm(word: string): boolean {
  return knownTerms.has(word) || acceptedNames.has(word) || acronymUsage.has(word);
}

function isMixedName(word: string): boolean {
  return word.length >= 6 && word.length <= 32 && /^[A-Za-z]+$/.test(word) && /[a-z][A-Z]/.test(word);
}

// 先頭大文字だけでは人名や英文の文頭と区別できない。文書内で繰り返す場合も
// 操作対象が製品・技術名と判別できる誤記だけに補完を許す。
function isTitleName(word: string): boolean {
  return /^[A-Z][a-z]{6,27}$/u.test(word);
}

function isProductUse(text: string, start: number, length: number): boolean {
  const end = start + length;
  if (/[\w./@-]/.test(text[start - 1] ?? '') || /[\w/@-]/.test(text[end] ?? '')) return false;
  const boundary = /[。！？、\r\n\x60]|[ \t]{2,}/u;
  const left = text.slice(Math.max(0, start - 20), start).split(boundary).pop() ?? '';
  const right = text.slice(end, end + 20).split(boundary)[0];
  if (/^(?:さん|氏|様|博士|教授|選手|社長|君|先生|の論文|の著書)/u.test(right)) return false;
  return isTechnicalExplanation(left, right) ||
    /(?:製品|アプリ|ツール|パッケージ|ライブラリ|ソフト|サービス|モジュール|コマンド)(?:名|の|として)?$/u.test(left) ||
    /^(?:を|の|で|に|から)(?:再)?(?:インストール|起動|ビルド|導入|セットアップ|設定|実行|移行|不具合|更新|バージョン|リリース|拡張機能|プラグイン|API|サーバー?|ドライバー?|互換性|実装)/u.test(right);
}

export function localTechnicalSpelling(
  text: string, start: number, word: string, names?: ReadonlyMap<string, string | null>
): string | undefined {
  const target = names?.get(word);
  if (!target || text[start - 1] === '@' || text[start + word.length] === '@') return;
  if (isTitleName(target) && !isProductUse(text, start, word.length)) return;
  return target;
}

/**
 * 未知の英字名は文書内に同じ表記が二度以上現れたときだけ基準にする。
 * 単発の隣接転置・二度打ち・脱字に絞り、別の正式名や複数候補は除く。文書間では共有しない。
 */
export function localTechnicalNames(words: Iterable<string>): ReadonlyMap<string, string | null> {
  const counts = new Map<string, number>();
  for (const word of words) {
    if (!(isMixedName(word) || isTitleName(word)) || (acceptedNames.has(word) && !knownTerms.has(word))) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const corrections = new Map<string, string | null>();
  const record = (variant: string, standard: string): void => {
    if (counts.get(variant) !== 1 || isKnownTechnicalTerm(variant) || commonWords.has(variant.toLowerCase())) return;
    if (standard === variant + 's') return;
    // 別の正式名が一度でも本文に登場したら、反復数だけでは選べない。
    if (counts.get(standard) === 1) {
      corrections.set(variant, null);
      return;
    }
    const prior = corrections.get(variant);
    corrections.set(variant, prior === undefined || prior === standard ? standard : null);
  };
  for (const [name, count] of counts) {
    if (count < 2 && !knownTerms.has(name)) continue;
    for (const spelling of mistypedNames(name)) record(spelling, name);
  }
  return corrections;
}
