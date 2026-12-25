/**
 * Particle Repetition Rule
 * 同じ助詞の連続使用を検出する
 * Feature: advanced-grammar-rules
 * 要件: 4.1, 4.3, 4.4, 4.5
 */

import { Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  Sentence
} from '../../../../shared/src/advancedTypes';
import { containsJapanese } from '../../utils/regexPatterns';
import { isBlank } from '../../utils/stringUtils';
import { isHonorificNaruParticle } from './honorificErrorRule';
import { isSplitNarabini } from './officialConjunctions';

/**
 * 助詞連続使用検出ルール
 */
export class ParticleRepetitionRule implements AdvancedGrammarRule {
  name = 'particle-repetition';
  description = '同じ助詞の連続使用を検出します';

  // 「の」は専用ルールで扱う。「犬も猫も」の取り立て・並列は繰り返しが自然。
  private static readonly IGNORED_PARTICLES = new Set(['の', 'も']);
  private static readonly PREDICATE_BOUNDARY_POS = new Set(['動詞', '形容詞', '助動詞']);
  private static readonly TABLE_ROW_PREFIX = /^\s*\|/;
  // 「副詞可能」の名詞には「近く」など場所を表すものも含まれる。
  private static readonly TIME_NOUNS = new Set([
    '行き', '帰り', '行きがけ', '帰りがけ', '帰り際', 'ついで', '際', '機会',
    '朝', '昼', '夕方', '晩', '夜', '夜中', '明け方', '夜明け', '午前', '午後',
    '週末', '週明け', '月末', '月初', '年末', '年始', '年明け',
    '昼休み', '夏休み', '冬休み', '春休み', '連休', '放課後', 'お盆', '正月',
    '春', '夏', '秋', '冬', '早朝', '夕刻', '深夜', '初日', '最終日', '途端', '直前', '直後',
    '事前', '事後', '同日', '当日', '正午', '未明', '当初', '現在', '当時', 'その後'
  ]);
  // 「前夜」「翌晩」のように基準となる時と時間単位が一語になる場合。
  private static readonly RELATIVE_TIME = /^(?:昨|今|明|前|翌|当|次|来|先|毎|一昨|明後|翌々|前々)(?:朝|午前|昼|午後|夕方?|夕刻|晩|夜|深夜|日|週|月|年)$/u;
  // 材料や道具は複合語の末尾で分類する。固有名詞の「清水」などは対象外。
  private static readonly INSTRUMENT_HEAD = /(?:水|湯|液|油|オイル|洗剤|溶剤|石鹸|石けん|ブラシ|スポンジ|タオル|ナイフ|包丁|はさみ|ばさみ|鋏|刀|筆|ペン|ドリル|レーザー|声|口調)$/u;
  private static readonly PURPOSE_NOUNS = new Set(['ため', '為', '仕上げ', '手始め', 'お礼', 'お祝い', '記念']);
  private static readonly CONDITION_NOUNS = new Set(['場合', 'ケース']);
  private static readonly CHANGE_OF_STATE_VERBS = new Set(['なる', '成る', '化す', '化する']);
  private static readonly RESULT_NOUNS = new Set(['まま', 'っぱなし', 'っ放し']);
  private static readonly INDIRECT_QUESTION_FORMS = ['かどうか', 'か否か'];
  // 「資料を参考に」など、前置きの末尾になる機能語。前の名詞や本動詞には依存しない。
  private static readonly ADJUNCT_HEADS = new Set([
    '対象', '目的', '中心', '基準', '契機', '機会', '参考', 'もと', '基', '元', '軸', '柱',
    '目安', '目途', 'めど', '限り', '境', '区切り', '皮切り', '背景', '前提', '理由', '役',
    '前', '機', '胸', '手掛かり', '手がかり', '合言葉', '念頭', '条件', '単位', '限度', '上限', '下限'
  ]);
  private static readonly ACCOMPANIMENT_HEADS = new Set(['一緒', 'いっしょ', '共', 'とも', '同時', '一体']);
  // 「息をのんで」の仮名部分は助詞「の」と誤分割されることもあるので表層で照合する。
  private static readonly INSERTED_ACTIONS = [
    /^首を(?:長|なが)くして/u,
    /^目を(?:凝らし|こらし|見開い)て/u,
    /^耳を(?:澄ま|すま)せて/u,
    /^胸を(?:躍ら|おどら|弾ま|はずま)せて/u,
    /^歯を(?:食いしばっ|くいしばっ)て/u,
    /^(?:息|固唾)を(?:の|飲|呑)んで/u
  ];

  private static readonly QUOTE_PAIRS: ReadonlyArray<[string, string]> = [
    ['「', '」'],
    ['『', '』'],
    ['（', '）'],
    ['(', ')'],
    ['【', '】'],
    ['〈', '〉'],
    ['《', '》'],
    ['“', '”'],
    ['"', '"'],
    ["'", "'"]
  ];

  private isQuotedToken(token: Token, documentText: string): boolean {
    const beforeIndex = token.start - 1;
    const afterIndex = token.end;
    if (beforeIndex < 0 || afterIndex >= documentText.length) {
      return false;
    }

    const before = documentText[beforeIndex];
    const after = documentText[afterIndex];
    return ParticleRepetitionRule.QUOTE_PAIRS.some(
      ([open, close]) => before === open && after === close
    );
  }

  private isTemporal(tokens: Token[], index: number): boolean {
    const particle = tokens[index];
    const noun = tokens[index - 1];
    if (noun?.pos !== '名詞' || noun.end !== particle.start) return false;

    if (ParticleRepetitionRule.TIME_NOUNS.has(noun.surface) || ParticleRepetitionRule.RELATIVE_TIME.test(noun.surface) ||
        /^[月火水木金土日]曜(?:日)?$/u.test(noun.surface) ||
        (noun.posDetail1 === '接尾' && noun.posDetail2 === '副詞可能' && /^[時後末]$/u.test(noun.surface))) {
      return true;
    }

    const modifier = tokens[index - 2];
    if (noun.surface === '先' && modifier?.surface !== 'の' && modifier?.pos !== '名詞') return true;
    if (modifier?.end !== noun.start) return false;
    // 「実施中」「期間中」は時点だが、「水中」「空中」などの場所とは区別する。
    if (noun.surface === '中' && (modifier.posDetail1 === 'サ変接続' || /^(?:期間|時間|年度)$/u.test(modifier.surface))) return true;
    if (modifier.surface === 'の' && /^(?:最初|最後|初め|終わり|日)$/u.test(noun.surface)) return true;
    if (modifier.pos === '助詞' && /^(?:最初|最後|最終的)$/u.test(noun.surface)) return true;
    if (ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(modifier.pos) &&
        /^(?:前|うち)$/u.test(noun.surface)) return true;
    // 「搭乗前に」のような動作の時点と「駅前に」「建物の前に」の場所を区別する。
    if (noun.surface === '前' && (modifier.posDetail1 === 'サ変接続' || modifier.posDetail2 === 'サ変接続')) return true;
    return modifier.pos === '名詞' &&
      ((modifier.posDetail1 === '数' && /^(?:時|日|月|年|週|時間|週間|年間)$/u.test(noun.surface)) ||
        (noun.posDetail1 === '接尾' && noun.surface === '日'));
  }

  private isTemporalContext(tokens: Token[], index: number, before: string): boolean {
    return this.isTemporal(tokens, index) ||
      /[0-9０-９〇一二三四五六七八九十百数](?:[秒分時日週月年]間?|[か箇ヶ]月)[前後]?$/u.test(before) ||
      /(?:朝|昼|夜|午前|午後|日|週|月|年)のうち$/u.test(before) ||
      /(?:期限|時間|期間|年度)(?:内|中)?$|(?:[秒分時日週月年]間?|施行)以(?:後|前|降|内)$|(?:施行|公布|適用)[前後時]$|(?:時点|時期|期日|まで)$/u.test(before);
  }

  private niOiteRole(marker: string, tokens: Token[], index: number, before: string): string {
    return (this.isTemporalContext(tokens, index, before) ? '時を表す' : '場を表す') + marker;
  }

  private niRole(tokens: Token[], index: number, before: string, after: string): string {
    // 複合助詞が複数の形態素に分かれた場合も格助詞と分ける。旧表記の促音も同じ役割。
    const compound = /^(?:(?:当た?|あた?|よ|依|拠|従|したが|沿|伴|ともな)[つっ]|応じ|対し|関し|際し|基づい|応え)て/u.exec(after);
    if (compound) return 'に' + compound[0].replace('つて', 'って');
    const setting = /^(?:(?:おい|於い)て|(?:おけ|於け)る)/u.exec(after);
    if (setting) return this.niOiteRole(/て$/u.test(setting[0]) ? 'において' : 'における', tokens, index, before);
    if (this.isTemporalContext(tokens, index, before)) return '時を表すに';
    const particle = tokens[index];
    const prev = tokens[index - 1];
    if (prev?.pos !== '名詞' || prev.end !== particle.start) return 'に';
    if (ParticleRepetitionRule.PURPOSE_NOUNS.has(prev.surface)) return '目的を表すに';
    if (ParticleRepetitionRule.CONDITION_NOUNS.has(prev.surface)) return '条件を表すに';
    if (prev.posDetail1 === '形容動詞語幹') return '様態を表すに';
    const next = tokens[index + 1];
    if (/(?:との間|の相互間)$/u.test(before) ||
        (/の間$/u.test(before) &&
         /^(?:認識|見解|意見|理解|解釈|判断|証言|発言|主張|回答)に(?:差|違い|相違|食い?違|齟齬)/u.test(after))) {
      return '関係を表すに';
    }
    if (/^(?:共通|共同|一律|同時)$/u.test(prev.surface) && next?.start === particle.end &&
        (next.pos === '動詞' || (next.posDetail1 === 'サ変接続' && tokens[index + 2]?.baseForm === 'する'))) return '様態を表すに';
    if (next?.pos === '動詞' && next.start === particle.end) {
      if (next.baseForm === '限る') return '限定を表すに';
      if (next.baseForm === 'する' && ParticleRepetitionRule.RESULT_NOUNS.has(prev.surface)) return '状態を表すに';
    }
    return 'に';
  }

  private deRole(tokens: Token[], index: number, before: string): string {
    const prev = tokens[index - 1];
    // 広域の地名を示す「で」と、具体的な活動場所を示す「で」を分ける。
    if (/[都道府県市区町村]$/u.test(before) && prev?.posDetail1 === '接尾' &&
        tokens[index - 2]?.posDetail2 === '地域') return '地域ので';
    if (/(?:法律|条例|規則|政令|省令|府令|訓令|規程)$/u.test(before)) return '規定の根拠を表すで';
    if (/(?:一瞬|短時間|分間|時間|秒間)$/u.test(before)) return '所要時間ので';
    if (/(?:電話|メール|郵便|電車|自転車|バス|船|現金|カード|手書き|一括|方式|手法|言語|[A-Za-z])$/u.test(before) ||
        (prev?.pos === '名詞' && prev.posDetail1 !== '固有名詞' && prev.end === tokens[index].start &&
         ParticleRepetitionRule.INSTRUMENT_HEAD.test(prev.surface))) return '手段ので';
    return 'で';
  }

  // 「を＋名詞句＋に／として」「と＋名詞句＋に」の両端を組で扱う。
  // 名詞列の先頭の助詞からだけ走査し、記号・除外範囲や別の助詞を越えない。
  private adjunctEnd(tokens: Token[], index: number): number | undefined {
    const marker = tokens[index];
    if (marker.surface !== 'を' && marker.surface !== 'と') return undefined;
    let end = index + 1;
    while (tokens[end]?.pos === '名詞' && tokens[end - 1].end === tokens[end].start) end++;
    const head = tokens[end - 1];
    const tail = tokens[end];
    if (end === index + 1 || tail?.pos !== '助詞' || head.end !== tail.start ||
        !(tail.surface === 'に' || (marker.surface === 'を' && tail.surface === 'として'))) return undefined;
    // 「二部を一組として」などの数え方を指定する句。
    if (tail.surface === 'として' && tokens[index + 1].posDetail1 === '数' && head.posDetail1 === '接尾') return end;
    const heads = marker.surface === 'を' ? ParticleRepetitionRule.ADJUNCT_HEADS :
      ParticleRepetitionRule.ACCOMPANIMENT_HEADS;
    return heads.has(head.surface) ? end : undefined;
  }

  // 「Aを［Bを満たすC］とする」「Aを［Bを扱うC］に届ける」の二つ目の
  // 「を」はCの連体節に属する。述語の活用と被修飾名詞の後ろまで確かめる。
  private isRelativeClauseCase(tokens: Token[], index: number): boolean {
    const marker = tokens[index].surface;
    if (marker !== 'を' && marker !== 'に' && marker !== 'が') return false;
    let i = index + 1;
    const adjacent = () => tokens[i]?.start === tokens[i - 1].end;
    if (adjacent() && tokens[i].posDetail1 === 'サ変接続' && tokens[i + 1]?.baseForm === 'する') i++;
    if (!adjacent()) return false;
    // 動詞のほか「不要な」「大きい」も直後の名詞を修飾する。
    if (tokens[i].pos !== '動詞' && tokens[i].pos !== '形容詞' &&
        !(tokens[i].posDetail1 === '形容動詞語幹' && tokens[i + 1]?.surface === 'な')) return false;
    const advanceToNoun = () => {
      i++;
      while (adjacent()) {
        const token = tokens[i];
        if (token.pos === '助動詞' || (token.pos === '動詞' && token.posDetail1 === '接尾')) {
          i++;
          continue;
        }
        // 「載せている図」「利用しようとする人」などの補助動詞も連体節内の述語。
        // 任意のテ形や引用を越えず、直後に被修飾名詞を要する。
        const next = tokens[i + 1];
        if (token.pos !== '助詞' || token.end !== next?.start || next.pos !== '動詞') break;
        const progressive = /^[てで]$/u.test(token.surface) && next.posDetail1 === '非自立' && next.baseForm === 'いる';
        const volitional = token.surface === 'と' && tokens[i - 1].pos === '助動詞' &&
          /^(?:う|よう)$/u.test(tokens[i - 1].surface) && next.baseForm === 'する';
        if (!progressive && !volitional) break;
        i += 2;
      }
      return adjacent() && /^(?:基本形|体言接続)$/u.test(tokens[i - 1].conjugationForm) && tokens[i].pos === '名詞';
    };
    if (!advanceToNoun()) return false;
    // 「～することができる」だけでは独立した格を作らない。
    // 「～することができる人」のように、さらに名詞を修飾する場合だけ続ける。
    if (tokens[i].surface === 'こと' && tokens[i].end === tokens[i + 1]?.start &&
        tokens[i + 1].end === tokens[i + 2]?.start && /^(?:が|に|と)$/u.test(tokens[i + 1].surface) &&
        /^(?:できる|出来る|する|なる|ある)$/u.test(tokens[i + 2].baseForm)) {
      i += 2;
      if (!advanceToNoun()) return false;
    }
    if (marker === 'が' && tokens[i].surface === 'もの' &&
        tokens[i + 1]?.surface === 'で' && tokens[i + 2]?.surface === 'ある' &&
        /^(?:とき|場合)$/u.test(tokens[i + 3]?.surface ?? '') && tokens[i + 3].start === tokens[i].end + 3) return true;
    while (adjacent() && (tokens[i].pos === '名詞' ||
           (tokens[i].pos === '接頭詞' && tokens[i + 1]?.pos === '名詞' && tokens[i].end === tokens[i + 1].start))) i++;
    // 「届け出た本人又は代理人に」のように、被修飾名詞が並列される場合。
    if (adjacent() && /^(?:又は|若しくは|及び|並びに|または|および)$/u.test(tokens[i].surface)) {
      i++;
      if (adjacent() && tokens[i].pos === '連体詞') i++;
      if (!adjacent() || tokens[i].pos !== '名詞') return false;
      while (adjacent() && tokens[i].pos === '名詞') i++;
    }
    if (!adjacent() || tokens[i].pos !== '助詞') return false;
    const tail = tokens[i].surface;
    if (/^(?:を|が|に|に対して?|に対する|により|へ|で|から|の|まで)$/u.test(tail)) return marker !== tail;
    if (marker !== 'を') return false;
    if (tail !== 'と') return false;
    i++;
    return adjacent() && tokens[i].pos === '動詞' && /^(?:する|定める|みなす|見なす|認める)$/u.test(tokens[i].baseForm);
  }

  // 同じ表層でも、主節の格と従属節、比較、根拠、経路では係り方が異なる。
  // 無視せず役割ごとに数えることで、同じ役割の反復は引き続き検出する。
  private clauseRole(tokens: Token[], index: number, before: string, after: string): string | undefined {
    const marker = tokens[index].surface;
    const prev = tokens[index - 1];
    // 「誰か」「どこか」の「か」は疑問詞と一体で不定の人や場所を表す。
    // 「甲か乙か」など、普通名詞の選択を示す助詞とは区別する。
    if (marker === 'か' && prev?.end === tokens[index].start &&
        /^(?:誰|だれ|何|なに|どこ|何処|どれ|いつ|どなた|いずれ|どちら)$/u.test(prev.surface)) return '不定語の' + prev.surface + marker;
    if (marker === 'は' && (this.isTemporal(tokens, index) ||
        /(?:今日|昨日|明日|先日|当時|以前|今後|今回|前回|次回|この度|本日|当面|当初|これまで|今まで|[0-9０-９〇一二三四五六七八九十](?:年|月|日|年度))$/u.test(before))) return '時を示すは';
    // 旧表記の「行つた日」等では促音を含む過去形が名詞に分割される。
    // 後続の形式名詞や時点を確認し、単に「つ」を含む名詞は除外しない。
    if (/^(?:を|が|に|と)$/u.test(marker) &&
        /^(?:\p{Script=Han}[わな]?|な|あ)つた(?:者|もの|こと|場合|とき|時|日|月|年|後)/u.test(after)) return '旧表記の連体節の' + marker;
    if (marker === 'を' && /^(?:も[つっ]て|経て|経由して)/u.test(after)) return '手段・経路のを';
    // 同意を得る動作の目的語と、同意後に実施する動作の目的語は別。
    if (marker === 'を' && /(?:同意|許可|承認|承諾|了解|認可)$/u.test(before) &&
        /^得て(?:\p{Script=Han}|行う|する)/u.test(after)) return '前提条件のを';
    // 人に場所への移動や調査をさせる使役文。後続の使役形も確認する。
    if (marker === 'に' && /(?:員|官|担当者|代理人|従業者|調査者)$/u.test(before) &&
        /^[\p{Script=Han}\p{Script=Katakana}のー]{1,20}に(?:立ち入|入|出向|行|赴|派遣)[^。！？\r\n]{0,48}(?:させ|せる)/u.test(after)) return '使役のに';
    if (marker === 'が' && /^(?:ある|ない)と(?:認め|判断|考え)/u.test(after)) return '引用節のが';
    if (/^に(?:おい|於い)て$/u.test(marker)) return this.niOiteRole('において', tokens, index, before);
    if (/^に(?:おけ|於け)る$/u.test(marker)) return this.niOiteRole('における', tokens, index, before);
    // 「総額から［第六項から第八項までの額］を引く」では範囲の始点と差引元が別。
    // 「入口から裏口から倉庫まで運ぶ」のように、主節の行き先を示す「まで」は含めない。
    if (marker === 'から' &&
        /^(?:(?!から|まで)[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Decimal_Number}々ー]){1,24}まで(?:の|に(?:掲げ|定め|規定|示|記載|列挙))/u.test(after)) {
      return '範囲の始点を表すから';
    }
    if (marker === 'に' && /^(?:規定する|掲げる|相当する|該当する|応じた|定める|係る|基づ[きく])/u.test(after)) return '参照のに';
    if (this.isRelativeClauseCase(tokens, index)) return '連体節の' + marker;
    if (marker === 'と' && /^(?:同様|同一|同等|同額)/u.test(after)) return '比較のと';
    if (marker === 'と' &&
        /^(?:書[いくき]|述べ|伝え|記[さしす]|呼[ぶんび]|答え|読[むんみ]|言[うっい]|認め|定め|考え|扱[ういっ]|称[すし]|見込[むみん]|見な[すし]|みな[すし]|(?:記載|表記|判断|判定|決定|報告|発表|回答|呼称)(?:し|す))/u.test(after)) {
      return '引用のと';
    }
    if (marker === 'という' && /^(?:ふう|風|よう)に/u.test(after)) return '様態のという';
    // 「甲と乙とを」の末尾は、列挙した全体に格助詞を付ける位置。
    const next = tokens[index + 1];
    if (marker === 'と' && next?.pos === '助詞' && tokens[index].end === next.start &&
        /^(?:を|が|に|で|へ)$/u.test(next.surface)) return '並列末尾のと';
    if (marker === 'と' && /^なつて/u.test(after)) return '変化の結果を表すと';
    if (marker === 'による' && /^改正[前後]/u.test(after)) return '改正の根拠による';
    if ((marker === 'により' || marker === 'による') && /(?:規定|法律|政令|条例|[条項号])$/u.test(before)) {
      // みなし規定の根拠と、その対象の定義に引用した条項を区別する。
      if (marker === 'により' &&
          /^[\p{Script=Han}0-9０-９の]{1,32}[条項号]の規定により[^。！？、，\s]{1,48}と(?:みな|見な)/u.test(after)) return 'みなし規定のにより';
      return '法的根拠' + marker;
    }
    if (marker === 'に関する') {
      if (/^(?:規定|基準|規程)に関する(?:事項|情報|記録)/u.test(after)) return '規定の対象に関する';
      // 所掌事務の末尾「…に関すること。」と、その中の連体修飾を区別する。
      // 「ことを」「ことが」のように本文が続く場合は同じ役割として数える。
      // 「分野に関する調査に関する業務の調整に関すること」では業務の範囲も独立する。
      const duty = /^((?:(?:事務|業務|事業|施策)の)?(?:総括|統括|総合調整|調整|管理|運営|企画|立案|実施)に関する)?こと(?:（[^（）\r\n]{1,128}）|\([^()\r\n]{1,128}\))?(?:[。\r\n]|$)/u.exec(after);
      if (duty) return duty[1] ? '業務範囲のに関する' : '所掌事項のに関する';
      // 「…に関する資料その他の…に関する資料」は列挙した同じ名詞を別々に修飾する。
      if (/^([\p{Script=Han}ァ-ヺー]{1,12})その他の?[\p{Script=Han}ァ-ヺーの]{1,20}に関する\1(?=[^\p{Script=Han}ァ-ヺー]|$)/u.test(after)) return '例示のに関する';
      if (/^\p{Script=Han}{0,20}(?:法|令|規則|条例)第[\p{Script=Han}0-9０-９の]{1,32}[条項号]の規定/u.test(after)) return '条項のに関する';
      const title = /^(?:法律|政令|省令|府令|規則|条例|条約|協定)/u.exec(after);
      if (title) return title[0] + 'の題名に関する';
    }
    if (marker === 'まで' && this.isTemporal(tokens, index)) return '時を表すまで';
    if (marker === 'について' && after.startsWith('の')) return '連体修飾について';
    return undefined;
  }

  // 「Aが責任者でBが補佐」のように、名詞述語の連用形「で」が格助詞と解析される場合。
  private endsNominalPredicate(tokens: Token[], index: number): boolean {
    if (tokens[index].surface !== 'で' || tokens[index - 1]?.pos !== '名詞') return false;
    let start = index - 1;
    while (start >= 0 && tokens[start].pos === '名詞' && tokens[start].end === tokens[start + 1].start) start--;
    return tokens[start]?.surface === 'が' && tokens[start].pos === '助詞' &&
      tokens[start].end === tokens[start + 1].start;
  }

  private isIndirectQuestionParticle(token: Token, text: string): boolean {
    return token.surface === 'か' && ParticleRepetitionRule.INDIRECT_QUESTION_FORMS.some(form =>
      text.startsWith(form, token.start) ||
      (token.end >= form.length && text.startsWith(form, token.end - form.length))
    );
  }

  private isIdiomParticle(tokens: Token[], index: number, text: string): boolean {
    const { surface } = tokens[index];
    if (surface !== 'に' && surface !== 'を') return false;
    if (surface === 'を' && this.isInsertedAction(tokens, index, text)) return true;
    const niIndex = surface === 'に' ? index : index - 2;
    const hand = tokens[niIndex - 1];
    const verb = tokens[niIndex + 3];
    if (hand?.surface === '腕' && verb?.pos === '動詞' && /^(?:かける|掛ける)$/u.test(verb.baseForm) &&
        /^腕に(?:より|縒り)を$/u.test(text.slice(hand.start, verb.start))) return true;
    // 「手に汗を握る」の格助詞を別に扱う。「水」との取り違えは慣用句の検査に任せる。
    return hand?.surface === '手' && verb?.pos === '動詞' &&
      (verb.baseForm === '握る' || verb.baseForm === 'にぎる') &&
      /^手に(?:汗|あせ|水)を$/u.test(text.slice(hand.start, verb.start));
  }

  // 主節の目的語と述語の間に入る慣用的な動作だけを切り分ける。
  // 「資料を手を動かして作る」など、任意の動詞のテ形では重複を解除しない。
  private isInsertedAction(tokens: Token[], index: number, text: string): boolean {
    const object = tokens[index - 1];
    const outer = tokens[index - 2];
    if (outer?.surface !== 'を' || outer.pos !== '助詞' || outer.end !== object.start ||
        object.end !== tokens[index].start) return false;
    const phrase = text.slice(object.start, object.start + 12);
    let end: number | undefined;
    for (const pattern of ParticleRepetitionRule.INSERTED_ACTIONS) {
      const action = pattern.exec(phrase);
      if (action) {
        end = object.start + action[0].length;
        break;
      }
    }
    if (end === undefined) return false;
    // 後続の本動詞が確認できる場合だけ挿入句とする。記号や除外範囲は越えない。
    for (let i = index + 1; i < tokens.length && i <= index + 12; i++) {
      const token = tokens[i];
      if (token.start !== tokens[i - 1].end || token.pos === '記号') return false;
      if (token.start < end) continue;
      if (token.pos === '動詞') return token.posDetail1 !== '非自立';
      if (token.pos !== '副詞' && token.posDetail1 !== 'サ変接続') return false;
    }
    return false;
  }

  // 「機器を固定具を用いて設置する」の二番目の「を」は手段を導く。
  // 道具の名前に依存せず、手段を表す述語のテ形と、後続の本動詞を確かめる。
  private instrumentAdjunctEnd(tokens: Token[], index: number): number | undefined {
    const marker = tokens[index];
    const object = tokens[index - 1];
    if (marker.surface !== 'を' || object?.pos !== '名詞' || object.end !== marker.start) return undefined;
    let verbIndex = index + 1;
    const adverb = tokens[verbIndex];
    const suffix = tokens[verbIndex + 1];
    if (adverb?.start === marker.end) {
      if (adverb.pos === '副詞' || adverb.posDetail1 === '副詞可能') verbIndex++;
      else if (adverb.posDetail1 === '形容動詞語幹' && suffix?.surface === 'に' &&
          suffix.start === adverb.end) verbIndex += 2;
    }
    const first = tokens[verbIndex];
    if (first?.start !== tokens[verbIndex - 1].end) return undefined;
    if (first.posDetail1 === 'サ変接続' && /^(?:利用|活用|使用)$/u.test(first.surface)) {
      if (first.end !== tokens[verbIndex + 1]?.start || tokens[verbIndex + 1].baseForm !== 'する') return undefined;
      verbIndex++;
    } else if (first.pos !== '動詞' || !/^(?:使う|つかう|用いる|もちいる)$/u.test(first.baseForm)) {
      return undefined;
    }
    const connector = tokens[verbIndex + 1];
    if (connector?.surface !== 'て' || connector.posDetail1 !== '接続助詞' ||
        tokens[verbIndex].end !== connector.start) return undefined;

    // 動詞の補助形式や、読点で区切られた次の節を本動詞として数えない。
    for (let i = verbIndex + 2; i < tokens.length && i <= verbIndex + 12; i++) {
      const token = tokens[i];
      if (token.start !== tokens[i - 1].end || token.pos === '記号' || token.pos === '接続詞') return undefined;
      if (token.pos === '動詞') return token.posDetail1 === '自立' ? verbIndex + 1 : undefined;
      if (token.pos !== '名詞' && token.pos !== '副詞' && token.pos !== '助詞' &&
          token.pos !== '接頭詞' && token.pos !== '連体詞') return undefined;
    }
    return undefined;
  }

  /**
   * テーブル行からインラインコードを抽出
   */
  private extractInlineCodeFromTableRow(text: string): { text: string; start: number; end: number } | null {
    if (!ParticleRepetitionRule.TABLE_ROW_PREFIX.test(text) || !text.includes('|')) {
      return null;
    }

    const matches = Array.from(text.matchAll(/`([^`]+)`/g));
    if (matches.length === 0) {
      return null;
    }

    // 例文っぽいもの（日本語を含む/長いもの）を優先
    let best = matches[0];
    for (const m of matches) {
      const candidate = m[1] ?? '';
      const bestCandidate = best[1] ?? '';
      const candidateLooksJapanese = containsJapanese(candidate);
      const bestLooksJapanese = containsJapanese(bestCandidate);
      if (candidateLooksJapanese && !bestLooksJapanese) {
        best = m;
        continue;
      }
      if (candidateLooksJapanese === bestLooksJapanese && candidate.length > bestCandidate.length) {
        best = m;
      }
    }

    const fullMatch = best[0] ?? '';
    const inner = best[1] ?? '';
    const index = typeof best.index === 'number' ? best.index : text.indexOf(fullMatch);
    if (index < 0) {
      return null;
    }

    const start = index + 1;
    const end = start + inner.length;
    return { text: inner, start, end };
  }

  /**
   * テーブル行の最後のセルを抽出（インラインコードがない場合のフォールバック）
   * EVALSテーブル形式: | カテゴリ | ステータス | 例文 |
   */
  private extractLastCellFromTableRow(text: string): { text: string; start: number; end: number } | null {
    if (!ParticleRepetitionRule.TABLE_ROW_PREFIX.test(text) || !text.includes('|')) {
      return null;
    }

    // パイプで分割してセルを取得
    const cells = text.split('|');
    if (cells.length < 3) {
      return null;
    }

    // 最後のセル（末尾の空セルを除く）
    let lastCellIndex = cells.length - 1;
    while (lastCellIndex > 0 && isBlank(cells[lastCellIndex])) {
      lastCellIndex--;
    }

    const lastCell = cells[lastCellIndex].trim();

    // 日本語を含むセルのみ対象（例文セル）
    if (!/[ぁ-んァ-ン一-龠]/.test(lastCell)) {
      return null;
    }

    // テーブル区切り行（---）は除外
    if (/^[-:]+$/.test(lastCell)) {
      return null;
    }

    // セルの開始位置を計算
    let startPos = 0;
    for (let i = 0; i < lastCellIndex; i++) {
      startPos += cells[i].length + 1; // +1 for '|'
    }
    // セル内の先頭空白をスキップ
    const cellContent = cells[lastCellIndex];
    const leadingSpaces = cellContent.length - cellContent.trimStart().length;
    startPos += leadingSpaces;

    return {
      text: lastCell,
      start: startPos,
      end: startPos + lastCell.length
    };
  }

  private buildSentenceForInlineCode(sentence: Sentence, inline: { text: string; start: number; end: number }): Sentence {
    const startOffset = sentence.start + Math.max(0, inline.start);
    const endOffset = sentence.start + Math.max(Math.max(0, inline.start), inline.end);
    return new Sentence({
      text: inline.text,
      tokens: sentence.tokens.filter((t) => t.start >= startOffset && t.end <= endOffset),
      start: startOffset,
      end: endOffset
    });
  }

  /**
   * 文内の同じ助詞の連続使用を検出
   */
  findRepeatedParticles(
    sentence: Sentence,
    documentText: string
  ): Array<{ particle: string; positions: number[] }> {
    const particles = new Map<string, { particle: string; positionsBySegment: Map<number, number[]> }>();
    let coordinationGroup = 0;
    let subjectGroup = 0;
    let segmentIndex = 0;
    let adjunctEndIndex: number | undefined;
    let instrumentEndIndex = -1;

    for (let index = 0; index < sentence.tokens.length; index++) {
      const token = sentence.tokens[index];
      const prev = index > 0 ? sentence.tokens[index - 1] : undefined;
      if (token.surface === 'に' && prev?.surface === '並び' && isSplitNarabini(sentence.tokens, index - 1)) {
        segmentIndex++;
        continue;
      }

      // 発話や挿入句の内外では助詞の係り先が異なる。引用内の重複は引き続き検査する。
      if (/[、，,；;\n\r]/.test(token.surface) ||
          ParticleRepetitionRule.QUOTE_PAIRS.some(([open, close]) => token.surface === open || token.surface === close)) {
        segmentIndex++;
      }
      if (token.surface === 'は' && prev?.surface === 'で' &&
          documentText.slice(token.end, token.end + 2) === 'なく') {
        segmentIndex++;
        continue;
      }

      // 述語（動詞/形容詞/助動詞）が出現したら、以降は別節として扱う
      // 例: 「Aを解析し、Bを検出する」の「を」は別述語に掛かるため誤検知しやすい
      if (index > instrumentEndIndex &&
          (ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(token.pos) || token.pos === '接続詞')) {
        segmentIndex++;
      }

      if (token.pos !== '助詞') {
        continue;
      }
      if (ParticleRepetitionRule.IGNORED_PARTICLES.has(token.surface)) {
        continue;
      }
      // 名詞を挙げる「とか」は「も」と同じく各項目に付く。
      if (token.surface === 'とか' && token.posDetail1 === '並立助詞' &&
          prev?.pos === '名詞' && prev.end === token.start) continue;
      // 「が＋名詞＋で」は次の主語だけを別に数える。他の格まで区切ると
      // 「私が駅で公園で」のような場所の重複を見落とす。
      if (this.endsNominalPredicate(sentence.tokens, index)) subjectGroup++;
      if (index === adjunctEndIndex) continue;
      adjunctEndIndex = this.adjunctEnd(sentence.tokens, index);
      if (adjunctEndIndex !== undefined) continue;
      // 「子供にも大人にも」の並列、「町では図書館で」の話題と場所を区別する。
      const next = sentence.tokens[index + 1];
      if (next?.pos === '助詞' && token.end === next.start && (next.surface === 'も' ||
          (next.surface === 'は' && (token.surface === 'で' || token.surface === 'に')))) {
        continue;
      }
      // 「～ずに」「～では」はそれぞれ手段や話題の助詞と役割が異なる。
      if (prev?.end === token.start &&
          ((token.surface === 'に' && prev.surface === 'ず' && prev.pos === '助動詞') ||
           (token.surface === 'は' && prev.pos === '助詞' &&
            (prev.posDetail1 === '格助詞' || ['に', 'で'].includes(prev.surface))))) continue;
      if (this.isQuotedToken(token, documentText) || this.isIndirectQuestionParticle(token, documentText) ||
          this.isIdiomParticle(sentence.tokens, index, documentText) ||
          isHonorificNaruParticle(token, next, documentText)) {
        continue;
      }

      // 「がが」「をを」などの二重助詞は基本ルールで検出するため、ここでは重複して報告しない
      if (prev && prev.pos === '助詞' && prev.surface === token.surface) {
        continue;
      }

      const instrumentEnd = this.instrumentAdjunctEnd(sentence.tokens, index);
      if (instrumentEnd !== undefined) {
        instrumentEndIndex = instrumentEnd;
        continue;
      }

      // 「窓口や支店で保険や年金を扱う」のように、格助詞を挟む並列は別に数える。
      if (token.posDetail1 === '格助詞') coordinationGroup++;
      // 配分・様態と、時・目的・行き先など役割の異なる「に」は別に数える。
      if (token.surface === 'に' && (token.posDetail1 === '副詞化' ||
          (prev?.posDetail1 === '接尾' && prev.end === token.start && /^(ごと|毎)$/u.test(prev.surface)))) continue;
      const before = documentText.slice(Math.max(0, token.start - 10), token.start);
      // 所掌事項だけは、業務範囲と最長128字の括弧書きの後に本文が続くかどうかも確認する。
      const lookahead = token.surface === 'に関する' ? 160 :
        token.surface === 'に' || token.surface === 'により' || token.surface === 'から' ? 80 : 10;
      const after = documentText.slice(token.end, token.end + lookahead);
      // 法令の旧表記では「であつて」の「で」や「又は」の「は」も単独の助詞になり得る。
      if ((token.surface === 'は' && /(?:又|にあ[つっ]て)$/u.test(before)) ||
          (token.surface === 'で' && /^あ[つっ][てた]/u.test(after))) {
        segmentIndex++;
        continue;
      }
      // 「対象となる」「甲と乙を一組とする」の結果や連体修飾を、列挙の「と」と区別する。
      const toRole = token.surface === 'と' && next && token.end === next.start ?
        next.pos === '動詞' && (ParticleRepetitionRule.CHANGE_OF_STATE_VERBS.has(next.baseForm) ||
          (next.baseForm === 'する' && /を[一-龯々ァ-ヺー0-9０-９]{1,9}$/u.test(before))) ? '変化の結果を表すと' :
        next.pos === '助詞' && next.surface === 'の' ? '連体修飾のとの' : 'と' : 'と';
      // 「までが」「だけが」など範囲を取り立てる主語は、通常の主格と分ける。
      const subjectPrefix = prev?.pos === '助詞' && prev.posDetail1 === '副助詞' &&
        prev.end === token.start ? prev.surface : '';
      const role = token.posDetail1 === '接続助詞' ? '接続の' + token.surface :
        this.clauseRole(sentence.tokens, index, before, after);
      const key = role ?? (token.surface === 'や' ? `や${coordinationGroup}` :
        token.surface === 'が' ? `${subjectPrefix}が${subjectGroup}` :
        token.surface === 'と' ? toRole :
        token.surface === 'で' ? this.deRole(sentence.tokens, index, before) :
        token.surface === 'は' && /(?:日間|週間|か月間|年間)$/u.test(before) ? '期間のは' :
        token.surface === 'から' && this.isTemporal(sentence.tokens, index) ? '時を表すから' :
        token.surface === 'に' ? this.niRole(sentence.tokens, index, before, after) : token.surface);
      const entry = particles.get(key) ?? {
        particle: token.surface,
        positionsBySegment: new Map<number, number[]>()
      };
      const segmentPositions = entry.positionsBySegment.get(segmentIndex) ?? [];
      segmentPositions.push(token.start);
      entry.positionsBySegment.set(segmentIndex, segmentPositions);
      particles.set(key, entry);
    }

    const repetitions: Array<{ particle: string; positions: number[] }> = [];
    for (const { particle, positionsBySegment } of particles.values()) {
      for (const positions of positionsBySegment.values()) {
        if (positions.length >= 2) repetitions.push({ particle, positions });
      }
    }

    return repetitions;
  }

  private findContactMarker(sentence: Sentence, positions: readonly number[], indices: ReadonlyMap<number, number>): Token | undefined {
    const objectIndex = indices.get(positions[0]);
    const bodyIndex = indices.get(positions[1]);
    if (objectIndex === undefined || bodyIndex === undefined) {
      return undefined;
    }
    const object = sentence.tokens[objectIndex - 1];
    const marker = sentence.tokens[objectIndex];
    const body = sentence.tokens[bodyIndex];
    const contact = sentence.tokens[bodyIndex + 1];
    // 手や指を触れる動作では、接触先を「に」、体の部位を「を」で示す。
    if (object?.pos === '名詞' && object.end === marker.start && contact?.isVerb() && body.end === contact.start &&
        /^(?:触れる|ふれる)$/u.test(contact.baseForm) &&
        /^(?:手|指|指先|手のひら|てのひら|手の平)$/u.test(sentence.text.slice(marker.end - sentence.start, body.start - sentence.start))) {
      return marker;
    }
    return undefined;
  }

  /**
   * 文法チェックを実行
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];

    for (const sentence of context.sentences) {
      let sentenceToCheck = sentence;
      const isTableRow = ParticleRepetitionRule.TABLE_ROW_PREFIX.test(sentence.text) && sentence.text.includes('|');
      if (isTableRow) {
        // まずインラインコードを探す
        let cellContent = this.extractInlineCodeFromTableRow(sentence.text);
        // インラインコードがなければ最後のセル（例文セル）を使用
        if (!cellContent) {
          cellContent = this.extractLastCellFromTableRow(sentence.text);
        }
        if (!cellContent) {
          continue;
        }
        sentenceToCheck = this.buildSentenceForInlineCode(sentence, cellContent);
      }

      const repetitions = this.findRepeatedParticles(sentenceToCheck, context.documentText);
      let tokenIndices: ReadonlyMap<number, number> | undefined;

      for (const rep of repetitions) {
        if (rep.particle === 'を' && rep.positions.length === 2) {
          tokenIndices ??= new Map(sentenceToCheck.tokens.map((token, index) => [token.start, index]));
          const contactMarker = this.findContactMarker(sentenceToCheck, rep.positions, tokenIndices);
          if (contactMarker) {
            diagnostics.push(new AdvancedDiagnostic({
              range: { start: { line: 0, character: contactMarker.start }, end: { line: 0, character: contactMarker.end } },
              message: '手や指を触れる場所は「に」で示します。',
              code: 'particle-repetition',
              ruleName: this.name,
              suggestions: ['に'],
            }));
            continue;
          }
        }
        const startChar = Math.min(...rep.positions);
        const endChar = Math.max(...rep.positions) + rep.particle.length;
        diagnostics.push(new AdvancedDiagnostic({
          range: {
            start: { line: 0, character: startChar },
            end: { line: 0, character: endChar }
          },
          message: `同じ助詞「${rep.particle}」が${rep.positions.length}回使用されています。文の構造を見直してください。`,
          code: 'particle-repetition',
          ruleName: this.name,
          suggestions: ['文を分割する', '別の表現に言い換える']
        }));
      }
    }

    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableParticleRepetition;
  }
}
