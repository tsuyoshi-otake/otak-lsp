/**
 * HomophoneRule
 * 同音異義語の誤用を検出する
 * Feature: remaining-grammar-rules
 * 要件: 4.1, 4.2, 4.3
 */

import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { isTypoInsideBracket, typoBracketRanges } from './typoBracketScope';
import { overlapsDocumentNumber } from '../documentReferences';
import {
  CONTEXTUAL_HOMOPHONE_PATTERNS,
  HOMOPHONE_CONTEXT_LIMIT as CONTEXT_LIMIT,
  HomophonePattern
} from './homophoneContextPatterns';
import { detectSemanticHomophones } from './homophoneSemanticMatcher';
import { verbArgumentHomophones } from './homophoneVerbArguments';
import { documentCaseHomophones } from './homophoneDocumentCases';
import { repeatedCompoundReadings } from './repeatedCompoundReadings';
import { splitCompoundReadings } from './splitCompoundReadings';
import {
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  AdvancedDiagnostic,
  HomophoneError
} from '../../../../shared/src/advancedTypes';

type HomophoneFinding = HomophoneError & { severity?: DiagnosticSeverity };

// 会話文は通常どおり検査し、表記そのものを取り上げた引用・訂正例を除く。
function mentionsSpelling(text: string, start: number, end: number): boolean {
  const right = text.slice(end, end + 80);
  if (/^(?:という|といった)(?:文字|表記|語句|言葉|単語|書き方|誤記|誤変換)/u.test(right)) return true;
  const left = text.slice(Math.max(0, start - 80), start);
  return /[「『“][^」』”\r\n]*$/u.test(left) &&
    /^[^「『“\r\n」』”]*[」』”](?:と(?:いう|いった|ある|書|記|引用)|の?(?:表記|使い方|誤り|誤用|誤変換|用例|例文|書き方|意味)|(?:は|を|が)(?:誤|正|例|引用|訂正|修正))/u.test(right);
}

// 機器が目的語で、数量に続いて準備・設置などの動作を述べている箇所に絞る。
const DEVICE_COUNTER_PATTERN = /(?:サーバー?|端末|パソコン|機器|機械|ルーター?|プリンター?|複合機|モニター|カメラ|装置|車両)を([0-9０-９]+|[〇零一二三四五六七八九十百千万]+)代(?=(?:ずつ)?(?:用意|準備|調達|導入|設置|購入|発注|確保|追加)(?:し|す|さ))/gu;

const HOMOPHONE_ERROR_PATTERNS: ReadonlyArray<[string, HomophonePattern]> = [
  ['意志が低い', {
    correct: ['意識が低い', '志が低い'],
    explanation: '「意志」は決意や意図、「意識」は認識や自覚を意味します'
  }],
  ['移動の辞令', {
    correct: ['異動の辞令'],
    explanation: '人事関連には「異動」を使用します'
  }],
  ['以外に多い', {
    correct: ['意外に多い'],
    explanation: '予想外を表す場合は「意外」を使用します',
    matchesContext: (text, start) => {
      // 「東京以外に多い」のように除外対象が直前にある場合は正しい用法。
      let previous = start - 1;
      while (previous >= 0 && /\s/u.test(text[previous])) previous--;
      return previous < 0 || /[はがも、。！？!?「（(]/u.test(text[previous]);
    }
  }],
  ['意外の人', {
    correct: ['以外の人'],
    explanation: '〜を除いてを表す場合は「以外」を使用します'
  }],
  ['以外', {
    correct: ['意外'],
    explanation: '予想外の事実や結果などを表す場合は「意外な」を使用します',
    matchesContext: (text, start, end) => {
      const after = text.slice(end, end + CONTEXT_LIMIT);
      if (!/^な(?:事実|結果|結末|知らせ|展開|反応|事態|出来事|発見|一面|側面|答え|理由)/u.test(after)) return false;
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      return (start <= CONTEXT_LIMIT && /^[ \t　]*$/u.test(before)) ||
        /(?:[はがもにでと、。！？!?「『（(\r\n]|とても|まったく)[ \t　]*$/u.test(before);
    }
  }],
  ['機械', {
    correct: ['機会'],
    explanation: '参加・出席・応募の機会を表す場合は「機会」を使用します',
    matchesContext: (text, start, end) => {
      const after = text.slice(end, end + CONTEXT_LIMIT);
      if (!/^があれば[、，]?(?:参加|出席|応募)(?:します|したい(?:です)?|しよう(?:と思います)?|する)(?=$|[。！？!?、，\r\n」』）)])/u.test(after)) return false;
      // 「専用の機械」のように機器を特定する修飾句が直前にある場合は対象外。
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      return (start <= CONTEXT_LIMIT && /^[ \t　]*$/u.test(before)) ||
        /[はも、。！？!?「『（(\r\n][ \t　]*$/u.test(before);
    }
  }],
  ['受信', {
    correct: ['受診'],
    explanation: '診察を受けた意味であれば「受診」を使用します',
    matchesContext: (text, start, end) => {
      const after = text.slice(end, end + CONTEXT_LIMIT);
      if (!/^(?:しました|します|した|する)(?=$|[。！？!?、，\r\n」』）)])/u.test(after)) return false;
      // 症状を理由に医療機関へ行く文脈に絞り、通信の受信と区別する。
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const reasonAndClinic = /(?:ので|ため|から|で|て)[、，]?(?:近くの|最寄りの|かかりつけの)?(?:病院|医院|診療所|クリニック)で$/u.exec(before);
      return reasonAndClinic !== null && /(?:風邪|発熱|高熱|熱が出|腹痛|頭痛|体調不良|けが|怪我|症状|痛み)[^\s。！？!?「」『』()（）]*$/u.test(before.slice(0, reasonAndClinic.index));
    }
  }],
  ['決済', {
    correct: ['決裁'],
    explanation: '権限を持つ人や機関の承認を表す場合は「決裁」を使用します',
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      return /(?:上司|上長|責任者|管理者|役員|役職者|社長|部長|課長|所長|取締役|理事長|委員長|委員会|取締役会)(?:の|からの?)$/u.test(before) &&
        /^を(?:得(?:[るたて]|ない|よう|まし|ます|られ)|仰[ぐぎい])/u.test(after);
    }
  }],
  ['対照', {
    correct: ['対象'],
    explanation: '調査を行う相手や範囲を表す場合は「対象」を使用します',
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      // 調査等の範囲として全体を明示した文を拾い、対照群を示す記述と区別する。
      if (!/(?:調査|アンケート|聞き取り|募集|審査|監査|点検)の$/u.test(before)) return false;
      const population = /^は[、，]?(?:全(?:社員|従業員|職員|会員|学生|生徒|利用者|世帯|店舗|拠点|事業所)|(?:参加者|応募者|受講者)全員)/u.exec(after);
      return population !== null && /^(?:です|である|だ|とする|とします)?(?:$|[。！？!?、，\r\n」』）)])/u.test(after.slice(population[0].length));
    }
  }],
  ['保証', {
    correct: ['補償'],
    explanation: '生じた損失や損害を埋め合わせる意味であれば「補償」を使用します',
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      // 損害の原因が明記された箇所に絞り、損失が出ないことの保証などと区別する。
      const loss = /(?:損失|損害|被害)を(?:全額|一部)?$/u.exec(before);
      return loss !== null &&
        /(?:水害|火災|落雷|地震|災害|事故|故障|障害|水漏れ|盗難|破損|汚損|紛失)(?:による|に伴う|で(?:生じた|発生した|被った|受けた))$/u.test(before.slice(0, loss.index)) &&
        /^(?:する|すれ|すべ|し[たてまなよ]|さ[れせ])/u.test(after);
    }
  }],
  ['後悔', {
    correct: ['公開'],
    explanation: '資料や計画を人が見られるようにした意味であれば「公開」が候補です',
    severity: DiagnosticSeverity.Information,
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      // 見せられる内容と、それに続く周囲の反響が同じ文にある場合だけ候補を示す。
      if (!/(?:計画|資料|報告書|仕様書|議事録|調査結果|動画|写真|記事|作品|データ|ソースコード)を$/u.test(before)) return false;
      const transition = /^(?:した(?:ところ|ら|結果)|して(?:から)?|すると|し(?=[、，]))[、，]?/u.exec(after);
      return transition !== null &&
        /^(?:(?:多くの)?(?:読者|視聴者|利用者|ユーザー|参加者)から)?(?:大きな|多くの|予想外の|想定以上の)?(?:反響(?:が(?:あ|寄せられ)|を(?:呼|得))|(?:感想|コメント)が寄せられ)/u.test(after.slice(transition[0].length));
    }
  }],
  ['補習', {
    correct: ['補修'],
    explanation: '建物や機器の傷んだ箇所を直す意味であれば「補修」を使用します',
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      const target = /(?:外壁|内壁|壁面|壁|屋根|天井|床|道路|橋梁|舗装|建物|校舎|設備|配管|機器|装置|機械|車体)([^\s。！？!?、，「」『』（）()]*?)[、，]?$/u.exec(before);
      if (target === null) return false;
      const tail = target[1];
      if (tail === 'を' && before.endsWith('を')) return /^(?:する|すれ|すべ|し[たてまなよ]|さ[れせ])/u.test(after);
      if (tail === 'の' && /^(?:工事|作業)/u.test(after)) return true;

      // 傷みと補修の必要性が同じ文に現れる場合を拾い、授業の補習と区別する。
      const damage = /(?:が(?:剥がれ|はがれ|割れ|破損し|壊れ|故障し|劣化し|崩れ|欠け|傷ん)|に(?:ひび|亀裂)が(?:入り|入っ|生じ|見つかっ))(?:た|て|で)?(?:ため|ので|から)?$/u;
      const repair = /^(?:工事|作業|を(?:業者に)?依頼|[がはも]必要(?:[。！？!?、，\r\n」』）)]|$|で[すしあは]|だ|[にと]な[るりっ]))/u;
      const physicalPart = /(?:外壁|内壁|壁面|屋根|天井|舗装|配管|車体)の$/u.test(before);
      return (physicalPart || damage.test(tail)) && repair.test(after);
    }
  }],
  ['必用', {
    correct: ['必要'],
    explanation: '予約や申請などが手続き上の条件になる意味であれば「必要」を使用します',
    matchesContext: (text, start, end) => {
      const before = text.slice(Math.max(0, start - CONTEXT_LIMIT), start);
      const after = text.slice(end, end + CONTEXT_LIMIT);
      // 行為や手続きの要否を述べる文に絞り、実際に用いる物についての用法と区別する。
      return /(?:予約|申込(?:み)?|申し込み|申請|許可|承認|同意|登録|受講|出席|提出|届出|届け出|手続(?:き)?|確認|支払い|面談)(?:が|は|も)$/u.test(before) &&
        /^(?:$|[。！？!?、，\r\n」』）)]|で(?:す|した|しょう|あ[るりっ]|は)|だ|な(?:の|ら)|[にと]な[るりっ])/u.test(after);
    }
  }],
  ...CONTEXTUAL_HOMOPHONE_PATTERNS,
];

function homophoneError(used: string, start: number, expected: string[], context: string): HomophoneError {
  return {
    used,
    expected,
    reading: '',
    range: {
      start: { line: 0, character: start },
      end: { line: 0, character: start + used.length }
    },
    context
  };
}

/**
 * 同音異義語検出ルール
 */
export class HomophoneRule implements AdvancedGrammarRule {
  name = 'homophone';
  description = '同音異義語の誤用を検出します';

  /**
   * テキストから同音異義語の誤用を検出
   * @param text テキスト
   * @returns 検出された同音異義語エラーのリスト
   */
  detectHomophoneErrors(text: string, tokens: readonly Token[] = []): HomophoneFinding[] {
    const results: HomophoneFinding[] = [];

    for (const [pattern, info] of HOMOPHONE_ERROR_PATTERNS) {
      let index = text.indexOf(pattern);
      while (index !== -1) {
        const end = index + pattern.length;
        if (info.matchesContext === undefined || info.matchesContext(text, index, end)) {
          const finding: HomophoneFinding = homophoneError(pattern, index, info.correct, info.explanation);
          if (info.severity !== undefined) finding.severity = info.severity;
          results.push(finding);
        }
        index = text.indexOf(pattern, index + 1);
      }
    }

    for (const match of text.matchAll(DEVICE_COUNTER_PATTERN)) {
      const count = match[1];
      const used = `${count}代`;
      const start = match.index! + match[0].length - used.length;
      results.push(homophoneError(used, start, [`${count}台`], '機器の台数を表す場合は「台」を使用します'));
    }

    const earlierRanges = new Set(results.map(finding => `${finding.range.start.character}:${finding.range.end.character}`));
    for (const finding of detectSemanticHomophones(text, tokens)) {
      const key = `${finding.start}:${finding.start + finding.word.length}`;
      if (earlierRanges.has(key)) continue;
      earlierRanges.add(key);
      results.push({
        ...homophoneError(finding.word, finding.start, [finding.suggestion], finding.explanation),
        reading: finding.reading,
        severity: finding.severity
      });
    }

    // 活用語尾まで扱った候補と、辞書で語尾を分割した同じ動詞の候補を重ねない。
    const earlierStarts = new Set(results.map(finding => finding.range.start.character));
    for (const { token, preferred, argument } of verbArgumentHomophones(tokens, text)) {
      if (earlierStarts.has(token.start)) continue;
      earlierStarts.add(token.start);
      results.push({
        ...homophoneError(token.surface, token.start, [preferred],
          `「${argument}」に関わる動作であれば「${preferred}」を検討してください。`),
        reading: token.reading,
        severity: DiagnosticSeverity.Information
      });
    }

    return results.filter(item => !mentionsSpelling(text, item.range.start.character, item.range.end.character));
  }

  /**
   * 文法チェックを実行
   * @param tokens トークンリスト
   * @param context ルールコンテキスト
   * @returns 診断情報のリスト
   */
  check(tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const diagnostics: AdvancedDiagnostic[] = [];
    const errors = this.detectHomophoneErrors(context.documentText, tokens);
    const brackets = typoBracketRanges(context);
    const seen = new Set(errors.map(item => item.range.start.character));
    for (const { start, word, preferred, reading } of splitCompoundReadings(tokens, context.documentText)) {
      if (seen.has(start)) continue;
      errors.push({
        ...homophoneError(word, start, [preferred],
          '後ろの動作と漢字の読みから「' + preferred + '」の変換も考えられます。'),
        reading,
        severity: DiagnosticSeverity.Information
      });
      seen.add(start);
    }
    const excluded = (start: number) => isTypoInsideBracket(start, brackets);
    for (const { token, preferred } of repeatedCompoundReadings(tokens, context.documentText, excluded)) {
      if (seen.has(token.start)) continue;
      errors.push({
        ...homophoneError(token.surface, token.start, [preferred],
          'この文書の同じ複合語に「' + preferred + '」という表記もあります。意味が同じか確認してください。'),
        reading: token.reading,
        severity: DiagnosticSeverity.Information
      });
      seen.add(token.start);
    }
    for (const { token, preferred } of documentCaseHomophones(tokens, context.documentText, excluded)) {
      if (seen.has(token.start)) continue;
      errors.push({
        ...homophoneError(token.surface, token.start, [preferred],
          `同じ語の組合せで「${preferred}」が繰り返し使われています。意味が同じか確認してください。`),
        reading: token.reading,
        severity: DiagnosticSeverity.Information
      });
      seen.add(token.start);
    }

    for (const error of errors) {
      if (isTypoInsideBracket(error.range.start.character, brackets) ||
          overlapsDocumentNumber(context.documentText, error.range.start.character, error.range.end.character) ||
          mentionsSpelling(context.documentText, error.range.start.character, error.range.end.character)) continue;
      diagnostics.push(new AdvancedDiagnostic({
        range: error.range,
        message: `同音異義語「${error.used}」の使い方を確認してください。${error.context}`,
        code: 'homophone',
        ruleName: this.name,
        severity: error.severity,
        suggestions: error.expected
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
    return config.enableHomophone;
  }
}
