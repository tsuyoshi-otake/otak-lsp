// 語の組み合わせを固定し、同じ原稿中にある用例の数と述語だけを変える補助試験。
const { writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { lookup, digest } = require('../scale_records.cjs');
const { summarize } = require('../score.cjs');

// 表記の揺れやすい箇所を一つ含む複合名詞と、それに続く述語。
const examples = `
検査費 検査比 計算
印刷費 印刷非 確認
講習費 口臭費 納付
郵送費 郵送非 記録
乗車券 乗車権 購入
商品券 賞品券 配布
回数券 回数権 購入
証明書 照明書 保管
契約書 契約所 作成
申請書 新生書 受理
依頼書 依頼所 確認
同意書 同意所 提出
注文書 注文所 送信
請求書 請求所 作成
地図帳 地図長 保存
航路図 香炉図 表示
配線図 敗戦図 確認
工程表 校庭表 更新
入場券 入場権 確認
座席表 座席票 配布
団体名 団体銘 登録
講師名 格子名 記録
会社名 会社銘 印刷
製品名 製品銘 確認
機関名 期間名 記入
工事費 公示費 試算
材料費 材料非 算出
支給額 至急額 決定
予算額 予算学 比較
交付額 甲府額 計算
会員数 開院数 集計
生産数 精算数 確認
発行日 発酵日 記録
開設日 解説日 公表
審査日 診査日 記入
実行日 実効日 確認
期限日 起源日 設定
講習日 口臭日 記録
通行料 通行量 徴収
使用料 使用量 納付
購読料 購読量 確認
手数料 手数量 算出
給水量 給水料 測定
排水量 排水料 計測
通信量 通信料 集計
燃焼率 燃焼律 測定
利用率 利用律 比較
成立率 成立律 算出
更新率 行進率 計算
稼働率 可動率 集計
`.trim().split('\n').map(row => row.split(' '));

function build() {
  const out = [];
  for (const [good, bad, verb] of examples) {
    const first = '先週は' + good + 'を' + verb + 'した。';
    const same = '本日も' + good + 'を' + verb + 'する。';
    const different = '本日は' + good + 'を調べる。';
    const last = word => '明日も' + word + 'を' + verb + 'しよう。';
    for (const [kind, context] of Object.entries({ 一度: first, 述語違い: first + different, 二度: first + same })) {
      out.push({ id: 'X' + out.length, kind, bad: context + last(bad), good: context + last(good) });
    }
  }
  return out;
}

function score(file) {
  const rows = build();
  const raw = lookup(file, rows.length * 2);
  const buckets = {};
  for (const row of rows) {
    // 文体、読点などの指摘を分け、同音異義語のルールだけを数える。
    const check = (suffix, text) => raw.hits(row.id + suffix, text, 'general').filter(h => h.code === 'homophone');
    row.otak = { hits: check('b', row.bad), control: check('g', row.good).length };
    (buckets[row.kind] ??= []).push(row);
  }
  const detail = Object.fromEntries(Object.entries(buckets).map(([name, part]) => {
    const [position, correct, control] = summarize(part, 'otak');
    return [name, { count: part.length, position, correct, control }];
  }));
  return { inputs: digest(JSON.stringify(build())), diagnostics: raw.hash.digest('hex'), detail };
}

if (require.main === module) {
  const [file, mode] = process.argv.slice(2);
  if (!mode) writeFileSync(file, build().map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx' });
  else {
    assert(['baseline', 'current'].includes(mode));
    const metrics = score(file);
    if (process.argv[4] === '--verify') assert.deepEqual(metrics, require('./results.json').context[mode]);
    console.log(JSON.stringify(metrics));
  }
}
module.exports = { build };
