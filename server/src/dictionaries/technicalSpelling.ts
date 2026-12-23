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
  'ClickHouse', 'InfluxDB', 'Cassandra', 'Apache', 'Zigbee', 'OpenJDK', 'OpenGL'
];
const domainHints = new Map([
  ['Rust', /メモリ|実装|言語|コード|開発|コンパイラ|ビルド|移植|プログラム|パッケージ/],
  ['Ruby', /実行環境|スクリプト|言語|コード|開発|実装|プログラム|Rails/],
  ['React', /フック|画面|コンポーネント|アプリ|開発|実装|フロントエンド|ライブラリ/],
  ['Ruff', /検査|静的解析|Python|リンタ|フォーマッタ|チェック/],
  ['pandas', /集計|表|結合|分析|解析|Python|データ/],
  ['Spring', /開発|フレームワーク|Java|Boot/],
  ['Swift', /開発|言語|コード|実装|アプリ/],
  ['Zig', /メモリ|言語|コンパイ|ビルド|実装|ツール|コード/],
  ['Kafka', /Apache|メッセージ|キュー|トピック|ストリーム|クラスタ/],
  ['Blender', /描画|画面|光源|レンダ|モデリング|素材|アニメ|3D/],
  ['LaTeX', /組版|数式|論文|原稿|コンパイ|文書|パッケージ/],
  ['Cassandra', /データ|DB|クラスタ|ノード/],
  ['Apache', /サーバ|HTTP|設定|モジュール/],
]);

const knownTerms = new Set(terms);
// 大文字と小文字が混ざる製品名だけを対象にし、一般語の大文字化を避ける。
const canonicalCase = new Map(terms.filter(word => /[a-z].*[A-Z]|[A-Z]{2}.*[a-z]/.test(word))
  .map(word => [word.toLowerCase(), word]));

// 登録時に隣接転置、キーの二度打ち、長い語の一文字脱落を索引化する。
const variants = new Map<string, string | null>();
function add(spelling: string, term: string): void {
  const previous = variants.get(spelling);
  variants.set(spelling, previous === undefined || previous === term ? term : null);
}
for (const term of terms) {
  variants.set(term, null);
  for (let i = 0; i < term.length; i++) {
    const head = term.slice(0, i);
    const tail = term.slice(i + 1);
    const char = term[i];
    if (char === '.') continue;
    if (tail && tail[0] !== '.' && tail[0] !== char) add(head + tail[0] + char + tail.slice(1), term);
    add(head + char + char + tail, term);
    if ((term.length >= 7 || (term.length >= 5 && tail[0] === char)) && i > 0 && tail) {
      add(head + tail, term);
    }
  }
}
// 同じ音の綴りや、大文字の連続部分で起きる例外。
add('SQlitee', 'SQLite');
add('MaraDB', 'MariaDB');
add('Pancod', 'Pandoc');
add('CMeak', 'CMake');

// 長い名称では、余計な1文字を除けば辞書語になる場合も調べる。
// 複数の名称に戻せる入力、英語の複数形、製品名に続く版番号は除外する。
function removeExtraLetter(word: string): string | undefined {
  if (word.length < 8 || word.length > 32 || !/^[a-zA-Z]+$/.test(word)) return;
  let result: string | undefined;
  for (let i = 1; i < word.length; i++) {
    if (i === word.length - 1 && /[sA-Z]/.test(word[i])) continue;
    const candidate = word.slice(0, i) + word.slice(i + 1);
    if (!knownTerms.has(candidate)) continue;
    if (result && result !== candidate) return;
    result = candidate;
  }
  return result;
}

export function technicalSpelling(text: string, start: number, word: string): string | undefined {
  if (knownTerms.has(word) || /[\w./@-]/.test(text[start - 1] ?? '') || /[\w/@-]/.test(text[start + word.length] ?? '')) return;
  const term = variants.has(word) ? variants.get(word) :
    canonicalCase.get(word.toLowerCase()) ?? removeExtraLetter(word);
  if (!term) return;
  const hint = domainHints.get(term);
  if (hint) {
    const before = text.slice(Math.max(0, start - 36), start).split(/[。！？\r\n]/u).pop() ?? '';
    const after = text.slice(start + word.length, start + word.length + 36).split(/[。！？\r\n]/u)[0];
    if (!hint.test(before) && !hint.test(after)) return;
  }
  return term;
}

export function isKnownTechnicalTerm(word: string): boolean {
  return knownTerms.has(word);
}
