import type { Token } from '../../../../shared/src/types';
import type { NounContext, NounEntry } from './homophoneNounClues';
import { modifierWidth } from './homophoneCaseModifiers';

// 「A の B」「A を B する」「B した A」で辞書を共有するための索引。
// 登録済みの二つの条件が修飾と動作・部位の組になっているときだけ扱う。
// 複合語の接尾辞や否定条件など、追加の制約を落としてはならない。
interface Link {
  modifier: RegExp;
  relation: RegExp;
  particles?: string;
}

export function indexNounLinks(entries: readonly NounEntry[]): ReadonlyMap<string, readonly Link[]> {
  const links = new Map<string, Link[]>();
  const patterns = new Map<RegExp, RegExp>();
  const exact = (pattern: RegExp): RegExp => {
    let result = patterns.get(pattern);
    if (!result) {
      result = new RegExp('^(?:' + pattern.source + ')$', 'u');
      patterns.set(pattern, result);
    }
    return result;
  };
  for (const { word, frames } of entries) {
    for (const frame of frames) {
      if (frame.length !== 2) continue;
      const { modifier } = frame[0];
      const { relation, particles } = frame[1];
      if (!modifier || !relation) continue;
      const list = links.get(word) ?? [];
      list.push({ modifier: exact(modifier), relation: exact(relation), particles });
      links.set(word, list);
    }
  }
  return links;
}

// 分野を省いても意味を絞れる部位や属性、動作の種類。語ごとの相手は上記の
// 索引から得る。たとえば「測定」「確認」「発表」は分野の裏付けなしでは弱い。
// 別の語が同じ読みで同じ動作を取れる場合は、ここにあっても提案しない。
const definingPart = new Set([
  '欄干 橋脚 橋桁 車輪 台車 車軸 パンタグラフ 乗降口 ブレーキ 連結器 踏み面 上り口 踊り場 手すり',
  '手摺 段数 路肩 軌間 まくらぎ 枕木 船体 船籍 乗組員 船名 トン数 翼幅 滑走路 機体',
  '操縦席 製造番号 製造ライン 生産ライン 動力 モーター 光源 色温度 消費電力 電極 電源 製造設備 導通 歯車',
  '回転軸 火口 河口 源流 流域 下流 岸辺 雲量 花弁 花びら おしべ めしべ 発芽率 震源',
  '震央 余震 離心率 表面温度 核融合 スペクトル 自転周期 公転周期 原子番号 周期表 血栓 血流 歯石 可動域',
  '薬効 用量 診療時間 休診日 待合室 職員室 学籍番号 筆順 部首 画数 訓読み 出題範囲 時間割',
  '合格点 配点 指導教員 歌詞 旋律 楽譜 歌い出し 千秋楽 配役 試写会 予告編 字幕 あらすじ 登場人物',
  '主人公 最終章 書き出し あとがき 序文 初版 誤植 見出し 筆者 発行部数 視聴率 防御率 奪三振 球速',
  '車線 客席 議題 議事録 施政方針 残高 出生率 坪単価 肌触り 歯ごたえ 辛味 酸味',
].join(' ').split(' '));
const objectAction = new Set([
  '履修 受講 聴講 招聘 招へい 推敲 添削 査読 執筆 寄稿 入稿 朗読 出版 刊行',
  '翻訳 暗唱 暗譜 上映 観劇 上演 放映 作曲 合唱 斉唱 点灯 消灯 調光 鋳造',
  '架け替え 裁断 こねる 捏ねる 熔解 希釈 投与 滴下 散布 噴霧 秤量 解剖 摘出 調剤',
  '採掘 伐採 給餌 敷設 埋設 打ち上げる 操縦 係留 批准 隠滅 捏造 押収 差し押さえる 召喚',
  '尋問 弁済 開票 点火 充電 伐る 脱穀 灌漑 孵化 採血 受粉 攪拌 栽培 発酵',
  '増幅 伝送 拠出',
].join(' ').split(' '));
const subjectAction = new Set([
  '公転 自転 周回 再突入 増水 氾濫 噴火 冠水 蒸発 凝縮 溶融 発芽 開花 咲く',
  '孵化 羽化 着陸 離陸 離岸 出港 入港 停泊 航行 脱線 断線 漏電 通電 点滅',
  '点灯 発光 発振 放電 開幕 閉幕 休診 操業 満開 出馬 着工 竣工 開通 水没',
  '墜落',
].join(' ').split(' '));

interface Dependency {
  kind: 'part' | 'action' | 'relative';
  particle: string;
  heads: string[];
  before: string;
  independent: boolean;
  adjuncts?: string[];
}

function fits(token: Token | undefined, source: string, offset: number): token is Token {
  return !!token && !!token.surface && source.startsWith(token.surface, offset);
}

// 動詞は辞書形と活用した表層の両方で照合する。「観測者」「点灯式」を
// 「観測する」「点灯する」とみなさず、サ変名詞には活用語尾を要求する。
function verbHeads(token: Token, source: string): string[] {
  if (token.pos === '動詞' && token.posDetail1 === '自立') {
    const forms = [token.baseForm, token.surface];
    // 既存の動作辞書にある動詞だけは、活用語尾を含まない語幹でも探す。
    if ((objectAction.has(token.baseForm) || subjectAction.has(token.baseForm)) && token.baseForm.length >= 3) {
      forms.push(token.baseForm.slice(0, -1));
      if (/[上下]げる$/u.test(token.baseForm)) forms.push(token.baseForm.slice(0, -2));
    }
    return forms;
  }
  if (token.posDetail1 !== 'サ変接続' ||
      !/^(?:す[るればべ]|し(?:た|て|な|ま|よ|つ|、|，|$)|さ[れせ])/u.test(source.slice(token.surface.length))) return [];
  return [token.surface];
}

// 「設備を北棟の新しい実習室で担当員に慎重に～」のような補語。
// 形態素の境界と格を確認する。読点、別の主語・目的語、引用節、
// 述語を含む連体節は飛び越さず、最初の動作にだけ結び付ける。
function actionDependency(
  context: NounContext, end: number, tokens: ReadonlyMap<number, Token>, particle: string
): Dependency | undefined {
  const { right, afterCase } = context;
  if (!afterCase || !right.endsWith(afterCase)) return;
  let cursor = right.length - afterCase.length;
  if (/[、，]/u.test(right.slice(0, cursor))) return;
  const adjuncts: string[] = [];
  let phrases = 0;
  let nounStart = cursor;
  let nounEnd = cursor;
  for (let count = 0; count < 16 && cursor < right.length; count++) {
    const t = tokens.get(end + cursor);
    if (!fits(t, right, cursor)) break;
    const source = right.slice(cursor);
    if (cursor === nounStart) {
      const heads = verbHeads(t, source);
      if (heads.length) {
        const independent = particle === 'を' ? objectAction.has(heads[0]) : particle === 'が' && subjectAction.has(heads[0]);
        return { kind: 'action', particle, heads, before: context.leftClause, independent, adjuncts };
      }
      const width = modifierWidth(source, t, tokens.get(t.end));
      if (width > 0) {
        cursor += width;
        nounEnd = nounStart = cursor;
        continue;
      }
    }
    if (phrases >= 2) break;
    if (t.pos === '名詞' && t.posDetail1 !== '非自立') {
      cursor += t.surface.length;
      nounEnd = cursor;
      continue;
    }
    if (t.pos === '接頭詞' || t.pos === '連体詞' ||
        (t.pos === '形容詞' && t.conjugationForm === '基本形') ||
        (t.surface === 'な' && t.pos === '助動詞' && nounEnd > nounStart) ||
        (t.surface === 'の' && t.posDetail1 === '連体化' && nounEnd > nounStart)) {
      cursor += t.surface.length;
      nounEnd = nounStart;
      continue;
    }
    if (!/^(?:格助詞|副詞化)$/u.test(t.posDetail1) || !/^(?:で|に|へ|から)$/u.test(t.surface) ||
        nounEnd !== cursor || cursor <= nounStart) break;
    adjuncts.push(...fieldHeads(right.slice(nounStart, cursor), end + nounStart, tokens));
    cursor += t.surface.length;
    nounEnd = nounStart = cursor;
    phrases++;
  }
  return;
}

function rightDependency(
  context: NounContext, end: number, tokens: ReadonlyMap<number, Token>
): Dependency | undefined {
  const { right } = context;
  const marker = tokens.get(end);
  if (!fits(marker, right, 0) || marker.pos !== '助詞') return;
  const particle = marker.surface;
  if (particle === 'の' && marker.posDetail1 === '連体化') {
    // 「の新しい車輪」「の細かな歯車」など。属性語の途中や、「の車輪止め」
    // のような別の名詞の先頭だけでは確定しない。
    let cursor = 1;
    const first = tokens.get(end + cursor);
    if (fits(first, right, cursor)) {
      if (first.pos === '形容詞' || first.pos === '連体詞') cursor += first.surface.length;
      else if (first.posDetail1 === '形容動詞語幹' && right.startsWith('な', cursor + first.surface.length)) {
        cursor += first.surface.length + 1;
      }
    }
    const begin = cursor;
    for (let count = 0; count < 4; count++) {
      const t = tokens.get(end + cursor);
      if (!fits(t, right, cursor) || t.pos !== '名詞' || t.posDetail1 === '固有名詞' || t.posDetail1 === '非自立') break;
      cursor += t.surface.length;
    }
    if (cursor === begin || !/^(?:[をはもがのにでへと、，]|から|まで|だ|です|$)/u.test(right.slice(cursor))) return;
    const head = right.slice(begin, cursor);
    // 「後部駆動車輪」などの末尾が属性を表しても、先頭部分だけで
    // 「車輪止め」を「車輪」として扱わない。
    const heads = [head];
    for (let p = begin + 1; p < cursor - 1; p++) {
      if (tokens.has(end + p) && definingPart.has(right.slice(p, cursor))) heads.push(right.slice(p, cursor));
    }
    return { kind: 'part', particle, heads, before: context.leftClause, independent: definingPart.has(head) };
  }
  if (!/^[をがはも]$/u.test(particle)) return;
  return actionDependency(context, end, tokens, particle);
}

// 「山頂で計測された気温」の述語を、形態素の境界から戻って認定する。
// 「Aを観測した人」の連体節はすでに目的語を持つため、人を目的語にしない。
function relativeDependency(
  clause: string, start: number, tokens: ReadonlyMap<number, Token>
): Dependency | undefined {
  if (!/[るたうくすむぶつぬい]$/u.test(clause)) return;
  const origin = start - clause.length;
  const tail = /(?:し(?:た|てい[るた])|す[るべ]|され(?:た|る|てい[るた]))$/u.exec(clause);
  const end = tail?.index ?? clause.length;
  for (let i = Math.max(0, end - 8); i < end; i++) {
    const t = tokens.get(origin + i);
    if (!fits(t, clause, i)) continue;
    const source = clause.slice(i);
    if (tail ? t.end !== origin + end : !/^(?:た|てい[るた]|れた|られた)?$/u.test(clause.slice(t.end - origin))) continue;
    const heads = verbHeads(t, source);
    if (heads.length === 0) continue;
    const before = clause.slice(0, i);
    if (/(?:て|であ|という|たり|ずに|ながら)[^、，]{0,4}$/u.test(before)) return;
    const object = /を[^、，]{0,14}$/u.test(before);
    const subject = /が[^、，]{0,14}$/u.test(before);
    if (object && !subjectAction.has(heads[0])) return;
    const independent = (!object && objectAction.has(heads[0])) || (!subject && subjectAction.has(heads[0]));
    return { kind: 'relative', particle: '', heads, before, independent };
  }
  return;
}

// 複合語を丸ごと読み飛ばす代わりに、同じ名詞句・連体節にある名詞の
// 切れ目だけを調べる。「海上で昨夜新たに観測した～」の「海上」など。
function fieldHeads(before: string, origin: number, tokens: ReadonlyMap<number, Token>): string[] {
  const heads: string[] = [];
  let verbs = 0;
  for (let p = before.length - 1; p >= Math.max(0, before.length - 24); p--) {
    const t = tokens.get(origin + p);
    if (!fits(t, before, p)) continue;
    if (t.pos === '記号' || t.pos === '接続詞' || (t.pos === '助動詞' && /^(?:ない|ぬ|ん|ず)$/u.test(t.surface)) ||
        (t.pos === '動詞' && t.posDetail1 === '自立' && ++verbs > 1) ||
        (t.pos === '助詞' && !/^(?:の|に|で|から|へ|が|を|と|て)$/u.test(t.surface))) break;
    if (t.pos !== '名詞' || t.surface.length < 2 || t.posDetail1 === '固有名詞' ||
        !/^(?:一般|サ変接続|形容動詞語幹)$/u.test(t.posDetail1)) continue;
    const rest = before.slice(t.end - origin);
    if (/^(?:の|に|で|から|が|へ|を|$)/u.test(rest)) heads.push(t.surface);
    // 「山頂観測所」「航空気象観測」といった未知の複合分野を境界ごとに戻す。
    // 直前の語も後続の分野を修飾するときだけ、語の中の部分一致を認める。
    if (verbs > 0) continue;
    let cursor = t.end - origin;
    for (let count = 0; count < 3; count++) {
      const following = tokens.get(origin + cursor);
      if (!fits(following, before, cursor) || following.pos !== '名詞' ||
          !/^(?:一般|サ変接続|接尾)$/u.test(following.posDetail1)) break;
      cursor += following.surface.length;
      if (!/^(?:の|に|で|から|が|へ|を|$)/u.test(before.slice(cursor))) continue;
      heads.push(before.slice(p, cursor), t.surface);
      break;
    }
  }
  return heads;
}

export interface NounLinkContext {
  word: string;
  start: number;
  known: boolean;
  tokens: ReadonlyMap<number, Token>;
  context: NounContext;
}

// 全候補で根拠を比較する。元の表記について分野または述語だけでも一致する
// 場合は、追加の推定を行わない。強い一つの連語だけで決めるのは既知表記に限る。
export function linkedNoun(
  index: ReadonlyMap<string, readonly Link[]>, words: readonly string[], input: NounLinkContext
): string | undefined {
  const { word, start, known, tokens, context } = input;
  const token = tokens.get(start);
  if (!token || !/^(?:[のがはをもにへでと、，]|から|まで|だ|です|$)/u.test(context.right)) return;
  if (!words.some(w => w !== word && index.has(w))) return;
  const compound = token.surface !== word || /[一-龯ァ-ヺー]$/u.test(context.leftClause);
  const end = start + word.length;
  let cursor = start;
  while (cursor < end) {
    const part = tokens.get(cursor);
    if (!part || part.end <= cursor || part.end > end || !word.startsWith(part.surface, cursor - start) ||
        !(part.pos === '名詞' && /^(?:一般|サ変接続|形容動詞語幹)$/u.test(part.posDetail1) ||
          (compound && part.pos === '接頭詞' && cursor === start))) return;
    cursor = part.end;
  }
  const links = [
    rightDependency(context, end, tokens),
    relativeDependency(context.leftClause, start, tokens),
  ];
  let candidate: string | undefined;
  for (const link of links) {
    if (!link) continue;
    // 「機会」は「設備が稼働する機会」「文章を執筆する機会」など、
    // どの動作についても時点や可能性を表せる。
    if (link.kind === 'relative' && word === '機会') continue;
    // 「紹介した格子を組み立てる」等では、後ろの述語が新たな語義を
    // 与え得る。一般的な動作を連体節から取るのは体言止めや名詞述語に限る。
    if (link.kind === 'relative' && !link.independent &&
        !/^(?:$|だ(?:った)?$|でした$|です$|である$)/u.test(context.right)) continue;
    const fields = fieldHeads(link.before, start - context.leftClause.length, tokens);
    if (link.adjuncts) fields.push(...link.adjuncts);
    if (!link.independent && !fields.length) continue;
    for (const w of words) {
      for (const { modifier, relation, particles } of index.get(w) ?? []) {
        const inField = fields.some(item => modifier.test(item));
        const associated = link.heads.some(head => relation.test(head));
        if (w === word && (inField || associated)) return;
        if (!associated || (particles && link.particle && !particles.includes(link.particle))) continue;
        if (!inField && (!known || !link.independent || compound)) continue;
        if (candidate && candidate !== w) return;
        candidate = w;
      }
    }
  }
  return candidate;
}
