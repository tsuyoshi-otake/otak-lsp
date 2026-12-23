import { ContextualRedundantPattern, equivalentActions, equivalentModifiers } from './redundantExpressionPatterns';

const ICHIDAN_ENDINGS = 'ました|ます|る|た|て';
const SAHEN_ENDINGS = 'しました|します|する|した|して';
const GODAN_R_ENDINGS = 'りました|ります|った|って|る';
const DIRECTION = '(?:北東|南東|南西|北西|東|西|南|北)';
const COURTEOUS_ACTION = String.raw`(?:お|ご|御)\p{Script=Han}[\p{Script=Han}いきぎしじちにびみりえけせぜてでねべめれ]{0,8}`;

/** 同義語の併置、語義の言い直し、及び同一動作を表す連結述語。 */
export const SEMANTIC_REDUNDANCIES: readonly ContextualRedundantPattern[] = [
  equivalentModifiers('連日', '毎日', '連日', '同じ日々の繰り返しを表している場合'),
  equivalentModifiers('両者|両方', '双方', '双方', '同じ二者を指している場合'),
  equivalentModifiers('無休で', '休まず', '無休で', '同じ営業期間を指している場合'),
  equivalentModifiers('口頭で', '口で', '口頭で', '同じ伝達手段を指している場合'),
  equivalentActions('実証|立証', '(?:実際に)?証明', SAHEN_ENDINGS),
  equivalentActions('抜粋', '(?:一部を)?抜き出', 'しました|します|した|して|す'),
  equivalentActions('複写|複製', 'コピー', SAHEN_ENDINGS),
  equivalentActions('帰社|帰宅|帰校|帰国', '戻', GODAN_R_ENDINGS),
  equivalentActions('獲得|取得|入手', '手に入れ', ICHIDAN_ENDINGS),
  equivalentActions('着席', '(?:席|座席)に(?:座|すわ)', GODAN_R_ENDINGS),
  equivalentActions('入室', '(?:部屋|室内)に入', GODAN_R_ENDINGS),
  equivalentActions('延長', '長く', SAHEN_ENDINGS),
  equivalentActions('口論|口げんか|口喧嘩', '言い争', 'いました|います|った|って|う', true),
  equivalentActions('完敗', '(?:完全に)?敗れ', ICHIDAN_ENDINGS),
  equivalentActions('同席', '同じ(?:席|卓|テーブル)に(?:着|つ)', 'きました|きます|いた|いて|く'),
  {
    pattern: /無人で[、，,]?(?:誰|だれ)も(?:い|居)ない(?=[\p{Script=Han}\p{Script=Katakana}])/gu,
    replacement: '無人の',
    condition: '同じ場所に誰もいないことを表す場合'
  },
  {
    pattern: /無人で[、，,]?(?:誰|だれ)も(?:い|居)ない(?=[。！？!?]|$)/g,
    replacement: '無人だ',
    condition: '同じ場所に誰もいないことを表す場合'
  },
  {
    pattern: /余分な(余剰)|(?:足りない|不足している)(不足分)/g,
    condition: '同じ過不足を表している場合'
  },
  {
    pattern: /(?:外国|海外|国外)から(?:の)?(輸入)|(?<![の\p{Script=Han}])下(?:に|へ)(落下)/gu,
    condition: '動作が含む方向を指している場合'
  },
  {
    pattern: /高温の(熱い)|低温の(冷たい)|(高価な)(?:値段|価格)の高い|(安価な)(?:値段|価格)の安い/g,
    condition: '同じ性質を表している場合'
  },
  {
    pattern: /(?:自分|自ら)で(自習|自炊)|(?:永久|永遠)に(永続)/g,
    condition: '動作が持つ意味を言い直している場合'
  },
  {
    pattern: /(?:前例の(?:ない|無い)|かつてない)(?:[、，,])?((?:空前|未曾有)の)/g,
    condition: '同じ前例のなさを表している場合'
  },
  {
    // 「と」の後が伝達や判断の述語なら、伝えられる内容を「事実無根」だけで表せる。
    pattern: /(事実無根)の根拠の(?:ない|無い)(話|うわさ|噂|情報)(?=(と(?:説明|発表|報告|判断|認定)(?:し|する|され))?)/g,
    replacement: ([state, subject, reporting]) => {
      const suggestion = `${state}の${subject}`;
      return reporting ? [suggestion, state] : suggestion;
    },
    condition: '同じ情報の根拠を述べている場合'
  },
  {
    pattern: /([日週月年])(?:ごと|毎)に毎\1|毎([日週月年])(?:\2)(?:ごと|毎)に/g,
    replacement: ([before, after]) => `毎${before ?? after}`,
    condition: '同じ頻度を表している場合'
  },
  {
    pattern: /(?:事前に|前もって|あらかじめ|予め)(予告)|(?:真ん中|まんなか)の(中央)/g,
    condition: '時点や位置を一つの表現で伝える場合'
  },
  {
    pattern: /(旧式の)(?:古い|ふるい)(方式|形式|型式|規格|仕組み)/g,
    condition: '同じ方式の古さを表す場合'
  },
  {
    pattern: /睡眠を(?:取|と)って(眠(?:りました|ります|った|って|る))/g,
    condition: '同じ睡眠を指している場合'
  },
  {
    pattern: /(?:電気|電流)を(?:通|とお)さない(不導体|絶縁体)/g,
    condition: '同じ電気的な性質を指している場合'
  },
  {
    pattern: /(半円形)の半分の円|二者択一で((?:二つ|ふたつ|[2２]つ)の(?:案|選択肢|候補|提案)から(?:一つ|ひとつ|[1１]つ)を選)/g,
    condition: '同じ形や選択条件を指している場合'
  },
  {
    pattern: new RegExp(`(?<!\\p{Script=Han})(${DIRECTION})の方角の\\1(?!\\p{Script=Han}|寄り)`, 'gu'),
    condition: '同じ方向を指している場合'
  },
  {
    pattern: /(長期間にわたる)長い期間の|(短期間にわたる)短い期間の/g,
    condition: '同じ期間を指している場合'
  },
  {
    pattern: /全額を(?:残|余)さず(全額)|(未返済の)[、，,]?(?:まだ)?(?:返|かえ)していない|(未払いの)[、，,]?(?:まだ)?支払っていない/g,
    condition: '同じ支払状況を指している場合'
  },
  {
    pattern: /(全滅して)(?:一|[1１])(?:つ|個|本|匹|株|人)も残ら(なかった|ない)/g,
    replacement: ([, ending]) => ending === 'なかった' ? '全滅した' : '全滅する',
    condition: '同じ集団が全滅したことを表す場合'
  }
];

const SIMPLE_SAHEN: Readonly<Record<string, string>> = {
  行う: 'する', 行った: 'した', 行って: 'して', 行います: 'します', 行いました: 'しました', 行わない: 'しない'
};

/** 意味を保てる条件、活用、依頼の丁寧さを添えて簡潔な書き方を提案する。 */
export const SIMPLER_PHRASES: readonly ContextualRedundantPattern[] = [
  {
    pattern: /(?<![の\p{Script=Han}])(前に)[、，,]?(?:前もって|まえもって|あらかじめ|予め)(?!予約|事前に)/gu,
    condition: '同じ準備期限を指している場合'
  },
  {
    pattern: /の(変更|修正|更新|交換|登録|調整|点検|確認)を(行いました|行います|行った|行って|行う|行わない)/g,
    replacement: ([action, ending]) => `を${action}${SIMPLE_SAHEN[ending]}`,
    condition: '前の語が動作の対象を指している場合'
  },
  {
    pattern: /(場合|とき)であっても/g,
    replacement: ([context]) => `${context}でも`,
    condition: '譲歩の意味を保って条件を短く伝える場合'
  },
  {
    pattern: /(いただ|頂)くことが可能です(?=[。！？!?]|$)/g,
    replacement: ([action]) => `${action}けます`,
    condition: '可能な行動を直接伝える場合'
  },
  {
    pattern: new RegExp(`(?<=${COURTEOUS_ACTION})(?:いただ|頂)きますよう[、，,]?お願い(?:申し上げ|いたし|致し)ます`, 'gu'),
    replacement: 'ください',
    condition: '改まった依頼を短く伝える場合'
  },
  {
    pattern: /((?:振り|払い|申し|書き|組み)込)みを行わない/g,
    replacement: ([action]) => `${action}まない`,
    condition: '動作の制限を直接伝える場合'
  },
  {
    pattern: /(ます)でしょう(か)(?=[。！？!?]|$)/g,
    condition: '丁寧さを保ちながら質問を短く伝える場合'
  },
  {
    pattern: new RegExp(
      String.raw`(?<=(?:際|とき|場合|時)は[、，,]?[^。！？!?、，,\r\n]{0,32}${COURTEOUS_ACTION})` +
      '(?:いただ|頂)く必要があります(?=[。！？!?]|$)', 'gu'
    ),
    replacement: 'ください',
    condition: '必要な行動を直接の依頼として伝える場合'
  }
];
