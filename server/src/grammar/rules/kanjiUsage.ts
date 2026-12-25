import { RuleContext } from '../../../../shared/src/advancedTypes';
import { Token } from '../../../../shared/src/types';

/** 形式名詞の「時」を、時点そのものを表す名詞や「時（ジ）」から区別する。 */
export function isFormalTimeToken(token: Token | undefined): boolean {
  return token?.surface === '時' && token.pos === '名詞' && token.posDetail1 === '非自立' && token.reading === 'トキ';
}

/** 辞書が動詞の「従って」を接続詞と解析しても、直前の格助詞が取る述語なら漢字を保つ。 */
export function isShitagatteConjunction(token: Token | undefined, previous: Token | undefined): boolean {
  return token?.surface === '従って' && token.pos === '接続詞' &&
    !(previous?.end === token.start && previous.pos === '助詞' && previous.posDetail1 === '格助詞');
}

/**
 * 公用文の接続詞、複合名詞の一部、具体的な時点や物を表す用法を保護する。
 * 形態素がある場合は該当位置のトークンを渡す。複合名詞の途中など、位置に対応するトークンがない場合は null を渡す。
 */
export function preserveKanji(
  { config, documentText }: RuleContext,
  word: string,
  start: number,
  token?: Token | null
): boolean {
  // 文化審議会「公用文作成の考え方」Ⅰ-1（3）。告示では「既に」を漢字で表記する。
  // https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/93651301_01.pdf#page=24
  if (config.proofreadingOkuriganaMode === 'public-text-honkoku' && word === '既に') return true;
  // 直後の状態を表す「出来たて」では、接尾辞の前半までを助動詞扱いしない。
  if (word === '出来た' && /^て(?:の|を|は|で|だ|が|に|から|[、。！]|$)/u.test(documentText.slice(start + word.length, start + word.length + 3))) return true;
  if (config.enableOyobiNarabini && (word === '及び' || word === '並びに')) return true;
  if (config.enableMatawaWakushikuwa &&
      (word === '若しくは' || word === '又は' || (word === '又' && documentText.startsWith('又は', start)))) return true;
  // 賛否・可否を表す名詞と、依頼などを強調する副詞を区別する。
  if (word === '是非') {
    return documentText[start - 1] === 'の' ||
      /^(?:を|が|は|も|の|について|に関|次第|如何|[」』】])/u.test(documentText.slice(start + 2, start + 8));
  }
  // 「あの時の写真」のように、指示語が挙げた時点で名詞を修飾する用法は漢字を残す。
  if (word === '時') {
    const around = documentText.slice(Math.max(0, start - 2), start + 4);
    return /[あこそど]の時の|の時(?:から|まで|以[前後降]|をもって)/u.test(around);
  }
  if (word === '様') {
    return token !== undefined && (token?.surface !== '様' || token.posDetail1 !== '非自立' || token.reading !== 'ヨウ');
  }
  if (word !== '物') return false;
  // 法令の列挙・定義や保管等の対象となる具体物。「物とする」等の形式名詞とは区別する。
  const before = documentText.slice(Math.max(0, start - 10), start);
  const after = documentText.slice(start + 1, start + 13);
  if (/^(?:を(?:交付|引き?渡|保管|貯蔵|集積|収去|押収|廃棄|設置|譲渡|製造|含む)|のいずれか)/u.test(after) ||
      (/(?:掲げる|定める|該当する|その他の)$/u.test(before) && /^(?:をいう|に限る|[。、）])/u.test(after))) return true;
  // 「揚げ物」「食べ物」や、別トークンの接尾語になった「物」は形式名詞として開かない。
  if (token !== undefined && (token?.surface !== '物' || token.pos !== '名詞' || token.posDetail1 !== '非自立')) return true;
  // 「物を棚に置く」など、目的地を挟んで物理的な操作を表す用法も対象にする。
  return /^物を(?:[\p{Script=Han}ぁ-ゖァ-ヺー]{1,12}[にへ])?(?:持参|持ち|持つ|持っ|運|置|買|送|受け取|渡|保管|提出|入れ|並べ|載せ|食べ|召し上が|飲|口に|味わ|調理|動か|移動|移[さしすせそ]|落と|押[さしすせそ]|引[いかきくけこ]|拾|洗|壊|捨て|つか[まみむめもん])/u
    .test(documentText.slice(start, start + 18));
}
