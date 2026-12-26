import { Token } from '../../../../shared/src/types';
import { contextAround } from './idiomSlotUsage';

// 目的語を「に」で示せない述語に絞る。「手を出す／手に出す」のように
// 別の関係も成立する動詞では、格だけを根拠に慣用句へ寄せない。
const OBJECT_PREDICATE = /^(?:疑う|ひねる|捻る|濁す|にごす|すくう|掬う|すくわれる|射る|冷やす|食いしばる|食い縛る|くいしばる|凝らす|しかめる|すくめる|そばだてる|つぶる|見張る|見開く|澄ます|交わす|尽くす|惜しむ|練る|果たす|喫する|博する|覆す|醸す|発揮する|極める|遂げる|積む|奏する|成し遂げる)$/u;
const NON_OBJECT = /^(?:障る|こたえる|堪える|暮れる|達する|陥る|至る|恵まれる|転じる|及ぶ|尽きる|ふける|入れても痛くない)$/u;
const FIGURATIVE_OBJECT = /仲たがい|仲違い|喧嘩|けんか|争い|揉め事|いざこざ|わだかまり|過去|失敗|過ち|確執|遺恨|恨み|怨み|侮辱|許す|許し|仲直り/u;
const CLEANING = /洗[いうっ]|掃除|汚れ|泥|泡|傷口|排水|薬品|石鹸|石けん|せっけん|トイレ|洗剤|すす[ぎぐい]/u;
const LITERAL = /比喩|慣用句|という表現|という言葉|言葉遊び|文法|誤用|字義|文字どおり|文字通り|例文/u;

export interface CaseVariant {
  key: string;
  offset: number;
  marker: string;
  checkObject?: boolean;
  evidence?: RegExp;
}

// 正用の格と述語から候補を作る。道具・場所・動作主としても自然な部位は、
// 比喩の根拠を必要とし、もう一つの目的語や身体そのものを扱う場面を除く。
type CaseFrame = readonly [predicate: RegExp, particles: string, evidence?: RegExp];
const BODY_OR_ABILITY = /^(?:重い|話の)?(?:頭|首|肩|胸|心|顔|目|耳|鼻|口|舌|歯|腰|手|腕|足|身|骨|骨身|力|息|気|筋|念|声|肝|腹|山場|峠|釘)$/u;
const ABSTRACT_OBJECT = /^(?:希望|期待|夢|勝負|脚光|光|注目|話題|信頼|相づち|相槌|あいづち|とどめ|決着|終止符|幕|一歩|議論|教訓|実力|責任|本領|真価|功績|覚悟|手段|対策|声援|拍手|難色|威力|役割|意見|力|最善|努力|心血|情熱|全力|成果|経験)$/u;
const SAYING = /ことわざ|諺|たとえ|例え|喩え|まるで|さながら|まさに|いわば|同然|教訓|戒め|格言|無駄|通じ|効き目|価値|意味|無意味|無用|役に立|聞き流|と言[ういっわ]|と[語評述呼]|と言える|と感じ|と考え|と[説思教]|だと|のよう/u;
const PHYSICAL = /手術|診察|治療|けが|怪我|負傷|骨折|骨格|火傷|筋肉|体操|リハビリ|人体|人形|彫刻|衣装|マスク|塗料|化粧|シール|包帯|絆創膏|湿布|紙を|テープ|張り紙|目印|木材|工具|工事(?!担当|関係者|責任者|業者)|金づち|金槌|ハンマー|釘抜き|ペンチ|刺しゅう|針金/u;
const FRAMES: readonly CaseFrame[] = [
  [/^(?:抱える|抜かす|殺す|もむ|揉む|惜しむ|惜しまず働く|振り絞る|絞る|見開く|光らせる|そばだてる|離す|離せない)$/u, 'がにで'],
  // 他動詞の目的語となる部位。受身・可能・同じ語幹の自動詞は語尾と形態素で除く。
  [/^(?:疑う|食いしばる|食い縛る|くいしばる|配る|通す|付ける|つける|澄ます|澄ませる|すます|すませる|塞ぐ|ふさぐ|明かす|そろえる|揃える|貸す|貸さない|尽くす|こまねく|拱く|運ぶ|止める|伸ばす|乗り出す|取り直す|のむ|呑む|合わせる|磨く|引っ張る|引っぱる)$/u, 'が'],
  [/^(?:開く|打つ|掛ける|かける)$/u, 'が', /重い|ようやく|初めて|ついに|初め|沈黙|打ち明け|育[て成]|時間|苦労|対策|早め|予防|備え|準備|未然|先手|手間|面倒|世話|長年/u],
  [/^(?:悩ます|悩ませる|曇らせる|赤らめる|ほころばせる|撫で下ろす|なで下ろす|くくる|引き締める|傾ける|巻く|乗り出す)$/u, 'にが'],
  [/^(?:貸す|許す|守る|利く)$/u, 'に', /相手|先輩|上司|会社|世話|信[頼用]|頼[まみ]|困[っり]|助[けか]|救[いうっ]|危険|危機|危害|自分|自ら|友人|仲間|知人|に(?:だけ|しか|こそ|すら|ばかり)/u],
  [/^割る$/u, 'に', /本音|率直|正直|語り|話[しす]|告白|秘密|白状|取調べ|供述/u],
  [/^出す$/u, 'に', /招待|会[議合場]|集まり|挨拶|あいさつ|短時間|参加|宴会|出席|立ち寄/u],
  [/^向ける$/u, 'に', /視線|関心|注意|問題|課題|初めて|意識|興味|対象|分野/u],
  [/^立てる$/u, 'に', /相手|先輩|上司|立場|恩人|敬意|不満|不正|怒[りっ]|嘘|うそ|立腹|無礼|失礼|いら[いだ]|苛/u],
  [/^落とす$/u, 'に', /悔[しや]|失望|落胆|がっかり|悲[し嘆]|敗[れ北]|諦め/u],
  [/^鳴らす$/u, 'に', /出番|やる気|実力|腕前|挑戦|張り切|張りき|意気込/u],
  [/^(?:盗む|踏み入れる|並べる)$/u, 'ので', /隙|気付|気づ|隠[れし]|そっと|こっそり|離れ|監視|目撃|分野|世界|初めて|未知|境界|領域|匹敵|実力|師匠|互角/u],
  [/^焼く$/u, 'の', /難航|困[っり]|相手|扱[いう]|対応|厄介|苦労|乱暴|暴れ|やんちゃ|わがまま|反抗/u],
  [/^持つ$/u, 'で', /味方|応援|支持|ひいき|かば[いうっ]|擁護/u],
  [/^寄せる$/u, 'で', /知人|親戚|居候|避難|泊[まめ]|家に|一時/u],
  [/^洗う$/u, 'で', /縁|きっぱり|悪[事習]|稼業|卒業/u],
  [/^(?:上げる|据える)$/u, 'で', /ようやく|重い|覚悟|どっしり|じっくり/u],
  [/^(?:抜く|折る|突っ込む|突込む)$/u, 'に', /省[くきい]|省略|工程|怠[りっけ]|雑談|話の|口論|関係|関わ|議論|邪魔|興味|無用|面倒|首尾/u],
  [/^(?:滑らせる|滑らす)$/u, 'がにで', /内緒|秘密|隠[しす]|情報|話し|発言|約束|口外|つい|うっかり|思わず|不用意|漏[られ]|他言/u],
  [/^奪われる$/u, 'にで', /感動|感激|美し|見事|思わず|圧倒|絶景|見とれ/u],
  [/^(?:丸く|酸っぱく|白く|長く|大きく|細く)する$/u, 'がにでの'],
  [/^(?:掛ける|貸す|貸さない|もって知る|もって示す|もって体験する)$/u, 'の'],
  [/^(?:磨く|組む|見せる|振るう|ふるう|並べる|据える|通す|見張る|みはる)$/u, 'がにで', /練習|仕事|技術|職人|努力|上達|能力|実力|技能|腕前|見事|得意|黙|考え|悩|沈黙|驚|思わず|感心|美し|壮大|成長|達人|匹敵|ついに|競|取[り組]|説明|正し|道理|礼儀|筋道|きちんと|長期|じっくり|本格/u],
  [/^(?:張る|はる|弾ませる|躍らせる|痛める|寄せる|削る|折る|おる)$/u, 'がに', /誇|自信|堂々|喜|期待|楽[しみ]|感動|被害|不幸|境遇|心配|知[っり]|世話|住|避難|知人|親戚|失[いうっ]|没頭|惜し|時間|奔走|努力|苦労|尽力|助[けか]|ために|方々|人のため/u],
  [/^(?:合わせる|そろえる|揃える)$/u, 'に', /と[^、。]{0,12}(?:久し|振り|ぶり|初めて|偶然|再び|同時)|再会|対面|出会|遭遇|待ち合わせ|一堂/u],
  [/^(?:上げる|下ろす|動かす|越える|入れる|刺す)$/u, 'に', /重[いか]|ようやく|ついに|やっと|仕事|片付|難所|終盤|乗り越|注意|忠告|確認|慎重|丁寧|あらかじめ|念のため|口外|話さな|漏らさ|漏れな|内緒|秘密|予防/u],
  [/^(?:引く|引っ張る|引っぱる|抜く|突っ込む|突込む)$/u, 'がで', /撤退|事業|取引|採算|関係|無関係|計画|仕事|交渉|面倒|騒[ぎ動]|口論|争|迷惑|失敗|ミス|チーム|足手まとい|細部|一切|作業|油断|最後まで/u],
];

function frameVariants(phrase: string, stem: string): CaseVariant[] {
  const variants: CaseVariant[] = [];
  function add(offset: number, markers: string, evidence?: RegExp) {
    if (offset >= stem.length) return;
    for (const marker of markers) {
      // 同じ述語でも複数の意味で用いられる。先に登録した意味の条件だけに限定しない。
      const prior = variants.find(variant => variant.offset === offset && variant.marker === marker);
      if (prior) {
        prior.evidence = prior.evidence && evidence ? new RegExp(prior.evidence.source + '|' + evidence.source, 'u') : undefined;
        continue;
      }
      variants.push({
        key: stem.slice(0, offset) + marker + stem.slice(offset + 1),
        offset, marker, checkObject: phrase[offset] === 'を', evidence,
      });
    }
  }
  const object = phrase.indexOf('を');
  // 物を指す名詞と動詞の組では、実際にその物を使う場合も考えられる。
  // 対象の固定した連語でのみ他動詞の主格を見直す。
  if (/^(?:矛先を向ける|火中の栗を拾う|一石を投[じず]る|お茶を(?:濁す|にごす)|門戸を(?:開く|広げる|閉ざす)|裾野を広げる|拍車を[掛か]ける)$/u.test(phrase)) add(object, 'が');
  if (/^拍車を[掛か]ける$/u.test(phrase)) add(object, 'に', /[化増減昇騰縮落展]に|一層|いっそう|さらに|ますます|勢い|速度|加速|深刻/u);
  if (/^.+に.+を塗る$/u.test(phrase)) add(object, 'に');
  if (object > 0 && ABSTRACT_OBJECT.test(phrase.slice(0, object))) {
    const verb = phrase.slice(object + 1);
    if (/^(?:浴びる|受ける|打つ|刺す|下ろす|閉じる|懸ける|かける|尽くす|注ぐ|発揮する|挙げる|果たす|示す|積む|交わす|述べる|遂げる|決める|つける)$/u.test(verb)) add(object, 'が');
    if (/^(?:託す|託する|懸ける|発揮する|尽くす|示す|遂げる)$/u.test(verb)) add(object, 'に');
  }
  if (object > 0 && BODY_OR_ABILITY.test(phrase.slice(0, object))) {
    const verb = phrase.slice(object + 1);
    for (const [predicate, markers, evidence] of FRAMES) if (predicate.test(verb)) add(object, markers, evidence);
  }
  // 複数の格を含む句は「顔から」「肩の」のような変えない部分を手掛かりにできる。
  const subject = phrase.indexOf('が');
  if (subject > 0) {
    if (/^(?:旗色|形勢|居心地|虫の居所|幸先|分)が(?:悪い|良い|よい)$/u.test(phrase)) add(subject, 'を');
    if (/^気が抜けない$/u.test(phrase)) add(subject, 'で', /一瞬|油断|緊張|警戒|集中/u);
    const verb = phrase.slice(subject + 1);
    if (BODY_OR_ABILITY.test(phrase.slice(0, subject))) {
      if (/^(?:広い|早い|軽い|重い|堅い|高い|狭い|長い|痛い|青ざめる|高鳴る|覚める|利く|上がらない|すくむ|躍る|弾む|振るう)$/u.test(verb)) add(subject, 'を');
      if (/^(?:切れる|回る|立つ)$/u.test(verb)) add(subject, 'を', /評[し判価]|賢|利口|優秀|機転|頭脳|才能|能力|腕前|有能|実[に力]|聡明|天才|思考|理解|頭の回転/u);
    }
    if (/^(?:.+の[一-龯])$/u.test(phrase.slice(0, subject)) && /^(?:下りる|抜ける|出る|落ちる)$/u.test(verb)) add(phrase.indexOf('の'), 'を');
    if (/^[一-龯]+になる$/u.test(verb)) add(phrase.indexOf('に', subject), 'を');
    if (/^(?:引き締まる|棒になる|下がる|下りる|落ちる|出る)$/u.test(verb) &&
        /^(?:身|頭|足|肩の荷|.+から.+)$/u.test(phrase.slice(0, subject))) add(subject, 'を');
    if (/^(?:立たない|立つ)$/u.test(verb) && phrase.slice(0, subject) === '歯') add(subject, 'にで');
    if (/^身が入(?:る|らない)$/u.test(phrase)) add(subject, 'で', /仕事|勉強|学習|練習|授業|作業|研究|読書|稽古|活動|集中/u);
  }
  const indirect = phrase.indexOf('に');
  if (indirect > 0) {
    const noun = phrase.slice(0, indirect);
    const verb = phrase.slice(indirect + 1);
    if (/^(?:思う壺|思うつぼ|術中|わな|罠)$/u.test(noun) && /^(?:[は嵌]まる|陥る)$/u.test(verb)) add(indirect, 'が');
    if (noun === '陣頭' && verb === '立つ') add(indirect, 'が', /指揮|率い|自ら|先頭|リーダー|先頭に|統率/u);
    if (noun === '暗礁' && verb === '乗り上げる') add(indirect, 'で', /交渉|計画|事業|協議|改革|合意|経営|開発/u);
    if (noun === '大船' && verb === '乗る') add(indirect, 'で', /安心|心強|任せ|頼もし/u);
    if (noun === '老骨' && /^(?:むち|鞭)を?打つ$/u.test(verb)) add(indirect, 'で');
    if (noun === '棚' && verb === '上げる') add(indirect, 'が', /自分|自ら|自身|己|都合|失敗|欠点/u);
    if (BODY_OR_ABILITY.test(noun)) {
      if (/^(?:秘める|刻む|銘じる|銘ずる|負えない|[ぁ-ゖ一-龯]{1,4}ができる)$/u.test(verb)) add(indirect, 'で');
      if (/^(?:染みる|しみる|こたえる|堪える)$/u.test(verb)) add(indirect, 'を');
      if (/^(?:来る|くる|かける|掛ける|入れる)$/u.test(verb)) add(indirect, 'で', /怒|苛|腹を立て|腹が立|失礼|不快|無礼|うぬぼ|自慢|得意|実績|肩書|優勝|名誉|知らせ|噂|うわさ|情報|評判|報告|伝え|内緒/u);
      if (/^入れても.+ない$/u.test(verb)) add(indirect, 'の');
    }
    if (/^(?:正面|矢面|岐路|窮地|先頭|先陣|絶頂)$/u.test(noun) && /^立/u.test(verb)) add(indirect, 'で', /非難|批判|責任|攻撃|先陣|率い|先立|活動|直面|一身/u);
    if (/^[一-龯]を(?:縦|横|左右|上下)$/u.test(noun) && verb === '振る') add(indirect, 'で');
    if (/^(?:火|傷口|顔|手|耳)に[一-龯ぁ-ゖ]{1,4}を/u.test(phrase)) add(indirect, 'で', /口出し|口を出|騒ぎ|不満|喧嘩|けんか|争い|逆効果|怒り|逆上|事態|悪化|火種|対立/u);
    if (/^[一-龯]の[一-龯]にする$/u.test(phrase)) add(indirect, 'を');
    if (/^(?:[一-龯]{1,2}の)?[一-龯]{1,2}に[一-龯]{1,3}$/u.test(phrase)) add(indirect, 'のでを', SAYING);
  }
  if (/^.+も[一-龯]+から.+る$/u.test(phrase)) {
    const offset = phrase.indexOf('から');
    variants.push({ key: stem.slice(0, offset) + 'で' + stem.slice(offset + 2), offset, marker: 'で', evidence: SAYING });
  }
  if (/^.+ぬ[一-龯]の[一-龯]+$/u.test(phrase)) add(phrase.indexOf('の'), 'に', SAYING);
  if (/^[一-龯]は[一-龯][えけげせてべめれ]$/u.test(phrase)) add(1, 'を', /思い立|すぐ|すぐさま|即座|早速|さっそく|今すぐ|ことわざ|ためらわず|行動/u);
  if (/^[一-龯]も[ぁ-ゖ]+(?:ない|ず)$/u.test(phrase)) add(1, 'に', /には|無視|見向き|関心|気にせず|集中|ひたすら/u);
  if (/^.+返事で.+$/u.test(phrase)) add(phrase.indexOf('で'), 'を');
  if (/^.+も.+もない$/u.test(phrase)) add(phrase.lastIndexOf('も'), 'を');
  if (/^(?:喉|のど)から手が出る$/u.test(phrase)) {
    const offset = phrase.indexOf('から');
    variants.push({ key: stem.replace('から', 'に'), offset, marker: 'に', evidence: /欲し|ほし|手に入れ|切望/u });
  }
  if (/^.+の(?:探り合い|張り合い|引っ張り合い)$/u.test(phrase)) add(phrase.indexOf('の'), 'を', /長引|続[きいく]|交渉|互い|繰り広げ/u);
  if (/の向くまま.+の向くまま$/u.test(phrase)) add(phrase.lastIndexOf('の'), 'に');
  if (/^[一-龯]の込んだ$/u.test(phrase)) add(1, 'を');
  if (/^(?:目|手|身)に余る$/u.test(phrase)) add(1, 'を');
  if (/^[一-龯]に汗を握る$/u.test(phrase)) add(1, 'の');
  if (/^[一-龯]の力を抜く$/u.test(phrase)) add(1, 'でが');
  if (/^[一-龯]の(?:手も|限り)/u.test(phrase)) add(1, 'が');
  if (/^一[一-龯]も(?:譲ら|引か|退か|許さ)ない$/u.test(phrase)) add(2, 'が');
  if (/に.+を塗る$/u.test(phrase)) add(object, 'が');
  return variants;
}

/** 正用見出しを格の前後で分け、活用を除いた既存の索引キーを生成する。 */
export function caseVariants(phrase: string, stem: string): CaseVariant[] {
  const split = /^(.{1,8}?)(から|[をがにで])(.+)$/u.exec(phrase);
  const frames = frameVariants(phrase, stem);
  if (!split) return frames;
  const [, left, particle, predicate] = split;
  const offset = left.length;
  const rest = stem.slice(offset + particle.length);
  if (!rest || !/[一-龠]/u.test(left)) return frames;
  let markers: string[] = [];
  if (particle === 'を') {
    if (OBJECT_PREDICATE.test(predicate) ||
        /^(?:返上する|取り直す|持ち直す|細める|こまねく|切らす|凝らす|奮う|ひそめる|掴む|弾ませる|惜しまない|そろえる|潜める|そらす)$/u.test(predicate)) markers = ['に'];
    if (/^(?:知恵|知力|力|声|勇気|頭脳|英知)$/u.test(left) && /^(?:絞る|しぼる|振り絞る|出し切る)$/u.test(predicate)) markers = ['に'];
    if (predicate === '焼く' && left === '手') markers = ['が'];
    if (predicate === '押す' && left === '背中') markers = ['に'];
    if (predicate === '持たせる' && left === '花') markers = ['に'];
    if (/^(?:抜かれる|抜く)$/u.test(predicate) && /^(?:度肝|度胆|どぎも)$/u.test(left)) markers = ['が'];
    if (/^(?:長く|丸く|白く|黒く|大きく|細く)する$/u.test(predicate)) markers = ['が'];
  } else if (particle === 'に') {
    if (NON_OBJECT.test(predicate)) markers = ['を'];
    if (/^[一-龠ぁ-ゖ]{1,3}[をが](?:握る|当てる|あてる|できる|つける|塗る|走る|入る|出る)$/u.test(predicate)) markers = ['を', 'が'];
    if (/^[描か]いた[一-龠]$/u.test(predicate)) markers = ['を'];
    if (predicate === '流す') markers = ['で'];
  } else if (particle === 'が' && /^(?:(?:塞がら|ふさがら|立た|届か|回ら|出)(?:ない|ぬ)|遠のく|すくむ|震える|震う|弾む|早まる|高まる|和らぐ|縮む|すり減る)$/u.test(predicate)) {
    markers = ['を'];
  } else if (particle === 'から' && /^(?:[一-龠々]{1,3}が(?:出る|落ちる)|[ぁ-ゖ一-龠]{3,5})$/u.test(predicate)) {
    markers = ['まで'];
  } else if (particle === 'で' && predicate === '笑う') {
    markers = ['を', 'に'];
  }
  return [...markers.map(marker => ({ key: left + marker + rest, offset, marker })), ...frames];
}

export function fitsIdiomCase(variant: CaseVariant, text: string, start: number, tokens: readonly Token[], index: number): boolean {
  const at = start + variant.offset;
  if (tokens[index]?.start !== start || tokens[index].posDetail1 === '固有名詞') return false;
  while (tokens[index]?.end <= at) index++;
  const particle = tokens[index];
  if (!particle?.isParticle() || particle.start !== at || particle.surface !== variant.marker ||
      tokens[index - 1]?.end !== at || tokens[index + 1]?.start !== particle.end) return false;
  const outside = contextAround(text, start, start + variant.key.length, 40);
  const end = start + variant.key.length;
  if (LITERAL.test(outside) || /^.{0,5}[」』](?:という表現|という言葉|の意味|の用法)/u.test(text.slice(end, end + 14))) return false;
  if (variant.evidence && !variant.evidence.test(outside)) return false;
  if (variant.evidence === SAYING &&
      !/^(?:る|た|て|ない|なかった)?(?:だ|で[すはあ]|と|みたい|同然|のよう|そのもの|に等し|にほかな|に過ぎ|[」』])/u.test(text.slice(end, end + 12))) return false;
  // 形容詞を動詞の前で連用修飾する「口を軽くする」「目を高く描く」は正しい。
  if (variant.marker === 'を' && tokens[index + 1]?.pos === '形容詞' &&
      text[end] === 'く' && text[end + 1] !== 'て') return false;
  // 「胸が高鳴る」の自動詞も使役にすれば「胸を高鳴らせる」と目的語を取れる。
  if (variant.marker === 'を' && /^(?:[わかがさたなばまら]せ|[わかがさたなばまら]れる)/u.test(text.slice(end, end + 3))) return false;
  if (variant.checkObject) {
    if (PHYSICAL.test(outside) && !/^(?:手[がに]尽く|骨[がに]折)/u.test(variant.key)
        && !(variant.marker === 'が' && /練習|鍛錬|稽古|修業/u.test(outside))) return false;
    // 「板を胸に張った」など目的語が別にある場合は格を断定しない。先行節の目的語は除く。
    if (variant.marker !== 'の' && !/(?:長く|酸っぱく|丸く)$/u.test(variant.key)
        && !/を前に.{0,8}$/u.test(text.slice(Math.max(0, start - 12), start))) {
      for (let i = index - 2; i >= 0 && tokens[i].end >= start - 12; i--) {
        const prior = tokens[i];
        if (prior.pos === '動詞' || prior.pos === '形容詞' || prior.pos === '記号' || /^(?:が|は)$/u.test(prior.surface)) break;
        if (prior.surface === 'を') return false;
      }
    }
    // 「骨が折れた」「腕が磨かれた」の自動詞・可能・受け身では主格の「が」が自然。
    if (variant.marker === 'が' && /^(?:[わかがさたなばまら]れ|[えけげせてねべめれ][るたてなま]|でき)/u.test(text.slice(end, end + 3))) return false;
    // 「手で引いた線」など、後ろの名詞が目的語になる連体節は除く。
    if (variant.marker !== 'が') {
      for (let i = index + 2; i < tokens.length && tokens[i].start <= end + 5; i++) {
        const current = tokens[i];
        if (current.start >= end && current.isNoun() && current.posDetail1 === '一般') return false;
        if (current.pos !== '助動詞' && current.pos !== '動詞') break;
      }
    }
    return true;
  }
  // やり直す、許すなどの意味が明らかな時だけ、手段の「で」を直す。
  if (variant.marker === 'で' && variant.key.endsWith('流')) return FIGURATIVE_OBJECT.test(outside) && !CLEANING.test(outside);
  if (variant.key.startsWith('的に')) return !/弓|矢|射撃|銃|的当て|射場/u.test(outside);
  if (variant.key.startsWith('手が焼')) return /世話|扱い|手間|苦労|困っ|苦戦|わがまま|難航|苦心/u.test(outside)
    && !/日焼|火傷|火災|炎|火に|熱[い湯]|焦げ|焼け/u.test(outside);
  if (variant.key.startsWith('花に')) return /譲|功績|功労|活躍|立て|見せ場|手柄|引き立/u.test(outside);
  if (variant.key.startsWith('背中に')) return /勇気|激励|応援|励ま|後押し|決心|決断|勧め|挑戦/u.test(outside)
    && !/印|スタンプ|判子|はんこ|ボタン|力を/u.test(outside);
  if (/^鼻[をに]笑/u.test(variant.key)) return /を[^。、，\s]{0,6}鼻を|冗談|諦め|冷笑|馬鹿|ばかに|軽蔑|嘲笑|あざ笑|見下/u.test(outside)
    && !/顔|容姿|団子鼻|大きな鼻|低い鼻|長い鼻/u.test(outside);
  if (variant.key.startsWith('絵を')) return !/描画|模様|お菓子|絵の具|絵付け|食用|食べ|焼い/u.test(outside);
  return true;
}
