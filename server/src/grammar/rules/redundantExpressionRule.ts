/**
 * Redundant Expression Rule
 * 冗長表現を検出する
 * Feature: additional-grammar-rules
 * 要件: 1.1, 1.2, 1.3, 1.4, 1.5
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  RedundantExpression
} from '../../../../shared/src/advancedTypes';
import { ADDITIONAL_CONTEXTUAL_REDUNDANCIES, ContextualRedundantPattern } from './redundantExpressionPatterns';
import { SEMANTIC_REDUNDANCIES, SIMPLER_PHRASES } from './redundantPhrasePatterns';

const ADVANCE_MODIFIERS = ['あらかじめ', '予め', '前もって', 'まえもって'];

/**
 * 冗長表現パターンと修正提案
 */
const REDUNDANT_PATTERNS: Map<string, string> = new Map([
  ['馬から落馬', '落馬'],
  ['後で後悔', '後悔'],
  ['一番最初', '最初'],
  ['各々それぞれ', 'それぞれ'],
  ['まず最初に', '最初に'],
  ['過半数を超える', '過半数'],
  ['元旦の朝', '元旦'],
  ['炎天下の下', '炎天下'],
  ['頭頂部の頭', '頭頂部'],
  ['射程距離', '射程'],
  ['製造メーカー', 'メーカー'],
  ['最後の切り札', '切り札'],
  ['思いがけないハプニング', 'ハプニング'],
  ['返事を返す', '返事をする'],
  ['連日続く', '連日'],
  ['日本に来日', '来日'],
  ['あらかじめ予約', '予約'],
  ...ADVANCE_MODIFIERS.flatMap((modifier): Array<[string, string]> => [
    [`${modifier}事前に`, '事前に'],
    [`事前に${modifier}`, '事前に']
  ]),
  ['必ず必要', '必要'],
  ['全て全員', '全員'],
  ['今現在', '現在']
]);

const QUANTITY_DIGITS = '[0-9０-９〇零一二三四五六七八九十百千万億兆]+';
const APPROXIMATE_QUANTITY = new RegExp(
  // 「契約」「予約」などの末尾と区別し、頻度や集計範囲に続く「約」も許す。
  '((?:おおよそ|およそ|だいたい|概ね|おおむね|(?<!\\p{Script=Han})約|(?<=毎[回年月週日時朝晩]|年間|月間|週間|一日平均|合計|延べ|延べ人数|総額)約)' +
  `${QUANTITY_DIGITS}(?:[.,．，]${QUANTITY_DIGITS})*` +
  '(?:か月|カ月|ヶ月|週間|時間|分間|[人円年月日件個本回倍割分秒台冊枚％%])?)' +
  '(?:程度|ぐらい|くらい|ほど)',
  'gu'
);

// 二つの費用表現の間は、配布・提供などの直接目的語に絞る。
const FREE_DISTRIBUTION = new RegExp(
  String.raw`((?:無料|無償)で(?:[おご]?[\p{Script=Han}\p{Script=Katakana}ー]+を)?)` +
  '(?:無料|無償)で?(配布|配付|頒布|提供|交付|貸与|譲渡)' +
  String.raw`(?=する|した|します|して|しな|され|させ|[、。！？!?\r\n]|$)`,
  'gu'
);

// 宛先に続く短い依頼文に絞り、挨拶などで使う改まった言い方にも配慮する。
const FORMAL_REQUEST = new RegExp(
  '(?<=方々|[者員人様]の方|さま|皆さん|各位|自治体|各[社校]|各団体|取引先|[者員様])' +
  'におかれましては' +
  String.raw`(?=[、，,][^。！？!?\r\n]{0,96}(?:ください|お願いします|お願いいたします|お願い申し上げます)(?=[。！？!?\r\n]|$))`,
  'g'
);

/** 文脈に応じて簡潔化できる表現。固定の候補がなければ捕捉群を順に連結する。 */
const CONTEXTUAL_REDUNDANT_PATTERNS: readonly ContextualRedundantPattern[] = [
  {
    pattern: APPROXIMATE_QUANTITY,
    condition: '同じ概数を表している場合'
  },
  {
    pattern: /(?:初めて|はじめて)の(初(?:出張|出勤|登校|参加|挑戦|対面|訪問|出演|出場|登場))(?!者|枠|賞)/g,
    condition: '同じ初回の出来事を指している場合'
  },
  {
    pattern: /(?:再び|ふたたび)(再(?:利用|使用|開(?!発)|稼働|起動|設定|提出|送信|確認|検討|実行|試行|申請))/g,
    condition: '同じ反復を表している場合'
  },
  {
    pattern: /((?:こ|そ|あ)のまま)の(?:状態|形|姿)のまま/g,
    condition: '特定の状態・形・姿を言い分ける必要がない場合'
  },
  {
    pattern: /(開(?:演|会|幕|講|場|館|店|業))(?:の|を)?開始/g,
    condition: '同じ開始を指している場合'
  },
  {
    pattern: /偶然(?:にも|に)?(たまたま|偶々)/g,
    condition: '同じ偶然性を表している場合'
  },
  {
    // 「たまたま偶然の一致に気づいた」など、後ろの「偶然」が名詞となる形は除く。
    pattern: /(たまたま|偶々)偶然(?![のにがをはもとでへかだ性])/g,
    condition: '同じ偶然性を表している場合'
  },
  {
    pattern: /(?<![の\p{Script=Han}])(?:後|あと)で((?:後|あと)から)/gu,
    condition: '同じ時点や順序を指している場合'
  },
  {
    pattern: /(?<![の\p{Script=Han}])(?:後|あと)から((?:後|あと)で)/gu,
    condition: '同じ時点や順序を指している場合'
  },
  {
    pattern: FREE_DISTRIBUTION,
    condition: '同じ配布・提供などの費用を指している場合'
  },
  {
    pattern: FORMAL_REQUEST,
    condition: '案内を短くし、敬意をほかの表現で保てる場合',
    replacement: 'は'
  },
  {
    pattern: /(順序(?:立てて|だてて|を立てて)|順を追って)順(?:番|序)に/g,
    condition: '同じ順序を表している場合'
  },
  {
    pattern: /順(?:番|序)に(順序(?:立てて|だてて|を立てて)|順を追って)/g,
    condition: '同じ順序を表している場合'
  },
  {
    pattern: /((?:終了|終結|閉会)し)て(?:終|お)わ(?:り(ます|ました)|っ(た))(?=[。！？!?」』）\r\n]|$)/g,
    condition: '同じ出来事の終了を指している場合'
  },
  {
    pattern: /(?:終了|終結|閉会)して((?:終|お)わる)(?=[。！？!?」』）\r\n]|$)/g,
    condition: '同じ出来事の終了を指している場合'
  },
  ...ADDITIONAL_CONTEXTUAL_REDUNDANCIES,
  ...SEMANTIC_REDUNDANCIES,
  ...SIMPLER_PHRASES
];

const GODAN_POTENTIAL_ENDINGS = new Map([
  ['う', 'え'], ['く', 'け'], ['ぐ', 'げ'], ['す', 'せ'], ['つ', 'て'],
  ['ぬ', 'ね'], ['ぶ', 'べ'], ['む', 'め'], ['る', 'れ']
]);

// 権限の付与や手続上の許可を、能力を表す可能形に置き換えない。
const AUTHORITY = /(?:国|都|道|府|県|市|区|町|村|地方公共団体|自治体|行政庁|所管庁|大臣|知事|長官|長|委員|委員会|審議会|議会|機関|法人|申請者|本人|代理人|補佐人|弁護人|被告人|請求者|利害関係人|事業者|構成員|職員|会員|当事者|監査役|理事|株主) ?(?:は|が|も)/u;
const PROCEDURE = /(?:許可|承認|認定|指定|選任|委嘱|委任|委託|解任|任命|取消し|撤回|変更|延期|停止|中止|制限|免除|減免|支給|交付|公布|公表|公告|告示|通知|確認|審査|検査|調査|閲覧|縦覧|複写|謄写|策定|決定|制定|改正|設置|提出|請求|申請|報告|届出|申出|出席|議決|行使|実施|処分|徴収|徴求|勧告|命令|指示|要求|開示|異議申立て|訴訟行為を)する$|(?:定める|命ずる|命じる|認める|取り消す|求める|申し込む|申し立てる|申し出る|拒む|講ずる|課す|行う|受ける)$/u;
const PERMISSION_BOUNDARY = /[。！？!?「」『』]/u;
// 申出の相手を明示する文では、権限を持つ人が主語とは限らない。
const PUBLIC_RECIPIENT = /(?:裁判所|審判所|行政庁|官庁|政府|大臣|長官|知事|[市区町村]長|委員会|地方公共団体|都道府県) ?に対し/u;
const MAX_PERMISSION_CONTEXT = 2048;

/** 括弧内の文末で区切らず、権限を付与する本文だけを取り出す。 */
function permissionClause(text: string, end: number): string {
  const limit = Math.max(0, end - MAX_PERMISSION_CONTEXT);
  const pieces: string[] = [];
  const openings: string[] = [];
  let right = end;
  let i = end - 1;
  for (; i >= limit; i--) {
    const c = text[i];
    if (/\s/u.test(c)) break;
    if (c === '）' || c === ')') {
      if (openings.length === 0) pieces.push(text.slice(i + 1, right));
      openings.push(c === '）' ? '（' : '(');
    } else if (c === '（' || c === '(') {
      if (openings[openings.length - 1] !== c) break;
      openings.pop();
      if (openings.length === 0) right = i;
    } else if (openings.length === 0 && PERMISSION_BOUNDARY.test(c)) {
      break;
    }
  }
  if (openings.length === 0 && i + 1 < right) pieces.push(text.slice(i + 1, right));
  return pieces.reverse().join(' ');
}

function expressesPermission(text: string, verb: Token): boolean {
  const clause = permissionClause(text, verb.end);
  // 例外時の上限・下限の変更や、施行に伴う旧様式の暫定利用も許可を表す。
  if (/(?:やむを得ない場合|特別の理由|特別の事情)/u.test(clause) &&
      /まで(?:縮小|延長|短縮|拡大|緩和)する$/u.test(clause)) return true;
  if (/(?:省令|政令|条例|規則|府令)の施行/u.test(clause) &&
      /当分の間.{0,64}(?:使用|利用|適用)する$/u.test(clause)) return true;
  // 許認可を条件に、通常とは異なる取扱いを認める規定。
  if (/(?:承認|許可|認可|同意)を(?:受け|得)て[、，]?[^。]{0,48}(?:と異なる|によらず|に代えて)/u.test(clause)) return true;
  if (/(?:権|権限|権利)を行使する$/u.test(clause)) return true;
  // 主体を省いた法令の条項もある。条文の参照や裁量の条件が同じ節にあれば可能形に直さない。
  if (/(?:(?:第|前)[〇一二三四五六七八九十百千0-9０-９]*[編章節款目条項号]|この法律|当該|の規定に(?:より|よらず|かかわらず)|の定めるところにより|必要があると認めるとき|に限り、)/u.test(clause)) return true;
  if (AUTHORITY.test(clause) && /(?:を置く|をおく|を許す|を拒否する|を提起する|を制限する|を取り消す|を命ずる|を設ける|を委ねる)$/u.test(clause)) return true;
  if (PUBLIC_RECIPIENT.test(clause) && /(?:を求める|を述べる|を申し出る|を申し立てる|を陳述する)$/u.test(clause)) return true;
  // 立会い・拒絶の権利や算入の許容範囲は、手続の対象や条件も併せて確認する。
  if (AUTHORITY.test(clause) && /(?:執行|調査|検査|審理|審問|取調べ|開票|開札)に立ち会う$/u.test(clause)) return true;
  if (/(?:者|人|員|士|官) ?(?:は|が|も)/u.test(clause) &&
      /(?:証言|宣誓|供述|陳述|提出|開示|提示)を(?:拒む|拒否する)$/u.test(clause)) return true;
  if (/(?:範囲内(?:において|で)|限度として|上限として|(?:この|別)表に定める)/u.test(clause) &&
      /(?:(?:算入|合算|通算|控除|繰入れ|加算|計上|充当|振替)する|繰り?越す|振り?替える|繰り?入れる)$/u.test(clause)) return true;
  // 条件を満たす場合だけ認められる会計処理。単に計算できるという機能説明は対象外。
  if (/(?:と認められる|に該当する|と認める)場合に(?:は|限り)[、，]/u.test(clause) &&
      /(?:計上|損金算入|益金算入|控除|合算|算入|適用|償却)する$/u.test(clause)) return true;
  return PROCEDURE.test(clause) && (AUTHORITY.test(clause) ||
    /(?:規定により|に基づき|の定めるところにより|必要があると認めるときは|許可を受けて|承認を得て)/u.test(clause));
}

/** 可能形の「る」の直前までを返す。 */
function potentialStem(verb: Token): string | undefined {
  const surface = verb.surface;
  if (verb.conjugation.startsWith('サ変') && surface.endsWith('する')) {
    return `${surface.slice(0, -2)}でき`;
  }
  if (surface === '来る') return '来られ';
  if (surface === 'くる') return 'こられ';
  if (verb.conjugation.startsWith('一段') && surface.endsWith('る')) {
    return `${surface.slice(0, -1)}られ`;
  }
  if (verb.conjugation.startsWith('五段')) {
    const ending = GODAN_POTENTIAL_ENDINGS.get(surface.slice(-1));
    if (ending !== undefined) return surface.slice(0, -1) + ending;
  }
  return undefined;
}

/**
 * 冗長表現検出ルール
 */
export class RedundantExpressionRule implements AdvancedGrammarRule {
  name = 'redundant-expression';
  description = '冗長表現を検出します';

  /**
   * テキストから冗長表現を検出
   * @param text テキスト
   * @returns 検出された冗長表現のリスト
   */
  detectRedundantExpressions(text: string): RedundantExpression[] {
    const results: RedundantExpression[] = [];

    for (const [pattern, suggestion] of REDUNDANT_PATTERNS) {
      let index = text.indexOf(pattern);
      while (index !== -1) {
        results.push({
          pattern,
          redundantPart: pattern,
          suggestion,
          range: {
            start: { line: 0, character: index },
            end: { line: 0, character: index + pattern.length }
          }
        });
        index = text.indexOf(pattern, index + 1);
      }
    }

    return results;
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const redundantExpressions = this.detectRedundantExpressions(context.documentText);

    for (const expression of redundantExpressions) {
      diagnostics.push(new AdvancedDiagnostic({
        range: expression.range,
        message: `冗長表現「${expression.pattern}」が検出されました。「${expression.suggestion}」に簡潔化できます。`,
        code: 'redundant-expression',
        ruleName: this.name,
        suggestions: [expression.suggestion]
      }));
    }

    for (const { pattern, condition, replacement } of CONTEXTUAL_REDUNDANT_PATTERNS) {
      for (const match of context.documentText.matchAll(pattern)) {
        const [expression, ...parts] = match;
        const candidates = typeof replacement === 'function' ? replacement(parts) : replacement ?? parts.join('');
        const suggestions = typeof candidates === 'string' ? [candidates] : candidates;
        const start = match.index!;
        diagnostics.push(new AdvancedDiagnostic({
          range: { start: { line: 0, character: start }, end: { line: 0, character: start + expression.length } },
          message: `「${expression}」は、${condition}、「${suggestions[0]}」と簡潔に表現できます。`,
          severity: DiagnosticSeverity.Information,
          code: 'redundant-expression',
          ruleName: this.name,
          suggestions
        }));
      }
    }

    // 文末の可能表現に絞り、別の語句や除外範囲をまたいだ一致を避ける。
    const wordyPotential = /ことが(できます|できる)(?=[。！？!?」』）\r\n]|$)/y;
    for (const verb of tokens) {
      if (verb.pos !== '動詞' || verb.posDetail1 !== '自立' || verb.conjugationForm !== '基本形' ||
          verb.surface === 'ある' || verb.surface === 'できる') continue;

      wordyPotential.lastIndex = verb.end;
      const match = wordyPotential.exec(context.documentText);
      if (!match) continue;
      if (match[1] === 'できる' && expressesPermission(context.documentText, verb)) continue;

      const stem = potentialStem(verb);
      if (stem === undefined) continue;
      const suggestion = stem + (match[1] === 'できます' ? 'ます' : 'る');
      diagnostics.push(new AdvancedDiagnostic({
        range: { start: { line: 0, character: verb.start }, end: { line: 0, character: wordyPotential.lastIndex } },
        message: `文脈に応じて「${verb.surface}${match[0]}」を「${suggestion}」と簡潔に表現できます。`,
        severity: DiagnosticSeverity.Information,
        code: 'redundant-expression',
        ruleName: this.name,
        suggestions: [suggestion]
      }));
    }

    return diagnostics;
  }

  /**
   * ルールが有効かどうかを確認
   * @param config 設定
   * @returns 有効な場合true
   */
  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableRedundantExpression;
  }
}
