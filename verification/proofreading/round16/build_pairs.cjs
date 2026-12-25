// 全行を文書として独立に測る。実装側の辞書は使わない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('../scale_records.cjs');
const idioms = require('./idiom_pairs.cjs');
const general = require('./general_pairs.cjs');

// 技術名は比較可能な200種類を維持し、誤綴りの位置と周囲の文を変更する。
function* technical(previous) {
  const names = new Set(previous.filter(row => row.category === '技術表記').map(row => row.family));
  assert.equal(names.size, 200);
  const subjects = ['月例会では', '昨日の研修では', '初めての実習では', '放課後の研究会では', '新しい教材では',
    '今年の展示会では', '今朝の講義では', '来週の説明会では', '明日の発表では', '次の授業では'];
  const focuses = ['の使用例を', 'の注意点を', 'の利点と欠点を', 'の歴史を', 'の基本機能を'];
  const endings = ['順に紹介します。', '一覧にして示す予定です。', '具体的に解説します。', '実例を交えて説明します。', '短い動画にまとめます。'];
  const allocated = new Set([...names].map(normalized));
  for (const family of names) {
    const variants = [];
    for (let i = 0; i < family.length; i++) {
      const ch = family[i], left = family.slice(0, i), right = family.slice(i + 1);
      if (!/[a-z]/iu.test(ch)) continue;
      if (i && right && left.at(-1) !== ' ' && right[0] !== ' ') variants.push(['脱字', left + right]);
      variants.push(['重複', left + ch + ch + right]);
      if (right && /[a-z]/iu.test(right[0]) && ch.toLowerCase() !== right[0].toLowerCase()) {
        variants.push(['転置', left + right[0] + ch + right.slice(1)]);
      }
    }
    // Next.js と Nuxt.js のように、別製品から同じ誤綴りを生成できる場合は重ねない。
    const unique = variants.filter(([, wrong]) => !allocated.has(normalized(wrong)));
    assert(unique.length > 0, family);
    for (const [, wrong] of unique) allocated.add(normalized(wrong));
    let index = Math.floor(unique.length / 2);
    for (const s of subjects) for (const f of focuses) for (const e of endings) {
      const [kind, wrong] = unique[index++ % unique.length];
      yield { category: '技術表記', family, kind, bad: s + wrong + f + e, good: s + family + f + e };
    }
  }
}

const errors = [
  ['同音語', /規定|期間|機関|対象|適用|施行|申請|指定|交付|義務|認可|基準|検査|公示|調査|登録|承認|施設|管理/u,
    s => ({ 規定: '既定', 期間: '機関', 機関: '期間', 対象: '対称', 適用: '摘要', 施行: '施工',
      申請: '新生', 指定: '師弟', 交付: '甲府', 義務: '疑務', 認可: '認科', 基準: '機準',
      検査: '検差', 公示: '工事', 調査: '調差', 登録: '登禄', 承認: '証人', 施設: '私設', 管理: '監理' })[s]],
  ['脱字', /なければならない|において|ものとする|ことができる|によれば|ときは、|にあつては|にあっては|により|とする。|について|をいう。|に限る。/u,
    s => s.slice(0, 1) + s.slice(2)],
  ['誤変換', /者|場合|条|限り|定め|認め|届け|手続|事項|記載|必要|設備|提出|報告|通知|記録|関係|変更|規則/u,
    s => ({ 者: '社', 場合: '場台', 条: '状', 限り: '眼り', 定め: '走め', 認め: '忍め', 届け: '由け',
      手続: '手読', 事項: '事頂', 記載: '記裁', 必要: '必用', 設備: '設傭', 提出: '堤出',
      報告: '報吉', 通知: '通矢', 記録: '記緑', 関係: '関系', 変更: '変便', 規則: '規側' })[s]],
  ['重複', /[をにがで](?=[一-龯]{2})/u, s => s + s],
];

function normalized(s) {
  return s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

function build(root) {
  const prev = load(path.join(root, '..', 'stress.jsonl'));
  const prior = [...prev, ...load(path.join(root, '..', 'prev', 'stress.jsonl')),
    ...load(path.join(root, '..', 'prev', 'old', 'stress.jsonl')),
    ...['round10', 'round12'].flatMap(name => load(path.join(__dirname, '..', name, 'pairs.jsonl')))];
  const used = new Set(prior.flatMap(row => [normalized(row.good), normalized(row.bad)]));
  const oldIdioms = new Set(prior.filter(row => row.category === '慣用句' && row.family).map(row => row.family));
  const oldNouns = new Set(prior.filter(row => row.category === '名詞の誤変換').map(row => row.family));
  const real = load(path.join(root, 'laws.jsonl'));
  assert.equal(real.length, 300000);
  const originals = new Set(real.map(row => normalized(row.text)));
  assert.equal(originals.size, 300000);
  let count = 0;
  const out = fs.openSync(path.join(root, 'stress.jsonl'), 'wx');
  function add(row, code) {
    const { category, family, kind, bad, good } = row;
    assert([category, family, kind, bad, good].every(value => typeof value === 'string' && value.length && !/[\r\n]/u.test(value)));
    const a = normalized(bad), b = normalized(good);
    assert.notEqual(a, b);
    if ([a, b].some(s => used.has(s) || originals.has(s))) {
      if (code === 'P000') return false;
      throw new Error(category + ' の正規化後に重複 ' + count);
    }
    used.add(a);
    used.add(b);
    const id = code + '_H' + String(++count).padStart(6, '0');
    fs.writeSync(out, JSON.stringify({ id, category, family, kind, bad, good }) + '\n');
    return true;
  }
  try {
    for (const row of idioms()) {
      assert(!oldIdioms.has(row.family), '既出の慣用句');
      add({ ...row, category: '慣用句' }, 'I');
    }
    assert.equal(count, 100000);
    for (const row of general()) {
      if (row.category === '名詞の誤変換') assert(!oldNouns.has(row.family), '前回と同じ名詞');
      add(row, 'G');
    }
    assert.equal(count, 200000);
    for (const row of technical(prev)) add(row, 'T');
    assert.equal(count, 250000);
    const pool = load(path.join(root, 'secondary.jsonl'));
    for (const [kind, pattern, change] of errors) {
      let n = 0;
      for (const { text: good } of pool) {
        const bad = good.replace(pattern, change);
        if (bad === good) continue;
        if (add({ category: '公文書への誤り挿入', family: kind, kind, bad, good }, 'P000') && ++n === 12500) break;
      }
      assert.equal(n, 12500, kind);
    }
    assert.equal(count, 300000);
  } finally {
    fs.closeSync(out);
  }
}
if (require.main === module) build(process.argv[2]);
module.exports = { technical, normalized };
