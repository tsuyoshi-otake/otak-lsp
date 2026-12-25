/**
 * 漢数字からアラビア数字への変換マップ
 */
const KANJI_TO_ARABIC: Map<string, string> = new Map([
  ['〇', '0'], ['零', '0'],
  ['一', '1'], ['壱', '1'],
  ['二', '2'], ['弐', '2'],
  ['三', '3'], ['参', '3'],
  ['四', '4'],
  ['五', '5'],
  ['六', '6'],
  ['七', '7'],
  ['八', '8'],
  ['九', '9'],
  ['十', '10'],
  ['百', '100'],
  ['千', '1000'],
  ['万', '10000'],
  ['億', '100000000'],
]);

export function isKanjiNumeral(char: string): boolean {
  return KANJI_TO_ARABIC.has(char);
}

/**
 * 桁数字または万・億までの位取り表記を変換。不正・曖昧な表記は変換しない。
 */
export function kanjiToArabic(kanjiNum: string): string | null {
  if (!kanjiNum || [...kanjiNum].some(char => !KANJI_TO_ARABIC.has(char))) return null;
  if (!/[十百千万億]/.test(kanjiNum)) {
    return [...kanjiNum].map(char => KANJI_TO_ARABIC.get(char)).join('');
  }

  const smallUnits: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
  const largeUnits: Record<string, number> = { 万: 10000, 億: 100000000 };
  let total = 0;
  let group = 0;
  let pending: number | null = null;
  let previousSmall = 10000;
  let previousLarge = Infinity;
  for (const char of kanjiNum) {
    const digit = KANJI_TO_ARABIC.get(char)!;
    if (digit.length === 1) {
      if (digit === '0' || pending !== null) return null;
      pending = Number(digit);
    } else if (smallUnits[char]) {
      const unit = smallUnits[char];
      if (unit >= previousSmall) return null;
      group += (pending ?? 1) * unit;
      pending = null;
      previousSmall = unit;
    } else {
      const unit = largeUnits[char];
      if (!unit || unit >= previousLarge) return null;
      group += pending ?? 0;
      if (group === 0) return null;
      total += group * unit;
      group = 0;
      pending = null;
      previousSmall = 10000;
      previousLarge = unit;
    }
  }
  return String(total + group + (pending ?? 0));
}
