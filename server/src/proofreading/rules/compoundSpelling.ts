import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 読みや字形の近い文字を方向付きで登録する。「受診」「開場」など、別の意味が
// 成立する組合せはここで扱わず、述語や項が分かる同音異義語の規則に委ねる。
const confusions: Readonly<Record<string, string>> = {
  動: '働', 納: '脳', 子: '士', 末: '未', 検: '険', 換: '感', 荷: '可',
  先: '咲', 監: '観', 成: '正', 列: '烈', 関: '管', 文: '分', 入: '人',
  挿: '掃', 除: '徐', 新: '心', 旧: '厩', 害: '涯', 度: '土', 幅: '服',
  縮: '宿', 開: '会', 信: '進', 理: '里', 管: '菅', 施: '市', 時: '自',
  限: '現', 囲: '以', 当: '等', 担: '短', 間: '感', 給: '究', 練: '恋',
  館: '感', 散: '参', 順: '純', 験: '険', 習: '週', 認: '任', 査: '差',
  設: '説', 備: '微', 請: '清', 返: '変', 示: '視', 徴: '微',
};
const terms = [
  '起動 作動 移動 活動 変動 格納 納入 収納 端末 週末 月末 行末 文末 検索 検証 点検 検査 変換 交換',
  '拡張子 識別子 演算子 端子 負荷 出荷 宛先 送信先 参照先 接続先 保存先 勤務先 連絡先 振込先',
  '監視 監査 構成 作成 編成 生成 配列 系列 関数 関係 構文 論文 公文書 挿入 入力 削除 更新 復旧',
  '障害 被害 災害 解像度 精度 速度 増幅 圧縮 短縮 展開 開始 開発 送信 発信 管理 処理 整理',
  '所管 保管 管轄 実施 実験 体験 試験 経験 時刻 期限 上限 制限 範囲 担当 担任 分担 負担 期間 時間',
  '補給 給付 供給 訓練 練習 児童館 体育館 美術館 図書館 飛散 分散 着順 手順 順序 講習 研修 予習',
  '確認 承認 調査 審査 設備 設定 整備 準備 申請 要請 返信 表示 掲示 特徴',
].join(' ').split(' ');

// 変換候補は起動時に一度だけ作る。複数の復元先を持つものは自動で棄却する。
const variants = new Map<string, string | null>();
for (const word of terms) {
  for (let i = 0; i < word.length; i++) {
    for (const wrong of confusions[word[i]] ?? '') {
      const key = word.slice(0, i) + wrong + word.slice(i + 1);
      variants.set(key, variants.has(key) ? null : word);
    }
  }
}
for (const word of terms) variants.set(word, null);
const lengths = [...new Set(terms.map(word => word.length))].sort((a, b) => b - a);

// 単独で成立する語や、長い複合語の境界にできる別語を誤記と決め付けない。
const ambiguous = new Set('作働 観視 送進 変信 収脳 人力 発進 時感 期感 管数 自間 設微'.split(' '));
const suffix = /^(?:者|先|中|済|元|時|日|月|率|数|側|用|性|等|課|表|書|部|版|後|前|内|外|点|欄|式|法|型|値|量|条件|業務|方法|情報|機能|装置|形式|処理|間隔|予定|結果|時期|手続|計画|対象|状況|場所|設定)/u;
const boundary = /^(?:$|[をはにでとがのへもやか、。！？「」『』（）\s]|から|まで|し[たてまな]|する|され|でき)/u;

export function checkCompoundSpelling(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const { text, bracketDetector, bracketRanges, checkInBrackets, offsetToPosition } = ctx;
  const result: ProofreadingDiagnostic[] = [];
  const protectedOffsets = new Set<number>();
  for (const token of tokens) {
    if (token.posDetail1 !== '固有名詞' && !(token.isNoun() && token.surface.length >= 2 &&
        token.reading && token.reading !== '*')) continue;
    // 既知語を横切る二字を避ける。送り仮名を含む別語も分割しない。
    for (let p = token.start; p < token.end; p++) protectedOffsets.add(p);
  }
  function report(start: number, end: number, preferred: string, message: string) {
    if (!checkInBrackets && bracketDetector.isInsideBracket(start, bracketRanges)) return;
    result.push({ code: 'kana-usage', severity: DiagnosticSeverity.Information, message,
      range: { start: offsetToPosition(start), end: offsetToPosition(end) }, suggestions: [preferred] });
  }

  for (const match of text.matchAll(/[一-龯]{2,}/gu)) {
    const run = match[0], start = match.index!, end = start + run.length;
    const right = text.slice(end, end + 6);
    if (!boundary.test(right)) continue;
    // 複合名詞の語尾と助詞の間での二度打ち。地名・期間・数詞や畳語を除く。
    const last = run.slice(-1);
    if (run.length >= 3 && last === run[run.length - 2] && /^[をがのはへにもでと]/u.test(right) &&
        !/[一二三四五六七八九十百千万億兆年月日時分秒人県市区町村郡国島駅大小中上下左右前後各倍半々]/u.test(last) &&
        !protectedOffsets.has(end - 1) && !/[一二三四五六七八九十百千万億]$/u.test(run.slice(-3, -2))) {
      report(end - 2, end, last, '複合語の末尾の漢字が重複していないか確認してください。');
      continue;
    }
    for (let i = 0; i < run.length - 1; i++) {
      for (const size of lengths) {
        if (i + size > run.length) continue;
        const word = run.slice(i, i + size);
        const preferred = variants.get(word);
        if (!preferred || ambiguous.has(word)) continue;
        if (i + size < run.length && !suffix.test(run.slice(i + size, i + size + 5))) continue;
        const changed = start + i + [...word].findIndex((c, k) => c !== preferred[k]);
        if (protectedOffsets.has(changed)) continue;
        report(start + i, start + i + size, preferred, '熟語に読みや形の近い別の漢字を入力していないか確認してください。');
        i += size - 1;
        break;
      }
    }
  }
  return result;
}
