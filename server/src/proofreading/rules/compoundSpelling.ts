import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

// 読みや字形の近い文字を方向付きで登録する。「受診」「開場」など、別の意味が
// 成立する組合せはここで扱わず、述語や項が分かる同音異義語の規則に委ねる。
const confusions: Readonly<Record<string, string>> = {
  動: '働', 納: '脳', 子: '士', 末: '未', 検: '険', 換: '感', 荷: '可苛',
  先: '咲崎', 監: '観', 成: '正', 列: '烈', 関: '管', 文: '分', 入: '人',
  挿: '掃', 除: '徐', 新: '心', 旧: '厩', 害: '涯', 度: '土席', 幅: '服',
  縮: '宿', 開: '会', 信: '進', 理: '里', 管: '菅', 施: '市', 時: '自',
  限: '現', 囲: '以', 当: '等', 担: '短', 間: '感', 給: '究', 練: '恋',
  館: '感官', 線: '綿', 散: '参', 順: '純', 験: '険', 習: '週', 認: '任', 査: '差',
  設: '説', 備: '微', 請: '清', 返: '変', 示: '視', 徴: '微',
  未: '末', 休: '体', 体: '休', 付: '仕', 持: '待', 待: '持', 千: '干', 干: '千',
  白: '自', 自: '白', 太: '大', 大: '犬', 土: '士', 浜: '兵', 清: '精晴', 天: '夭',
  緑: '録', 録: '緑', 銀: '根', 果: '菓', 察: '案', 段: '投', 貸: '貨', 貨: '貸',
  貝: '見', 鳥: '烏', 遠: '園', 池: '地', 聞: '間', 午: '牛', 玉: '王', 傘: '笠',
  札: '礼', 教: '救', 会: '合', 挙: '拳', 筆: '笹', 晴: '清', 版: '板', 論: '輪',
  明: '朋', 蔵: '臓', 電: '雷', 書: '暑', 場: '揚状', 園: '遠圃', 器: '噐', 機: '幾',
  便: '使', 断: '段', 証: '正', 役: '没', 署: '暑', 院: '員',
  案: '安', 援: '緩', 根: '恨', 足: '是', 旅: '族', 歩: '渉', 題: '提', 刻: '劾',
  橋: '矯', 靴: '鞄', 絵: '給', 識: '織', 課: '果', 税: '説',
  雨: '宇', 貯: '著', 両: '量', 賃: '沈', 料: '科',
};
const terms = [
  '起動 作動 移動 活動 変動 格納 納入 収納 端末 週末 月末 行末 文末 検索 検証 点検 検査 変換 交換',
  '拡張子 識別子 演算子 端子 負荷 出荷 宛先 送信先 参照先 接続先 保存先 勤務先 連絡先 振込先',
  '監視 監査 構成 作成 編成 生成 配列 系列 関数 関係 構文 論文 公文書 挿入 入力 削除 更新 復旧',
  '障害 被害 災害 解像度 精度 速度 増幅 圧縮 短縮 展開 開始 開発 送信 発信 管理 処理 整理',
  '所管 保管 管轄 実施 実験 体験 試験 経験 時刻 期限 上限 制限 範囲 担当 担任 分担 負担 期間 時間',
  '補給 給付 供給 訓練 練習 児童館 体育館 美術館 図書館 飛散 分散 着順 手順 順序 講習 研修 予習',
  '確認 承認 調査 審査 設備 設定 整備 準備 申請 要請 返信 表示 掲示 特徴',
  '未満 未定 未来 未着 未完成 未使用 年末 期末 末尾 休憩 休日 休息 昼休 休暇 休業 休校',
  '体育 体操 身体 体重 体調 体温 受付 付近 送付 配付 持参 持続 所持 持込 待合室 待機 期待',
  '千円 千人 千万 干物 干潮 白紙 白線 白色 空白 自転車 自動車 自宅 自由 自然 自信 自習',
  '大切 大型 大事 大学 大会 大雨 太陽 太平洋 太鼓 土曜日 土地 土産 土台 砂浜 海浜 浜辺',
  '清掃 清潔 清算 清水 清涼 晴天 天気 天候 天井 天体 緑色 緑地 緑茶 記録 録音 録画 収録',
  '銀行 銀行員 銀座 結果 成果 果物 効果 荷物 貨物 手荷物 観察 警察 診察 視察 考察',
  '階段 手段 段階 値段 段落 温度 湿度 角度 高度 態度 制度 程度 強度 貸出 貸切 貨幣',
  '貝殻 小鳥 野鳥 遠足 遠方 電池 池畔 新聞 午前 午後 正午 玉子 傘立 改札 教室 教育',
  '会議 会計 開会 閉会 選挙 鉛筆 出版 印刷版 結論 議論 理論',
  '博物館 資料館 科学館 水族館 映画館 公民館 遊園地 動物園 植物園 保育園 幼稚園',
  '駐車場 駐輪場 運動場 飛行場 野球場 体育祭 競技場 交差点 地下鉄 新幹線 高速道路',
  '携帯電話 固定電話 電話番号 電子書籍 電子辞書 電子機器 電話帳 充電器 充電池 乾電池',
  '冷蔵庫 冷凍庫 冷房機 洗濯機 炊飯器 掃除機 加湿器 換気扇 洗面所 玄関先 食料品',
  '説明書 証明書 請求書 申請書 報告書 領収書 契約書 診断書 参考書 作業所 事務所',
  '小学校 中学校 大学院 就職活動 研究室 説明会 展示会 講演会 発表会 図書室',
  '販売機 自動販売機 券売機 精算機 改札機 複写機 印刷機 乾燥機 食洗機 発電機',
  '地平線 水平線 境界線 停止線 車線 直線 曲線 赤外線 紫外線 信号線 地下道',
  '記念館 本館 別館 会館 大使館 領事館 音楽館 図書館分館 資料室 展示室 講義室',
  '遊歩道 自転車道 歩道橋 横断歩道 信号機 消火器 火災報知器 防災用品 救急車',
  '市役所 区役所 町役場 村役場 郵便局 郵便番号 郵便物 郵便受 消防署 警察署 税務署',
  '診断 健康診断 診断結果 診療所 総合病院 大学院生 証明写真 証明手続 証明番号',
  '身分証 本人確認書 身分証明書 在学証明書 在職証明書 卒業証明書 納税証明書',
  '公共施設 公共交通機関 運転免許証 住民基本台帳 電子申請書 利用申請書 登録申請書',
  '案内 提案 立案 起案 原案 法案 応援 支援 援助 救援 後援 屋根 根元 根拠 根本 大根',
  '不足 満足 足跡 手足 旅行 旅館 旅費 旅客 旅券 散歩 徒歩 歩道 歩行 歩数 進歩',
  '宿題 課題 問題 話題 出題 題名 表題 検討課題 説明 解明 照明 証明 明確 判明',
  '遅刻 刻印 彫刻 時刻表 橋脚 鉄橋 革靴 絵本 絵画 意識 知識 標識 課税 納税 税金 消費税',
  '春休 夏休 秋休 冬休 朝休 夜休 中休 運動会 天気予報 天気図 週間予報 研究発表 公園 庭園 庭園灯',
  '図鑑 郵便 野球 眼鏡 番組 手袋 運動 発表 図書 文具 衣服 洋服 切手 給食',
  '降雨 降雨日数 降雨量 雨量 貯水 貯水槽 貯水池 貯蔵 貯蓄 車両 両側 運賃 賃金 家賃 入場 退場 入場券',
  '送付先 提出先 申請先 相談先 届出先 発送先 配送先 移転先 手数料 使用料 利用料 授業料 受講料 有効期間 受付期間 登録期間',
].join(' ').split(' ');

// 変換候補は起動時に一度だけ作る。複数の復元先を持つものは自動で棄却する。
const variants = new Map<string, string | null>();
function* spellings(word: string) {
  for (let i = 0; i < word.length; i++) {
    for (const wrong of confusions[word[i]] ?? '') {
      yield word.slice(0, i) + wrong + word.slice(i + 1);
    }
    if (i + 1 < word.length) {
      const left = word.slice(0, i);
      const right = word.slice(i + 1);
      if (word[i] !== right[0]) yield left + right[0] + word[i] + right.slice(1);
      if (i > 0) yield left + word[i] + word[i] + right;
    }
  }
}

function index(indexed: Map<string, string | null>, word: string) {
  for (const key of spellings(word)) {
    const previous = indexed.get(key);
    indexed.set(key, previous === undefined || previous === word ? word : null);
  }
}
for (const word of terms) index(variants, word);
// 識別子や帳票の前の「登録」で末尾だけを落とした形。一字の補完を任意の名詞に広げない。
for (const ending of ['番号', '記号', '証明書', '申請書', '年月日', '情報', '内容', '手続']) {
  variants.set('登' + ending, '登録' + ending);
}
for (const word of terms) variants.set(word, null);
const lengths = [...new Set([...variants.keys()].map(word => word.length))].sort((a, b) => b - a);

// 単独で成立する語や、長い複合語の境界にできる別語を誤記と決め付けない。
const ambiguous = new Set('作働 観視 送進 変信 収脳 人力 発進 時感 期感 管数 自間 設微 王子 干人 干万 合計 合議 自線 白信 士地 白由 正果 清天 白綿 本官 別官 会官'.split(' '));
const suffix = /^(?:者|先|中|済|元|時|日|月|率|数|側|用|性|等|課|表|書|部|版|後|前|内|外|点|欄|式|法|型|値|量|館|祭|札|室|券|所|員|台|色|車|事項|項目|内容|条件|業務|方法|情報|機能|装置|形式|処理|間隔|予定|結果|時期|手続|計画|対象|状況|場所|設定)/u;
const boundary = /^(?:$|[をはにでとがのへもやかだなさ、。！？「」『』（）\s]|から|まで|し[たてまなかそ]|する|され|でき|だけ|あれ)/u;
const nounEnd = /^[をはにでとがのへもや]/u;

// 同じ文書で同じ助詞を伴う普通名詞が複数回出たときだけ、未知の熟語にも候補を作る。
// 二字の転置で「社会」と「会社」のように別の語になる場合は既知語の保護を優先する。
function documentVariants(ctx: ProofreadingRuleContext, tokens: readonly Token[]) {
  const counts = new Map<string, number>();
  const local = new Map<string, Map<string, string | null>>();
  for (let i = 1; i < tokens.length; i++) {
    const word = tokens[i - 1], particle = tokens[i];
    if (!particle.isParticle() || particle.surface.length !== 1 || !nounEnd.test(particle.surface) || word.end !== particle.start ||
        !word.isNoun() || word.posDetail1 !== '一般' && word.posDetail1 !== 'サ変接続' ||
        !/^[一-龯]{2,4}$/u.test(word.surface) || !ctx.text.startsWith(word.surface + particle.surface, word.start) ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(word.start, ctx.bracketRanges)) continue;
    const key = word.surface + particle.surface;
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count !== 2) continue;
    const map = local.get(particle.surface) ?? new Map();
    index(map, word.surface);
    map.set(word.surface, null);
    local.set(particle.surface, map);
  }
  return local;
}

export function checkCompoundSpelling(ctx: ProofreadingRuleContext, tokens: readonly Token[]): ProofreadingDiagnostic[] {
  const { text, bracketDetector, bracketRanges, checkInBrackets, offsetToPosition } = ctx;
  const result: ProofreadingDiagnostic[] = [];
  const local = documentVariants(ctx, tokens);
  const protectedOffsets = new Set<number>();
  const singleNames = new Set<number>();
  const beforeSuffix = new Map<number, number>();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.posDetail1 !== '固有名詞' && !(token.isNoun() && token.surface.length >= 2 &&
        token.reading && token.reading !== '*')) continue;
    // 熟語の中間が人名や別の名詞になることがある。復元候補が接尾辞の末尾に
    // 一致する場合だけ、前後に分割された名詞を一つの語として扱う。
    const left = tokens[i - 1], right = tokens[i + 1];
    if (token.posDetail1 === '固有名詞' && token.surface.length === 1) singleNames.add(token.start);
    if (left?.isNoun() && left.end === token.start &&
        right?.posDetail1 === '接尾' && right.start === token.end &&
        (token.surface.length === 1 && /^(?:書|館|場|室|機|器|庫|局)$/u.test(right.surface) ||
          // 「郵／使番／号」のように未登録の一字と接尾辞が残った場合。
          token.surface.length === 2 && token.posDetail1 === '一般' && left.baseForm === '*' &&
          left.surface.length === 1 && /^(?:号|館|室|局|書)$/u.test(right.surface) ||
          // 「正明」が人名になる場合、証明の種類または書類の取り扱いを表す文脈を要求する。
          token.surface === '正明' && right.surface === '書' && left.posDetail1 !== '固有名詞' &&
          (/^(?:身分|在学|在職|卒業|納税|所得|資格|残高|登録|居住|就労|出生|本人|加入|受講|発行)$/u.test(left.surface) ||
            /^[のを](?:提出|交付|発行|有効期限|申請|取得|提示|原本)/u.test(text.slice(right.end, right.end + 6))))) {
      beforeSuffix.set(token.start, right.end);
    }
    // 既知語を横切る二字を避ける。送り仮名を含む別語も分割しない。
    for (let p = token.start; p < token.end; p++) protectedOffsets.add(p);
  }
  function report(start: number, end: number, preferred: string, message: string) {
    if (!checkInBrackets && bracketDetector.isInsideBracket(start, bracketRanges)) return;
    result.push({ code: 'kana-usage', severity: DiagnosticSeverity.Information, message,
      range: { start: offsetToPosition(start), end: offsetToPosition(end) }, suggestions: [preferred] });
  }

  // 「混む」は自動詞。目的語に続く連用形や、内部へ向かう複合動詞では「込む」を検討する。
  for (let i = 1; i < tokens.length; i++) {
    const first = tokens[i - 1], second = tokens[i], particle = tokens[i - 2];
    if (second.baseForm !== '混む' || !second.isVerb() || first.end !== second.start ||
        !text.startsWith(first.surface + second.surface, first.start)) continue;
    const transitive = particle?.surface === 'を' && particle.end === first.start &&
      first.isVerb() && first.conjugationForm === '連用形' && /\p{Script=Han}/u.test(first.surface);
    if (transitive || /^(?:読み|書き|打ち|取り|吸い|差し|組み|振り|申し|踏み|滑り|投げ|引き|飛び|走り|入り|押し|埋め|煮|黙り|閉じ|落ち)$/u.test(first.surface)) {
      report(second.start, second.start + 1, '込', '複合動詞で中に入れることや動作の程度を表す場合は「込む」と書きます。');
    }
  }

  for (const match of text.matchAll(/[一-龯]{2,}/gu)) {
    const run = match[0], start = match.index!, end = start + run.length;
    const right = text.slice(end, end + 6);
    const holiday = /[春夏秋冬朝昼夜中]体$/u.test(run);
    if (!boundary.test(right) && !(holiday && right.startsWith('み'))) continue;
    // 「計時」は競技などで使う独立した名詞。時刻を示す器具の種類が付くときに限る。
    if (run.endsWith('計時') &&
        /(?:掛け|置き|目覚まし|目覚し|目ざまし|腕|懐中|柱|壁|砂|鳩|花|大)計時$/u.test(text.slice(Math.max(0, end - 8), end))) {
      report(end - 2, end, '時計', '時刻を示す器具の名称なら「時計」と書きます。');
      continue;
    }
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
        const preferred = variants.has(word) ? variants.get(word) :
          i === 0 && size === run.length ? local.get(right[0])?.get(word) : undefined;
        if (!preferred || ambiguous.has(word)) continue;
        // 「水平面」とも読める場合は、海や空の描写でのみ「水平線」を提案する。
        if (word === '水平綿') {
          const context = (text.slice(Math.max(0, start - 20), start).split(/[。！？\s]/u).pop() ?? '') +
            text.slice(end, end + 20).split(/[。！？\s]/u)[0];
          if (!/海|沖|船|波|港|岬|浜|空|夕日|朝日|太陽|彼方|島影/u.test(context) ||
              /垂直|角度|平行|傾き|交差|投影|測量/u.test(context)) continue;
        }
        // 「負担等」「試験等」など、既知の名詞に付いた列挙の接尾辞を保持する。
        if (word.endsWith('等') && protectedOffsets.has(start + i)) continue;
        if (i + size < run.length && !suffix.test(run.slice(i + size, i + size + 5)) && run.slice(i + size, i + size + 1) !== '役') continue;
        const offset = [...word].findIndex((c, k) => c !== preferred[k]);
        const changed = start + i + offset;
        if ((word === '入状' || word === '車量') && protectedOffsets.has(start + i) && !singleNames.has(start + i)) continue;
        if (preferred.length > size && protectedOffsets.has(start + i)) continue;
        const repeated = word.length > preferred.length;
        // 重複した二文字のうち一方だけが既知語に属する場合、余分な方だけを除く。
        const internal = preferred.length > size ||
          beforeSuffix.get(changed) === start + i + size && (offset > 0 || word === '正明書');
        // 一字だけ人名として切り出された場合は、独立した熟語として助詞や活用が続くか調べる。
        const splitName = i === 0 && size === 2 && size === run.length && offset === 1 && singleNames.has(changed) &&
          !protectedOffsets.has(start) && (!start || /[をはにでとがのへもやいた、。]/u.test(text[start - 1])) &&
          (nounEnd.test(right) || /^(?:だ|する|し[てたま])/u.test(right));
        const splitSuffix = size >= 3 && !protectedOffsets.has(start + i) && i + size === run.length &&
          /(?:[場館園室]|日数)$/u.test(preferred) && nounEnd.test(right);
        if (!internal && !splitName && !splitSuffix && protectedOffsets.has(changed) && (!repeated || protectedOffsets.has(changed - 1))) continue;
        if (!repeated && word[offset + 1] !== preferred[offset + 1] &&
            !splitSuffix && size === preferred.length && protectedOffsets.has(changed + 1)) continue;
        report(start + i, start + i + size, preferred, '熟語の漢字や文字の順序、重複を確認してください。');
        i += size - 1;
        break;
      }
    }
  }
  return result;
}
