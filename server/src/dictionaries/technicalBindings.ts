// 局所的な定義と参照の対応を検査する。項目名を辞書に登録する代わりに、先に宣言
// された入出力や一件分の表現単位を、同じ説明で再度使われた表記と照合する。
const pair = /(?:辞書|対応表|連想配列|マップ|索引|対応関係|変換表|ハッシュテーブル)(?:に|は|では|で|の)?[「『（(]([^→⇒「」『』、。\s]{1,18})(?:→|⇒|=>)([^「」『』）)、。\s]{1,18})[」』）)][^「」『』。！？\s]{0,18}?([^、，はがにを「」『』。！？\s]{1,18})を(キー|値)(?:にして|として|に指定して)([^を、，。！？\s]{1,18})を(?:引く|求め|得る|取得|取り出|検索)/gu;
const tableUnit = /([^、，にをはが。！？\s]{1,14})(?:ごとに|につき|当たり|あたり)[1１一](行|列)(?:を使|を割り当て|を設け|に記録|に保存|で管理|で表)[^。！？「」\s]{0,24}?(?:同じ|新しい|別の)?([^、，にをはが。！？\s]{1,14})を(?:追加|挿入|登録|記録)(?:したら|すると|するたびに|するごとに|した際に)(行|列)(?=が[1１一](?:つ|本|行|列|個)?増え)/gu;
const uniqueness = /(?:主キー|プライマリー?キー|一意キー|一意制約を設定した列)(?:の値|の組み合わせ|の組合せ|自体)?[はにでが](?:[、，はも])?(?:(?:一つの|同じ|同一の)(?:表|テーブル|関係)(?:の中|内)?(?:で|では|において))?(?:値の)?重複(?:が|は)(認められる|許される|可能である|許容される)/gu;
const observation = /^(?:と(?:仮定|いう|誤|思|勘違い)|わけでは|場合|ことはない|わけがない|とは|はず|のか|かどうか|とすれ|とは限ら)/u;
const uniqueOpposites: Readonly<Record<string, string>> = {
  認められる: '認められない', 許される: '許されない', 可能である: '不可能である', 許容される: '許容されない'
};

function finding(match: RegExpMatchArray, offset: number, wrong: string, replacement: string) {
  const start = match.index! + offset;
  return { start, end: start + wrong.length, replacement, scopeStart: match.index!, scopeEnd: match.index! + match[0].length };
}

export function* bindingContrasts(text: string) {
  for (const m of text.matchAll(pair)) {
    const [, source, target, subject, role, object] = m;
    if (source === target || subject !== source || object !== target || role !== '値' || /逆引|逆方向/u.test(m[0])) continue;
    const offset = m[0].lastIndexOf(subject + 'を' + role) + subject.length + 1;
    yield finding(m, offset, role, 'キー');
  }
  for (const m of text.matchAll(tableUnit)) {
    const [, entity, axis, repeated, predicted] = m;
    if (axis === predicted || entity.length < 2 || !repeated.endsWith(entity)) continue;
    yield finding(m, m[0].length - predicted.length, predicted, axis);
  }
  for (const m of text.matchAll(uniqueness)) {
    if (observation.test(text.slice(m.index! + m[0].length, m.index! + m[0].length + 16))) continue;
    if (/(?:複合|別の|除く|以外の|ではない|でない)$/u.test(text.slice(Math.max(0, m.index! - 8), m.index))) continue;
    yield finding(m, m[0].length - m[1].length, m[1], uniqueOpposites[m[1]]);
  }
}
