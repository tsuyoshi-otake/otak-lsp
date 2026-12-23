import { Token } from '../../../../shared/src/types';
import {
  AdvancedDiagnostic,
  AdvancedGrammarRule,
  AdvancedRulesConfig,
  RuleContext,
  Sentence
} from '../../../../shared/src/advancedTypes';

const SUBJECT_PARTICLES = new Set(['は', 'が', 'も']);
const HUMAN_PRONOUNS = new Set(['私', 'わたし', '僕', '俺', '彼', '彼女', 'あなた', '君']);
const PERSON_NOUN = /(?:人|者|員|長|師|さん|さま|様|氏|君|くん)$|^(?:父|母|兄|姉|弟|妹|夫|妻|生徒|学生|子供|子ども)$/;
const NAME_SUFFIX = /(?:さん|さま|様|氏|君|くん)$/;
const BRACKETS = /[「」『』（）()]/;

/** 助詞に隣接する名詞列から、動作主になりうる人物名・人称・役割名を取り出す。 */
function getActorBefore(tokens: Token[], particleIndex: number): string | undefined {
  let end = tokens[particleIndex].start;
  let name = '';
  let isPersonalName = false;
  for (let i = particleIndex - 1; i >= 0; i--) {
    const token = tokens[i];
    if (token.pos !== '名詞' || token.end !== end) {
      break;
    }
    name = token.surface + name;
    end = token.start;
    isPersonalName ||= token.posDetail2 === '人名';
  }

  if (isPersonalName || HUMAN_PRONOUNS.has(name) || PERSON_NOUN.test(name)) {
    return name.replace(NAME_SUFFIX, '') || name;
  }
  return undefined;
}

/** 読点で分かれた別々の動作に、異なる人物が明示されているかを確認する。 */
function hasCompetingActors(sentence: Sentence): boolean {
  if (!sentence.text.trimEnd().endsWith('。') || BRACKETS.test(sentence.text)) {
    return false;
  }

  let previousActor: string | undefined;
  let actor: string | undefined;
  let hasVerb = false;
  for (const [i, token] of sentence.tokens.entries()) {
    if (token.surface === '、' || token.surface === '，' || token.surface === '。') {
      if (actor && hasVerb) {
        if (previousActor && actor !== previousActor) {
          return true;
        }
        previousActor = actor;
      }
      actor = undefined;
      hasVerb = false;
    } else if (token.pos === '助詞' && SUBJECT_PARTICLES.has(token.surface) && !hasVerb) {
      actor ??= getActorBefore(sentence.tokens, i);
    } else if (token.pos === '動詞') {
      hasVerb = true;
    }
  }
  return false;
}

/** 単独の依頼・予定・感想などを避け、目的語を伴う過去の行為に絞る。 */
function reportsActionWithoutActor(sentence: Sentence, text: string): boolean {
  if (!/[ただ]。$/.test(text) || BRACKETS.test(text)) {
    return false;
  }

  const { tokens } = sentence;
  let index = tokens.length - 1;
  if (tokens[index]?.surface !== '。') {
    return false;
  }
  index--;
  while (tokens[index]?.pos === '助動詞') {
    index--;
  }
  return tokens[index]?.pos === '動詞' &&
    tokens.some(token => token.pos === '助詞' && token.surface === 'を') &&
    !tokens.some(token => token.pos === '助詞' && SUBJECT_PARTICLES.has(token.surface));
}

/** 文脈で動作主が曖昧になる場合を検出する。 */
export class MissingSubjectRule implements AdvancedGrammarRule {
  name = 'missing-subject';
  description = '複数の動作主のうち誰が行ったか曖昧な文を検出します';

  check(_tokens: Token[], context: RuleContext): AdvancedDiagnostic[] {
    const { sentences, documentText } = context;
    const diagnostics: AdvancedDiagnostic[] = [];

    for (let i = 1; i < sentences.length; i++) {
      const sentence = sentences[i];
      const previous = sentences[i - 1];
      const trimmedStart = sentence.text.trimStart();
      const text = trimmedStart.trimEnd();
      const start = sentence.start + (sentence.text.length - trimmedStart.length);

      // 別の段落やMarkdownの箇条書き・表セルの間で動作主を引き継がない。
      const gap = documentText.slice(previous.end, start);
      if (previous.end > start || !/^[\t \u3000]*$/.test(gap) ||
          !reportsActionWithoutActor(sentence, text) || !hasCompetingActors(previous)) {
        continue;
      }

      diagnostics.push(new AdvancedDiagnostic({
        range: {
          start: { line: 0, character: start },
          end: { line: 0, character: start + text.length }
        },
        message: '直前の文に複数の動作主がいます。この文の動作主を明示すると分かりやすくなります',
        code: 'missing-subject',
        ruleName: this.name
      }));
    }
    return diagnostics;
  }

  isEnabled(config: AdvancedRulesConfig): boolean {
    return config.enableMissingSubject;
  }
}
