import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';
import { checkWordUsageContext } from './wordUsageContext';
import { checkCivicUsage } from './civicUsage';
import { checkDefinedTerms } from './definedTerms';
import { WORD_USAGE_SPELLING_ENTRIES } from './wordUsageSpellingEntries';
import type { WordUsagePreceding } from './wordUsageVariants';

interface WordUsageEntry {
  pattern: RegExp;
  requireTokenStart?: boolean;
  preceding?: WordUsagePreceding;
  code: 'kana-usage' | 'idiom-usage';
  severity: DiagnosticSeverity;
  suggestion: string | ((matched: string) => string);
  message: string;
}

const HIKU_TO_FUMU_ENDING: Readonly<Record<string, string>> = {
  か: 'ま', き: 'み', く: 'む', け: 'め', こ: 'も', いた: 'んだ', いて: 'んで',
};
const SASARU_TO_TATSU_ENDING: Readonly<Record<string, string>> = {
  ら: 'た', り: 'ち', る: 'つ', れ: 'て', ろ: 'と', っ: 'っ',
};
const OCHITSUKU_TO_OCHIRU_ENDING: Readonly<Record<string, string>> = {
  か: '', き: '', く: 'る', け: 'れ', こ: 'よ', い: '',
};

// 置換後も同じ活用語尾は先読みで確認し、診断範囲に含めない。
const WORD_USAGE_ENTRIES: readonly WordUsageEntry[] = [
  {
    pattern: /少しづつ/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '少しずつ',
    message: '仮名遣いをそろえる場合は「少しずつ」を検討してください。',
  },
  {
    // 漢字一字の助数詞と、よく使う複数字の単位を扱う。「一口づつみ」のような名詞は除く。
    pattern: /(?<=[0-9０-９〇零一二三四五六七八九十百千万億兆何数](?:\p{Script=Han}|つ|[分秒日時週年]間|[人個枚]分|種類|世帯|文字|段落|[かカケヵヶ箇][月所国]|ページ|セット|センチ|ミリ|キロ|メートル|グラム|リットル)|ひとつ|ふたつ|みっつ|よっつ)づつ(?!み(?=[をはがのにで、。]|$))/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: 'ずつ',
    message: '仮名遣いをそろえる場合は、数量の後の「づつ」を「ずつ」にすることを検討してください。',
  },
  {
    pattern: /(?<![A-Za-z0-9_])こん(?:にち|ばん)わ(?=$|[\s、。，．,.！？!?」』）)】\]]|と(?:[言書挨声]|あいさつ|い[いうっ]))/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: word => word.slice(0, -1) + 'は',
    message: '挨拶の「こんにちは」「こんばんは」の末尾は「は」と書きます。',
  },
  {
    pattern: /やむおえず/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'やむを得ず',
    message: '「やむを得ず」と書きます。',
  },
  {
    pattern: /お願いいたしまう(?!す)/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'お願いいたします',
    message: '「お願いいたします」の誤記を確認してください。',
  },
  {
    // 「正確」など別の語の末尾から拾わず、確認を表す動詞の用法に絞る。
    pattern: /(?:(?<=御)|(?<!\p{Script=Han}))確人(?=ください|下さい|いただ|頂|を?お願い|する|し[たてなま]|でき)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: '確認',
    message: '確かめる意味の語は「確認」と書きます。',
  },
  {
    // 「わかたらが到着した」のような人名に複数を表す「ら」が続く形を除く。
    pattern: /(?<=わか|[分解判]か|終わ|始ま|決ま|助か)た(?=ら(?![はがをにのへ]\p{Script=Han})|の[でには]|こと|とき|時|そう|[。！？!?」』]|$)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'った',
    message: '動詞の語尾に促音の「っ」が必要です。',
  },
  {
    // 「話すため」「話すたび」は終止形の「す」が正しい。過去形とその活用に限定する。
    pattern: /(?<=[足話出返渡直消押貸戻壊探示試])す(?=た(?:[らり]|の[でには]|と(?:き|いう)|時|こと|[、。！？!?」』]|$))/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'し',
    message: 'サ行五段動詞に過去の「た」が続くときは「～した」と書きます。',
  },
  {
    // 引用の「しまうって」や、強調の「買うったら」の語尾は対象外。
    pattern: /(?<=しま|仕舞|終|行|違|迷|使|払|洗|言|買|願|拾|習|笑|歌|追|誘|縫|祝|争|会|合|遭)うっ(?=た(?!ら))/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'っ',
    message: '「う」で終わる五段動詞の過去形は「～った」と書きます。',
  },
  {
    // 希望を表す「泳ぎたい」「泳ぎたそう」と区別できる後続表現を確認する。
    pattern: /(?<=[泳急騒稼漕嗅仰防研脱繋注担継]|およ|いそ|さわ|かせ|つな|かつ|ふせ)ぎた(?=$|[、。！？!?」』]|[ねよ](?=$|[。！？!?])|ら|り(?=[、し])|の[でには]|と(?:き|いう|思)|時|こと|ばかり|だけ)/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'いだ',
    message: '「ぐ」で終わる五段動詞の過去形は「～いだ」と書きます。',
  },
  {
    pattern: /(?<!\p{Script=Han})許化(?=が要る|が必要|を(?:得|取|受|求|申請|与|出)|の(?:申請|手続|有無)|なく|され|する)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: '許可',
    message: '認めたり認めてもらったりする意味なら「許可」と書きます。',
  },
  {
    pattern: /(?<!\p{Script=Han})完両(?=する|し(?:て|た|ない|なかっ|ます|まし|ません)|後|の(?:見込|予定|時期|日)|を(?:目指|待)|[。！？!?]|$)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: '完了',
    message: '作業などが終わる意味の語は「完了」と書きます。',
  },
  {
    pattern: /(?<=天気|週間|気象|降水|気温|台風|長期)予方(?=$|[^\p{Script=Han}]|欄|図|値|情報|番組|士)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: '予報',
    message: '天気などの予測を知らせる意味の語は「予報」と書きます。',
  },
  {
    // 「お受けください」などの敬語構文や、差し入れ・物入れなどの名詞を除く。
    pattern: /(?<!お|ご|御|差し|手|仕|買い|物)(?:入れ|いれ|添え|加え|開け|閉め|止め|見せ|食べ|受け|伝え|捨て|確かめ|調べ|届け|教え)(?=(?:くだ|下)さ(?:い|る|った|って|れば))/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: matched => `${matched}て`,
    message: '動作を依頼するときは「～てください」の形にします。',
  },
  {
    // 「粉をくだいて」の「くだい」は後ろに動詞の語尾が続くので対象外。
    pattern: /(?:(?<=[てでを]|[ご御お]\p{Script=Han}{1,5}[いきぎしちみりえけげせねべめれ]{0,2}|お知らせ)くだいさ?|^くだいさ)(?=$|[。．！？!?」』]|[ねよ](?=$|[。．！？!?」』]))/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'ください',
    message: '依頼を表す語尾は「ください」と書きます。',
  },
  {
    // 「汗をかいてくさい」のように臭気を表す用例と区別できる動詞に絞る。
    pattern: /(?<=書いて|描いて|読んで|押して|送って|選んで|記入して|入力して|連絡して|確認して|提出して|保存して|教えて|答えて|伝えて|お待ち)くさい(?=$|[。．！？!?」』]|[ねよ](?=$|[。．！？!?」』]))/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'ください',
    message: '依頼を表す語尾は「ください」と書きます。',
  },
  {
    // 「確認しまた連絡する」の「また」と区別できる文末や接続に限定する。
    pattern: /(?<=[いきぎしじちにびみりえけげせぜてでねべめれ見出来])また(?=[。！？!?]|[ねよら](?=[、。！？!?]|$)|ので|から)/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'ました',
    message: '過去の出来事を丁寧に述べるときは「～ました」と書きます。',
  },
  {
    // 「つずきさん」などの固有名と区別し、「続く」の各活用や名詞「続き」を扱う。
    pattern: /つず(?=き(?!さん|くん|さま|氏|様|君|ちゃん)(?:[をはがのにも]|です|ます|まし|[、。！？!?]|$)|く(?:[、。！？!?」』とのが]|よう|$)|け(?:る|た|て|ない|ます|まし|ません|れば)|か(?:ない|なかっ|なけれ)|い[たて])/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'つづ',
    message: '「続く」「続き」などを仮名で書くときは「つづ」を使います。',
  },
  {
    pattern: /(?<=近|ちか|気|片|かた|基|もと)ず(?=く|か(?:ない|なかっ|なけれ|ず|ぬ|せ)|き(?:ます|まし|ません|たい|始め|[、。！？!?]|$)|い[たて]|け(?:る|た|て|ない|ます|まし|ません|ば)|こう)/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'づ',
    message: '「近づく」「気づく」など、「つく」が濁る語は「づ」と書きます。',
  },
  {
    // 「しまうすき間」は「しまう」と「すき間」の連続なので、語尾の直後も確認する。
    pattern: /(?<=[いきぎしじちにびみりえけげせぜてでねべめれ見出来])まうす(?=$|[\s、。，．,.！？!?」』）)】\]]|[ねよか](?![\p{Script=Hiragana}\p{Script=Katakana}])|ので|から)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'ます',
    message: '丁寧な語尾は「ます」と書きます。',
  },
  {
    pattern: /(?<=[いきぎしじちにびみりえけげせぜてでねべめれ\p{Script=Han}])ずら(?=い(?=$|[^\p{Script=Hiragana}\p{Script=Katakana}]|です|けれど|の[でにはをが]|から|と(?:き|いう|思)|[がし](?=[、。\p{Script=Han}]))|く(?:て|ない|なっ|なり|なる|なれ)|かった|ければ|さ|そう)/gu,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'づら',
    message: '動詞について「しにくい」の意味を表すときは「～づらい」と書きます。',
  },
  {
    // 地名の「ぬまづに」などと区別するため、動詞の未然形で確かめる。
    pattern: /(?<=(?:迷|まよ|使|悩|洗|言|さまよ)わ|行か|書か|動か|気づか|気付か|戻ら|帰ら|焦ら|話さ|探さ|待た|読ま|休ま|知ら|分から|わから|動かさ|遅れ|忘れ|慌て|食べ|見|来|決め|知らせ)づ(?=に|[、。！？!?」』]|$)/g,
    code: 'kana-usage',
    severity: DiagnosticSeverity.Warning,
    suggestion: 'ず',
    message: '打ち消しの助動詞は「ず」と書きます。',
  },
  {
    // 「目的」「標的」など、複合語の末尾の「的」は対象外。
    pattern: /(?<!\p{Script=Han})的を得(?=る|た|て|ない|なかっ|なけれ|れば|ます|まし|ません|られ|よう|ぬ|ず)/gu,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '的を射',
    message: '要点を的確に捉える意味なら「的を射る」も使えます。',
  },
  {
    pattern: /足(?:元|もと|下)(?=を(?:すく|掬)[うわいえおっ])/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '足',
    message: '相手の隙をつく意味なら「足をすくう」も使えます。',
  },
  {
    pattern: /愛想(?=を(?:振り[ま撒]|ふりま)[くかきけこい])/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '愛嬌',
    message: '親しみやすさを表すなら「愛嬌を振りまく」も使えます。',
  },
  {
    pattern: /(?<=(?:取(?:り)?[付つ]|とりつ)く)暇(?=(?:も|が|さえ|すら)(?:[な無][いかくけ]|ありません|あらず))/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '島',
    message: '相手とやり取りする糸口がないという意味なら「取りつく島もない」を検討してください。',
  },
  {
    // イ音便から撥音便に変わるときは後続の「た」「て」も濁る。
    pattern: /(?<=二の足を)[引ひ](?:[かきくけこ]|い[たて])/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: matched => `踏${HIKU_TO_FUMU_ENDING[matched.slice(1)]}`,
    message: 'ためらうという意味なら「二の足を踏む」を検討してください。',
  },
  {
    // 矢が物に刺さったことを述べる用例を区別する。
    pattern: /(?<!(?:的|的の中心|的の真ん中|壁|板|床|地面|盾|柱|木の幹|腕|肩|胸|背中)に白羽の矢が)(?<=白羽の矢が)[刺さ]さ(?:[らりるろ]|れ(?=ば)|っ(?=[たて]))/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: matched => `立${SASARU_TO_TATSU_ENDING[matched.slice(-1)]}`,
    message: '誰かが選ばれたという意味なら「白羽の矢が立つ」を検討してください。',
  },
  {
    // 「時間」「期間」など、複合語の末尾の「間」は対象外。
    pattern: /(?:(?<!\p{Script=Han})|(?<=到底))間が持た(?=な[いかくけ]|ず|ぬ|ん)/gu,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '間が持て',
    message: '会話やその場をうまくつなげないという意味なら「間が持てない」も使えます。',
  },
  {
    pattern: /(?<!\p{Script=Han}腑に)(?<=腑に)落ち[着つ](?:[かきくこ]|け(?=ば)|い(?=[たて]))/gu,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: matched => `落ち${OCHITSUKU_TO_OCHIRU_ENDING[matched.slice(-1)]}`,
    message: '納得するという意味なら「腑に落ちる」を検討してください。',
  },
  {
    pattern: /(?<=馬の)[目眼](?=に念[仏佛])/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '耳',
    message: '言い聞かせても効果がないという慣用句は「馬の耳に念仏」です。',
  },
  {
    pattern: /(?<!(?:[左右]の|片方の|\p{Script=Han})耳を)(?<=耳を)(?:傾|かし)げ(?=る|た|て|な[いかくけ]|ます|まし|ません|れば|よう|ず)/gu,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '傾け',
    message: '注意して聞くという意味なら「耳を傾ける」を検討してください。',
  },
  {
    pattern: /(?<![左右両]肩の荷が)(?<=肩の荷が)[取と]れ(?=る|た|て|な[いかくけ]|ます|まし|ません|れば|よう|ず)/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '下り',
    message: '責任や心配事から解放されるという意味なら「肩の荷が下りる」も使えます。',
  },
  {
    // 実際に犬を借りた記述と区別するため、比喩とおとなしい振る舞いを確認する。
    pattern: /(?<!から[借か]りて[き来]た)(?<=[借か]りて[き来]た)犬(?=(?:のように|の様に|みたいに|同然に)[、，]?(?:静か|(?:大人|おとな)し[いくか]|黙|口数|声も出さ|ひっそり|縮こま|小さくな))/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '猫',
    message: '慣れない場所でおとなしくしている様子を表すなら「借りてきた猫」を検討してください。',
  },
  {
    pattern: /(?<=雨[降ふ]って[、，]?)土(?=(?:固|かた)ま(?:る|っ[たて]|り|らな|れば))/g,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '地',
    message: 'もめごとの後で関係がかえって安定するという意味なら「雨降って地固まる」を検討してください。',
  },
  {
    // 緊張や息をのむ場面の手掛かりが近くにあるときに、慣用句の候補を示す。
    pattern: /(?<=手に)水(?!を(?:握|にぎ)(?:って|り)[、，]?(?:顔を洗|口を[すゆ]|飲|こぼ|滴|水滴|まく|撒|運))(?:(?<=(?:接戦|熱戦|緊張|息を[の呑飲]む|白熱|はらはら|ハラハラ|見守)[^\s。！？!?「」『』【】]{0,24}手に水)(?=を(?:握|にぎ)(?:[らりるれろ]|っ[たて]))|(?=を(?:握|にぎ)る(?:ほどの|ような)?(?:接戦|熱戦|展開|場面|試合)))/gu,
    code: 'idiom-usage',
    severity: DiagnosticSeverity.Information,
    suggestion: '汗',
    message: '緊張しながら成り行きを見守るという意味なら「手に汗を握る」を検討してください。',
  },
  ...WORD_USAGE_SPELLING_ENTRIES,
];

export function checkWordUsage(ctx: ProofreadingRuleContext, tokens: readonly Token[] = []): ProofreadingDiagnostic[] {
  const diagnostics = checkWordUsageContext(ctx, tokens);
  for (const diagnostic of checkCivicUsage(ctx, tokens)) diagnostics.push(diagnostic);
  for (const diagnostic of checkDefinedTerms(ctx, tokens)) diagnostics.push(diagnostic);
  let tokenStarts: Set<number> | undefined;
  let tokensByEnd: Map<number, Token> | undefined;
  for (const entry of WORD_USAGE_ENTRIES) {
    for (const match of ctx.text.matchAll(entry.pattern)) {
      if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(match.index, ctx.bracketRanges)) {
        continue;
      }
      if (entry.requireTokenStart && tokens.length > 0) {
        tokenStarts ??= new Set(tokens.map(token => token.start));
        if (!tokenStarts.has(match.index)) continue;
      }
      if (entry.preceding) {
        if (tokens.length === 0) {
          if (!entry.preceding.withoutTokens?.test(ctx.text.slice(Math.max(0, match.index - 8), match.index))) continue;
        } else {
          tokensByEnd ??= new Map(tokens.map(token => [token.end, token]));
          const previous = tokensByEnd.get(match.index);
          if (previous === undefined && match.index > 0 && !/[\r\n]/u.test(ctx.text[match.index - 1])) continue;
          if (previous && ctx.text.slice(previous.start, previous.end) !== previous.surface) continue;
          if (!entry.preceding.accepts(previous)) continue;
        }
      }
      const word = typeof entry.suggestion === 'string' ? entry.suggestion : entry.suggestion(match[0]);
      // 期限・対象の制限や今後の予定では「まし。」は「ます」の打ち違いとも取れる。
      const present = match[0] === 'まし' && word === 'ました' &&
        /(?:に限り|とし|となり|を要し|に該当し|願い|(?:今後|来週|明日|来月|翌日|次回)[^。！？\r\n]{1,24})$/u.test(ctx.text.slice(Math.max(0, match.index - 28), match.index));
      diagnostics.push({
        range: {
          start: ctx.offsetToPosition(match.index),
          end: ctx.offsetToPosition(match.index + match[0].length),
        },
        code: entry.code,
        severity: entry.severity,
        suggestions: present ? ['ます', word] : [word],
        message: present ? '現在や予定なら「ます」、過去なら「ました」を使います。' : entry.message,
      });
    }
  }
  return diagnostics;
}
