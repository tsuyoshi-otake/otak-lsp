// 方式の記号を構成要素ごとに復元する。成立する要素が明示されていないときや、
// 別の名称が並記されているときは方式の切り替え・比較と区別できないので保留する。
interface Part {
  symbol: string;
  feature: RegExp;
  absent?: RegExp;
}

const actions: Part[] = [
  { symbol: 'P', feature: /(?:現在の)?偏差に(?:比例|応じ|一定の係数)|比例(?:項|動作|[、と])/u,
    absent: /比例項を(?:使わ|含めず)/u },
  { symbol: 'I', feature: /積分(?:項|動作|[、と])|偏差(?:の|を)(?:累積|積算)(?!せず|しな)|偏差を時間に沿って累積/u,
    absent: /(?:積分項|偏差を積算)(?:を使わ|せず|しな)|累積(?:を含めず|せず)/u },
  { symbol: 'D', feature: /微分(?:項|動作|の[二三]項)|偏差の変化率に(?:応じ|比例)|偏差が変わる速さに比例/u,
    absent: /(?:変化率の項|微分項)を(?:使わ|除|含めず)/u }
];

function coding(pattern: RegExp, source: string, parts: Part[], ending = '') {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) return;
  const [match] = matches;
  const start = match.index!, end = start + match[0].length;
  const masked = source.slice(0, start) + ' ' + source.slice(end);
  const selected = parts.filter(({ feature, absent }) => feature.test(masked) && !absent?.test(masked));
  if (selected.length < 2 || /三項|三つの係数/u.test(masked) && selected.length !== 3) return;
  const replacement = selected.map(p => p.symbol).join('') + ending;
  if (match[0] !== replacement) return { start, end, replacement };
  return;
}

const primaries: Part[] = [
  { symbol: 'R', feature: /赤(?:色)?[と、緑]/u },
  { symbol: 'G', feature: /緑(?:色)?[と、青]/u },
  { symbol: 'B', feature: /青(?:色)?(?:の|を|で|に|が|[、と])/u }
];
const pigments: Part[] = [
  { symbol: 'C', feature: /シアン/u }, { symbol: 'M', feature: /マゼンタ/u },
  { symbol: 'Y', feature: /イエロー|黄色/u }, { symbol: 'K', feature: /ブラック|黒/u }
];
const channels = /(?<![a-zA-Z0-9_])(?:RGB|CMYK|YCbCr|HSV|HSL)(?![a-zA-Z0-9_])/gu;

export function inferComponents(text: string) {
  if (/変更|切り替|換算|変換|二種類|対して|異な|の代わり|比較|を含まない|ではない|定義しない|いずれか/u.test(text)) return;
  if (text.includes('制御') && /偏差|操作量/u.test(text) && /項|組み合わ|加算|併せ/u.test(text)) {
    return coding(/(?<![a-zA-Z0-9_])(?:P[ID]{1,2}|[二三]位置)制御/gu, text, actions, '制御');
  }
  if (/(?:成分|色相|三原色|明るさ|色情報)/u.test(text) && /(?:色|画像|映像|インキ)/u.test(text)) {
    if (/赤[と、]?緑[と、]?青/u.test(text) && /色相/u.test(text) && /彩度/u.test(text)) {
      const channel = coding(channels, text, [
        { symbol: 'H', feature: /色相/u }, { symbol: 'S', feature: /彩度/u },
        { symbol: 'L', feature: /最大値と最小値の平均|最大と最小の平均/u },
        { symbol: 'V', feature: /最大の値を|最大値を(?:明|輝)/u }
      ]);
      return channel?.replacement.length === 3 ? channel : undefined;
    }
    if (/三成分|三原色|三つの値/u.test(text) && /白|加法混色|発光/u.test(text) && !/シアン|マゼンタ/u.test(text)) {
      if (primaries.every(p => p.feature.test(text))) return coding(channels, text, primaries);
    }
    if (/印刷|インキ|インク/u.test(text) && /四成分|四色|四つの値/u.test(text) &&
        pigments.every(p => p.feature.test(text))) return coding(channels, text, pigments);
  }
  return;
}
