import { inferSequence } from './technicalSequence';
import { inferComponents } from './technicalComponents';

// 説明文の中から構成要素を取り出して名称を組み立てる。
// 正しい名称が原稿にも索引にも現れない新規の組合せを扱う。
const direction = /(?:[「『]?)([一-鿿々ァ-ヺーA-Za-z0-9]{2,18})[」』]?(?:から|を)[「『]?([一-鿿々ァ-ヺーA-Za-z0-9]{2,18})[」』]?(?:へ|に)(?:の)?(?:変換|写像|転送|転写|移行|移す|送る|変える)/gu;
const designation = /と(?:呼|称|定義|表記|記す|いう)|(?:とは|の略称|の名称|の定義|の意味|のこと)/u;
const expansion = /(?<![A-Za-z0-9_])(?:[A-Z][a-z]{1,20}[ 　]){2,7}[A-Z][a-z]{1,20}(?![A-Za-z0-9_])/gu;
const initials = /(?:各(?:単)?語|それぞれ|英単語|単語|英語名|[三四五六七八3-8](?:つ|語))(?:の|から)(?:先頭(?:の)?(?:(?:一|1)?文字|英字|を)|頭文字|最初の(?:一|1)?文字)/u;

// 「対象を操作する機器を『対象＋操作＋機器』」という命名を、同じ文の
// 並列した説明から学ぶ。片方が組み立て方の正しい実例であることを求める。
const parallel = /(?:^|[、，]|では[、，]?)([一-鿿々ァ-ヺーA-Za-z0-9]{2,12})を([一-鿿々ァ-ヺー]{2,8})する([一-鿿々ァ-ヺー]{1,10})を「([一-鿿々ァ-ヺーA-Za-z0-9]{3,30})」/gu;

function inferParallel(text: string) {
  const parts = [...text.matchAll(parallel)];
  if (parts.length !== 2 || parts[0][3] !== parts[1][3]) return;
  const [first, last] = parts;
  if (first.index! + first[0].length !== last.index ||
      !/^と(?:呼ぶ|呼びます|定義する|称する|表記する|いう)(?:$|[、，])/u.test(text.slice(last.index! + last[0].length))) return;
  const compose = (item: RegExpMatchArray) => item[1] + item[2] + item[3];
  const [example, target] = first[4] === compose(first) ? [first, last] : [last, first];
  const replacement = compose(target);
  if (example[4] !== compose(example) || target[4] === replacement || example[4] === replacement) return;
  // 対象か操作の一方を隣から取り違えたときだけ補う。別名や略記は尊重する。
  if (target[4] !== example[1] + target[2] + target[3] && target[4] !== target[1] + example[2] + target[3]) return;
  const end = target.index! + target[0].length - 1;
  return { start: end - target[4].length, end, replacement };
}

export function inferComposedName(text: string) {
  if (text.length > 240 || /[。！？\r\n\x60]|[ \t]{2,}/u.test(text.slice(0, -1)) ||
      /(?:逆順|逆の順|逆向き|順不同|降順|末尾から|とは限ら|と呼ばな|と略さな|ではな|誤記|誤り|間違|仮称|不正解|不適切)/u.test(text)) return;
  const sequence = inferSequence(text) ?? inferComponents(text);
  if (sequence) return sequence;
  if (designation.test(text)) {
    if (text.includes('する') && text.includes('を「')) {
      const result = inferParallel(text);
      if (result) return result;
    }
    const routes = [...text.matchAll(direction)];
    if (routes.length === 1) {
      const [, from, to] = routes[0];
      if (from !== to && !from.includes(to) && !to.includes(from)) {
        // 矢印、英語の to、あるいは「から…への」を明記した名称だけが向きを保証できる。
        for (const sep of ['→', '⇒', 'から', ' to ', '-to-']) {
          const reverse = to + sep + from;
          const start = text.indexOf(reverse);
          if (start < 0 || text.lastIndexOf(reverse) !== start) continue;
          const end = start + reverse.length;
          const tail = text.slice(end);
          if (!/^(?:(?:への|の)?(?:変換|移行|転送|写像|転写|経路|処理|コンバーター?)?[」』]?(?:とは|の意味|の定義|と呼|と称|と表記|と記す|と定義|という))/u.test(tail)) continue;
          if (start < routes[0].index! + routes[0][0].length && end > routes[0].index!) continue;
          return { start, end, replacement: from + sep + to };
        }
      }
    }
  }

  // 略語一般には省略や例外があるため、各単語の頭文字を順に取ると明記した説明に限る。
  if (!initials.test(text) && !/[A-Za-z] *の頭文字を(?:左から|順に|一字ずつ|そのまま)/u.test(text) ||
      /(?:省[きく]|省略|除[きく]|除外|抜かす|以外|逆に|小文字|頭文字.{0,8}(?:二|[2-9])文字)/u.test(text)) return;
  const words = [...text.matchAll(expansion)];
  const labels = [...text.matchAll(/(?<![a-zA-Z0-9_])[A-Z]{3,8}(?![a-zA-Z0-9_])/gu)];
  if (words.length !== 1 || labels.length !== 1) return;
  const abbreviation = words[0][0].split(/[ 　]/u).map(part => part[0]).join('');
  const size = /([三四五六七八3-8])(?:つ|語)の頭文字/u.exec(text)?.[1];
  if (size && abbreviation.length !== (Number(size) || '〇一二三四五六七八'.indexOf(size))) return;
  const [label] = labels;
  if (abbreviation === label[0] || abbreviation.length !== label[0].length) return;
  const start = label.index!, end = start + label[0].length;
  if (!/^[」』]?(?:です|だ|と|で|に|は|を|が|[。]|$)/u.test(text.slice(end))) return;
  // 作り方と略号の関係が読めない箇所では製品名など別の英字列を書き換えない。
  if (!/(?:略称|略号|略記|識別子|コード|頭文字(?:を|で).{0,12}(?:並べ|連ね|つな|組み合わ)|(?:取っ|採っ|使[いっ]|拾っ|抜き出し|続け|並べ|連ね|つな)[^、。]{0,8}[A-Z]{3,8}|と略)/u.test(text) &&
      !/(?:先頭|頭文字).{0,22}(?:から|順に|一字ずつ).{0,32}(?:登録|記載|表記|使用|識別|名に)/u.test(text)) return;
  return { start, end, replacement: abbreviation };
}
