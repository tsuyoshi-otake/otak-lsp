import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { verbContinuative } from '../../grammar/rules/honorificInflection';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 活用の誤りで辞書の区切りが変わる場合にも、形容詞の原形と短い接続部を照合する。
interface Correction {
  original: string;
  replacement: string;
  reason: string;
  ambiguous?: boolean;
}

const ADJECTIVE_STEM = '形容詞は、後ろに続く語に合わせて語尾の「い」を活用させます。';
const NA_ADJECTIVE = '形容動詞の語幹に続く「な」「に」「だ」などの使い分けを確認してください。';
const CONNECTIVE = '前後の語のつながりと活用を確認してください。';
const POLITE = '丁寧な表現の語尾に脱字や余分な文字がないか確認してください。';

function adjective(token: Token, next: Token, text: string): Correction | undefined {
  // 「いい」が「言う」の連用形、「きれい」が「きれ／いかっ」に分かれる場合もある。
  if (token.surface === 'いい' && text.startsWith('かった', next.start)) {
    return { original: 'いいかった', replacement: 'よかった', reason: ADJECTIVE_STEM };
  }
  if (/^(?:きれ|きれい|綺麗)$/u.test(token.surface) && /^(?:きれい|綺麗)かった/u.test(text.slice(token.start, token.start + 6))) {
    const stem = token.surface === '綺麗' ? token.surface : 'きれい';
    return { original: stem + 'かった', replacement: stem + 'だった', reason: NA_ADJECTIVE };
  }
  if (token.baseForm === '強いる' && token.surface === '強い' && text.startsWith('かった', next.start)) {
    return { original: '強いかった', replacement: '強かった', reason: ADJECTIVE_STEM };
  }
  if (token.pos === '形容詞' && token.baseForm.endsWith('い')) {
    const stem = token.baseForm.slice(0, -1);
    const tail = text.slice(token.start + stem.length, token.start + stem.length + 7);
    if (stem.length > 0 && text.startsWith(stem, token.start)) {
      const fix = (before: string, after: string): Correction => ({
        original: stem + before, replacement: stem + after, reason: ADJECTIVE_STEM
      });
      if (/^[いく]かった/u.test(tail)) return token.baseForm === 'いい'
        ? { original: 'いいかった', replacement: 'よかった', reason: ADJECTIVE_STEM } : fix(tail.slice(0, 4), 'かった');
      if (tail.startsWith('いだった')) return token.baseForm === 'いい'
        ? { original: 'いいだった', replacement: 'よかった', reason: ADJECTIVE_STEM } : fix('いだった', 'かった');
      if (tail.startsWith('くないでした')) return fix('くないでした', 'くありませんでした');
      if (tail.startsWith('いでした') && token.baseForm !== 'いい') {
        return fix('いでした', /^いでしたと(?:話|言|述|伝|聞|答|語)/u.test(tail) ? 'かった' : 'かったです');
      }
      // 日本語辞書が「難し／いく／て」と動詞に分割する場合も活用語尾を確認する。
      if (tail.startsWith('いくて') && token.baseForm !== 'いい') return fix('いくて', 'くて');
      if (/^いな(?:ので|のに)/u.test(tail)) return fix('いな', 'い');
      if (tail.startsWith('いても') && next.posDetail1 === '接続助詞' && token.baseForm !== 'いい') return fix('いても', 'くても');
      if (tail.startsWith('くば') && next.posDetail1 === '接続助詞' && !/^(?:願わく|恐らく|望むらく|なく)$/u.test(token.surface)) {
        return { ...fix('くば', 'ければ'), reason: '文語調を意図しない場合は現代語の仮定形も使えます。', ambiguous: true };
      }
      if (/^いく(?=な[いくかっ]|[一-龯、，]|な[るっり]|し[てたま]|す[るれ])/u.test(tail)) return fix('いく', 'く');
      if (token.surface === token.baseForm && next.surface === 'で' && (next.isParticle() || next.baseForm === 'だ') &&
          /^[一-龠ァ-ヶ]/u.test(text.slice(next.end, next.end + 1)) && token.baseForm !== 'いい') {
        return fix('いで', 'くて');
      }
      if (/^いけ?れば/u.test(tail)) return fix(tail.startsWith('いれ') ? 'いれば' : 'いければ', 'ければ');
      if (token.surface === stem + 'く' && next.surface === 'そう' && next.posDetail1 === '接尾') {
        return fix('くそう', (token.baseForm === 'ない' || token.baseForm === 'よい' ? 'さ' : '') + 'そう');
      }
      if (tail.startsWith('かったくて')) return fix('かったくて', 'くて');
      if (/^くい[一-龯]/u.test(tail)) return fix('くい', 'い');
      if (/^い?だ(?:[。！？!?]|$)/u.test(tail)) return fix(tail.startsWith('だ') ? 'だ' : 'いだ', 'い');
      if (stem.endsWith('し') && /^な[一-龯]/u.test(tail) && next.surface === 'な') {
        return fix('な', 'い');
      }
    }
  }
  if (token.isNoun() && text.startsWith('だくて', next.start)) {
    return { original: token.surface + 'だくて', replacement: token.surface + 'で', reason: NA_ADJECTIVE };
  }
  if (token.posDetail1 !== '形容動詞語幹') return undefined;
  const stem = token.surface;
  const fix = (original: string, replacement: string): Correction => ({
    original: stem + original, replacement: stem + replacement, reason: NA_ADJECTIVE
  });
  if (text.startsWith('だれば', next.start)) return fix('だれば', 'なら');
  // 「安全の確保」「便利のため」など、独立した名詞として使う場合を除く。
  if (next.surface === 'の' && /^(?:便利|不便|きれい|綺麗|穏やか|静か|鮮やか|賑やか|丁寧|にぎやか)$/u.test(stem) &&
      /^(?:[一-龠ァ-ヶ]{1,10})(?:み|り|し|もの)?(?:を|に|で|が|は|も|だ|です|の|[。、，])/u.test(text.slice(next.end, next.end + 14)) &&
      !/^(?:程度|度合|良し悪し|意味|有無|極み|象徴|代名詞|基準|追求|反対|一言|一語|名|定義)/u.test(text.slice(next.end, next.end + 4))) {
    return { ...fix('の', 'な'), ambiguous: true };
  }
  if (next.surface === 'い' && /[一-龯]/u.test(text.charAt(next.end))) return fix('い', 'な');
  if (next.surface === 'かっ' && text.startsWith('た', next.end)) return fix('かった', 'だった');
  if (next.surface === 'けれ' && text.startsWith('ば', next.end)) return fix('ければ', 'ならば');
  if (text.startsWith('くありません', next.start)) return fix('くありません', 'ではありません');
  if (next.surface === 'く' && /^[一-龯、，]|^な[るっり]|^し[てま]/u.test(text.slice(next.end, next.end + 2))) return fix('く', 'に');
  return undefined;
}

// 直後の語が自立した名詞のときだけ連体修飾とみなす。「静かだろう」「泳ぐのが」のような接続は保つ。
function attribution(token: Token, next: Token, after?: Token): Correction | undefined {
  if (token.isNoun() && next.surface === 'だ' && next.baseForm === 'だ' && after) {
    if (/^(?:ので|のに)$/u.test(after.surface) && after.posDetail1 === '接続助詞') {
      return { original: token.surface + 'だ', replacement: token.surface + 'な', reason: CONNECTIVE };
    }
    if (token.posDetail1 === '形容動詞語幹' && after.isNoun() &&
        (after.surface === 'ため' || /^[一-龯]/u.test(after.surface) && after.posDetail1 !== '非自立')) {
      return { original: token.surface + 'だ', replacement: token.surface + 'な', reason: NA_ADJECTIVE };
    }
  }
  if (token.isNoun() && /^(?:一般|副詞可能|サ変接続|接尾)$/u.test(token.posDetail1) &&
      next.surface === 'のに' && next.posDetail1 === '接続助詞' && after && /^[一-龯ァ-ヶ]/u.test(after.surface)) {
    return { original: token.surface + 'のに', replacement: token.surface + 'なのに', reason: CONNECTIVE, ambiguous: true };
  }
  if (!after?.isNoun() || !/^[一-龯ァ-ヶ]/u.test(after.surface) || /^(?:非自立|接尾|数)$/u.test(after.posDetail1)) return;
  if (token.surface === token.baseForm &&
      (token.pos === '形容詞' && next.surface === 'な' || token.isVerb() && next.surface === 'の' && /^(?:非自立|連体化)$/u.test(next.posDetail1))) {
    return { original: token.surface + next.surface, replacement: token.surface, reason: '形容詞や動詞の基本形はそのまま名詞を修飾できます。' };
  }
  if (token.isNoun() && token.surface.endsWith('製') && next.surface === 'な') {
    return { original: token.surface + 'な', replacement: token.surface + 'の', reason: '材質や製造元を表す「製」に名詞を続けるときは「の」でつなぎます。' };
  }
  return undefined;
}

function auxiliary(token: Token, next: Token, text: string): Correction | undefined {
  const surface = token.surface;
  if (token.pos === '助詞' && surface === '迄') {
    return { original: surface, replacement: 'まで', reason: '範囲を示す助詞は平仮名で表記します。' };
  }
  if (token.posDetail1 === 'サ変接続' && text.startsWith('さられ', next.start)) {
    return { original: surface + 'さられ', replacement: surface + 'され', reason: CONNECTIVE };
  }
  if (token.isVerb() && token.conjugation.startsWith('一段') && surface === token.baseForm &&
      surface.endsWith('る') && next.surface === 'ない' && next.pos === '助動詞') {
    return { original: surface + 'ない', replacement: surface.slice(0, -1) + 'ない', reason: CONNECTIVE };
  }
  if (token.posDetail1 === 'サ変接続' && /^ししま[すしせ]/u.test(text.slice(next.start, next.start + 4))) {
    return { original: surface + 'しし', replacement: surface + 'し', reason: POLITE };
  }
  if (token.pos === '助動詞' && surface === 'ませ' && /^んが。/u.test(text.slice(next.start, next.start + 3)) &&
      /(?:てみ|一緒に[^、。]{0,10})$/u.test(text.slice(Math.max(0, token.start - 16), token.start))) {
    return { original: 'ませんが', replacement: 'ませんか', reason: POLITE, ambiguous: true };
  }
  if (token.pos === '助動詞' && surface === 'たら' && /^[たに][、一-龯]/u.test(text.slice(next.start, next.start + 2))) {
    return { original: surface + next.surface[0], replacement: surface, reason: CONNECTIVE, ambiguous: true };
  }
  if (token.isVerb() && surface.endsWith('ん') && next.baseForm === 'いる' &&
      token.conjugation.startsWith('五段') && /[ぶむぬ]$/u.test(token.baseForm)) {
    return { original: surface + next.surface, replacement: surface + 'で' + next.surface, reason: CONNECTIVE };
  }
  if (token.posDetail1 === '接続助詞' && /^[てで]$/u.test(surface) && next.surface === 'から' &&
      /^に(?![決定変限至当相]め?|致し|成[るりっ])(?:[一-龯ァ-ヶ])/u.test(text.slice(next.end, next.end + 4))) {
    return { original: surface + 'からに', replacement: surface + 'から', reason: '動作の順番を表す場合は「てから」でつなぎます。', ambiguous: true };
  }
  if (surface === 'た' && token.pos === '助動詞' && next.surface === 'の' &&
      /^(?:後|あと)(?:で|に|から|、)/u.test(text.slice(next.end, next.end + 4))) {
    return { original: 'たの', replacement: 'た', reason: CONNECTIVE };
  }
  if (surface === 'ない' && token.baseForm === 'ない' && next.surface === 'だっ' && text.startsWith('た', next.end)) {
    return { original: 'ないだった', replacement: 'なかった', reason: CONNECTIVE };
  }
  if (surface === 'たい' && token.pos === '助動詞' && next.surface === 'ば') {
    return { original: 'たいば', replacement: 'たければ', reason: CONNECTIVE };
  }
  if ((surface === 'れば' || surface === 'ば') && next.surface === 'ば') {
    // 「ばば」「ばば抜き」のように名詞の一部になっている場合を除く。
    if (next.pos === '助詞') return { original: surface + 'ば', replacement: surface, reason: CONNECTIVE };
  }
  if (token.pos === '名詞' && next.surface === '関する' && next.isVerb()) {
    return { original: surface + next.surface, replacement: surface + 'に関する', reason: CONNECTIVE };
  }
  if (token.isVerb() && surface === token.baseForm) {
    if (next.surface === 'ながら' && next.posDetail1 === '接続助詞' && !/^(?:ある|いる|なる|わかる|分かる|知る)$/u.test(surface)) {
      const stem = verbContinuative(token);
      if (stem) return { original: surface + next.surface, replacement: stem + next.surface, reason: '同時に行う動作を表す「ながら」は連用形に続けます。' };
    }
    // 「来るそうなので」など、伝聞の「そうだ」に続く説明とは区別する。
    if (next.surface === 'そう' && /^な[一-龯]/u.test(text.slice(next.end, next.end + 2))) {
      const stem = verbContinuative(token);
      if (stem) return { original: surface + 'そう', replacement: stem + 'そう', reason: '様子を表す「そうな」は動詞の連用形に続けます。' };
    }
    if (next.surface === 'する' && token.conjugation.startsWith('一段') && !text.startsWith('すると', next.start)) {
      return { original: surface + 'する', replacement: surface, reason: CONNECTIVE };
    }
    if (next.surface === 'と' && text.startsWith('なら', next.end) && !/^なら(?:[なれずぬば]|ん)/u.test(text.slice(next.end, next.end + 3))) {
      return { original: surface + 'となら', replacement: surface + 'なら', reason: CONNECTIVE, ambiguous: true };
    }
  }
  return undefined;
}

// 接続助詞・形式名詞が要求する形を、直前の述語の種類と後続の形から確かめる。
// 表層だけでは名詞を挟む「早く来ることを願う」や、動詞の「積もる」と区別できない。
function connective(token: Token, next: Token, after: Token | undefined, text: string): Correction | undefined {
  const surface = token.surface;
  const follow = (original: string, replacement: string, ambiguous = false): Correction => ({
    original: surface + original, replacement: surface + replacement, reason: CONNECTIVE, ambiguous,
  });
  if (token.pos === '助動詞') {
    // 「政治にもかかわらない人」のように関与を否定する連体節を除く。
    // 前節の終止形か、条件を示す天候・日時の後で、別の節が続く場合を扱う。
    if (surface === 'ない' &&
        /(?:[るたういくぐすむぶぬ]|天候|天気|雨|風|雪|霧|猛暑|暑さ|寒さ|[平休祝]日|曜日|週末|深夜|早朝|夜中)にもかかわら$/u.test(text.slice(Math.max(0, token.start - 9), token.start)) &&
        (next.isNoun() && /^[一-龠]{1,6}(?:は|が|へ|を|に|て)/u.test(text.slice(next.start, next.start + 8)) ||
          next.isAdverb() && after?.isVerb())) {
      return { original: surface, replacement: 'ず', reason: '逆接の場合は「にもかかわらず」で後ろの節につなぎます。', ambiguous: true };
    }
    if (surface === 'ない' && text.startsWith('ければ', next.start)) {
      return { original: 'ないければ', replacement: 'なければ', reason: CONNECTIVE };
    }
    // 「百聞は一見にしかずを実感した」など、引用を受ける「を」と区別する。
    if (surface === 'ず' && token.baseForm === 'ぬ' && next.surface === 'を' && after &&
        (after.isVerb() && /^(?:行く|帰る|出る|去る|歩く|向かう|進む|眠る|寝る|休む|働く|走る|戻る|乗る|続ける)$/u.test(after.baseForm) ||
         after.isNoun() && /^(?:[一-龠ァ-ヶ]{1,8})[にへで](?:着|向か|行|帰|戻|進|出|働|入)/u.test(text.slice(after.start, after.start + 12)))) {
      return follow('を', 'に', true);
    }
    if (surface === 'う' && next.surface === 'の' && after?.surface === 'か' &&
        /(?:だろ|でしょ)$/u.test(text.slice(Math.max(0, token.start - 3), token.start))) return follow('のか', 'か');
    if (token.conjugation === '特殊・タ') {
      if (next.surface === 'の' && after?.surface === 'こと' &&
          /^が(?:あ[るっりれ]|な[いかけく])/u.test(text.slice(after.end, after.end + 3))) return follow('のこと', 'こと');
      if (next.surface === 'ところ' && /^でに[一-龠ァ-ヶ]/u.test(text.slice(next.end, next.end + 3))) return follow('ところでに', 'ところ', true);
    }
  }
  if (token.posDetail1 === '接続助詞') {
    if (surface === 'から' && next.surface === 'の' && after?.baseForm === 'だ') return follow('の', '');
    if (/^[てで]$/u.test(surface) && (next.baseForm === 'おく' && next.surface === 'おい' && after?.surface === 'く' ||
        next.pos === '接頭詞' && next.surface === 'お' && after?.surface === 'いく')) {
      return follow('おいく', 'おく');
    }
  }
  if (token.posDetail1 === '副助詞' && surface.endsWith(next.surface) && next.surface.length === 1 &&
      /^(?:ばかり|ほど|だけ|くらい|ぐらい)$/u.test(surface) &&
      after && /^(?:の|だ|で|です|に|を|が|は|も)$/u.test(after.surface)) return { original: surface + next.surface, replacement: surface, reason: CONNECTIVE };
  if (surface === 'より' && token.posDetail1 === '格助詞' && next.surface === 'に' && after?.surface === 'も' &&
      !text.startsWith('よって', after.end)) return follow('にも', 'も', true);
  if (surface === 'によって' && token.isParticle() && next.surface === 'は' && after?.surface === 'に' &&
      /^[は一-龠ァ-ヶ]/u.test(text.slice(after.end, after.end + 1))) return follow('はに', '', true);
  const terminal = token.conjugationForm === '基本形' && (token.isVerb() || token.pos === '助動詞' || token.pos === '形容詞');
  if (terminal && /^(?:うちを|たびで)(?=[一-龯ァ-ヶ][一-龯ァ-ヶぁ-ん]{0,8}[がを])/u.test(text.slice(next.start, next.start + 15))) {
    const marker = text.slice(next.start, next.start + 3);
    return follow(marker, marker.slice(0, -1) + 'に', true);
  }
  if (token.isVerb() && token.conjugationForm === '連用形' && next.surface === '次第' &&
      /^の[一-龯]{2,6}(?:する|し[まてた]|いたし)/u.test(text.slice(next.end, next.end + 12))) {
    return follow('次第の', '次第', true);
  }
  if (next.surface === 'つもる' && after?.baseForm === 'だ' && (terminal || surface === 'の' && token.isParticle())) {
    return follow('つもる', 'つもり');
  }
  if (!terminal) return;
  if (next.surface === 'よう' && after?.baseForm === 'する' && after.surface === 'し' && text.startsWith('て', after.end)) {
    return follow('よう', 'ように');
  }
  if (next.surface === 'こと' && after?.baseForm === 'する' && after.surface === 'し' && text.startsWith('た', after.end)) {
    return follow('こと', 'ことに', true);
  }
  if (next.surface === 'か' && after?.surface === 'どう' &&
      !/(?:いつ|どこ|どれ|どちら|誰|何)[^。！？、]{0,16}$/u.test(text.slice(Math.max(0, token.start - 20), token.start)) &&
      /^(?:確かめ|確認|調べ|尋ね|聞[いきくかけこ](?!え)|迷[っいう]|判断|検討|[はをが]分か|で[一-龠])/u.test(text.slice(after.end, after.end + 4))) return follow('かどう', 'かどうか', true);
  if (next.surface === 'と' && after?.surface === 'こと' && /^[をがで]/u.test(text.slice(after.end, after.end + 1))) {
    return follow('とこと', 'ということ', true);
  }
  if (next.surface === 'と' && after?.baseForm === 'する' && /^したも[一-龠ァ-ヶ]/u.test(text.slice(after.start, after.start + 4))) {
    return follow('としたも', 'としても');
  }
  if (next.surface === 'を' && token.isVerb() && /^(?:つれ|連れ)て/u.test(text.slice(next.end, next.end + 3))) return follow('を', 'に');
  if ((next.surface === 'ので' || next.surface === 'の') && /^のでため[にの]/u.test(text.slice(next.start, next.start + 5))) return follow('のでため', 'ため');
  return undefined;
}

// 誤入力の影響で分割自体が変わる短い活用語尾。語幹の内容や周囲の固有名詞には依存しない。
const ENDINGS: readonly [RegExp, string, string][] = [
  // 複合助詞に余分な格助詞が続く場合。後ろの名詞と格を確認して連体形と連用形を区別する。
  [/(による|に関する|に向けた|に従った|に伴う|に基づく|に対する|に沿った)を(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, '$1', CONNECTIVE],
  [/(にあたり|にあたって|に当たり|に際して|に先立ち|を前に|によれば|を通じて)を(?=[一-龯ァ-ヶ]{1,10}[をがのだ])/gu, '$1', CONNECTIVE],
  [/(とはいえ|にしろ|にしても|とともに|はもちろん)[がを](?=[一-龯ァ-ヶ][一-龯ァ-ヶぁ-ん]{0,8}[がをもの])/gu, '$1', CONNECTIVE],
  [/とはいえの(?=[一-龯ァ-ヶ]{1,10}[がをもの])/gu, 'とはいえ', CONNECTIVE],
  [/によってで(?=[一-龯ァ-ヶ]{1,10}[がはも])/gu, 'によって', CONNECTIVE],
  [/についてに(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'についての', CONNECTIVE],
  [/に関してが(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'に関する', CONNECTIVE],
  [/としてが(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'としての', CONNECTIVE],
  [/に従ってのを(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'に従った', CONNECTIVE],
  [/に伴ってのを(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'に伴う', CONNECTIVE],
  [/をもってのを(?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'をもって', CONNECTIVE],
  [/に向けるを(?=[一-龯ァ-ヶ]{1,10}を)/gu, 'に向けて', CONNECTIVE],
  [/に(まつわ|わた)り[をの](?=[一-龯ァ-ヶ]{1,10}[をがの])/gu, 'に$1る', CONNECTIVE],
  [/に代わりが(?=[一-龯ァ-ヶ]{1,10}を)/gu, 'に代わる', CONNECTIVE],
  [/をはじめとの(?=[一-龯ァ-ヶ])/gu, 'をはじめとする', CONNECTIVE],
  [/をはじめる(?=多くの|さまざまな|様々な|数多くの)/gu, 'をはじめ', CONNECTIVE],
  [/に限る(?=[一-龯]{2,6}(?:する|し[まてた]|いたし))/gu, 'に限り', CONNECTIVE],
  [/のついでを(?=寄[るりっ]|立ち寄|訪ね|見[るたて]|買[いうっ])/gu, 'のついでに', CONNECTIVE],
  [/(べき|たところ)の(?=だ[。、とが]|です[。、とが]|だ$)/gu, '$1', CONNECTIVE],
  [/なければなるな(?=[いくけか])/gu, 'なければならな', CONNECTIVE],
  [/さえあればに(?=[一-龯]{2,6}す[るれ])/gu, 'さえあれば', CONNECTIVE],
  [/(した|する|だった)がを(?=と(?:言|話|伝え|述べ|報告|説明|聞|答え|語|打ち明け))/gu, '$1', CONNECTIVE],
  [/に従う(?=[一-龯]{2,6}(?:する|し[たてま]))/gu, 'に従って', CONNECTIVE],
  [/([べめえけげせてねれじち])よろう(?=と|[。、！？]|$)/gu, '$1よう', CONNECTIVE],
  [/行きろう(?=と|[。、！？]|$)/gu, '行こう', CONNECTIVE],
  [/にまでに/gu, 'までに', CONNECTIVE],
  [/を関(?=する|し[てた、]|しては|すれば)/gu, 'に関', CONNECTIVE],
  [/(室|会場|施設|窓口|本部|庁舎|年度|時点|過程|段階|区域|地域|場合)をおいて(?=[はも、，一-龯])/gu, '$1において', CONNECTIVE],
  [/(場合|期間|日|地区|地域|区域|費|負担分|対象者|部分)が除き(?=[、，一-龯])/gu, '$1を除き', CONNECTIVE],
  [/(人|名|件|数量|番号|金額|書類|する)丈(?=[をがではもに])/gu, '$1だけ', CONNECTIVE],
  [/なけれは(?![しな])/gu, 'なければ', CONNECTIVE],
  [/([てで])わならな/gu, '$1はならな', CONNECTIVE],
  [/を問わす(?=[、，一-龯])/gu, 'を問わず', CONNECTIVE],
  [/ないかった/gu, 'なかった', ADJECTIVE_STEM],
  [/れるれる/gu, 'れる', CONNECTIVE],
  [/ればた(?=[一-龯])/gu, 'たら', CONNECTIVE],
  [/問り(?=かけ|掛け|合わせ|直す)/gu, '問い', CONNECTIVE],
  [/らられる/gu, 'られる', CONNECTIVE],
  [/らり(?=ま(?:す|せ|し))/gu, 'られ', CONNECTIVE],
  [/ようになりた(?=[。！？!?]|$)/gu, 'ようになった', CONNECTIVE],
  [/してますす(?=[。！？!?]|$)/gu, 'しています', POLITE],
  [/ますます(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/ませんん(?=[。！？!?]|$)/gu, 'ません', POLITE],
  [/(?<!して)ますす(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/ますです(?=[。！？!?]|$)/gu, 'ます', POLITE],
  [/まし(?:また|ますた)(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/いますた(?=[。！？!?]|$)/gu, 'います', POLITE],
  [/(?<!い)ますた(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/([いた])ですた(?=[。！？!?]|$)/gu, '$1です', POLITE],
  [/(?<![いた])ですた(?=[。！？!?]|$)/gu, 'でした', POLITE],
  [/(楽しみ|残念|安心|予定)でず(?=[。！？!?]|$)/gu, '$1です', POLITE],
  [/できまる(?=[。！？!?]|$)/gu, 'できます', POLITE],
  [/ありますせん/gu, 'ありません', POLITE],
  [/いたしす(?=[。！？!?]|$)/gu, 'いたします', POLITE],
  [/くだいさい(?=[。！？!?、]|$)/gu, 'ください', POLITE],
  [/([てでしりせ])くだい(?=[。！？!?、]|$)/gu, '$1ください', POLITE],
  [/(ご[一-龯]{2,4})ち(?=ください)/gu, '$1', POLITE],
  [/初めてても/gu, '初めてでも', CONNECTIVE],
  [/お知らせしまいま(?=[すしせ])/gu, 'お知らせしま', POLITE],
  [/ましう(?=[。！？!?]|$)/gu, 'ましょう', POLITE],
  [/なりまた(?=[。！？!?]|$)/gu, 'なりました', POLITE],
  [/ましたた(?=[。！？!?]|$)/gu, 'ました', POLITE],
  [/もの(?:とすます|とするる|ととする|るとする|する)(?=[。！？!?]|$)/gu, 'ものとする', CONNECTIVE],
  [/ものとす(?=。)/gu, 'ものとする', '古い文体の「ものとす」を用いる意図がなければ、現代の表記を確認してください。'],
  [/に係係る/gu, 'に係る', CONNECTIVE],
  [/に基きづ/gu, 'に基づき', CONNECTIVE],
  [/すすこと/gu, 'すること', CONNECTIVE],
  [/までまに/gu, 'までに', CONNECTIVE],
  [/に関するる/gu, 'に関する', CONNECTIVE],
  [/とききは/gu, 'ときは', CONNECTIVE],
  [/のううち/gu, 'のうち', CONNECTIVE],
  [/なくてては/gu, 'なくては', CONNECTIVE],
  [/のとおとり/gu, 'のとおり', CONNECTIVE],
  [/ことととする/gu, 'こととする', CONNECTIVE],
  [/ことがでるき/gu, 'ことができる', CONNECTIVE],
  [/できるる/gu, 'できる', CONNECTIVE],
  [/としてとする/gu, 'とする', CONNECTIVE],
  [/定めるもとする/gu, '定めるものとする', CONNECTIVE],
  [/(便利|不便|安全|静か|きれい|綺麗|丁寧|穏やか|自由|簡単|慎重|親切|大切|正確|迅速)く(?=[一-龯]|な[るっり]|し[てま])/gu, '$1に', NA_ADJECTIVE],
  [/(高|安|良|深|遅|速|早|低|広|狭|短|長|薄|軽|強|弱)いく(?=な[いくるっり]|[一-龯])/gu, '$1く', ADJECTIVE_STEM],
];

export function checkPredicateEndings(ctx: ProofreadingRuleContext, tokens: readonly Token[], previous: readonly ProofreadingDiagnostic[]): ProofreadingDiagnostic[] {
  const result: ProofreadingDiagnostic[] = [];
  const used = new Set(previous.map(d => d.range.start.line + '/' + d.range.start.character));
  const emit = (offset: number, change: Correction) => {
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(offset, ctx.bracketRanges)) return;
    const start = ctx.offsetToPosition(offset);
    const key = start.line + '/' + start.character;
    if (used.has(key)) return;
    used.add(key);
    result.push({
      code: 'kana-usage', range: { start, end: ctx.offsetToPosition(offset + change.original.length) },
      severity: change.ambiguous ? DiagnosticSeverity.Information : DiagnosticSeverity.Warning,
      suggestions: [change.replacement], message: change.reason,
    });
  };
  for (let i = 0; i + 1 < tokens.length; i++) {
    const token = tokens[i], next = tokens[i + 1];
    if (token.end !== next.start) continue;
    const after = tokens[i + 2]?.start === next.end ? tokens[i + 2] : undefined;
    const change = adjective(token, next, ctx.text) ?? attribution(token, next, after) ?? auxiliary(token, next, ctx.text)
      ?? connective(token, next, after, ctx.text);
    if (change) emit(token.start, change);
  }
  for (const [pattern, to, reason] of ENDINGS) {
    for (const match of ctx.text.matchAll(pattern)) {
      const original = match[0];
      const replacement = to.replace('$1', match[1] ?? '');
      emit(match.index!, { original, replacement, reason, ambiguous: original === 'ものとす' });
    }
  }
  return result;
}
