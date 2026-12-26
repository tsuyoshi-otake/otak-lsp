// 第28回の原文と採点基準を固定し、同じ入力での変化だけを保存する。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { hash, inputs, load, pack, parse, summarize, checkPublic, pairEvidence, publicEvidence } = require('../independent.cjs');
const { flags } = require('../score.cjs');
const { counters } = require('../round26/score.cjs');
const { priorInputs, unpack, terms } = require('../round27/score.cjs');
const original = require('../round28/manifest.json');
const file = name => path.join(__dirname, name);
const previous = name => file('../round28/' + name);
const digest = data => hash(JSON.stringify(data));

// 採点に不要な本文・計時値は保存しない。変更のない診断も、復元後の全件ハッシュに含める。
function changes(rows, latest) {
  assert.equal(latest.length, rows.length);
  return rows.flatMap(({ id, after }, i) =>
    JSON.stringify(after) === JSON.stringify(latest[i]) ? [] : [{ id, after: latest[i] }]);
}

function restore(rows, differences, expected) {
  const byId = new Map(differences.map(r => [r.id, r.after]));
  assert.equal(byId.size, differences.length);
  const results = rows.map(({ id, after }) => {
    const result = byId.has(id) ? byId.get(id) : after;
    byId.delete(id);
    assert.equal(result.control, result.controlHits.length, id);
    return result;
  });
  assert.equal(byId.size, 0);
  assert.equal(hash(pack(results)), expected);
  return results;
}

function measured(record, index, name, rows) {
  const entry = record.data.results[index];
  assert.equal(entry.name, name);
  assert.equal(entry.source, original.parts[index].source);
  assert.equal(entry.file, name.slice(0, -6) + '-' + entry.source + '.jsonl');
  const raw = fs.readFileSync(path.join(record.directory, entry.file));
  assert.equal(hash(raw), entry.hash);
  return pairEvidence(rows, parse(raw.toString('utf8')));
}

function outcomes() {
  const totals = {};
  return { totals, add(row) {
    const before = flags({ ...row, otak: row.before }, 'otak');
    const after = flags({ ...row, otak: row.after }, 'otak');
    const labels = ['全体', row.category];
    if (row.category === '技術文書') labels.push(row.kind);
    for (const label of labels) {
      const stats = totals[label] ??= { gained: 0, lost: 0, added: 0, removed: 0 };
      if (before.correct !== after.correct) stats[after.correct ? 'gained' : 'lost']++;
      if (before.control !== after.control) stats[after.control ? 'added' : 'removed']++;
    }
  } };
}

function publicResults(manifest, measuredFile) {
  const sources = require('../round28/sources.json');
  const past = load(previous('public.jsonl'));
  const now = load(file('public.jsonl'));
  assert.equal(digest(sources), original.sources);
  assert.equal(hash(pack(past)), original.public);
  assert.equal(hash(pack(now)), manifest.public);
  const docs = measuredFile && load(measuredFile);
  if (docs) assert.equal(docs.length, now.length);
  now.forEach(({ before, after, ...record }, i) => {
    const { before: unused, after: prior, ...source } = past[i];
    assert.deepEqual(record, source);
    assert.deepEqual(before, prior);
    if (docs) {
      const { codes, diagnosticHash } = after;
      assert.deepEqual(publicEvidence(record, docs[i]), { codes, diagnosticHash }, record.id);
    }
  });
  return checkPublic(now, sources, [10, 12, 18, 20, 22, 24, 25, 26, 27]);
}

function main(args) {
  const [mode, batch, gov, sample] = args;
  const write = mode === '--record';
  assert(!args.length || args.length === 4 && (write || mode === '--verify'),
    '引数なし、または --verify / --record 測定記録.json 公文書.jsonl 命名.jsonl');
  const record = batch && { data: JSON.parse(fs.readFileSync(batch, 'utf8')), directory: path.dirname(batch) };
  const catalog = require('./coverage.json');
  const composition = load(previous('composition.jsonl'));
  assert.equal(hash(pack(composition)), original.composition);
  const manifest = write ? {
    before: original.after, after: hash(fs.readFileSync(file('../../../server/out/main.js'))),
    batch: record.data.version, weights: require('../../../resources/technical-context/manifest.json'),
    coverage: digest(catalog), public: hash(pack(load(file('public.jsonl')))), parts: []
  } : require('./manifest.json');
  assert.equal(manifest.before, original.after);
  assert.equal(digest(catalog), manifest.coverage);
  assert.equal(original.parts.length, 50);
  if (record) {
    assert.equal(record.data.results.length, original.parts.length);
    assert.equal(record.data.version, manifest.batch);
    if (write) assert.equal(require('../batch.cjs').identity(file('../../../server/out/main.js')), manifest.batch);
  }
  const govCounts = publicResults(manifest, gov);
  const { prior } = priorInputs(28);
  const before = counters(prior), after = counters(prior), diff = outcomes();
  const detail = terms(prior, new Map(Object.entries(catalog)));
  for (const [i, part] of original.parts.entries()) {
    const name = 'part-' + String(i).padStart(3, '0') + '.jsonl';
    const rows = unpack(previous(name + '.gz'), part.measured);
    assert.equal(rows.length, 6000);
    assert.equal(hash(pack(inputs(rows))), part.source);
    const latest = record && measured(record, i, name, rows);
    const target = file(name + '.gz');
    if (write) {
      const delta = changes(rows, latest);
      const bytes = pack(delta);
      manifest.parts.push({ source: part.source, changed: delta.length, delta: hash(bytes), measured: hash(pack(latest)) });
      if (delta.length) fs.writeFileSync(target, gzipSync(bytes), { flag: 'wx' });
    }
    const entry = manifest.parts[i];
    assert.equal(entry.source, part.source);
    const delta = entry.changed ? unpack(target, entry.delta) : [];
    if (!entry.changed) assert.equal(entry.delta, hash(pack([])));
    assert.equal(entry.changed, delta.length);
    const restored = restore(rows, delta, entry.measured);
    if (record) assert.deepEqual(restored, latest);
    rows.forEach((old, j) => {
      const row = { ...old, before: old.after, after: restored[j] };
      before.add(old);
      after.add(row);
      detail.add(row);
      diff.add(row);
    });
  }
  assert.equal(manifest.parts.length, 50);
  const evidence = sample && pairEvidence(composition, load(sample));
  if (write) {
    manifest.composition = hash(pack(evidence));
    fs.writeFileSync(file('composition.jsonl'), pack(evidence), { flag: 'wx' });
  }
  const answers = load(file('composition.jsonl'));
  assert.equal(answers.length, 48);
  assert.equal(hash(pack(answers)), manifest.composition);
  if (evidence) assert.deepEqual(answers, evidence);
  const stats = summarize(composition.map((r, i) => ({ ...r, before: r.after, after: answers[i] })));
  if (write) fs.writeFileSync(file('manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ before: before.result(), pairs: after.result(), changes: diff.totals,
    terms: detail.result(), public: govCounts, composition: stats }, null, 2));
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { changes, restore, outcomes };
