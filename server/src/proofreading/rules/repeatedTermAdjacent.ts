import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface Repetition {
  last: number;
  replacement: string;
}

// 反復そのものが意味を担うときは、語句の構造が一致しても取り除かない。
function intentionalRepetition(unit: string, rest: string): boolean {
  // 数量、時点、場所を一つずつ表す用法。「その日その日」と「その日まで」を分ける。
  if (/^(?:[一壱何各幾].{0,3}|[二三四五六七八九]つ|ひとつ|ひとり)$/u.test(unit) ||
      /^(?:毎\p{Script=Han}{1,3}|[こそあ]の(?:日|時|場|瞬間)|[年月週日時]ごと)$/u.test(unit) ||
      /^(?:(?:[次先前後上下左右奥内外]|後ろ)(?:から|に|へ)|[年月週日手]に|.々に|大小|上下|左右|前後)$/u.test(unit)) return true;
  if (/^(?:時代|地域|地方|季節|場面|時期|世代|場所|土地|段階)$/u.test(unit) &&
      /^(?:の|に(?:応じ|よ[っり])|で|ごと)/u.test(rest)) return true;
  // 「歩いても歩いても」「困ったら困ったらで」の強調。
  if (/(?:[てで]も|ずつ|となく)$/u.test(unit) ||
      (/(?:[ただ]ら|なら|ば)$/u.test(unit) && rest.startsWith('で'))) return true;
  // 対人関係や位置の「友人の友人の」「隣町の隣町の」は、同じ関係をもう一段たどれる。
  return /^(?:友人|友達|親友|知人|知り合い|同僚|同級生|先輩|後輩|先生|弟子|師匠|上司|部下)の$/u.test(unit) ||
    /^(?:親戚|兄弟|姉妹|祖父|祖母|父親|母親|親会社|子会社|隣[町村県国]|前後|後ろ|向こう|内側|外側|最後|最初|本当)の$/u.test(unit);
}

function nounEnd(next: Token | undefined): boolean {
  return !next || next.pos === '助詞' || next.pos === '助動詞' || next.posDetail1 === '接尾' ||
    next.baseForm === 'する' || /^[。．]$/u.test(next.surface);
}

function phraseFits(tokens: readonly Token[], first: number, mid: number, last: number): boolean {
  const head = tokens[first], tail = tokens[mid - 1], next = tokens[last + 1];
  if (next && /^(?:と|って|[！？!?])$/u.test(next.surface)) return false;
  const size = mid - first;
  const length = tail.end - head.start;
  // 依頼の補助動詞は一度目だけ連用形や自立動詞になる場合がある。
  // 「水をください」のような単独の呼び掛けは反復の意図を区別できない。
  if (size === 1 && head.baseForm === 'くださる' && tokens[last].baseForm === head.baseForm &&
      tokens[last].conjugationForm.startsWith('命令')) {
    const prev = tokens[first - 1], prefix = tokens[first - 2];
    return prev?.end === head.start &&
      (prev.posDetail1 === '接続助詞' && /^[てで]$/u.test(prev.surface) ||
       /^[おご御]/u.test(prev.surface) ||
       prefix?.end === prev.start && prefix.pos === '接頭詞' && /^[おご御]$/u.test(prefix.surface));
  }
  if (head.posDetail1 === '代名詞' && size < 3 &&
      !(tail.posDetail1 === '格助詞' && /^(?:[こそあ](?:ちら|れ)|ここ|そこ|あそこ)$/u.test(head.surface))) return false;
  // 「～すれば」「～したら」「～すると」。二度目の後ろにある主節が助詞の解析を変えることがある。
  if (size >= 2 && (tail.conjugationForm === '仮定形' ||
      (tail.baseForm === 'くださる' && tokens[last].conjugationForm.startsWith('命令')) ||
      (tail.surface === 'と' && tokens[mid - 2].pos === '動詞' && tokens[mid - 2].conjugationForm === '基本形') ||
      (/^(?:と|ば|ので|のに|けれど|けれども)$/u.test(tail.surface) &&
        (tail.posDetail1 === '接続助詞' || tokens[last].posDetail1 === '接続助詞')))) return true;
  // 複数の文節をまとめて貼った場合は、先頭・末尾の品詞が同じとは限らない。
  // 節の中の格や活用を根拠にする。単独の形容詞や副詞による強調は含めない。
  if (size >= 3 && length >= 4) {
    let hasPredicate = false;
    let hasCase = false;
    for (let k = first; k < mid; k++) {
      const token = tokens[k];
      if (token.pos === '動詞' || token.pos === '形容詞') hasPredicate = true;
      if (token.pos === '助詞' && /^(?:格助詞|連体化|係助詞)$/u.test(token.posDetail1)) hasCase = true;
    }
    if (hasPredicate && (hasCase || tail.pos === '助動詞' || tail.pos === '動詞' ||
        (tail.posDetail1 === '接続助詞' && tokens[mid - 2].posDetail1 === '非自立'))) return true;
    if (hasCase && (tail.pos === '助詞' || tail.posDetail1 === '非自立')) return true;
    if (tail.pos === '助動詞' && tokens[mid - 2].pos === '助動詞') return true;
    if ((tail.pos === '副詞' || tail.posDetail1 === '副詞可能') && tokens[mid - 2].pos === '助詞') return true;
  }
  if (head.pos === '動詞' || (head.posDetail1 === 'サ変接続' && tokens[first + 1].baseForm === 'する')) {
    if (head.pos === '動詞' && (head.posDetail1 !== '自立' || tokens[mid].posDetail1 !== '自立')) return false;
    if (head.posDetail1 === 'サ変接続' && tail.conjugationForm === '連用形' &&
        (next?.pos === '動詞' || next?.posDetail1 === 'サ変接続')) return true;
    // 呼び掛けや「走って走ってゴールした」のような強調を避ける。
    if (/^[てで]$/u.test(tail.surface)) {
      // 目的語に続く「～てから」は次の動作との順序を示す。
      const object = tokens[first - 1];
      if (next?.surface === 'から' && next.start === tokens[last].end &&
          object?.end === head.start && object.surface === 'を' && object.isParticle() &&
          tail.posDetail1 === '接続助詞' && tokens[last].posDetail1 === '接続助詞') return true;
      return !!next && (next.posDetail1 === '非自立' || next.pos === '副詞' ||
        (next.pos === '動詞' && /^[ぁ-ん]+$/u.test(next.surface)));
    }
    return tail.surface === 'ながら' || (tail.pos === '助動詞' && /^(?:た|だ|ます|ない)$/u.test(tail.surface)) ||
      (tail.pos === '動詞' && tail.conjugationForm === '基本形' && next?.pos === '名詞');
  }
  // 長い副詞や、名詞句の直前に置かれた副詞句。動作を直接強調する「静かに静かに歩く」は保つ。
  if (size === 1 && head.pos === '副詞' && head.posDetail1 === '一般' && length >= 5 && !head.surface.endsWith('も')) {
    return next?.pos === '名詞' || next?.pos === '動詞' || next?.pos === '接頭詞';
  }
  if (head.pos === '連体詞' && (tail.posDetail1 === '副詞可能' || tail.posDetail2 === '副詞可能')) return true;
  if (tail.pos === '助詞') {
    if (size === 2 && next?.pos === '名詞' &&
        (tail.posDetail1 === '副詞化' || tokens[last].posDetail1 === '副詞化')) {
      return length >= 4 && (head.posDetail1 === '形容動詞語幹' ||
        (head.pos === '副詞' && head.posDetail1 === '一般'));
    }
    if (size === 2 && (head.posDetail1 === '形容動詞語幹' ||
        (tail.surface === 'で' && head.posDetail1 === 'サ変接続' && tokens[first - 1]?.surface !== 'の'))) return false;
    if (tail.surface === 'の') return length >= 3 && next?.pos === '名詞';
    if (tail.surface === 'と' || tail.surface === 'や') {
      // 「ボタンやつまみを」の「つまみ」は連用形になることもある。
      return length >= 3 && (next?.pos === '名詞' ||
        (next?.conjugationForm === '連用形' && tokens[last + 2]?.pos === '助詞')) &&
        (tail.posDetail1 === '並立助詞' || tokens[last].posDetail1 === '並立助詞');
    }
    return /^(?:名詞|副詞|接頭詞|連体詞|形容詞)$/u.test(head.pos) &&
      /^(?:を|へ|が|で|に|は|から|まで|より|について|により)$/u.test(tail.surface);
  }
  // 「健康保険／保険料」「消防本部／本部長」では、別々の複合語が接している。
  const prev = tokens[first - 1];
  if (prev?.end === head.start && prev.pos === '名詞' && next?.posDetail1 === '接尾') return false;
  if (tail.posDetail1 === '接尾' && tail.surface === 'ごと' &&
      (next?.pos === '名詞' || next?.pos === '動詞')) return true;
  if (next?.baseForm === 'する' && tail.posDetail1 !== 'サ変接続') return false;
  if (mid === first + 1 && ((head.posDetail1 === 'サ変接続' && next?.surface === 'で') ||
      /^(?:副詞可能|形容動詞語幹)$/u.test(head.posDetail1) ||
      /^\p{Script=Han}[いきぎしちにびみりれ]$/u.test(head.surface))) return false;
  // 「操作操作画面」のような複合語の先頭。直前にも名詞があると複合語同士の境界になり得る。
  const startsCompound = prev?.pos !== '名詞' && next?.pos === '名詞' &&
    /^(?:一般|サ変接続)$/u.test(next.posDetail1) &&
    (head.posDetail1 === 'サ変接続' || /[ァ-ヺ]/u.test(tail.surface));
  return head.pos !== '副詞' && tail.pos === '名詞' && (nounEnd(next) || startsCompound) &&
    tokens[last].pos === '名詞';
}

function isRepeatedUnit(unit: string): boolean {
  // 「ガタガタガタガタ」のように、単位の内側でさらに短い語が反復する。
  return (unit + unit).slice(1, -1).includes(unit);
}

// カタカナや英字で始まり同じ字種で終わる複合語では、境目が一つの未知語に
// 取り込まれることがある。外側の名詞列と格助詞から二回分の終端を求める。
function joinedCompound(text: string, tokens: readonly Token[], i: number): Repetition | undefined {
  const { start, surface } = tokens[i];
  if (!/^[ァ-ヺーA-Za-z]+$/u.test(surface)) return;
  let j = i;
  while (j < i + 48 && tokens[j]?.pos === '名詞' && tokens[j].end - start <= 128 &&
      tokens[j].end === tokens[j + 1]?.start) j++;
  if (j < i + 3 || tokens[j]?.posDetail1 !== '格助詞' || tokens[j].surface === 'と') return;
  const end = tokens[j].start;
  if ((end - start) % 2 !== 0) return;
  const middle = (start + end) / 2;
  const unit = text.slice(start, middle);
  if (!text.startsWith(unit, middle) || !/\p{Script=Han}/u.test(unit) || isRepeatedUnit(unit)) return;
  for (let k = i + 1; k < j; k++) {
    const token = tokens[k];
    if (token.start < middle && middle < token.end && token.baseForm === '*' &&
        /^[ァ-ヺーA-Za-z]+$/u.test(token.surface)) return { last: j - 1, replacement: unit };
  }
  return undefined;
}

function repeatedPhrase(text: string, tokens: readonly Token[], i: number): Repetition | undefined {
  const head = tokens[i];
  if (!/^(?:名詞|動詞|副詞|接頭詞|連体詞|形容詞)$/u.test(head.pos) ||
      /^(?:接尾|非自立|数)$/u.test(head.posDetail1) && head.baseForm !== 'くださる') return;
  const start = head.start;
  // 未登録の外来語や英字名は、二回分が一語になる。短い擬音や識別子単体は扱わない。
  const next = tokens[i + 1];
  if (head.baseForm === '*' && head.surface.length >= 6 && head.surface.length <= 128 &&
      head.surface.length % 2 === 0 && nounEnd(next) && !/^(?:と|って)$/u.test(next?.surface)) {
    const unit = head.surface.slice(0, head.surface.length / 2);
    const inSentence = next?.pos === '助詞' && next.start === head.end;
    if (unit.repeat(2) === head.surface && !isRepeatedUnit(unit) &&
        ((/^[ァ-ヺー]+$/u.test(unit) && (unit.length >= 4 || inSentence)) ||
         (inSentence && /^(?:[A-Z]{3,}|[A-Za-z]{5,})$/u.test(unit)))) {
      return { last: i, replacement: unit };
    }
  }
  // 語頭から最大24形態素・64文字幅だけを探索する。空白化された除外範囲もまたがない。
  for (let mid = i + 1; mid < tokens.length && mid <= i + 24; mid++) {
    const tail = tokens[mid - 1];
    if (tail.end !== tokens[mid].start || tail.end - start > 64 ||
        tail.pos === '記号' || tail.posDetail1 === '数') break;
    if (tail.end - start < 2 || text[start] !== text[tail.end]) continue;
    const unit = text.slice(start, tail.end);
    if (!text.startsWith(unit, tail.end) || !/^[\p{L}ー]+$/u.test(unit) || isRepeatedUnit(unit)) continue;
    const end = tail.end + unit.length;
    // 反復の左右で複合語の分割が変わることがあるため、個数でなく表層の終端でそろえる。
    let last = mid;
    while (tokens[last]?.end < end && tokens[last].end === tokens[last + 1]?.start) last++;
    if (tokens[last]?.end !== end || !phraseFits(tokens, i, mid, last)) continue;
    // ひらがなのみの語は、格を取る名詞か活用・助詞を伴う句に絞る。
    if (!/[\p{Script=Han}ァ-ヺ]/u.test(unit)) {
      if (!/^[ぁ-ゖ]{3,}$/u.test(unit)) continue;
      const noun = head.pos === '名詞' && head.surface === unit && tokens[mid].surface === unit &&
        /^(?:一般|サ変接続)$/u.test(head.posDetail1) && tokens[last + 1]?.posDetail1 === '格助詞';
      if (!noun && tail.pos !== '助詞' && (unit.length < 4 || (head === tail && tail.pos === '名詞'))) continue;
    }
    // 同じ略称でも一回目だけ固有名詞になることがある。人名・地名の連続は扱わない。
    if (head.posDetail1 === '固有名詞' && (head.posDetail2 === '人名' ||
        (mid === i + 1 && head.posDetail2 !== '組織' &&
          !(/[A-Za-zァ-ヺ]/u.test(unit) && /\p{Script=Han}/u.test(unit))))) continue;
    if (intentionalRepetition(unit, text.slice(end, end + 5)) ||
        text.startsWith(unit, end) || (start >= unit.length && text.startsWith(unit, start - unit.length))) return;
    return { last, replacement: unit };
  }
  return joinedCompound(text, tokens, i);
}

// 一字だけ余る場合は、同じ字が語境界に現れるだけでは根拠にならない。
// 単独に分割された断片と、修正後に成立する辞書語・活用の両方を確かめる。
function repeatedCharacter(tokens: readonly Token[], i: number): Repetition | undefined {
  const prev = tokens[i - 1], a = tokens[i], b = tokens[i + 1], next = tokens[i + 2];
  if (!b || a.end !== b.start) return;
  if (next?.start === b.end) {
    // 名詞とその格助詞の間で末尾が一字余る。地名・集団を表す語や、畳語は対象外。
    if (next.isParticle() && /^[をのがにはへでも]$/u.test(next.surface) && b.surface.length === 1 &&
        a.surface.endsWith(b.surface) && a.isNoun() && a.posDetail1 === '一般' &&
        (/[ぁ-ゖ][一-龯]$/u.test(a.surface) && b.posDetail1 === '接尾' ||
          /^[一-龯]{1,4}[ぁ-ゖ]*[みりれきしげ]$/u.test(a.surface) ||
          a.surface.length === 1 && prev?.end === a.start && prev.surface === 'の' &&
          /^[色声跡幅席札形姿足話靴角机本傷柿癖袋]$/u.test(a.surface))) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.surface === 'だ' && b.surface === 'だ' && a.pos === '助動詞' && b.pos === '助動詞' &&
        prev?.end === a.start && prev.conjugationForm === '連用タ接続' && prev.surface.endsWith('ん') &&
        /^[。．]$/u.test(next.surface)) return { last: i + 1, replacement: a.surface };
    // 連用形を使った名詞と「する」の間、または「お〜します」の連用形の末尾。
    if (a.surface.length >= 2 && a.surface.endsWith(b.surface) && /^[いきぎしちにびみりえけげせぜねべめれ]$/u.test(b.surface) &&
        next.baseForm === 'する' && (a.posDetail1 === 'サ変接続' ||
          a.isVerb() && a.conjugationForm === '連用形' && prev?.surface === 'お' && prev.end === a.start)) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.isVerb() && a.conjugationForm === '未然形' && a.surface.endsWith(b.surface) &&
        /^[かがさたなばまらわ]$/u.test(b.surface) && next.surface === 'ず' && next.pos === '助動詞') {
      return { last: i + 1, replacement: a.surface };
    }
    if (b.surface === 'っ' && /^[たて]$/u.test(next.surface) &&
        (a.isAdjective() && a.surface.endsWith('かっ') ||
         a.isVerb() && a.conjugationForm === '連用タ接続' && a.surface.endsWith('い'))) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.surface === 'た' && a.pos === '助動詞' && b.surface === 'た' &&
        (/^(?:より|ので|のに|あと|後|なら)$/u.test(next.surface) ||
         b.pos === '助動詞' && /^[。．]$/u.test(next.surface) && prev?.end === a.start &&
          prev.isVerb() && /^(?:連用形|連用タ接続)$/u.test(prev.conjugationForm))) {
      return { last: i + 1, replacement: 'た' };
    }
    if (a.surface === 'だ' && b.surface === 'だっ' && next.surface === 'た' && prev?.isNoun() && prev.end === a.start) {
      return { last: i + 1, replacement: b.surface };
    }
    if (a.isNoun() && b.surface.length === 1 && a.surface.endsWith(b.surface) && /^[ァ-ヶー]{3,}$/u.test(next.surface) &&
        a.posDetail1 === 'サ変接続' && !/^[一二三四五六七八九十大小]$/u.test(b.surface)) {
      return { last: i + 1, replacement: a.surface };
    }
    // 送り仮名が単独の助動詞・接尾辞として解析された場合に、続く助詞で名詞の境界を確認する。
    if (b.surface.length === 1 && a.surface.endsWith(b.surface) && next.isParticle() &&
        (a.isNoun() && /^(?:一般|形容動詞語幹)$/u.test(a.posDetail1) && a.surface.length > 1 &&
          /^[ぁ-ゖ]$/u.test(b.surface) && (b.pos === '助動詞' || b.posDetail1 === '接尾') ||
         a.pos === '助動詞' && a.surface === 'なり' && next.surface === 'に' ||
         a.posDetail1 === '接尾' && b.posDetail1 === '接尾' && prev?.end === a.start &&
           /[ぁ-ゖ]$/u.test(prev.surface) && /^[器機品剤具紙券料]$/u.test(b.surface))) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.posDetail1 === 'サ変接続' && b.surface === 'すする' && /^[。．、，]$/u.test(next.surface)) {
      return { last: i + 1, replacement: a.surface + 'する' };
    }
    if (a.isVerb() && a.conjugationForm === '基本形' && a.surface.length > 1 &&
        a.surface.endsWith(b.surface) && /^[うくぐすつぬぶむる]$/u.test(b.surface) && /^[。．]$/u.test(next.surface)) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.surface === 'で' && a.posDetail1 === '接続助詞' && b.surface === 'で' && b.pos === '助動詞' &&
        prev?.end === a.start && prev.conjugationForm === '連用タ接続' &&
        (next.isVerb() || next.posDetail1 === 'サ変接続')) {
      return { last: i + 1, replacement: a.surface };
    }
    if (a.surface === 'て' && b.surface === 'てき' && next.surface === 'た' &&
        prev?.end === a.start && prev.conjugationForm === '連用タ接続') {
      return { last: i + 1, replacement: b.surface };
    }
    // サ変名詞の直後に「し」が続けて二回あり、同じ語幹の後に接続助詞や丁寧語尾がある。
    if (prev?.end === a.start && prev.posDetail1 === 'サ変接続' && a.surface === 'し' && b.surface === 'し' &&
        a.baseForm === 'する' && b.baseForm === 'する' && /^(?:て|た|ます|まし|ませ|たい)$/u.test(next.surface)) {
      return { last: i + 1, replacement: a.surface };
    }
    // 「三週間週間延ばす」など。後ろが「時間割」「時間帯」のような複合語なら残す。
    if (prev?.end === a.start && prev.posDetail1 === '数' && a.posDetail1 === '接尾' &&
        a.surface === b.surface && /^(?:時間|分間|年間|週間|日間|か月|ヶ月|箇月)$/u.test(a.surface) &&
        (next.isVerb() || next.isAdjective() || next.isParticle())) {
      return { last: i + 1, replacement: a.surface };
    }
    // 終止形の語尾一字と、次の形式名詞の間に同じ仮名が余った場合。
    if (a.isVerb() && a.conjugationForm === '基本形' && a.surface.length >= 2 &&
        b.surface === a.surface.slice(-1) && /^[うくぐすつぬぶむる]$/u.test(b.surface) &&
        /^(?:ため|こと|もの|よう|前|時|とき|際|場合|方法|予定|必要)$/u.test(next.surface)) {
      return { last: i + 1, replacement: a.surface };
    }
    if (b.surface === 'つつ' && next.isVerb() && a.isNoun() &&
        /^(?:ひと|ふた|みっ|よっ|いつ|むっ|なな|やっ|ここの)$/u.test(a.surface)) {
      return { last: i + 1, replacement: a.surface + 'つ' };
    }
  }
  const boundary = a.surface.endsWith(b.surface[0]);
  if (!boundary && !/^(?:つつ|りり)$/u.test(b.surface)) return;
  const merged = a.surface + b.surface.slice(1);
  // 人数や個数を示す和語の数え方は「ずつ」の直前に限り、助数詞まで含めて復元する。
  if (next?.start === b.end && next.surface === 'ずつ') {
    if (/^(?:(?:ひと|ふた)り|(?:ひと|ふた|みっ|よっ|いつ|むっ|なな|やっ|ここの)つ)$/u.test(merged) ||
        (prev?.end === a.start && prev.posDetail1 === '数' && a.posDetail1 === '接尾' &&
          a.surface.length === 1 && a.surface === b.surface)) {
      return { last: i + 1, replacement: merged };
    }
  }
  if (!boundary) return;
  // 「慌ててる」のような口語の「ている」の縮約は連用形に続く。
  if ((a.pos === '形容詞' || a.pos === '動詞') && a.baseForm === merged &&
      /^(?:ガル接続|体言接続特殊)/u.test(a.conjugationForm)) {
    return { last: i + 1, replacement: merged };
  }
  if (a.pos === 'フィラー' && a.surface.length === 1 && prev?.end === a.start &&
      prev.posDetail1 === 'サ変接続' && /^\p{Script=Han}$/u.test(prev.surface) &&
      b.conjugationForm === 'ガル接続' && /^[ぁ-ゖ]る$/u.test(b.surface) &&
      next?.pos === '助動詞' && next.start === b.end) {
    return { last: i + 1, replacement: b.surface };
  }
  if (a.pos === '助動詞' && b.pos === '助動詞' && b.surface.length === 1 &&
      a.conjugationForm === '体言接続' && next?.pos === '助詞') {
    return { last: i + 1, replacement: a.surface };
  }
  // 「なだらか」「明らか」などの「ら」が複数を表す接尾辞に分かれた形。
  if (b.posDetail1 === '接尾' && b.surface === 'ら' &&
      (a.posDetail1 === '一般' || a.posDetail1 === '接尾' || a.pos === '助動詞') &&
      next?.start === b.end && /^(?:か|かく|かな|かに)$/u.test(next.surface)) {
    return { last: i + 1, replacement: a.surface };
  }
  if (a.posDetail1 === 'サ変接続' && a.surface.length >= 2 && next?.start === b.end) {
    // 「参加／加／者」のほか、余分な一字が「奏者」のような別の名詞に取り込まれる。
    // 「作業業者」など、事業主体を指す複合名詞とは区別する。
    if (/^\p{Script=Han}$/u.test(b.surface) &&
        (next.baseForm === 'する' || (next.posDetail1 === '接尾' && next.surface === '者'))) {
      return { last: i + 1, replacement: a.surface };
    }
    if (/^\p{Script=Han}者$/u.test(b.surface) && b.surface !== '業者' &&
        b.posDetail1 === '一般' && next.pos === '助詞') {
      return { last: i + 1, replacement: merged };
    }
  }
  if (a.posDetail1 === '一般' && a.surface.length >= 2 && b.posDetail1 === '副詞可能' &&
      /^[前後]$/u.test(b.surface) && next?.pos === '助詞') {
    return { last: i + 1, replacement: a.surface };
  }
  if (!/^\p{Script=Han}$/u.test(a.surface) || b.surface.length < 2 || b.baseForm === '*' ||
      b.surface.startsWith(a.surface.repeat(2)) || !/^[\p{Script=Han}ぁ-ゖ]+$/u.test(b.surface)) return;
  if (prev?.end === a.start && prev.pos === '名詞' && prev.posDetail1 !== '副詞可能' &&
      !/[ぁ-ゖ]$/u.test(prev.surface)) return;
  const adjective = b.posDetail1 === '形容動詞語幹' && /^(?:な|に|だ|だっ|です)$/u.test(next?.surface);
  const prefix = a.pos === '接頭詞' && adjective && /^\p{Script=Han}{2}$/u.test(b.surface);
  if (!prefix && (!/^(?:一般|接尾|自立)$/u.test(a.posDetail1) ||
      /^[一二三四五六七八九十大中小新旧前後各毎全別同本当現再]$/u.test(a.surface))) return;
  if (adjective || (b.pos === '動詞' && b.posDetail1 === '自立') ||
      (b.pos === '名詞' && /^(?:一般|サ変接続)$/u.test(b.posDetail1) &&
        (nounEnd(next) || next?.posDetail1 === '副詞可能' || next?.pos === '形容詞'))) {
    return { last: i + 1, replacement: b.surface };
  }
  return undefined;
}

// 二拍以上の畳語で前半か後半の一字だけを二度打ちした場合を比較する。
// 後ろに「と」や動作が続く形に限り、擬音の繰り返し自体は消さない。
function repeatedMora(text: string, token: Token) {
  if (token.isParticle() || token.posDetail1 === '固有名詞' || !/^[ぁ-ゖ]/u.test(token.surface)) return;
  const start = token.start;
  for (const size of [3, 2]) {
    const end = start + size * 2 + 1;
    const input = text.slice(start, end);
    if (input.length !== size * 2 + 1 || !/^[ぁ-ゖ]+$/u.test(input) ||
        !/^(?:と|し[たてま]|する|\p{Script=Han})/u.test(text.slice(end, end + 3))) continue;
    for (let i = 1; i < input.length; i++) {
      if (input[i] !== input[i - 1]) continue;
      const restored = input.slice(0, i) + input.slice(i + 1);
      if (restored.slice(0, size) !== restored.slice(size) || /^(.)\1+$/u.test(restored)) continue;
      if (i === 1 && token.surface.length === 1 || text.startsWith(restored.slice(0, size), end)) continue;
      return { end, replacement: restored };
    }
  }
  return;
}

export function checkAdjacentRepetitions(
  ctx: ProofreadingRuleContext, tokens: readonly Token[], diagnosed: Set<number>
): ProofreadingDiagnostic[] {
  const issues: ProofreadingDiagnostic[] = [];
  // 台詞や作品名の反復は著者の意図と区別できない。
  const excluded = ctx.checkInBrackets
    ? ctx.bracketRanges.filter(r => r.type === 'corner' || r.type === 'double-corner')
    : ctx.bracketRanges;
  for (let i = 0; i < tokens.length; i++) {
    const start = tokens[i].start;
    if (diagnosed.has(start)) continue;
    const match = repeatedPhrase(ctx.text, tokens, i) ?? repeatedCharacter(tokens, i);
    const issue = match ? { end: tokens[match.last].end, replacement: match.replacement } : repeatedMora(ctx.text, tokens[i]);
    if (!issue || ctx.bracketDetector.isInsideBracket(start, excluded)) continue;
    const { end, replacement } = issue;
    diagnosed.add(start);
    issues.push({
      code: 'kana-usage', severity: DiagnosticSeverity.Information,
      message: '文字や語句を重ねて入力していないか確認してください。',
      range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end) },
      suggestions: [replacement]
    });
    if (match) i = match.last;
    else while (tokens[i + 1]?.start < end) i++;
  }
  return issues;
}
