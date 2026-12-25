import type { Token } from '../../../../shared/src/types';
import type { NounContext, NounEntry } from './homophoneNounClues';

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
}

function fits(token: Token | undefined, source: string, offset: number): token is Token {
  return !!token && !!token.surface && source.startsWith(token.surface, offset);
}

// 動詞は辞書形と活用した表層の両方で照合する。「観測者」「点灯式」を
// 「観測する」「点灯する」とみなさず、サ変名詞には活用語尾を要求する。
function verbHeads(token: Token, source: string): string[] {
  if (token.pos === '動詞' && token.posDetail1 === '自立') return [token.baseForm, token.surface];
  if (token.posDetail1 !== 'サ変接続' ||
      !/^(?:す[るればべ]|し(?:た|て|な|ま|よ|つ|、|，|$)|さ[れせ])/u.test(source.slice(token.surface.length))) return [];
  return [token.surface];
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
    return { kind: 'part', particle, heads: [head], before: context.leftClause, independent: definingPart.has(head) };
  }
  if (!/^[をがはも]$/u.test(particle)) return;
  for (const phrase of [context.afterCase, context.afterAdjunct]) {
    if (!phrase || !right.endsWith(phrase) || /[、，]/u.test(right.slice(0, -phrase.length))) continue;
    const t = tokens.get(end + right.length - phrase.length);
    if (!fits(t, phrase, 0)) continue;
    const heads = verbHeads(t, phrase);
    if (heads.length === 0) continue;
    const independent = particle === 'を' ? objectAction.has(heads[0]) : particle === 'が' && subjectAction.has(heads[0]);
    return { kind: 'action', particle, heads, before: context.leftClause, independent };
  }
  return;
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
  if (token?.surface !== word || token.pos !== '名詞' ||
      !/^(?:一般|サ変接続|形容動詞語幹)$/u.test(token.posDetail1) ||
      !/^(?:[のがはをもにへでと、，]|から|まで|だ|です|$)/u.test(context.right) ||
      /[一-龯ァ-ヺー]$/u.test(context.leftClause)) return;
  if (!words.some(w => w !== word && index.has(w))) return;
  const links = [
    rightDependency(context, token.end, tokens),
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
    if (!link.independent && !fields.length) continue;
    for (const w of words) {
      for (const { modifier, relation, particles } of index.get(w) ?? []) {
        const inField = fields.some(item => modifier.test(item));
        const associated = link.heads.some(head => relation.test(head));
        if (w === word && (inField || associated)) return;
        if (!associated || (particles && link.particle && !particles.includes(link.particle))) continue;
        if (!inField && (!known || !link.independent)) continue;
        if (candidate && candidate !== w) return;
        candidate = w;
      }
    }
  }
  return candidate;
}
