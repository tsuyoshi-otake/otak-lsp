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
    '今日', '昨日', '明日', '今朝', '今晩', '翌日', '当日', '前日', '翌朝',
    '週末', '週明け', '月末', '月初', '年末', '年始', '年明け',
    '昼休み', '夏休み', '冬休み', '春休み', '連休',
    '今週', '来週', '先週', '今月', '来月', '先月', '今年', '来年', '昨年'
  ]);
  private static readonly PURPOSE_NOUNS = new Set(['ため', '為', '仕上げ', '手始め', 'お礼', 'お祝い', '記念']);
  private static readonly CONDITION_NOUNS = new Set(['場合', 'ケース']);
  private static readonly CHANGE_OF_STATE_VERBS = new Set(['なる', '成る', '化す', '化する']);
  private static readonly RESULT_NOUNS = new Set(['まま', 'っぱなし', 'っ放し']);
  private static readonly INDIRECT_QUESTION_FORMS = ['かどうか', 'か否か'];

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

  private isTemporalNi(tokens: Token[], index: number): boolean {
    const particle = tokens[index];
    const noun = tokens[index - 1];
    if (particle.surface !== 'に' || noun?.pos !== '名詞' || noun.end !== particle.start) return false;

    if (ParticleRepetitionRule.TIME_NOUNS.has(noun.surface) || /^[月火水木金土日]曜(?:日)?$/u.test(noun.surface) ||
        (noun.posDetail1 === '接尾' && noun.posDetail2 === '副詞可能' && /^[時後末]$/u.test(noun.surface))) {
      return true;
    }

    const modifier = tokens[index - 2];
    if (noun.surface === '先' && modifier?.surface !== 'の' && modifier?.pos !== '名詞') return true;
    if (modifier?.end !== noun.start) return false;
    if (ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(modifier.pos) &&
        /^(?:前|うち)$/u.test(noun.surface)) return true;
    return modifier.pos === '名詞' &&
      ((modifier.posDetail1 === '数' && /^[時日月年]$/u.test(noun.surface)) ||
        (noun.posDetail1 === '接尾' && noun.surface === '日'));
  }

  private niRole(tokens: Token[], index: number, before: string): string {
    if (this.isTemporalNi(tokens, index) ||
        /(?:日のうち|週のうち|(?:出勤|退勤|就寝|開会|開始|終了|提出|出発|食事)前)$/u.test(before)) {
      return '時を表すに';
    }
    const particle = tokens[index];
    const prev = tokens[index - 1];
    if (prev?.pos !== '名詞' || prev.end !== particle.start) return 'に';
    if (ParticleRepetitionRule.PURPOSE_NOUNS.has(prev.surface)) return '目的を表すに';
    if (ParticleRepetitionRule.CONDITION_NOUNS.has(prev.surface)) return '条件を表すに';
    if (prev.posDetail1 === '形容動詞語幹') return '様態を表すに';
    const next = tokens[index + 1];
    if (next?.pos === '動詞' && next.start === particle.end) {
      if (next.baseForm === '限る') return '限定を表すに';
      if (next.baseForm === 'する' && ParticleRepetitionRule.RESULT_NOUNS.has(prev.surface)) return '状態を表すに';
    }
    return 'に';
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
    const niIndex = surface === 'に' ? index : index - 2;
    const hand = tokens[niIndex - 1];
    const verb = tokens[niIndex + 3];
    // 「手に汗を握る」の格助詞を別に扱う。「水」との取り違えは慣用句の検査に任せる。
    return hand?.surface === '手' && verb?.pos === '動詞' &&
      (verb.baseForm === '握る' || verb.baseForm === 'にぎる') &&
      /^手に(?:汗|あせ|水)を$/u.test(text.slice(hand.start, verb.start));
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
    let segmentIndex = 0;

    for (let index = 0; index < sentence.tokens.length; index++) {
      const token = sentence.tokens[index];
      const prev = index > 0 ? sentence.tokens[index - 1] : undefined;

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
      if (ParticleRepetitionRule.PREDICATE_BOUNDARY_POS.has(token.pos) || token.pos === '接続詞') {
        segmentIndex++;
      }

      if (token.pos !== '助詞') {
        continue;
      }
      if (ParticleRepetitionRule.IGNORED_PARTICLES.has(token.surface)) {
        continue;
      }
      // 「子供にも大人にも」の並列、「町では図書館で」の話題と場所を区別する。
      const next = sentence.tokens[index + 1];
      // 「児童を対象に調査を行う」などの前置きと、本動詞の目的語を区別する。
      if (token.surface === 'を' && /^(?:対象|中心|基準|契機|機会|参考|もと|基)に/u.test(
        documentText.slice(token.end, token.end + 4))) continue;
      if (next?.pos === '助詞' && token.end === next.start && (next.surface === 'も' ||
          (next.surface === 'は' && (token.surface === 'で' || token.surface === 'に')))) {
        continue;
      }
      // 「～ずに」「～では」はそれぞれ手段や話題の助詞と役割が異なる。
      if (prev?.end === token.start &&
          ((token.surface === 'に' && prev.surface === 'ず' && prev.pos === '助動詞') ||
           (token.surface === 'は' && prev.pos === '助詞' && ['に', 'で'].includes(prev.surface)))) continue;
      if (this.isQuotedToken(token, documentText) || this.isIndirectQuestionParticle(token, documentText) ||
          this.isIdiomParticle(sentence.tokens, index, documentText) ||
          isHonorificNaruParticle(token, next, documentText)) {
        continue;
      }

      // 「がが」「をを」などの二重助詞は基本ルールで検出するため、ここでは重複して報告しない
      if (prev && prev.pos === '助詞' && prev.surface === token.surface) {
        continue;
      }

      // 「窓口や支店で保険や年金を扱う」のように、格助詞を挟む並列は別に数える。
      if (token.posDetail1 === '格助詞') coordinationGroup++;
      // 配分・様態と、時・目的・行き先など役割の異なる「に」は別に数える。
      if (token.surface === 'に' && (token.posDetail1 === '副詞化' ||
          (prev?.posDetail1 === '接尾' && prev.end === token.start && /^(ごと|毎)$/u.test(prev.surface)))) continue;
      const before = documentText.slice(Math.max(0, token.start - 10), token.start);
      // 「対象となる」の結果と「AとBとの関係」の連体修飾を、名詞を並べる「と」と区別する。
      const toRole = token.surface === 'と' && next && token.end === next.start ?
        next.pos === '動詞' && ParticleRepetitionRule.CHANGE_OF_STATE_VERBS.has(next.baseForm) ? '変化の結果を表すと' :
        next.pos === '助詞' && next.surface === 'の' ? '連体修飾のとの' : 'と' : 'と';
      const key = token.surface === 'や' ? `や${coordinationGroup}` :
        token.surface === 'と' ? toRole :
        token.surface === 'で' && /(?:電話|メール|郵便|電車|自転車|バス|現金|カード|手書き)$/u.test(before) ? '手段ので' :
        token.surface === 'で' && /(?:一瞬|短時間|分間|時間|秒間)$/u.test(before) ? '所要時間ので' :
        token.surface === 'は' && /(?:日間|週間|か月間|年間)$/u.test(before) ? '期間のは' :
        token.surface === 'に' ? this.niRole(sentence.tokens, index, before) : token.surface;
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
