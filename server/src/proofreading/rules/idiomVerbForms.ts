// 辞書形・未然形・連用形・仮定形・意向形・音便形（接続するタ／テを含む）・受け身。
export const VERB_FORMS = {
  一段: ['る', '', '', 'れば', 'よう', 'た', 'て', 'られ'],
  カ行: ['く', 'か', 'き', 'けば', 'こう', 'いた', 'いて', 'かれ'],
  ガ行: ['ぐ', 'が', 'ぎ', 'げば', 'ごう', 'いだ', 'いで', 'がれ'],
  サ変: ['する', 'し', 'し', 'すれば', 'しよう', 'した', 'して', 'され'],
  サ行: ['す', 'さ', 'し', 'せば', 'そう', 'した', 'して', 'され'],
  タ行: ['つ', 'た', 'ち', 'てば', 'とう', 'った', 'って', 'たれ'],
  バ行: ['ぶ', 'ば', 'び', 'べば', 'ぼう', 'んだ', 'んで', 'ばれ'],
  マ行: ['む', 'ま', 'み', 'めば', 'もう', 'んだ', 'んで', 'まれ'],
  ラ行: ['る', 'ら', 'り', 'れば', 'ろう', 'った', 'って', 'られ'],
  ワ行: ['う', 'わ', 'い', 'えば', 'おう', 'った', 'って', 'われ'],
} as const;

export function isIchidan(phrase: string): boolean {
  return /(?:[いきぎしじちにひびみりえけげせぜてでねへべめれ]|見|出|着|射|得|寝|経|借り|浴び|試み)る$/u.test(phrase)
    && !/(?:切る|知る|走る|握る|限る|かぎる|まじる|よぎる|ねじる|ひねる|しばる|張る|帰る|減る|参る|入る|くぐる|返る|なじる|見切る)$/u.test(phrase);
}

// 同じ接続に対応する語尾を同じ添字に置き、「踏んで→積んで」「磨いた→踏んだ」のように行をまたいで直す。
const ROWS: Readonly<Record<string, keyof typeof VERB_FORMS>> = {
  う: 'ワ行', く: 'カ行', ぐ: 'ガ行', す: 'サ行', つ: 'タ行', ぶ: 'バ行', む: 'マ行', る: 'ラ行',
};

const CONDITIONS = [
  /^(?![ぁぃぅぇぉゃゅょっ])/u, /^(?:な[いかくけ]|ず|ぬ)/u, /^(?:ま[すしせ]|たい|たく|たが|ながら|[、，])/u,
  undefined, undefined, undefined, undefined, /^(?:る|た|て|な[いかくけ]|ず|ぬ|ま[すしせ]|れば)/u,
];

export function predicateForms(verb: string) {
  const row = verb.endsWith('する') ? 'サ変' : isIchidan(verb) ? '一段' : ROWS[verb.slice(-1)];
  if (!row) return [];
  const endings = VERB_FORMS[row];
  const stem = verb.slice(0, -endings[0].length);
  return endings.map((ending, index) => ({
    surface: stem + ending,
    after: CONDITIONS[index],
  }));
}
