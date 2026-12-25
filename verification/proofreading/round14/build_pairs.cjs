// 実装や用語辞書に依存せず、文書単位の入力を作る。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const idiomPairs = require('./idiom_pairs.cjs');
const generalPairs = require('./general_pairs.cjs');
const load = file => fs.readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));

const names = `
JavaScript TypeScript Python Swift Kotlin Ruby Java Rust Scala Haskell
React Angular Django Laravel Next.js Express Spring Vue.js Flask Symfony
PostgreSQL MySQL MariaDB MongoDB SQLite Redis Elasticsearch DynamoDB Cassandra Oracle
Visual_Studio_Code PyCharm Eclipse Vim Emacs IntelliJ_IDEA Android_Studio WebStorm Jupyter Xcode
Android Windows Ubuntu Debian Fedora Linux CentOS macOS Red_Hat Alpine
GitHub GitLab Bitbucket Jenkins Travis_CI CircleCI Docker Kubernetes Terraform Ansible
Microsoft_Azure Amazon_Web_Services Google_Cloud Salesforce Slack Discord Teams Zoom Dropbox OneDrive
Chromium Firefox Safari Chrome Opera WebKit Brave Microsoft_Edge Thunderbird Selenium
GraphQL OpenAPI WebAssembly JSON YAML Markdown HTML HTTP HTTPS OAuth
Bootstrap Tailwind_CSS Node.js OpenSSL OpenSSH Webpack Vite Babel npm Yarn
`.trim().split(/\s+/u).map(name => name.replaceAll('_', ' '));

function* technicalPairs() {
  assert.equal(new Set(names).size, 100);
  const subjects = ['研修では', '制作チームは', '先月の勉強会では', '運用担当の二人は', '次の授業では'];
  const tails = [
    'の基本操作を取り上げた。', 'を使う際の注意点をまとめた。', 'の新機能について議論した。',
    'に関する質問を受け付けた。', 'を採用した理由を説明した。', 'に詳しい人を招いた。',
    'を扱う教材を配った。', 'の活用事例を三つ紹介した。', 'の開発経緯を調べた。', 'の仕様変更について報告した。',
  ];
  for (const name of names) {
    const variants = [];
    for (let i = 0; i < name.length; i++) {
      const ch = name[i], head = name.slice(0, i), rest = name.slice(i + 1);
      if (!/[a-z]/iu.test(ch)) continue;
      if (i > 0 && i < name.length - 1 && name[i - 1] !== ' ' && rest[0] !== ' ') {
        variants.push(['脱字', head + rest]);
      }
      variants.push(['重複', head + ch + ch + rest]);
      if (rest && /[a-z]/iu.test(rest[0]) && ch !== rest[0]) {
        variants.push(['転置', head + rest[0] + ch + rest.slice(1)]);
      }
    }
    let index = 0;
    for (const subject of subjects) for (const tail of tails) {
      const [kind, wrong] = variants[index++ % variants.length];
      yield { category: '技術表記', family: name, kind, good: subject + name + tail, bad: subject + wrong + tail };
    }
  }
}

// 別々の実文に一つずつ誤りを加える。複数の形を採り、各種類の件数をそろえる。
const mutations = [
  ['重複', /[をにがで](?=[一-龯]{2})/u, s => s + s],
  ['脱字', /なければならない|において|ものとする|ことができる|によれば|ときは、/u, s => s.slice(0, 1) + s.slice(2)],
  ['同音語', /規定|期間|機関|対象|適用|施行|申請|指定|交付|義務|認可|基準/u,
    s => ({ 規定:'既定', 期間:'機関', 機関:'期間', 対象:'対称', 適用:'摘要', 施行:'施工',
      申請:'新生', 指定:'師弟', 交付:'甲府', 義務:'疑務', 認可:'認科', 基準:'機準' })[s]],
  ['誤変換', /者|場合|条|限り|定め|認め|届け|手続|事項|記載|必要|設備/u,
    s => ({ 者:'社', 場合:'場台', 条:'状', 限り:'眼り', 定め:'走め', 認め:'忍め', 届け:'由け',
      手続:'手読', 事項:'事頂', 記載:'記裁', 必要:'必用', 設備:'設傭' })[s]],
];

function build(root) {
  const out = [];
  const old = ['round10', 'round12'].flatMap(dir => load(path.join(__dirname, '..', dir, 'pairs.jsonl')));
  const prior = load(path.join(root, 'old', 'stress.jsonl'));
  const used = new Set([...old, ...prior].flatMap(r => [r.bad, r.good]));
  for (const r of load(path.join(root, 'laws.jsonl'))) used.add(r.text);
  const oldIdioms = new Set(prior.filter(r => r.category === '慣用句').map(r => r.family));
  function add(row, prefix) {
    const { good, bad, category, family, kind } = row;
    assert([good, bad, category, family, kind].every(t => typeof t === 'string' && t.length > 0));
    assert(!/[\r\n]/u.test(bad + good));
    assert.notEqual(bad, good);
    assert(!used.has(bad) && !used.has(good), category + ' 入力が重複 ' + out.length);
    used.add(bad);
    used.add(good);
    out.push({ id: prefix + '_F' + String(out.length + 1).padStart(5, '0'), category, family, kind, bad, good });
  }
  for (const row of idiomPairs()) {
    assert(!oldIdioms.has(row.family), '前回と同じ慣用句');
    add({ ...row, category: '慣用句' }, 'I');
  }
  assert.equal(out.length, 10000);
  assert.equal(new Set(out.map(r => r.family)).size, 100);
  for (const row of generalPairs()) add(row, 'G');
  assert.equal(out.length, 20000);
  for (const row of technicalPairs()) add(row, 'T');
  assert.equal(out.length, 25000);
  const pool = load(path.join(root, 'secondary.jsonl'));
  for (const [kind, pattern, change] of mutations) {
    let count = 0;
    for (const { text } of pool) {
      if (used.has(text) || !pattern.test(text)) continue;
      const bad = text.replace(pattern, change);
      if (used.has(bad)) continue;
      add({ category: '公文書への誤り挿入', family: kind, kind, bad, good: text }, 'P000');
      if (++count === 1250) break;
    }
    assert.equal(count, 1250, kind);
  }
  assert.equal(out.length, 30000);
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const previous = new Set([...old, ...prior].flatMap(r => [normalize(r.bad), normalize(r.good)]));
  const texts = out.flatMap(r => [normalize(r.bad), normalize(r.good)]);
  assert.equal(new Set(texts).size, 60000);
  assert(!texts.some(t => previous.has(t)), '正規化した原文が過去の人工例と重なっています');
  fs.writeFileSync(path.join(root, 'stress.jsonl'), out.map(r => JSON.stringify(r)).join('\n') + '\n', { flag: 'wx' });
}

if (require.main === module) build(process.argv[2]);
