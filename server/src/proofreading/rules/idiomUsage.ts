import { DiagnosticSeverity, Token } from '../../../../shared/src/types';
import { COMPOUND_ENTRIES } from './idiomCompounds';
import { checkIdiomSlots, contextAround } from './idiomSlotUsage';
import { escapeRegex, ProofreadingDiagnostic, ProofreadingRuleContext } from './proofreadingRuleTypes';

interface IdiomDescription {
  preferred: string;
  meaning: string;
  context?: RegExp;
  literal?: RegExp;
}

interface IdiomUsageEntry extends IdiomDescription {
  pattern: RegExp;
  replacement: string | ((match: RegExpMatchArray) => string);
}

// 辞書形・未然形・連用形・仮定形・意向形・音便形（接続するタ／テを含む）・受け身。
const VERB_FORMS = {
  一段: ['る', '', '', 'れば', 'よう', 'た', 'て', 'られ'],
  カ行: ['く', 'か', 'き', 'けば', 'こう', 'いた', 'いて', 'かれ'],
  サ行: ['す', 'さ', 'し', 'せば', 'そう', 'した', 'して', 'され'],
  タ行: ['つ', 'た', 'ち', 'てば', 'とう', 'った', 'って', 'たれ'],
  バ行: ['ぶ', 'ば', 'び', 'べば', 'ぼう', 'んだ', 'んで', 'ばれ'],
  マ行: ['む', 'ま', 'み', 'めば', 'もう', 'んだ', 'んで', 'まれ'],
  ラ行: ['る', 'ら', 'り', 'れば', 'ろう', 'った', 'って', 'られ'],
  ワ行: ['う', 'わ', 'い', 'えば', 'おう', 'った', 'って', 'われ'],
} as const;

type Verb = [stem: string, conjugation: keyof typeof VERB_FORMS];

// 変わる活用語尾まで置き換え、後続する助動詞や読点は元の文に残す。
function verb(prefix: string, from: Verb, to: Verb, description: IdiomDescription): IdiomUsageEntry {
  const suffixConditions = [
    '(?![ぁぃぅぇぉゃゅょっ])',
    '(?=な[いかくけ]|ず|ぬ|ん)',
    '(?=ます|まし|ません|たい|たく|たが|ながら|[、，])',
    '',
    '',
    '',
    '',
    '(?=る|た|て|な[いかくけ]|ず|ぬ|ん|ます|まし|ません|れば)',
  ];
  const alternatives = VERB_FORMS[from[1]].map((ending, index) => {
    return '(' + escapeRegex(from[0] + ending) + suffixConditions[index] + ')';
  });
  // 「落ちた」などは、元の語幹だけに反応する条件より優先する。
  alternatives.reverse();
  const replacements = VERB_FORMS[to[1]].map(ending => to[0] + ending).reverse();
  return {
    ...description,
    pattern: new RegExp('(?<=' + prefix + ')(?:' + alternatives.join('|') + ')', 'gu'),
    replacement: match => replacements[match.slice(1).findIndex(form => form !== undefined)],
  };
}

const ENTRIES: readonly IdiomUsageEntry[] = [
  ...COMPOUND_ENTRIES,
  verb('腰が', ['冷え', '一段'], ['引け', '一段'], {
    preferred: '腰が引ける', meaning: '自信がなくて消極的になる',
    context: /不安|尻込み|弱気|勇気|気後れ|責任|任され|自信|恐れ|厳し|難し|挑戦|一歩|ためら/,
    literal: /気温|寒|冷房|冷え性|体温|暖|温め|薄着|防寒|痛み|服装|冬/,
  }),
  verb('腹を', ['結', 'バ行'], ['くく', 'ラ行'], {
    preferred: '腹をくくる', meaning: '覚悟を決める', context: /決意|覚悟|決心|退路|逃げ|向き合|挑[むん]|決断/,
    literal: /帯|ひも|紐|ロープ|糸|縄/,
  }),
  verb('胸に', ['削', 'ラ行'], ['刻', 'マ行'], {
    preferred: '胸に刻む', meaning: '心に深く記憶する',
    context: /誓い|言葉|教え|教訓|思い|記憶|忠告|約束|決意|座右|信念|思い出|戒め|忘れ/,
  }),
  verb('足を', ['しゃく', 'ラ行'], ['すく', 'ワ行'], {
    preferred: '足をすくう', meaning: 'すきを突いて相手を失敗させる',
    context: /油断|慢心|不意|作戦|狙[いうっ]|隙|すき|失敗|寝首|好機|弱点|不覚/,
  }),
  verb('糸口を', ['閉じ', '一段'], ['つか', 'マ行'], {
    preferred: '糸口をつかむ', meaning: '解決の手掛かりを得る',
    context: /解決|調査|捜査|解明|謎|推理|究明|手掛かり|研究|追及|事件|問題/,
  }),
  verb('蛇足', ['を生や', 'サ行'], ['にな', 'ラ行'], {
    preferred: '蛇足になる', meaning: '余計な付け足しになる', literal: /蛇の絵|生き物|生物|描[いく]/,
  }),
  {
    pattern: /(?<=肝を)(?!冷や|ひや|潰|つぶ|試|ため|煮や|煎ら)[一-龠][ぁ-ゖ]{0,2}?(?=[すさしせそ])/gu,
    preferred: '肝を冷やす', replacement: '冷や', meaning: '危険な目に遭ってひやりとする',
    context: /危[なう険]|恐ろし|事故|落[ち下]|転[び倒]|衝突|突然|ぶつか|怖|寸前|ヒヤリ/, literal: /料理|調理|魚|鍋|焼く|包丁/,
  },
  {
    pattern: /(?<=鳩が豆鉄砲を)(?!食っ|食らっ|くっ|くらっ)[一-龠ぁ-ゖ]{1,5}?(?=た(?:よう|みたい))/gu,
    preferred: '鳩が豆鉄砲を食ったよう', replacement: '食っ', meaning: '突然のことに驚き、きょとんとする',
  },
  {
    pattern: /(?<=狐)の[一-龠ぁ-ゖ]{1,5}?(?=よう(?:な|に|だ))/gu,
    preferred: '狐につままれたよう', replacement: 'につままれた', meaning: '不思議でわけが分からずにいる',
    context: /不思議|消え|戻っ|なぜ|いつの間に|困惑|首をかしげ|きょとん|あぜん/, literal: /のよう|天気雨|昔話|動物園/,
  },
  {
    pattern: /(?<=的を)(?:抜い|打っ|撃っ|突い|貫い|当て)(?=[たて])/gu,
    preferred: '的を射る', replacement: '射', meaning: '要点を正確に捉える',
    context: /議論|核心|論点|質問|批評|評価|指摘|発言|回答|分析|意見|答え/, literal: /弓道|射撃|競技|練習|矢を|標的/,
  },
  {
    pattern: /心機一転倒(?=し|する|の|だ|で|を|[、。]|$)/gu,
    preferred: '心機一転', replacement: '心機一転', meaning: '気持ちを切り替える',
  },
  {
    pattern: /絶(?:対|体)絶(?:叫|鳴|望)/gu, preferred: '絶体絶命', replacement: '絶体絶命',
    meaning: 'どうにも逃れられない窮地に立つ', context: /窮地|危機|追い[込詰]|助[けか]|ピンチ|逃げ|救[わうっ]|万事休す/,
  },
  {
    pattern: /一心同体(?=に(?!な|成|近|感じ|見え|思え))/gu, preferred: '一心不乱', replacement: '一心不乱',
    meaning: '一つのことに集中する', context: /時間を忘|忘れて|気付かず|気づかず|没頭|集中|我を忘|夢中|ふけっ/,
    literal: /二人|一緒|仲間|チーム|互い|彼と|彼女と|夫婦|親子|相棒|相方|連携/,
  },
  {
    pattern: /自画自賛(?=だ|です|であ|とい)/gu, preferred: '自業自得', replacement: '自業自得',
    meaning: '自分の行いが悪い結果を招く', context: /怠慢|過失|招いた|身から出た|約束を破|信用を失|反省|罰が当た|しっぺ返し/,
    literal: /自慢|褒め|ほめ|うぬぼれ|得意げ|誇らし/,
  },
  verb('頭が', ['落ち', '一段'], ['下が', 'ラ行'], {
    preferred: '頭が下がる', meaning: '相手の行いに敬服する',
    context: /根気|忍耐|苦労|努力|尽力|献身|熱意|立派|継続|辛抱|働きぶり|気遣い|姿勢|誠実|真摯|敬服/,
  }),
  {
    pattern: /(?<=棚から)(?:あんこ|餡子)(?![缶瓶を])/gu, replacement: 'ぼた餅',
    preferred: '棚からぼた餅', meaning: '思いがけない幸運を得る',
    context: /(?:と|だと)(?:思|感じ|喜)|(?:みたい|のよう)|当た[るっり]|幸運|臨時収入|思いがけ|図らずも/,
    literal: /取り出|落ち[たてる]|取り上げ|こぼ|降ろ|下ろ/,
  },
  verb('耳を', ['怪し', 'マ行'], ['疑', 'ワ行'], {
    preferred: '耳を疑う', meaning: '聞いたことが信じられない',
  }),
  {
    pattern: /鼻(?=を(?:ひそ|顰)め(?:る|た|て|な[いかくけ]|ず|ます|まし|ません|れば))/gu,
    replacement: '眉', preferred: '眉をひそめる', meaning: '不快さや困惑を示す',
  },
  {
    pattern: /(?<=鬼に)鉄棒(?![体競を])/gu, replacement: '金棒',
    preferred: '鬼に金棒', meaning: '強みを持つ者がさらに強くなる',
    literal: /鉄棒を(?:持たせ|渡し|渡す|手渡)|鬼の(?:役|人形|像|絵)/,
  },
  {
    pattern: /(?<=鼻を)(?:晴|は)ら(?=[さしすせそ])/gu, replacement: '明か',
    preferred: '鼻を明かす', meaning: '見くびっていた相手を驚かせる',
  },
  verb('口を', ['折', 'ラ行'], ['割', 'ラ行'], {
    preferred: '口を割る', meaning: '隠していたことを明かす',
    context: /聞[いかきく]|問い|尋ね|白状|秘密|隠|告白|本当|黙|容疑|事情|真相|追及|漏ら/,
    literal: /折り(?:曲|込|返|重)|袋|紙箱|包装|封筒/,
  }),
  {
    pattern: /舌(?=を(?:そろ|揃)え(?:る|た|て|な[いかくけ]|ず|ます|まし|ません|れば))/gu,
    replacement: '口', preferred: '口をそろえる', meaning: '複数の人が同じことを言う',
  },
  verb('舌を', ['広げ', '一段'], ['巻', 'カ行'], {
    preferred: '舌を巻く', meaning: '優れた技や結果に驚く',
    context: /見て|見せ|(?:聞|聴)いて|驚|技|熟練|圧倒|鮮やか|巧み|見事|堂々|あまりの|速さ|完成度|実力/,
    literal: /舌の|発音|口の中|上あご|診察|訓練|歯科|口腔/,
  }),
  {
    pattern: /(?<=(?:喉|のど)から)腕(?=が出(?:る|た)ほど)/gu, replacement: '手',
    preferred: '喉から手が出る', meaning: '何かがひどく欲しい',
  },
  verb('歯が', ['起き', '一段'], ['立', 'タ行'], {
    preferred: '歯が立つ', meaning: '強い相手や難しい問題に対抗できる',
    context: /問題|難[し題]|挑[んむみ戦]|敵|相手|強[くいさ]|手強|実力|練習|でき|[にで]も歯が/,
    literal: /矯正|歯科|歯ぐき|歯並び|歯根/,
  }),
  {
    pattern: /(?<=肩を)(?:下|お)ろ(?=[さしすせそ])/gu, replacement: '落と',
    preferred: '肩を落とす', meaning: '落胆する',
    context: /外れ|落選|落胆|がっかり|失望|残念|敗[れ退北]|負け|不合格|失敗|逃し|断られ|うなだれ|悔し/,
    literal: /両肩|片肩|右肩|左肩|脱力|力を抜|姿勢|ストレッチ|深呼吸/,
  },
  {
    pattern: /(?<=隣の芝生は)赤(?=(?:い|かった|く)(?:[、，。！？]|$|もの|と|見え))/gu, replacement: '青',
    preferred: '隣の芝生は青い', meaning: '他人のものは自分のものよりよく見える',
    context: /うらやま|羨ま|羨ん|他人|人のもの|よく見え|恵まれ|条件|ことわざ|ものだ/,
    literal: /芝を|芝生に|枯れ|紅葉|染ま|色づ|塗料|夕日|夕焼け/,
  },
  verb('腕を', ['振り回', 'サ行'], ['振る', 'ワ行'], {
    preferred: '腕を振るう', meaning: '得意なことに実力を発揮する',
    context: /料理|台所|厨房|ごちそう|好物|振り回[^。！？]{0,12}(?:作[るっり]|焼[くいき]|仕上げ)|職人技|得意料理/,
    literal: /体操|喧嘩|暴れ|ぶつか|肘|ケガ|怪我|殴|投げ|踊|ダンス/,
  }),
  {
    pattern: /肩(?=に[よ縒撚]りを[か掛]け)/gu, replacement: '腕',
    preferred: '腕によりをかける', meaning: '持てる技術を十分に発揮しようとする',
  },
  {
    pattern: /(?<=手を)(?:招|まね)(?=[かきくけこ]|い[たて])/gu, replacement: 'こまね',
    preferred: '手をこまねく', meaning: '何もせず成り行きを見ている',
    context: /被害|事態|悪化|傍観|見ているだけ|見守るだけ|放置|何もせず|何も(?:しな|できな)|打つ手|対応が遅/,
    literal: /合図|呼び[寄込]|手招き|こっち|こちらへ/,
  },
  {
    pattern: /(?<=[濡ぬ]れ手で)稲(?![穂作])/gu, replacement: '粟',
    preferred: '濡れ手で粟', meaning: '苦労をせず大きな利益を得る',
    context: /大金|もうけ|儲け|利益|利ざや|働かず|楽して|楽に稼|苦労|うまい話|のような話/,
    literal: /田んぼ|刈り|田植え|苗/,
  },
  verb('胸を', ['なで上げ', '一段'], ['なで下ろ', 'サ行'], {
    preferred: '胸をなで下ろす', meaning: '心配事が解決して安心する',
    context: /安心|安[堵全否]|ほっと|無事|大事には|見つか|間に合|助か|心配|知らせ|報告|告げ|聞いて/,
    literal: /肌|素肌|手のひら|背中|胸のあたり|マッサージ/,
  }),
  {
    pattern: /腹(?=を借(?:り|る|れ))/gu, replacement: '胸',
    preferred: '胸を借りる', meaning: '実力が上の相手に稽古や試合をつけてもらう',
    context: /練習|試合|稽古|対戦|大会|王者|優勝|格上|先輩|師匠|強豪|実力|挑[むんみ]|勝負/,
  },
  {
    pattern: /前(?=の祭り(?:だ|で|だった|です|に(?:な|終)|と))/gu, replacement: '後',
    preferred: '後の祭り', meaning: '気づいたときには手遅れである',
    context: /過ぎ|手遅れ|後悔|間に合わ|遅[かくき]|終わって|済んで|今さら|いまさら|取り返し|もう遅|もう無理/,
    literal: /この前|以前|数日|数週|数か月|[昨先去]年|[月火水木金土日]曜|一つ前|開催前|何年|締[め切]り前/,
  },
  {
    pattern: /背(?=を割って[、，]?(?:話|語|本音|打ち明け|相談|向き合|意見|対話|交渉))/gu,
    replacement: '腹', preferred: '腹を割る', meaning: '包み隠さず本音を明かす',
  },
  {
    pattern: /(?<=顔に)土(?=を[塗ぬ](?:[らりるれろ]|っ[たて]))/gu, replacement: '泥',
    preferred: '顔に泥を塗る', meaning: '相手の名誉を傷つける',
    context: /迷惑|裏切|世話|不正|不祥事|恩(?:師|人)|信用|親の|名誉|恥|失態|面目|謝罪|推薦|期待|顔に土を塗る(?:な|ような)/,
    literal: /化粧|泥パック|泥遊び|肌|戦化粧|粘土|顔料|メイク/,
  },
  verb('腰を', ['置', 'カ行'], ['据え', '一段'], {
    preferred: '腰を据える', meaning: '落ち着いてじっくり取り組む',
    context: /取り組|学び|研究|仕事|挑[むんみ戦]|じっくり|長期|作業|対策|考え|練習|議論|集中|続け|活動|計画/,
    literal: /椅子|いす|ベンチ|縁側|膝の上|床|座布団|腰掛け|ソファ/,
  }),
  verb('骨を', ['砕', 'カ行'], ['折', 'ラ行'], {
    preferred: '骨を折る', meaning: '物事を成し遂げるために苦労する',
    context: /仲直り|のため|尽力|調整|奔走|世話|手配|苦労|準備|仲裁|交渉|支援|手続き/,
    literal: /料理|煮込|だし|スープ|粉|怪我|けが|負傷|骨折|頭蓋|魚|軟骨|鶏|肉/,
  }),
  {
    pattern: /(?<=足が)板(?=になる|になっ|のようにな)/gu, replacement: '棒',
    preferred: '足が棒になる', meaning: '歩き続けるなどして足がひどく疲れる',
    context: /歩|立[ちっ]|走|探し|疲|登山|長時間|一日中|散策|散歩|移動|行列/,
  },
  verb('一目(?:を)?', ['預け', '一段'], ['置', 'カ行'], {
    preferred: '一目置く', meaning: '相手の実力を認めて敬意を払う',
    literal: /囲碁|碁盤|置き石|碁石|白石|黒石/,
  }),
  verb('水に', ['沈め', '一段'], ['流', 'サ行'], {
    preferred: '水に流す', meaning: '過去のいさかいを忘れて許す',
    context: /いさかい|諍い|けんか|喧嘩|謝[罪っり]|仲直り|わだかまり|行き違い|恨み|もめ[事ご]|争い|遺恨|過去のこと|水に沈めることにして和解/,
    literal: /沈没|船を|物体|瓶|びん|浸[しけ]|水槽|水深|沈むか|浮くか/,
  }),
  verb('油を', ['買', 'ワ行'], ['売', 'ラ行'], {
    preferred: '油を売る', meaning: '仕事の途中で無駄話などをして時間を過ごす',
    context: /長話|無駄話|おしゃべり|立ち話|さぼ|サボ|怠け|道草|時間[をの]無駄|暇つぶし/,
    literal: /食用|食材|揚げ|調味料|胡麻|ごま油|オリーブ|燃料|注文|会計|代金|量り売り|在庫/,
  }),
  {
    pattern: /(?<=火に)水(?=を(?:注|そそ)(?:[がぎぐげご]|い[だで]))/gu, replacement: '油',
    preferred: '火に油を注ぐ', meaning: '悪化している事態をさらに悪くする',
    context: /口論|論争|反発|怒り|激[し化]|悪化|あお|煽|対立|炎上|ひどく|火に水を注いだように騒/,
    literal: /消火|鎮火|火を消|焚き火|たき火|焼き|煮込|火加減|消し止め|消し[たて]|燃え移/,
  },
  {
    pattern: /箸(?=を[投な]げ(?:る|た|て|な[いかくけ]|ず|ます|まし|ません|れば))/gu,
    replacement: 'さじ', preferred: 'さじを投げる', meaning: '見込みがないと判断して諦める',
    context: /手を尽く|直ら|諦[めら]|あきらめ|断念|難し|さっぱり|見込[みめ]|治療|修理|放棄|お手上げ|難航|手に負え/,
    literal: /食卓|食事|配膳|茶碗|食べながら|箸を投げつけ|目の前に投げ/,
  },
  {
    pattern: /草履(?=を(?:預|あず)け(?:る|た|て|な[いかくけ]|ず|ます|まし|ません|れば))/gu,
    replacement: '下駄', preferred: '下駄を預ける', meaning: '判断や処理を他の人に任せる',
    context: /判断|交渉|采配|決定|どう(?:する|進め|扱う)|進退|進め方|運営|今後の|方針|処理|一任|取りまとめ/,
    literal: /靴|履物|下足|げた箱|履き|脱い|下駄箱|番台|片足/,
  },
  {
    pattern: /(?:ぬるま湯|温湯|微温湯)(?=を[飲の]ま(?:され|せられ))/gu,
    replacement: '煮え湯', preferred: '煮え湯を飲まされる', meaning: '信じていた相手に裏切られる',
    context: /仲間だと|味方だと|信じ|信用|裏切|約束|だまさ|騙さ|不意打ち|恩を仇|背信|反故|出し抜/,
    literal: /服薬|薬を|熱中症|水分補給|脱水|飲み物|うがい|体温|温度/,
  },
  {
    pattern: /米(?=に(?:釘|くぎ)(?:[、，。！？]|$|だ|です|であ|のよう|を打つ(?:よう|に等し)))/gu,
    replacement: 'ぬか', preferred: 'ぬかに釘', meaning: '意見や働きかけをしても手応えがない',
    context: /注意|忠告|繰り返(?:す|し)|意見|改善|変わら|手応え|反応|効果|効か|言っても|伝えても|聞き流|聞く耳/,
    literal: /米袋|米びつ|炊飯|金属片|刺さ|混入|異物/,
  },
  {
    pattern: /(?<=(?:渡|わた)りに)橋(?=[、，。！？]|$|だ|です|であ|とは|とな)/gu,
    replacement: '船', preferred: '渡りに船', meaning: 'ちょうど必要な助けが得られる',
    context: /必要|申し出|困[っるり]|助か|助け|手配|好都合|ちょうど|折よく|頼り|引き受け/,
    literal: /架け|架か|架橋|吊り橋|工事|川を渡|渡河|橋脚/,
  },
  {
    pattern: /(?<=焼け)砂(?=に水(?:[、，。！？]|$|だ|です|であ|のよう))/gu,
    replacement: '石', preferred: '焼け石に水', meaning: '少しの対策ではほとんど効果がない',
    context: /補[いうっ]|一杯|不足|足り|少な|わずか|僅か|対策|効果|間に合わ|どうにも|改善|一時的|減ら/,
    literal: /砂浜|海岸|砂場|散水|焼けた砂|温度|蒸気/,
  },
  {
    pattern: /池(?=の中の(?:蛙|かえる)(?:[、，。！？]|$|だ|であ|です|と(?:同じ|言わ|いう|思)|のよう))/gu,
    replacement: '井', preferred: '井の中の蛙', meaning: '狭い世界しか知らず広い世間を知らない',
    context: /世間|地元|全国|世界|視野|自分|競[争技]|井戸|小さな|狭[いく]|外に出|思い[上込]|驕[りっ]|おご[りっ]/,
    literal: /おたまじゃくし|水辺|水面|生息|観察|鳴き声|カエルが/,
  },
  {
    pattern: /(?<=灯台)上(?=(?:暗|くら)し)/gu, replacement: '下',
    preferred: '灯台下暗し', meaning: '身近なことほど気づきにくい',
  },
  {
    pattern: /(?<=寝耳に)(?:お湯|湯)(?=[、，。！？]|$|だ|です|であ|とは|のよう|と(?:思|感じ))/gu,
    replacement: '水', preferred: '寝耳に水', meaning: '不意の知らせや出来事に驚く',
  },
  {
    pattern: /(?<=(?:まな板|俎)の上の)鯛(?=[、，。！？]|$|だ|です|であ|のよう|にな[るっ]|に(?:等|似))/gu,
    replacement: '鯉', preferred: 'まな板の上の鯉', meaning: '逃げられず相手の判断や成り行きに任せる',
    context: /気分|心細|覚悟|判決|審査|結果を待|逃げ|運命|身を任|受け入れ|おとなしく待|任せるしか|どうすることも/,
    literal: /料理|包丁|調理|さば[いくき]|刺身|鮮魚|鱗|うろこ|塩焼き/,
  },
];

export function checkIdiomUsage(ctx: ProofreadingRuleContext, tokens: readonly Token[] = []): ProofreadingDiagnostic[] {
  const diagnostics: ProofreadingDiagnostic[] = [];
  for (const entry of ENTRIES) {
    for (const match of ctx.text.matchAll(entry.pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) {
        continue;
      }
      if (entry.context || entry.literal) {
        const context = contextAround(ctx.text, start, end);
        if ((entry.context && !entry.context.test(context)) || entry.literal?.test(context)) {
          continue;
        }
      }
      const suggestion = typeof entry.replacement === 'string'
        ? entry.replacement
        : entry.replacement(match);
      diagnostics.push({
        range: { start: ctx.offsetToPosition(start), end: ctx.offsetToPosition(end) },
        code: 'idiom-usage',
        severity: DiagnosticSeverity.Information,
        suggestions: [suggestion],
        message: entry.meaning + 'という意味なら「' + entry.preferred + '」を検討してください。',
      });
    }
  }
  // 個別ルールと正規形から生成した候補が同じ語を指すときは、既存の指摘を優先する。
  const rangeKey = ({ range }: ProofreadingDiagnostic) =>
    [range.start.line, range.start.character, range.end.line, range.end.character].join(':');
  const knownRanges = new Set(diagnostics.map(rangeKey));
  return [...diagnostics, ...checkIdiomSlots(ctx, tokens).filter(diagnostic => !knownRanges.has(rangeKey(diagnostic)))];
}
