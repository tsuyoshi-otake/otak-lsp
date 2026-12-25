export interface NounContext {
  surface?: string;
  nominal?: boolean;
  preceding?: (particles: string, head: RegExp) => boolean;
  left: string;
  leftClause: string;
  right: string;
  afterCase: string;
  afterAdjunct: string;
  afterCaseGoalPredicate: string;
  joinedStem?: boolean;
  nominalAction?: { modifier: string; action: string; requirePredicate: boolean };
}

// 語義の根拠は同じ節の格関係・複合語の境界・意味分野を組み合わせる。
// 語幹の末尾で照合するため、辞書にない製品名や機関名が付いても同じ規則が使える。
// 語そのものと直接結び付く手掛かりだけを再利用する。単なる近接語や
// 除外条件、複合語に固有の条件から単独の連語を組み立てない。
export type Clue = ((context: NounContext) => boolean) & {
  modifier?: RegExp;
  relation?: RegExp;
  particles?: string;
};
export type Frame = readonly Clue[];
export interface NounEntry {
  reading: string;
  alternatives: readonly string[];
  word: string;
  meaning: string;
  frames: readonly Frame[];
}

export function noun(reading: string, alternatives: string, word: string, meaning: string, ...frames: Frame[]): NounEntry {
  return { reading, alternatives: alternatives.split(' ').filter(Boolean), word, meaning, frames };
}

// 同じ読みの語でも、格を共有できる表記には一方向の推定を適用しない。
export function from(...words: string[]): Clue {
  return context => context.surface !== undefined && words.includes(context.surface);
}

// 複合語の末尾の名詞と格を照合する。手段や相手を挟むときも新たな節は越えない。
export function caseHead(particles: string, pattern: RegExp): Clue {
  const re = new RegExp('(?:' + pattern.source + ')$', 'u');
  return context => context.preceding?.(particles, re) ?? false;
}

export function prefix(pattern: RegExp): Clue {
  const re = new RegExp('(?:' + pattern.source + ')$', 'u');
  return Object.assign((context: NounContext) => re.test(context.leftClause), { modifier: pattern });
}

export function suffix(pattern: RegExp): Clue {
  const re = new RegExp('^(?:' + pattern.source + ')', 'u');
  return context => re.test(context.right);
}

export function attribute(pattern: RegExp): Clue {
  const re = new RegExp('(?:' + pattern.source + ')(?:の|への|に対する|についての|に関する)$', 'u');
  return Object.assign((context: NounContext) => re.test(context.leftClause), { modifier: pattern });
}

// 「市民研修講師を招く」「市民研修の講師が招かれる」のように、複合語と
// 連体修飾で共通の中心語を使う。分野と動作の両方が合う場合のみ根拠にする。
export function governedBy(modifier: RegExp, verb: RegExp): Frame {
  const head = new RegExp('(?:' + modifier.source + ')' +
    '(?:の|[でもへと]の|向けの|用の|からの|に関する|についての|のための|に必要な|に対する)?$', 'u');
  // 活用する述語は語幹、名詞化した動作は形態素全体で照合する。
  const wholeAction = new RegExp('^(?:' + verb.source + ')$', 'u');
  const related = predicate('をはもが', verb);
  const object = transitive(verb);
  const field: Clue = context => head.test(context.nominalAction?.modifier ?? context.leftClause);
  const linked: Clue = context => {
    const event = context.nominalAction;
    if (event && !wholeAction.test(event.action)) return false;
    return (event && !event.requirePredicate) || related(context) || object(context);
  };
  return [Object.assign(field, { modifier }), Object.assign(linked, { relation: verb, particles: 'をはもが' })];
}

export function argument(pattern: RegExp, particle = 'を'): Clue {
  // 直前の目的語・主語が対象。短い副詞や手段・相手を表す補語は間に入ってよい。
  const re = new RegExp('(?:' + pattern.source + ')' + particle +
    '(?:も|は)?(?:さらに|速やかに|大幅に|一時(?:的に)?|改めて|ゆっくりと?|すっかり|徐々に|[一-龯ぁ-ん]{1,8}ながら|[一-龯ァ-ヺー]{1,12}(?:で|から|までに|に|へ)?)?$', 'u');
  return context => re.test(context.leftClause);
}

export function predicate(particles: string, pattern: RegExp): Clue {
  const re = new RegExp('^(?:' + pattern.source + ')', 'u');
  const test: Clue = context => particles.includes(context.right.charAt(0)) &&
    (re.test(context.afterCase) || (context.afterAdjunct !== '' && re.test(context.afterAdjunct)));
  return Object.assign(test, { relation: pattern, particles });
}

// 「話を弟に聞かせる」と「話を聞かせる」は、聞き手が明示されても同じ対象を取る。
export function transitive(pattern: RegExp): Clue {
  const direct = predicate('を', pattern);
  const re = new RegExp('^(?:' + pattern.source + ')', 'u');
  return Object.assign((context: NounContext) => direct(context) || re.test(context.afterCaseGoalPredicate),
    { relation: pattern, particles: 'を' });
}

export function near(pattern: RegExp): Clue {
  return context => pattern.test(context.leftClause) || pattern.test(context.right.split(/[、，]/u, 1)[0]);
}

// 読点をまたぐ話題は、同じ節にある対象と述語がともに一致したときの補足に限定する。
export function topic(pattern: RegExp): Clue {
  return context => pattern.test(context.left);
}

export function excludes(pattern: RegExp): Clue {
  const present = near(pattern);
  return context => !present(context);
}

export const action = suffix(/す[るれべ]|し(?:[たてまなよ、，]|始め|続け|直[しす]|終え|つつ|$)|さ[れせ]/u);
export const passive = suffix(/され/u);
