/** 文脈上の重なりと、元の対象や活用を保つ簡潔化候補。 */
export interface ContextualRedundantPattern {
  pattern: RegExp;
  condition: string;
  replacement?: string | ((parts: readonly string[]) => string | [string, ...string[]]);
}

const DIGIT_OR_UNIT = '[0-9０-９〇零一二三四五六七八九十百千万億]';
const NUMBER = `(?<!${DIGIT_OR_UNIT})(${DIGIT_OR_UNIT}+)`;
const SAHEN = '(?:点検|調査|検査|確認|清掃|洗浄|測定|整備|換気|撮影|分析|集計|交換|記録|審査|検討|説明)';
const EQUIPMENT = '(?:水槽|機器|器具|設備|施設|装置|車両|室内|窓|床|排水口|工具|部品|配管)';

const SAHEN_ENDINGS: Readonly<Record<string, string>> = {
  る: 'する', た: 'した', て: 'して', ます: 'します', ました: 'しました', ません: 'しません',
  ない: 'しない', なかった: 'しなかった',
  う: 'する', った: 'した', って: 'して', います: 'します', いました: 'しました',
  す: 'する', する: 'する', した: 'した', して: 'して', します: 'します', しました: 'しました', しません: 'しません',
  さない: 'しない', さなかった: 'しなかった',
  ります: 'します', りました: 'しました', く: 'する', いた: 'した', いて: 'して', きます: 'します', きました: 'しました'
};

const ENDING_FORMS = Object.keys(SAHEN_ENDINGS).sort((a, b) => b.length - a.length).join('|');
const DECREASE_ENDINGS: Readonly<Record<string, string>> = {
  しました: '減りました', します: '減ります', しません: '減りません',
  した: '減った', して: '減って', しない: '減らない', する: '減る'
};
const PERFORM_ENDINGS: Readonly<Record<string, string>> = {
  す: '行う', した: '行った', します: '行います', しました: '行いました'
};

/** 同じ意味の修飾語に挟まれた読点も置換範囲に含める。 */
export function equivalentModifiers(first: string, second: string, replacement: string, condition: string): ContextualRedundantPattern {
  return { pattern: new RegExp(`(?:${first})[、，,]?(?:${second})|(?:${second})[、，,]?(?:${first})`, 'g'), replacement, condition };
}

/** 「～して、同じ動作」と「～し＋同じ動作」の前半を残し、後半の活用をサ変動詞に移す。 */
export function equivalentActions(
  action: string, secondStem: string, endings: string, keepParticleCandidate = false
): ContextualRedundantPattern {
  return {
    pattern: new RegExp(`(${action})(を)?し(?:て[、，,]?)?(?:${secondStem})(${endings})`, 'g'),
    condition: '一つの動作を指している場合',
    replacement: ([noun, particle, ending]) => {
      const verb = SAHEN_ENDINGS[ending];
      const suggestion = noun + verb;
      return keepParticleCandidate && particle ? [suggestion, noun + particle + verb] : suggestion;
    }
  };
}

export const ADDITIONAL_CONTEXTUAL_REDUNDANCIES: readonly ContextualRedundantPattern[] = [
  equivalentModifiers('無言で', '黙って', '黙って', '沈黙を一つの表現で伝える場合'),
  equivalentModifiers('誤って', '間違って', '誤って', '同じ誤りを指している場合'),
  equivalentModifiers('互いに|お互いに', '相互に', '互いに', '同じ相互関係を指している場合'),
  equivalentModifiers('(?:一人|独り|ひとり|[1１]人)で', '単独で', '単独で', '同じ単独行動を指している場合'),
  equivalentModifiers('それぞれ', '各自で', '各自で', '同じ人を指している場合'),
  equivalentModifiers('下記に', '以下に', '以下に', '同じ箇所を指している場合'),
  equivalentModifiers('直ちに|ただちに', '(?:すぐ|直ぐ)に', '直ちに', '同じ時点を指している場合'),
  equivalentModifiers('等間隔に', '同じ間隔で|一定の間隔で', '等間隔に', '同じ間隔を指している場合'),
  equivalentModifiers('まとめて|ひとまとめに', '一括で|一括して', '一括で', '同じまとめ方を指している場合'),
  equivalentActions('押印|捺印', '印を押', 'しました|します|した|して|す'),
  equivalentActions('追記|加筆', '書き(?:加|くわ)え', 'ました|ます|る|た|て'),
  equivalentActions('返却|返納', '返', 'しました|します|した|して|す'),
  equivalentActions('通過', '通り過ぎ', 'ました|ます|る|た|て'),
  equivalentActions('試着', '着てみ', 'ました|ます|る|た|て'),
  equivalentActions('試食', '食べてみ', 'ました|ます|る|た|て'),
  {
    pattern: /暗く(暗転)|明るく(明転)/g,
    condition: '同じ照明の変化を指している場合'
  },
  {
    pattern: /(同時に)同時進行で|同時進行で(同時に)/g,
    condition: '同じ同時進行を指している場合'
  },
  {
    pattern: /両方の(両端|両側|両面)|(片方)の一方(?=[だのをにはでが、。]|$)/g,
    condition: '同じ対象の両側や片側を指している場合'
  },
  {
    pattern: new RegExp(`${NUMBER}つの\\1(項目|種類|条件|要件|地点|団体|部門|分類)`, 'g'),
    condition: '同じ数を表している場合'
  },
  {
    pattern: new RegExp(`${NUMBER}(度目|回目)の\\1(度目|回目)`, 'g'),
    replacement: ([amount, , unit]) => amount + unit,
    condition: '同じ回を指している場合'
  },
  {
    pattern: /(未使用の)[、，,]?(?:まだ)?(?:使|つか)っていない|(未開封の)[、，,]?(?:まだ)?(?:開|あ)けていない/g,
    condition: '同じ使用・開封状態を指している場合'
  },
  {
    pattern: new RegExp(`の(完了|終了)を終え(${ENDING_FORMS})`, 'g'),
    replacement: ([action, ending]) => `を${action}${SAHEN_ENDINGS[ending]}`,
    condition: '同じ作業の終了を指している場合'
  },
  {
    pattern: /隣り?合って(隣接)|隣接して(隣り?合)/g,
    condition: '同じ位置関係を指している場合'
  },
  {
    pattern: /(半分に)半減(しました|します|しません|した|して|しない|する)/g,
    replacement: ([amount, ending]) => amount + DECREASE_ENDINGS[ending],
    condition: '同じ減少量を指している場合'
  },
  {
    pattern: /(訃報|速報|通知)の(?:知らせ|通知)/g,
    condition: '同じ連絡を指している場合'
  },
  {
    pattern: /売り?切れて(完売)|戻して(復元)|中止して(取りやめ|取?止め)/g,
    condition: '同じ結果を指している場合'
  },
  {
    pattern: /(封を開け)て開封し(ました|ます|なかった|ない|た|て)/g,
    condition: '同じ開封を指している場合'
  },
  {
    pattern: /徒歩で(歩(?:きました|きます|いた|いて|かない|く))/g,
    condition: '一つの移動手段を指している場合'
  },
  {
    pattern: /([\p{Script=Han}\p{Script=Katakana}ー]{1,12})(団体|企業|会社|学校|委員|選手|会員|国)の(全て|すべて)の\2/gu,
    replacement: ([modifier, group, total]) => `${total}の${modifier}${group}`,
    condition: '同じ集団の全体を指している場合'
  },
  {
    pattern: /(?<!の)(?:前に|前へ)(前進)|(?<!の)(?:後ろに|後ろへ)(後退)|(?:新たに|新規に)(新設)|(優先)的に優先/g,
    condition: '同じ動作や方向を指している場合'
  },
  {
    pattern: /手書きで(手で書(?:きました|きます|いた|いて|く))|(遠隔)でリモート(操作|制御|監視|接続)/g,
    condition: '同じ手段を指している場合'
  },
  {
    pattern: /無色で[、，,]?色が(?:付|つ)いていない(?=[。！？!?]|$)/g,
    condition: '色がない状態を表す場合',
    replacement: '無色だ'
  },
  {
    pattern: /不在で[、，,]?((?:その場|現場)に(?:い|居)な(?:かった|い))/g,
    condition: '同じ場所にいないことを表す場合'
  },
  {
    pattern: /(直後)の(?:すぐ|直ぐ)(?:後|あと)(に|から|まで)|(直前)の(?:すぐ|直ぐ)(?:前|まえ)(に|から|まで)/g,
    condition: '同じ時点を指している場合'
  },
  {
    pattern: /((?:円|球)形の)(?:丸|まる)い|(?:丸|まる)い((?:円|球)形の)/g,
    condition: '同じ形を表している場合'
  },
  {
    pattern: /((?:出航|出発|出港|入場|入店|開始|受付|申請|提出|点検|作業)前に[\p{Script=Han}\p{Script=Katakana}ーのを]{0,30})事前に/gu,
    condition: '同じ準備期限を指している場合'
  },
  {
    pattern: new RegExp(`(${EQUIPMENT})の(${SAHEN})を(?:実施|実行)し(ました|ます|た|て)`, 'g'),
    replacement: ([object, action, ending]) => `${object}を${action}し${ending}`,
    condition: '作業を直接伝える場合'
  },
  {
    pattern: new RegExp(`について(${SAHEN})を行(いました|います|った|って|う)`, 'g'),
    replacement: ([action, ending]) => `を${action}${SAHEN_ENDINGS[ending]}`,
    condition: '作業とその対象を直接伝える場合'
  },
  {
    pattern: /する(?:ようにしてください|ことをお願いします)/g,
    replacement: 'してください',
    condition: '直接的な依頼として伝える場合'
  },
  {
    pattern: /への(交換|変更|移行|切り替え)が可能です(?=[、。！？!?]|$)/g,
    replacement: ([action]) => `に${action}できます`,
    condition: '可能な行動を直接伝える場合'
  },
  {
    pattern: /((?:もう|あと)一度)繰り返(す|した|します|しました)/g,
    replacement: ([count, ending]) => count + PERFORM_ENDINGS[ending],
    condition: 'もう一回の実行を指している場合'
  },
  {
    pattern: /(場合|とき)において(は)/g,
    condition: '条件を短く伝える場合'
  },
  {
    pattern: /(いただ|頂)くこと(?:は|が)可能でしょうか/g,
    replacement: ([verb]) => `${verb}けますか`,
    condition: '丁寧な依頼を短く伝える場合'
  }
];
