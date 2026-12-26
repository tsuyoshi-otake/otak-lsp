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
    '休日', '祝日', '平日', '休業日', '日の出', '日没', '日暮れ', '早め', '遅め', '時代',
    '春', '夏', '秋', '冬', '早朝', '夕刻', '深夜', '初日', '最終日', '途端', '直前', '直後',
    '事前', '事後', '同日', '当日', '正午', '未明', '当初', '現在', '当時', 'その後', '一朝一夕',
    '普段', 'ふだん', '通常', '夜間', '昼間', '今', '久しぶり', '久し振り', 'ひさしぶり'
  ]);
  // 「前夜」「翌晩」のように基準となる時と時間単位が一語になる場合。
  private static readonly RELATIVE_TIME = /^(?:昨|今|明|前|翌|当|次|来|先|毎|一昨|明後|翌々|前々)(?:朝|午前|昼|午後|夕方?|夕刻|晩|夜|深夜|日|週|月|年)$/u;
  // 材料や道具は複合語の末尾で分類する。固有名詞の「清水」などは対象外。
  private static readonly INSTRUMENT_HEAD = /(?:水|湯|液|油|オイル|洗剤|溶剤|石鹸|石けん|ブラシ|スポンジ|タオル|ナイフ|包丁|はさみ|ばさみ|鋏|刀|筆|ペン|ドリル|レーザー|声|口調)$/u;
  private static readonly PURPOSE_NOUNS = new Set(['ため', '為', '仕上げ', '手始め', 'お礼', 'お祝い', '記念']);
  private static readonly CONDITION_NOUNS = new Set(['場合', 'ケース']);
  private static readonly CHANGE_OF_STATE_VERBS = new Set(['なる', '成る', '化す', '化する']);
  private static readonly COMPARISON = /^(?:同様|同一|同等|同額|同じ|同程度)/u;
  private static readonly ORIENTATION = /^(?:縦|横|斜め|ななめ|真横|左右|上下|前後|逆さ)$/u;
  private static readonly RESULT_NOUNS = new Set(['まま', 'っぱなし', 'っ放し']);
  private static readonly INDIRECT_QUESTION_FORMS = ['かどうか', 'か否か'];
  // 「資料を参考に」など、前置きの末尾になる機能語。前の名詞や本動詞には依存しない。
  private static readonly ADJUNCT_HEADS = new Set([
    '対象', '目的', '中心', '基準', '契機', 'きっかけ', '切っ掛け', '機会', '参考', 'もと', '基', '元', '軸', '柱',
    '目安', '目途', 'めど', '限り', '境', '区切り', '皮切り', '背景', '前提', '理由', '役',
    '前', '機', '胸', '手掛かり', '手がかり', '合言葉', '念頭', '条件', '単位', '限度', '上限', '下限',
    '大義名分', '口実', '旗印', '名目', '論拠', '拠り所', '建前', '後ろ盾', '片手', '両手', '教訓'
  ]);
  private static readonly ACCOMPANIMENT_HEADS = new Set(['一緒', 'いっしょ', '共', 'とも', '同時', '一体']);
  // 「息をのんで」の仮名部分は助詞「の」と誤分割されることもあるので表層で照合する。
  private static readonly INSERTED_ACTIONS = [
    /^首を(?:長|なが)くして/u,
    /^目を(?:凝らし|こらし|見開い)て/u,
    /^耳を(?:澄ま|すま)せて/u,
    /^胸を(?:躍ら|おどら|弾ま|はずま)せて/u,
    /^歯を(?:食いしばっ|くいしばっ)て/u,
    /^(?:時間をかけ|順を追っ|心を込め)て/u,
    /^手を(?:こまねい|拱い|こまぬい|合わせ)て/u,
    /^手(?:ぐすね|薬煉)を(?:引|ひ)いて/u,
    /^指を(?:くわえ|咥え|銜え)て/u,
    /^両?(?:腕|足|指)を(?:組んで|折って)/u,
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
        (noun.posDetail2 === '副詞可能' && /^(?:頃|ころ|ごろ)$/u.test(noun.surface)) ||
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
        /^(?:前|うち|時|とき|日|翌日)$/u.test(noun.surface)) return true;
    // 「検査の前」「発送の後」は動作が時点の基準。「建物の前」などの位置とは分ける。
    const event = tokens[index - 3];
    if (modifier.surface === 'の' && event?.end === modifier.start && /^(?:前|後|あと)$/u.test(noun.surface)) {
      if (event.posDetail1 === 'サ変接続' || ParticleRepetitionRule.TIME_NOUNS.has(event.surface)) return true;
      const stem = tokens[index - 4];
      if (event.surface === '会' && stem?.end === event.start && stem.posDetail1 === 'サ変接続') return true;
    }
    // 「搭乗前に」のような動作の時点と「駅前に」「建物の前に」の場所を区別する。
    if (noun.surface === '前' && (modifier.posDetail1 === 'サ変接続' || modifier.posDetail2 === 'サ変接続' ||
        ParticleRepetitionRule.TIME_NOUNS.has(modifier.surface))) return true;
    return modifier.pos === '名詞' &&
      ((modifier.posDetail1 === '数' && /^(?:時|日|月|年|週|時間|週間|年間)$/u.test(noun.surface)) ||
        (noun.posDetail1 === '接尾' && noun.surface === '日'));
  }

  private isTemporalContext(tokens: Token[], index: number, before: string): boolean {
    return this.isTemporal(tokens, index) ||
      /[0-9０-９〇一二三四五六七八九十百](?:年代?|世紀|年度|学期)(?:の)?(?:前半|後半|初頭|末期|初め|終わり)$/u.test(before) ||
      /(?:[秒分時日週月年]間?|か月|ヶ月)(?:ぶり|振り)$/u.test(before) ||
      /[0-9０-９〇一二三四五六七八九十百数](?:[秒分時日週月年]間?|[か箇ヶ]月)[前後]?$/u.test(before) ||
      /(?:今|いま|朝|昼|夜|午前|午後|日|週|月|年)のうち$/u.test(before) ||
      /(?:期限|時間|期間|年度)(?:内|中)?$|(?:[秒分時日週月年]間?|年度|施行)以(?:後|前|降|内)$|(?:施行|公布|適用)[前後時]$|(?:時点|時期|期日|まで)$/u.test(before);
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
    const particle = tokens[index];
    const next = tokens[index + 1];
    // 「期間を四週間にする」の長さは設定値。「四週間後に」の時点とは役割が違う。
    if (/を[0-9０-９〇一二三四五六七八九十百数]+(?:[秒分時日週年]間|[か箇ヶ]月)$/u.test(before) &&
        next?.start === particle.end && /^(?:する|設定|変更|延長|短縮)$/u.test(next.baseForm)) return '期間の設定値を表すに';
    if (/とばかり$/u.test(before)) return '様態を表すに';
    if (/^しか(?:なら|なれ|なり|成ら|成れ|成り)/u.test(after)) return '変化の結果を表すに';
    if (this.isTemporalContext(tokens, index, before)) return '時を表すに';
    const prev = tokens[index - 1];
    if (prev?.end !== particle.start) return 'に';
    if (/(?:の代わり|のかわり|の代り|に代わる形)$/u.test(before)) return '代理のに';
    if (/(?:どおり|通り)$/u.test(before) && next?.baseForm === 'なる') return '変化の結果を表すに';
    if (prev.surface === '状' && prev.posDetail1 === '接尾' &&
        /^(?:並|配置|整列|配列|形成|加工|広が|伸び|展開|巻)/u.test(after)) return '形状を表すに';
    if (prev.surface === 'なり' && prev.pos === '助詞') return '立場に応じた様態のに';
    if (/(?:無作為|順番|順次|一斉|交互|順々)$/u.test(before) && !/の順番$/u.test(before)) return '様態を表すに';
    if (/(?:ごちそう|御馳走|ご馳走|お世話)$/u.test(before) && next?.baseForm === 'なる') return '待遇を受けるに';
    const modifiesAction = next?.start === particle.end && (next.pos === '動詞' ||
      (next.posDetail1 === 'サ変接続' && tokens[index + 2]?.start === next.end && tokens[index + 2].baseForm === 'する'));
    if (prev.pos === '副詞' && prev.posDetail1 === '助詞類接続' && modifiesAction) return '様態を表すに';
    if (prev.pos !== '名詞') return 'に';
    // 「契約書に記載の期日に」では、先の「に」は連体修飾の内部で場所を表す。
    if (next?.posDetail1 === 'サ変接続' && /^(?:記載|明記|掲載|記入|登録|掲示|表示|所定)の[一-龯々ァ-ヺー]/u.test(after)) {
      return '記載先のに';
    }
    // 「勤務先に在籍の方に」のように、居所・所属を表す連体修飾と受け手を分ける。
    if (/^(?:お住まい|お勤め|在住|居住|在勤|在学|在籍|所属|滞在中|勤務中)の[一-龯々ァ-ヺー0-9０-９]/u.test(after)) {
      return '居所や所属のに';
    }
    // 「調べるごとに」「調査のたびに」は動作の繰り返し。「二度に分ける」の助数詞と区別する。
    if (prev.posDetail1 === '非自立' && /^(?:ごと|毎|たび|度)$/u.test(prev.surface)) return '反復を表すに';
    if (ParticleRepetitionRule.PURPOSE_NOUNS.has(prev.surface)) return '目的を表すに';
    if (ParticleRepetitionRule.CONDITION_NOUNS.has(prev.surface)) return '条件を表すに';
    if (prev.posDetail1 === '形容動詞語幹' ||
        (prev.posDetail1 === '副詞可能' && prev.surface === '一斉')) return '様態を表すに';
    if (/(?:との間|の相互間)$/u.test(before) ||
        (/の間$/u.test(before) &&
         /^(?:認識|見解|意見|理解|解釈|判断|証言|発言|主張|回答)に(?:差|違い|相違|食い?違|齟齬)/u.test(after))) {
      return '関係を表すに';
    }
    if (/^(?:共通|共同|一律|同時|順番|順|順々|交互|一度|一気)$/u.test(prev.surface) && modifiesAction) return '様態を表すに';
    // 対象を動かす向きや形式変換の結果を、場所・相手を表す「に」と分ける。
    // 「板に縦に書く」では方向、「机の横に」では位置。「縦に横に」の重なりは残す。
    const marker = tokens[index - 2];
    if (modifiesAction && ParticleRepetitionRule.ORIENTATION.test(prev.surface) &&
        marker?.end === prev.start && /^(?:を|に)$/u.test(marker.surface) &&
        !ParticleRepetitionRule.ORIENTATION.test(tokens[index - 3]?.surface)) return '方向を表すに';
    if (tokens[index - 2]?.surface === 'を' && tokens[index - 2].end === prev.start &&
        /^(?:変換|変更|加工|統合|分割|翻訳|改称)(?:し|す)/u.test(after)) return '変換結果のに';
    // 「主題は［名詞に名詞だ］」の内側は、主題の前の助詞とは別の述語に属する。
    if (tokens[index - 2]?.surface === 'は' && tokens[index - 2].end === prev.start &&
        next?.pos === '名詞' && next.start === particle.end) {
      const end = this.afterNouns(tokens, index);
      if (tokens[end]?.start === tokens[end - 1].end && (/^(?:だ|です)$/u.test(tokens[end].baseForm) ||
          (tokens[end].surface === 'に' && tokens[end + 1]?.surface === 'しか' &&
            tokens[end + 2]?.baseForm === 'なる'))) return '名詞述語内のに';
    }
    if (next?.pos === '動詞' && next.start === particle.end) {
      if (next.baseForm === '限る') return '限定を表すに';
      if (/^(?:過ぎる|すぎる)$/u.test(next.baseForm) && /^(?:ない|ぬ|ます)$/u.test(tokens[index + 2]?.baseForm)) return '限定を表すに';
      // 「相手に議論になった」のように相手を取り違えたサ変名詞では検査を続ける。
      if (prev.posDetail1 === '一般' && ParticleRepetitionRule.CHANGE_OF_STATE_VERBS.has(next.baseForm)) return '変化の結果を表すに';
      if (next.baseForm === 'する' && ParticleRepetitionRule.RESULT_NOUNS.has(prev.surface)) return '状態を表すに';
    }
    return 'に';
  }

  private deRole(tokens: Token[], index: number, before: string): string {
    const prev = tokens[index - 1];
    if (/(?:自分|自分たち|自分達|一人|ひとり)$/u.test(before)) return '動作主を表すで';
    // 広域の地名を示す「で」と、具体的な活動場所を示す「で」を分ける。
    if (/[都道府県市区町村]$/u.test(before) && prev?.posDetail1 === '接尾' &&
        tokens[index - 2]?.posDetail2 === '地域') return '地域ので';
    if (/(?:法律|条例|規則|政令|省令|府令|訓令|規程)$/u.test(before)) return '規定の根拠を表すで';
    if (/(?:一瞬|短時間|分間|時間|秒間)$/u.test(before)) return '所要時間ので';
    if (/(?:の|この|その|今回|前回)(?:段階|時点|局面|改訂|改正|改定|更新|変更)$/u.test(before)) return '時点を表すで';
    if (/(?:(?:指導|監督|立ち?会い|管理|許可|承認|責任|同意|条件)の(?:下|もと)|(?:同じ|異なる|特定の|一定の)条件)$/u.test(before)) return '条件を表すで';
    if (/(?:[0-9０-９〇一二三四五六七八九十百千万数半](?:点|秒|歩|票|馬身|ゲーム|セット)差|僅差|大差)$/u.test(before)) return '点差や着差ので';
    if (prev?.end === tokens[index].start) {
      // 複合語の一部が辞書で未知の機器名や固有名詞に分割されるので末尾の表層も確認する。
      if (/(?:カメラ|スマホ|スマートフォン|携帯端末|タブレット|マイク|録音機|録音器|レコーダー|ビデオ|望遠鏡|顕微鏡|測定器|計測器|スキャナー?|プリンター?|センサー)$/u.test(before)) return '手段ので';
      if ((/^(?:表|図)$/u.test(prev.surface) ||
          /(?:画像|写真|動画|映像|音声|図表|グラフ|文章|一覧表|地図|模式図|組み合わせ|[のなを]列|形式|構造|状態)$/u.test(before)) &&
          /^(?:撮[るらりれっ]|撮影|保存|記録|録画|録音|表示|表[しす]|示[しす]|説明|紹介|伝え|公開|配信|掲載|符号化|出力|学習)/u.test(
            tokens[index + 1]?.surface ?? '')) return '形式を表すで';
      if (prev.posDetail2 === '助数詞' && /あと[0-9０-９〇一二三四五六七八九十百数]+[^0-9０-９]{1,3}$/u.test(before)) return '残数を表すで';
      if (/^(?:家族|親子|夫婦|兄弟|姉妹|全員|皆|みんな|一同)$/u.test(prev.surface)) return '同行者を表すで';
      if (/^(?:夢中|無我夢中|本気|全力|大急ぎ|手探り)$/u.test(prev.surface)) return '様態を表すで';
      if (prev.surface === '間' && prev.posDetail1 === '接尾' &&
          tokens[index - 2]?.posDetail1 !== '数') return '相互関係を表すで';
    }
    if (/(?:無料|有料|無償|有償|実費|定額|半額|割引価格|[数〇一二三四五六七八九十百千万億0-9０-９]円)$/u.test(before)) return '費用を表すで';
    if (prev?.posDetail1 === '数' && /^(?:割る|わる|除する)$/u.test(tokens[index + 1]?.baseForm)) return '除数を表すで';
    if (/(?:電話|メール|郵便|書面|口頭|電車|自転車|バス|船|現金|カード|手書き|一括|方式|手法|言語|[A-Za-z])$/u.test(before) ||
        (prev?.pos === '名詞' && prev.posDetail1 !== '固有名詞' && prev.end === tokens[index].start &&
         ParticleRepetitionRule.INSTRUMENT_HEAD.test(prev.surface))) return '手段ので';
    return 'で';
  }

  // 名詞列の先頭の助詞からだけ走査し、記号・除外範囲や別の助詞を越えない。
  private afterNouns(tokens: Token[], index: number): number {
    let end = index + 1;
    while (tokens[end]?.pos === '名詞' && tokens[end - 1].end === tokens[end].start) end++;
    return end;
  }

  // 「を＋名詞句＋に／として」「と＋名詞句＋に」の両端を組で扱う。
  private adjunctEnd(tokens: Token[], index: number): number | undefined {
    const marker = tokens[index];
    if (marker.surface !== 'を' && marker.surface !== 'と') return undefined;
    const end = this.afterNouns(tokens, index);
    const head = tokens[end - 1];
    const tail = tokens[end];
    if (end === index + 1 || tail?.pos !== '助詞' || head.end !== tail.start ||
        !(tail.surface === 'に' || (marker.surface === 'を' && tail.surface === 'として'))) return undefined;
    // 「AをBとして」は「として」自体がBの資格・役割を示す。単なる「に」には中心語が必要。
    if (tail.surface === 'として') return end;
    // 「声を大にして伝える」など、状態を指定してから別の動作に移る句。
    if (marker.surface === 'を' && /^(?:大|小|一つ|一|無|空|一体)$/u.test(head.surface) &&
        tokens[end + 1]?.baseForm === 'する' && tokens[end + 2]?.surface === 'て' &&
        tokens[end + 3]?.pos === '動詞' && tokens[end + 3].posDetail1 === '自立' &&
        tail.end === tokens[end + 1].start && tokens[end + 1].end === tokens[end + 2].start &&
        tokens[end + 2].end === tokens[end + 3].start) return end;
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
    // 「費用を必要とする事業」「登録を必須条件とする講座」も連体節の述語になる。
    if (marker === 'を' && adjacent() && tokens[i].pos === '名詞') {
      const end = this.afterNouns(tokens, index);
      if (tokens[end]?.surface === 'と' && tokens[end + 1]?.baseForm === 'する' &&
          tokens[end - 1].end === tokens[end].start && tokens[end].end === tokens[end + 1].start) i = end + 1;
    }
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
    // 「…する方法をもって」の末尾は目的格ではなく手段を表す。
    if (tail === 'を' && tokens[i + 1]?.surface === 'もっ' && tokens[i + 2]?.surface === 'て' &&
        tokens[i].end === tokens[i + 1].start && tokens[i + 1].end === tokens[i + 2].start) return true;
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
    const next = tokens[index + 1];
    // 「XはYの場合は」「XがYの場合がある」では、内側の条件と外側の主題・主語が別。
    if (prev?.end === tokens[index].start && ParticleRepetitionRule.CONDITION_NOUNS.has(prev.surface) &&
        tokens[index - 2]?.surface === 'の' && tokens[index - 2].end === prev.start) {
      if (marker === 'は') return '条件を表すは';
      const predicate = tokens[index + 1];
      if (marker === 'が' && predicate?.start === tokens[index].end &&
          /^(?:ある|有る|ない|無い)$/u.test(predicate.baseForm)) return '場合の有無を表すが';
    }
    // 「誰か」「どこでも」のように疑問詞と一体になる助詞は人・場所・時点ごとに分ける。
    // 「甲か乙か」など、普通名詞の選択を示す助詞とは区別する。
    if ((marker === 'か' || marker === 'でも') && prev?.end === tokens[index].start &&
        /^(?:誰|だれ|何|なに|どこ|何処|どれ|いつ|どなた|いずれ|どちら)$/u.test(prev.surface)) return '不定語の' + prev.surface + marker;
    if (marker === 'は' && (this.isTemporal(tokens, index) || /(?:日中|昼夜|夜間|日頃|普段)$/u.test(before) ||
        /(?:今日|昨日|明日|先日|当時|以前|今後|今回|前回|次回|この度|本日|当面|当初|これまで|今まで|[0-9０-９〇一二三四五六七八九十](?:年|月|日|年度))$/u.test(before))) return '時を示すは';
    // 旧表記の「行つた日」等では促音を含む過去形が名詞に分割される。
    // 後続の形式名詞や時点を確認し、単に「つ」を含む名詞は除外しない。
    if (/^(?:を|が|に|と)$/u.test(marker) &&
        /^(?:\p{Script=Han}[わな]?|な|あ)つた(?:者|もの|こと|場合|とき|時|日|月|年|後)/u.test(after)) return '旧表記の連体節の' + marker;
    if (marker === 'を' && /^(?:も[つっ]て|経て|経由して)/u.test(after)) return '手段・経路のを';
    // 「をはじめ多くの…」は列挙の起点。「はじめて」など別の語は含めない。
    if (marker === 'を' && next?.start === tokens[index].end && /^(?:はじめ|始め)$/u.test(next.surface) &&
        tokens[index + 2]?.start === next.end &&
        /^(?:名詞|接頭詞|連体詞)$/u.test(tokens[index + 2].pos)) return '列挙の起点のを';
    if (marker === 'を' && /^(?:承知|覚悟|前提)で/u.test(after)) return '前提条件のを';
    if (marker === 'を' && /(?:自信|確信|責任|誇り|余裕|勇気|熱意|敬意|誠意)$/u.test(before) &&
        /^(?:持[っつ]|もっ)て/u.test(after)) return '態度を表すを';
    if (marker === 'を' && /^(?:肩|腕|首|手首|鼻|腰|ひじ)にかけて/u.test(after)) return '付帯動作のを';
    // 「現地を調査中の職員に」の目的語は、後続の本動詞には掛からない。
    if (marker === 'を' && tokens[index + 1]?.posDetail1 === 'サ変接続' &&
        after.startsWith(tokens[index + 1].surface + '中の')) return '連体節のを';
    // 同意を得る動作の目的語と、同意後に実施する動作の目的語は別。
    if (marker === 'を' && /(?:同意|許可|承認|承諾|了解|認可)$/u.test(before) &&
        /^得て(?:\p{Script=Han}|行う|する)/u.test(after)) return '前提条件のを';
    // 人に場所への移動や調査をさせる使役文。後続の使役形も確認する。
    if (marker === 'に' && /(?:員|官|担当者|代理人|従業者|調査者)$/u.test(before) &&
        /^[\p{Script=Han}\p{Script=Katakana}のー]{1,20}に(?:立ち入|入|出向|行|赴|派遣)[^。！？\r\n]{0,48}(?:させ|せる)/u.test(after)) return '使役のに';
    if (marker === 'が' && /^(?:ある|ない)と(?:認め|判断|考え)/u.test(after)) return '引用節のが';
    if (marker === 'が') {
      if (/(?:必要性|可能性|重要性|合理性|妥当性|相当性|危険性|有効性|影響力)$/u.test(before) &&
          /^(?:あ[るりっ]|な[いくか]|認められ|乏し|高[いく]|低[いく])/u.test(after)) return '属性の有無や程度を表すが';
      // 「迷わないほうが」「助けてくれる点が」の後では主節に別の主語を置ける。
      const predicate = tokens[index - 2];
      // 「姉の方が足が速い」では比較対象とその性質を分ける。
      // 人を指す「方」もあるため、後ろに性質を述べる「名詞＋が＋形容詞」などを要する。
      if (predicate?.surface === 'の' && /^(?:ほう|方)$/u.test(prev.surface) &&
          predicate.end === prev.start && prev.end === tokens[index].start && next?.pos === '名詞') {
        const end = this.afterNouns(tokens, index);
        const property = tokens[end + 1];
        if (tokens[end]?.surface === 'が' && tokens[end - 1].end === tokens[end].start &&
            property?.start === tokens[end].end && (property.pos === '形容詞' || property.posDetail1 === '形容動詞語幹')) {
          return '比較・評価のが';
        }
      }
      if (predicate && ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(predicate.pos) &&
          /^(?:ほう|方|あたり|辺り|ところ|点)$/u.test(prev.surface) &&
          predicate.end === prev.start && prev.end === tokens[index].start) return '比較・評価のが';
      // 「顔が赤くなるほど」「涙が出るほど」は主節の程度を補う節。
      for (let i = index + 1; i < tokens.length && i <= index + 5; i++) {
        if (tokens[i].start !== tokens[i - 1].end) break;
        if (i > index + 1 && tokens[i].surface === 'ほど') return '程度を示す節のが';
        if (!ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(tokens[i].pos)) break;
      }
    }
    if (/^に(?:おい|於い)て$/u.test(marker)) return this.niOiteRole('において', tokens, index, before);
    if (/^に(?:おけ|於け)る$/u.test(marker)) return this.niOiteRole('における', tokens, index, before);
    // 「総額から［第六項から第八項までの額］を引く」では範囲の始点と差引元が別。
    // 「入口から裏口から倉庫まで運ぶ」のように、主節の行き先を示す「まで」は含めない。
    if (marker === 'から' &&
        /^(?:(?!から|まで)[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Decimal_Number}々ー]){1,24}まで(?:の|に(?:掲げ|定め|規定|示|記載|列挙))/u.test(after)) {
      return '範囲の始点を表すから';
    }
    // 「甲と乙とから成る」では列挙の終わりと構成の起点が接する。
    if (marker === 'から' && /と$/u.test(before) && /^(?:[な成][りるっ]|構成され)/u.test(after)) return '構成要素のから';
    if (marker === 'と' && /^から(?:[な成][りるっ]|構成され)/u.test(after)) return '並列末尾のと';
    // 「甲と［乙と丙との間］」の内側の対、「甲と乙と合わせて」の合算は外側の列挙と区別する。
    if (marker === 'と' && /^[一-龯ァ-ヺー]{1,8}との間/u.test(after)) return '二者間のと';
    if (marker === 'と' && /^(?:合わ|あわ)せて(?:計|合計|一人|[0-9０-９一二三四五六七八九十]|総)/u.test(after)) return '合算のと';
    // 「地方を視察の途中に市役所を訪問」の最初の「を」は挿入された動作の対象。
    if (marker === 'を' && /^(?:訪問|視察|見学|調査|巡回|移動|旅行|通過|移送|輸送)の(?:途中|途上|際|前後)に/u.test(after)) return '動作の時点を示す節のを';
    if (marker === 'へ' && after.startsWith('の') &&
        /^の[^。、，\r\n]{1,18}(?:や|及び|並びに|又は|若しくは)[^。、，\r\n]{1,18}への/u.test(after)) return '並列前半のへの';
    if (marker === 'と' && /^(?:引き?換え?|交換|引き?替え?|引き?かえ)に/u.test(after)) return '交換相手のと';
    if (marker === 'に' && /^(?:規定する|掲げる|相当する|該当する|応じた|定める|係る|基づ[きく])/u.test(after)) return '参照のに';
    if (this.isRelativeClauseCase(tokens, index)) return '連体節の' + marker;
    if (marker === 'と' && ParticleRepetitionRule.COMPARISON.test(after)) return '比較のと';
    // 「前回とほぼ同等とする」では比較語の前に修飾語があっても後者は判定の結果。
    if (marker === 'と' && prev?.end === tokens[index].start && ParticleRepetitionRule.COMPARISON.test(prev.surface) &&
        next?.start === tokens[index].end && next.pos === '動詞' && next.baseForm === 'する') return '変化の結果を表すと';
    if (marker === 'と' &&
        /^(?:書[いくき]|述べ|伝え|記[さしす]|呼[ぶんび]|答え|読[むんみ]|言[うっい]|思[ういっわ]|認め|定め|考え|扱[ういっ]|称[すし]|見込[むみん]|見な[すし]|みな[すし]|(?:記載|表記|判断|判定|決定|報告|発表|回答|呼称)(?:し|す))/u.test(after)) {
      return '引用のと';
    }
    if (marker === 'という' && /^(?:ふう|風|よう)に/u.test(after)) return '様態のという';
    // 「甲と乙とを」の末尾は、列挙した全体に格助詞を付ける位置。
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
    if (surface === 'は' && /百聞$/u.test(text.slice(Math.max(0, tokens[index].start - 2), tokens[index].start)) &&
        /^一見に(?:しかず|如かず)/u.test(text.slice(tokens[index].end, tokens[index].end + 9))) return true;
    if (surface === 'を' && tokens[index - 1]?.surface === '口' &&
        /^(?:酸っぱ|すっぱ)くして/u.test(text.slice(tokens[index].end, tokens[index].end + 8))) return true;
    if (surface === 'に' && /(?:ご覧|御覧|お目)$/u.test(text.slice(Math.max(0, tokens[index].start - 2), tokens[index].start)) &&
        /^(?:入れる|いれる|かける|掛ける|かかる|掛かる)$/u.test(tokens[index + 1]?.baseForm ?? '')) return true;
    if (surface === 'は' && /(?:背|せ)に(?:腹|はら)$/u.test(text.slice(Math.max(0, tokens[index].start - 4), tokens[index].start)) &&
        /^(?:代|替|か)えられ(?:な|ぬ|ん|ず|ま)/u.test(text.slice(tokens[index].end, tokens[index].end + 6))) return true;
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
    // 「両腕」のように接頭詞と名詞に分割される場合も、目的語全体で照合する。
    const prefix = tokens[index - 2];
    const start = prefix?.pos === '接頭詞' && prefix.end === object.start ? index - 2 : index - 1;
    // 「客を玄関で心を込めて」のように、場所の句が間に入ることもある。
    let outerIndex = start - 1;
    if (tokens[outerIndex]?.surface === 'で' && tokens[outerIndex].end === tokens[start].start) {
      while (outerIndex > 0 && tokens[outerIndex - 1].isNoun() && tokens[outerIndex - 1].end === tokens[outerIndex].start) outerIndex--;
      outerIndex--;
    }
    const outer = tokens[outerIndex];
    if (outer?.surface !== 'を' || outer.pos !== '助詞' || outer.end !== tokens[outerIndex + 1].start ||
        object.end !== tokens[index].start) return false;
    const phrase = text.slice(tokens[start].start, tokens[start].start + 12);
    let end: number | undefined;
    for (const pattern of ParticleRepetitionRule.INSERTED_ACTIONS) {
      const action = pattern.exec(phrase);
      if (action) {
        end = tokens[start].start + action[0].length;
        break;
      }
    }
    if (end === undefined) return false;
    // 後続の本動詞が確認できる場合だけ挿入句とする。記号や除外範囲は越えない。
    for (let i = index + 1; i < tokens.length && i <= index + 12; i++) {
      const token = tokens[i];
      if (token.start !== tokens[i - 1].end || token.pos === '記号') return false;
      if (token.start < end) continue;
      if (/^[おご御]/u.test(token.surface) && /^(?:[おご御][一-龯ぁ-ん]{1,6})(?:にな[るりっれ]|し[てたま]|いたし)/u.test(text.slice(token.start, token.start + 12))) return true;
      if (token.pos === '動詞') return token.posDetail1 !== '非自立';
      if (token.pos !== '副詞' && token.posDetail1 !== 'サ変接続') return false;
    }
    return false;
  }

  // 「機器を固定具を用いて設置する」の二番目の「を」は手段を導く。
  // 手段や条件を表す述語の形と、後続の本動詞を確かめる。
  private actionAdjunctEnd(tokens: Token[], index: number): number | undefined {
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
    if (first.posDetail1 === 'サ変接続' && first.end === tokens[verbIndex + 1]?.start &&
        tokens[verbIndex + 1].baseForm === 'する') {
      verbIndex++;
    }
    const verb = tokens[verbIndex];
    const connector = tokens[verbIndex + 1];
    if (verb.pos !== '動詞' || verb.end !== connector?.start) return undefined;
    let end = verbIndex + 1;
    if (connector.surface === 'こと' && verb.conjugationForm === '基本形' &&
        tokens[end + 1]?.surface === 'なく' && connector.end === tokens[end + 1].start) {
      // 「本人の許可を得ることなく」のような、行わなかった動作を表す節。
      end++;
    } else {
      // 「章を分けて説明する」など、区分を表す対象と動詞を一組で確認する。
      const partition = /^(?:分ける|わける|区切る|改める)$/u.test(first.baseForm) &&
        /^(?:項|章|節|欄|段落|区分|部門|分野|回|時期|日程|時間|場所|会場|班|組|グループ)$/u.test(object.surface);
      const configuration = first.surface === '指定' && /^(?:両方|位置|座標|大きさ|範囲|順序|条件|形式|値|番号|行|列|幅|高さ|方向|寸法)$/u.test(object.surface);
      const means = first.posDetail1 === 'サ変接続' ? /^(?:利用|活用|使用|考慮|勘案)$/u.test(first.surface) :
        /^(?:使う|つかう|用いる|もちいる|含める|ふくめる|除く|のぞく|踏まえる|ふまえる)$/u.test(first.baseForm);
      // 「～を…しながら」も後ろに本動詞を要求する。同じ名詞の重複だけでは区切らない。
      if (connector.posDetail1 !== '接続助詞' ||
          !(connector.surface === 'ながら' || connector.surface === 'て' && (means || partition || configuration))) return undefined;
    }

    // 動詞の補助形式や、読点で区切られた次の節を本動詞として数えない。
    for (let i = end + 1; i < tokens.length && i <= end + 11; i++) {
      const token = tokens[i];
      if (token.start !== tokens[i - 1].end || token.pos === '記号' || token.pos === '接続詞') return undefined;
      // 主節の名詞を修飾する形容詞も区切りにせず、本動詞の直前まで同じ節として扱う。
      if (token.pos === '動詞') return token.posDetail1 === '自立' ? i - 1 : undefined;
      if (token.pos === '形容詞' && token.conjugationForm === '基本形' && tokens[i + 1]?.pos === '名詞') continue;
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
    let topicGroup = 0;
    let subjectGroup = 0;
    let segmentIndex = 0;
    let adjunctEndIndex: number | undefined;
    let actionEndIndex = -1;
    let articleGroup = 0;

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
      if (index > actionEndIndex &&
          (ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(token.pos) || token.pos === '接続詞')) {
        segmentIndex++;
      }

      // 「交差点を通り市道を進む」の連用形が名詞に分かれる場合。後ろの名詞が
      // 格を取ることを確かめ、「通りを」「通りの」など道路名は残す。
      if (token.pos === '名詞' && token.surface === '通り' && prev?.surface === 'を' && prev.end === token.start &&
          sentence.tokens[index + 1]?.pos === '名詞' && sentence.tokens[index + 1].start === token.end) {
        const end = this.afterNouns(sentence.tokens, index);
        if (sentence.tokens[end]?.pos === '助詞' && sentence.tokens[end - 1].end === sentence.tokens[end].start) segmentIndex++;
      }
      if (token.pos !== '助詞') {
        continue;
      }
      // 「を現地確認の上」のような「する」を省いた手順でも、目的語は次の手順と別に数える。
      // 「を」の位置で除外せず、同じ手順内の「図面を書類を確認の上」は検出する。
      const next = sentence.tokens[index + 1];
      // 「安全でも」「管理者が不在の場合は」の条件節の内外で格を共有しない。
      if (prev?.end === token.start && ((token.surface === 'でも' && prev.posDetail1 === '形容動詞語幹') ||
          (token.surface === 'は' && ParticleRepetitionRule.CONDITION_NOUNS.has(prev.surface) &&
            sentence.tokens[index - 2]?.surface === 'の' && sentence.tokens[index - 2].end === prev.start))) {
        segmentIndex++;
      }
      if (token.surface === 'の' && prev?.posDetail1 === 'サ変接続' && prev.end === token.start &&
          next?.start === token.end && next.posDetail1 === '非自立' && /^(?:上|うえ)$/u.test(next.surface) &&
          !/^(?:に|の)$/u.test(sentence.tokens[index + 2]?.surface ?? '')) {
        segmentIndex++;
      }
      // 「申請書を送信後に」のように「する」を省いた手順の前後は別の動作。
      const beforePrev = sentence.tokens[index - 2];
      if (token.surface === 'に' && prev?.surface === '後' && prev.end === token.start &&
          beforePrev?.posDetail1 === 'サ変接続' && beforePrev.end === prev.start) segmentIndex++;
      // 「機材や薬品等の点検や修理」の「等の」で前の列挙が終わる。
      if (token.surface === 'の' && prev?.end === token.start &&
          (prev.surface === 'など' || (prev.surface === '等' && prev.posDetail1 === '接尾'))) coordinationGroup++;
      // 「図・表など著者・出典などを含む資料」の二つの例示群を中黒と名詞境界で区別する。
      // 「資料など書類など」のように単語を重ねるだけの場合は同じ列に残す。
      if (token.surface === 'など' && prev?.end === token.start && next?.start === token.end &&
          /^[がをのに]$/u.test(next.surface) &&
          /[・･][\p{Script=Han}々ァ-ヺー]{1,20}など[\p{Script=Han}々ァ-ヺー]{1,20}[・･][\p{Script=Han}々ァ-ヺー]{1,20}$/u.test(
            documentText.slice(Math.max(0, token.start - 64), token.start))) coordinationGroup++;
      // 「二人とも在宅のときも三人とも留守のときも」は並列した条件ごとの取り立て。
      if (token.surface === 'も' && prev?.end === token.start && /^(?:とき|時|場合|ケース)$/u.test(prev.surface) &&
          beforePrev?.surface === 'の' && beforePrev.end === prev.start) coordinationGroup++;
      // 「第…条の…による…や第…条の…による…」では別の条項を挙げる。
      if (token.surface === 'や' &&
          /^\p{Script=Han}{0,16}第[０-９0-9〇一二三四五六七八九十百千]+[条項号]/u.test(documentText.slice(token.end, token.end + 32))) articleGroup++;
      if (ParticleRepetitionRule.IGNORED_PARTICLES.has(token.surface)) {
        continue;
      }
      // 名詞を挙げる「とか」は「も」と同じく各項目に付く。
      if (token.surface === 'とか' && token.posDetail1 === '並立助詞' &&
          prev?.pos === '名詞' && prev.end === token.start) continue;
      // 「が＋名詞＋で」は次の主語だけを別に数える。他の格まで区切ると
      // 「私が駅で公園で」のような場所の重複を見落とす。
      if (this.endsNominalPredicate(sentence.tokens, index)) subjectGroup++;
      // 「父と母は机と椅子を運ぶ」「紙と布で花と鳥を作る」の「と」は格や主題の前後で別の並列を作る。
      if (token.surface === 'は' || (token.posDetail1 === '格助詞' &&
          /^(?:を|が|に|より|により|によって|へ|で|から)$/u.test(token.surface))) topicGroup++;
      if (index === adjunctEndIndex) continue;
      adjunctEndIndex = this.adjunctEnd(sentence.tokens, index);
      if (adjunctEndIndex !== undefined) continue;
      // 「子供にも大人にも」の並列、「町では図書館で」の話題と場所を区別する。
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

      const actionEnd = this.actionAdjunctEnd(sentence.tokens, index);
      if (actionEnd !== undefined) {
        actionEndIndex = actionEnd;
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
        token.surface === 'に' || token.surface === 'により' || token.surface === 'から' || token.surface === 'へ' ? 80 : 10;
      const after = documentText.slice(token.end, token.end + lookahead);
      // 法令の旧表記では「であつて」の「で」や「又は」の「は」も単独の助詞になり得る。
      if ((token.surface === 'は' && /(?:又|にあ[つっ]て)$/u.test(before)) ||
          (token.surface === 'で' && /^あ[つっ][てた]/u.test(after))) {
        segmentIndex++;
        continue;
      }
      // 「対象となる」「甲と乙を一組とする」の結果や連体修飾を、列挙の「と」と区別する。
      const toRole = token.surface === 'と' && next && token.end === next.start ?
        next.pos === '助詞' && next.surface === 'は' ? '取り立てのとは' :
        token.posDetail1 === '並立助詞' && prev?.isNoun() && prev.surface === next.surface &&
          sentence.tokens[index + 2]?.surface === 'の' ? '同じ名詞を結ぶと' :
        next.pos === '動詞' && (ParticleRepetitionRule.CHANGE_OF_STATE_VERBS.has(next.baseForm) ||
          (next.baseForm === 'する' && /を[一-龯々ァ-ヺー0-9０-９]{1,9}$/u.test(before))) ? '変化の結果を表すと' :
        next.pos === '助詞' && next.surface === 'の' ? '連体修飾のとの' : 'と' : 'と';
      // 「までが」「だけが」など範囲を取り立てる主語は、通常の主格と分ける。
      const subjectPrefix = prev?.pos === '助詞' && prev.posDetail1 === '副助詞' &&
        prev.end === token.start ? prev.surface : '';
      const role = token.posDetail1 === '接続助詞' ? '接続の' + token.surface :
        this.clauseRole(sentence.tokens, index, before, after);
      const key = token.surface === 'による' ? `${role ?? token.surface}${articleGroup}` :
        role ?? (token.surface === 'や' || token.surface === 'など' || token.surface === 'とも' ? `${token.surface}${coordinationGroup}` :
        token.surface === 'が' ? `${subjectPrefix}が${subjectGroup}` :
        token.surface === 'と' ? (toRole === 'と' ? `と${topicGroup}` : toRole) :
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
