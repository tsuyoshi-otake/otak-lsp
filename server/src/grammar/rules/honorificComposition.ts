import { HonorificError } from '../../../../shared/src/advancedTypes';
import { Token } from '../../../../shared/src/types';
import { subjectSide } from './honorificDirectionPatterns';
import { verbContinuative } from './honorificInflection';

interface Stem {
  start: number;
  surface: string;
}

interface Transfer {
  start: number;
  end: number;
  replacement: string;
  uncertain?: boolean;
}

const POLITE_SUFFIX = /^(?:ませんでした|ました|まして|ましょう|ません|ます)/u;
const SAHEN_WORD = /^[\p{Script=Han}]{2,}$/u;

function politeSuffix(text: string, position: number): string | undefined {
  return POLITE_SUFFIX.exec(text.slice(position, position + 'ませんでした'.length))?.[0];
}

function honorificStem(tokens: Token[], auxiliaryIndex: number): Stem | undefined {
  const successor = tokens[auxiliaryIndex];
  const stem = tokens[auxiliaryIndex - 1];
  const prefix = tokens[auxiliaryIndex - 2];
  if (!stem || stem.end !== successor.start) return undefined;
  if (prefix?.pos === '接頭詞' && /^[おご御]$/u.test(prefix.surface) && prefix.end === stem.start &&
      (stem.pos === '名詞' || (stem.pos === '動詞' && stem.conjugationForm === '連用形'))) {
    return { start: prefix.start, surface: prefix.surface + stem.surface };
  }
  if (stem.pos === '名詞' && /^[おご御].+[きぎしちにびみりいえけげせてねべめれ]$/u.test(stem.surface)) {
    return { start: stem.start, surface: stem.surface };
  }
  return undefined;
}

function selfDeliveryStem(tokens: Token[], index: number): Stem | undefined {
  const connective = tokens[index - 1];
  const verb = tokens[index - 2];
  if (connective?.posDetail1 !== '接続助詞' || !/^[てで]$/u.test(connective.surface) ||
      connective.end !== tokens[index].start || verb?.end !== connective.start || verb.pos !== '動詞') return undefined;

  if (verb.baseForm === 'する') {
    const prefixed = honorificStem(tokens, index - 2);
    if (prefixed) return prefixed;
    const nominal = tokens[index - 3];
    return nominal?.end === verb.start && nominal.posDetail1 === 'サ変接続' && SAHEN_WORD.test(nominal.surface)
      ? { start: nominal.start, surface: 'ご' + nominal.surface } : undefined;
  }
  // 「少々待ってくださいます」のような状態の述語を自分側の申し出と誤認しない。
  if (/^(?:待つ|いる|ある|なる|くる|行く|来る)$/u.test(verb.baseForm)) return undefined;
  const stem = verbContinuative(verb);
  return stem ? { start: verb.start, surface: 'お' + stem } : undefined;
}

function correctionAt(tokens: Token[], index: number, text: string, before: string): Transfer | undefined {
  const verb = tokens[index];
  const next = tokens[index + 1];
  const previous = tokens[index - 1];
  const side = subjectSide(before);
  const suffix = politeSuffix(text, verb.end);
  const prefixed = honorificStem(tokens, index);

  // 「お＋連用形」に直接「になる」「ください」を接続する。
  // 「お読みになり」「お持ちください」など、動詞ごとの連用形を原形から作る。
  if (previous?.pos === '接頭詞' && /^[お御]$/u.test(previous.surface) && previous.end === verb.start &&
      verb.isVerb() && /^\p{Script=Han}/u.test(verb.surface)) {
    const stem = verbContinuative(verb);
    const tail = text.slice(verb.end, verb.end + 10);
    if (stem && verb.surface === verb.baseForm && /^(?:にな(?:[るりれっらろ])|ください|下さい|いただ[くきけい])/u.test(tail)) {
      return { start: verb.start, end: verb.end, replacement: stem };
    }
    if (stem && verb.conjugationForm === '連用タ接続' && /^[てで]おりま[すしせ]/u.test(tail)) {
      return { start: verb.start, end: verb.end + 1, replacement: stem + 'して' };
    }
  }
  if (verb.baseForm === 'する' && prefixed && previous.posDetail1 === 'サ変接続' && verb.surface === 'する' &&
      /^(?:にな[るりれっらろ]|ください|下さい|いただ[くきけい]|の[一-龠])/u.test(text.slice(verb.end, verb.end + 6))) {
    return { start: prefixed.start, end: verb.end, replacement: prefixed.surface };
  }
  if (verb.baseForm === 'する' && verb.surface === 'し' && suffix && !prefixed && previous?.end === verb.start &&
      previous.isVerb() && previous.conjugationForm === '連用形' && /^(?:承る|伺う|賜る|参る|存じる)$/u.test(previous.baseForm)) {
    return { start: previous.start, end: verb.end, replacement: previous.surface };
  }

  if (verb.surface === 'さん' && previous?.posDetail1 === '固有名詞' && previous.end === verb.start &&
      next?.surface === '様' && next.start === verb.end) return { start: verb.start, end: next.end, replacement: '様' };

  if (verb.baseForm === '申し上げる' && prefixed && /^て(?:ください|下さい)/u.test(text.slice(verb.end, verb.end + 6))) {
    const request = text.slice(verb.end + 1, verb.end + 'てください'.length);
    return { start: verb.start, end: verb.end + 'てください'.length, replacement: request, uncertain: true };
  }

  if (side === 'respected' && suffix && verb.baseForm === 'いたす') {
    if (prefixed && /(?:私(?:ども|たち)?|僕|こちら)のために/u.test(before)) {
      return { start: verb.start, end: verb.end + suffix.length, replacement: 'ください' + suffix, uncertain: true };
    }
    if (!prefixed && text.startsWith('か', verb.end + suffix.length) &&
        previous?.posDetail1 === 'サ変接続' && previous.end === verb.start && SAHEN_WORD.test(previous.surface) &&
        !/^(?:失礼|恐縮|安心|お願い)$/u.test(previous.surface)) {
      return { start: previous.start, end: verb.end + suffix.length, replacement: 'ご' + previous.surface + 'になり' + suffix, uncertain: true };
    }
  }

  if (prefixed && verb.baseForm === 'いただく' && next?.baseForm === 'れる' && next.posDetail1 === '接尾' &&
      next.start === verb.end && next.surface === 'れ') {
    const ending = politeSuffix(text, next.end);
    if (ending && side !== 'respected') return { start: verb.start, end: next.end + ending.length, replacement: 'いただけ' + ending, uncertain: true };
  }

  if (side === 'speaker' && verb.baseForm === 'くださる' && suffix && !text.startsWith('よう', verb.end + suffix.length)) {
    const stem = prefixed ?? selfDeliveryStem(tokens, index);
    if (stem) {
      const continuation = stem.surface.startsWith('ご') ? 'いたし' : 'し';
      return { start: stem.start, end: verb.end + suffix.length, replacement: stem.surface + continuation + suffix, uncertain: true };
    }
  }

  if (side === 'speaker' && prefixed && verb.baseForm === 'なさる') {
    if (suffix) {
      return { start: verb.start, end: verb.end + suffix.length,
        replacement: (prefixed.surface.startsWith('ご') ? 'いたし' : 'し') + suffix };
    }
    const benefactive = /^(?:て差し上げ|てさしあげ)(ませんでした|ました|ません|ます)/u.exec(text.slice(verb.end, verb.end + 13));
    if (benefactive && verb.surface === 'なさっ') {
      return { start: verb.start, end: verb.end + benefactive[0].length, replacement: 'いたし' + benefactive[1], uncertain: true };
    }
  }
  if (side === 'speaker' && !prefixed && suffix && verb.baseForm === 'なさる' &&
      /(?:私(?:ども|たち)?|わたくし|わたし|僕|弊社|当社)[がはも](?:[^、。がは]{0,14})$/u.test(before) &&
      (previous?.posDetail1 === 'サ変接続' || /^[がはも]$/u.test(previous?.surface ?? '')) &&
      !/^[か？?]/u.test(text.slice(verb.end + suffix.length))) {
    return { start: verb.start, end: verb.end, replacement: 'いたし', uncertain: true };
  }

  if (side === 'speaker' && suffix && verb.baseForm === 'なる' && previous?.surface === 'に' && previous.end === verb.start) {
    if (/^[か？?]/u.test(text.slice(verb.end + suffix.length))) return undefined;
    const stem = honorificStem(tokens, index - 1);
    if (stem && /(?:に|へ|から|より|を)/u.test(before)) {
      const receiving = stem.surface === 'お受け取り' && /(?:から|より)$/u.test(before.slice(0, -stem.surface.length - 1));
      return { start: receiving ? stem.start : previous.start, end: verb.end + suffix.length,
        replacement: (receiving ? 'いただき' : 'し') + suffix, uncertain: !receiving };
    }
  }

  if (next?.surface === 'れ' && next.posDetail1 === '接尾' && next.start === verb.end) {
    const ending = politeSuffix(text, next.end);
    if (!ending) return undefined;
    if (side === 'speaker' && verb.baseForm === 'する' && previous?.surface === '頂戴' && previous.end === verb.start) {
      return { start: verb.start, end: next.end + ending.length, replacement: 'し' + ending };
    }
    if ((side === 'speaker' && verb.baseForm === '参る') ||
        (verb.baseForm === '賜る' && /(?:から|より)$/u.test(before))) {
      const stem = verbContinuative(verb);
      if (stem) return { start: verb.start, end: next.end + ending.length, replacement: stem + ending, uncertain: true };
    }
  }
  return undefined;
}

export function detectHonorificCompositions(tokens: Token[], text: string): HonorificError[] {
  const errors: HonorificError[] = [];
  const auxiliaries = new Set(['する', 'いたす', 'なさる', 'なる', 'くださる', 'いただく', '申し上げる', '参る', '賜る']);
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.surface !== 'さん' && (token.pos !== '動詞' ||
        (!auxiliaries.has(token.baseForm) && tokens[index - 1]?.pos !== '接頭詞'))) continue;
    const before = text.slice(Math.max(0, token.start - 120), token.start).split(/[。！？!?「」『』（）()\r\n]|[ \t　]+/u).pop() ?? '';
    const correction = correctionAt(tokens, index, text, before);
    if (!correction) continue;
    const { start, end, replacement, uncertain } = correction;
    errors.push({ expression: text.slice(start, end), correction: replacement, errorType: uncertain ? 'inconsistent' : 'misuse',
      range: { start: { line: 0, character: start }, end: { line: 0, character: end } } });
  }
  return errors;
}
