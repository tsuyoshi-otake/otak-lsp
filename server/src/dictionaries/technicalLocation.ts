// 説明に含まれる素材・目的語と、説明の対象になる名称を分ける。
// この段階では名称自体の正誤を判定しない。confidence は構文上の確かさを表す。
type Role = 'definition' | 'method' | 'result' | 'spelling';
interface Subject {
  start: number;
  end: number;
  name: string;
  role: Role;
  confidence: number;
}

const quotation: Readonly<Record<string, string>> = { '」': '「', '』': '『', '”': '“', '"': '"', '）': '（', ')': '(' };
const heading = /^(?:図|表|欄|凡例|記号|標準|規格|名称|例|文中|次|下記|画面)の/u;
const separator = /[。！？、，,；;：:\n\r]/u;
// 説明内部の否定（「ゼロでない値」「器具を使わずに」）と、命名・選択そのものの否定は分ける。
const denied = /(?:とは(?:限ら|いえ|言え|言わ|呼[ばび]|認め|みなせ|思え|書[かい])|(?:では|じゃ)(?:な[いか]|なく[、。]|ありません)|で(?:ない|なく)(?:[。、]|$)|と(?:呼|称|選)[ばび](?:な|ず|ません)|と(?:判断|判定|定義|分類|記載|解釈|結論)し(?:な|ません)|(?:を|に)(?:使わ|選ば|用い|採用し|利用し|活用し|適用し)(?:な[いかく]|ず(?!に)|ません)|を(?:表さ|意味し|示さ|指さ)ない)/u;
const qualified = /(?:[てで]い(?:ない|ません)(?:[。、]|$)|ことは(?:ない|ありません)|かどうか|と(?:言う|いう|呼ぶ|書く|する|記す)(?:のは|のが|ことは).{0,8}(?:誤|間違|不適|違う)|(?:誤記|誤用|誤り|間違い)(?!を|の|が)|とは(?:異なる|違う|無関係|関係な[いく])(?:[。!?]|です|だ|$)|という説|と仮定|のどちら|どれを|いずれを)/u;
const boundary = /(?:を|には?|では?|が|は|として|ため(?:には?)?|(?:した|とする|すべき|行う|当たる|あたる|担う|果たす|示す|表す|意味する|指す|使う|用いる|呼ぶ|称す|いう|なる|したい|られる|比べる|よる)|(?:図|表|欄|凡例|記号|標準|規格|名称|例|文中|右|左|項目|次|下記|該当|対象|画面)の)/gu;
const label = /^[\p{Script=Han}々ぁ-んァ-ヺーA-Za-z0-9Ａ-Ｚａ-ｚ０-９][\p{Script=Han}々ぁ-んァ-ヺーA-Za-z0-9Ａ-Ｚａ-ｚ０-９.+#_・／/-]*(?:[ \t]+[A-Za-z0-9][A-Za-z0-9.+#_/-]*)*$/u;
const pronoun = /^(?:(?:こ|そ|あ|ど)(?:れ|の|ちら|の場合|の例|の方法|の単位|の手順)|方法|もの|こと|場合|結果|部分|物|表|例|ため|よう|際|点|次|単位|名称|用語|判定|前者|後者|目盛り?|この単位|この例|その結果|以下|それぞれ|[0-9０-９]+)$/u;
const enumeration = /(?:や|又は|または|ならびに|及び|および|あるいは|もしくは|(?<=[一-鿿ァ-ヺ])か(?:つ|(?=[一-鿿ァ-ヺ]))|と(?=[一-鿿ァ-ヺA-Za-z]))/u;
const unitClause = /(?:単位|目盛|換算|等し|に相当|に当た|にあた|対応する量)/u;

function nounBefore(text: string, at: number): Pick<Subject, 'start' | 'end' | 'name'> | undefined {
  const left = text.slice(0, at).trimEnd();
  let start = 0, end = left.length;
  const closing = left[end - 1], opening = quotation[closing];
  if (opening) {
    start = left.lastIndexOf(opening, end - 2) + 1;
    if (!start) return;
    end--;
  } else {
    // 後ろから一番近い節・格の境界で切る。「の」「な」や送り仮名は複合名の一部にもなる。
    for (let i = end - 1; i >= 0; i--) {
      if (separator.test(left[i])) { start = i + 1; break; }
    }
    const phrase = left.slice(start).trimStart().replace(heading, '');
    const offset = end - phrase.length;
    start = offset;
    for (const part of phrase.matchAll(boundary)) {
      if (!part.index || part.index + part[0].length === phrase.length) continue;
      // 格の直後の「は」「が」は名称の語頭にもなる。かなだけの名詞も途中で分割しない。
      if (part.index + offset === start && /^[はが]$/u.test(part[0]) ||
          /^[ぁ-ん]+$/u.test(left.slice(start)) && !/^(?:ため|して|当たる|示す|使う|担う)/u.test(left.slice(start))) continue;
      start = offset + part.index + part[0].length;
    }
    // 「主題は、資料で名称と呼ぶ」の「で」は呼び方の出典に付く格助詞。
    if (/(?:表|帳|欄|辞書|文書|資料|規格|図)では$/u.test(left.slice(0, start)) &&
        /は.+では$/u.test(left.slice(0, start)) && /^と(?:呼|称|記)/u.test(text.slice(at))) start--;
    if (/^(?:一|[1１])(?=[ァ-ヺ一-鿿])/u.test(left.slice(start)) &&
        /^(?:が|に対応|の欄|は)/u.test(text.slice(at)) && unitClause.test(text.slice(at) + text.slice(0, start))) start++;
  }
  while (start < end && /\s/u.test(text[start])) start++;
  while (end > start && /\s/u.test(text[end - 1])) end--;
  const name = text.slice(start, end);
  if (!name || name.length > 40 || !label.test(name) || pronoun.test(name) ||
      !opening && (enumeration.test(name) || /(?:[てをはがでに]$|する$|した$|^の[一-鿿ァ-ヺ]|(?:ため|こと|だけ|場合|よう|一つ|の単位|もの|とき|際|点が)$|^[ぁ-ん]$)/u.test(name))) return;
  if (/(?:及び|および|などと|あるいは|または|もしくは|や|と)[「『]?$/u.test(text.slice(0, start)) && start) return;
  return { start, end, name };
}

// 同じ「を」でも、命名の対象・実行手段・単なる操作対象を後続述語で分ける。
// 強さの順に、明示的な命名、判断の結論、目的を伴う手段、説明の見出しを扱う。
interface Frame {
  marker: RegExp;
  role: Role;
  confidence: number;
  accepts?: (left: string, right: string) => boolean;
}
const frames: readonly Frame[] = [
  { marker: /と(?:呼[ばびぶんべ]|名付け|称[すしさ]|定義|表記|命名|い[うい](?=$|[。、「」]|ます|ました)|いいま|言[ういっ])/gu, role: 'definition', confidence: .99 },
  { marker: /(?:(?<!こ)とは(?!(?:いえ|いう|言う|別|違|同|関係|関連|似|逆|反対|無関係|異な|区別|独立|対照|結び|別物|並べ))|という(?:用語|名称|言葉|の)は|の(?:定義|意味)は|が(?:意味する|指す|表す|示す)のは)/gu,
    role: 'definition', confidence: .98 },
  { marker: /と(?:判定|判断|結論|認定|断定|明記|記録|記述|記し|記す|記載|分類|特定|見な|みな|診断|評価)|に(?:分類|区分|認定)|として(?:分類|区別|判定)/gu,
    role: 'result', confidence: .96 },
  { marker: /に(?:当たる|あたる|相当する|該当する)(?=の[はが]|[。、]|$)/gu, role: 'result', confidence: .94,
    accepts: (l, r) => !l || /(?:[^でに]は|「)$/u.test(l) && !/(?:目盛り?|単位)は$/u.test(l) || /^に.{1,5}の[はが]/u.test(r) },
  { marker: /(?:と(?:なる|なっ|した|する)|なの(?:で|は)|で[、，]|です|だ[。、]|だ$|である|単位で)/gu,
    role: 'result', confidence: .98,
    accepts: (l, r) => (!/^(?:だ|である)/u.test(r) || /(?:当たる|名称は|判定は|単位は|結果は)$/u.test(l)) && /(?:(?:判定|結論|分類|名称|名前|略称|用語|呼称|記号|単位|目盛り?|結果|呼び方|答え)(?:は|が)[、，]?|単位を|に(?:当たる|あたる|相当する|該当する))[「『]?$/u.test(l) },
  { marker: /は(?=.{3,100}を(?:指[すし]|意味|表[すし]|示[すし]))/gu, role: 'definition', confidence: .91,
    accepts: (l, r) => (!l || /(?:図|表|凡例|画面)の[「『]?$|[、，「『]$/u.test(l)) && !/^は(?:ず|じ|な|っ)/u.test(r) },
  { marker: /(?:を|は|だ[。]?|の(?:図|記号|構造|名称|機能))/gu, role: 'definition', confidence: .96,
    accepts: (l, r) => (!/^を/u.test(r) || /^を(?:観察|指[すし]|調べ|確認|図示|描|取り出)/u.test(r)) && /(?:に(?:当たる|あたる|相当する|該当する)|(?:役目|役割|機能|働き)を(?:果たす|担う)|を(?:示す|表す|指す|意味する))[「『]?$/u.test(l) },
  { marker: /を(?:使[いうえっ]|使用|用い|利用|活用|応用|採用|適用|導入|選[びぶん択]|組み込|取り入れ|実行|実施|試[しす]|行[いうっ])/gu,
    role: 'method', confidence: .87,
    accepts: (l, r) => l.length + r.length >= 14 && !/^を(?:選んで|実行せず|選ぶこと|実施可能|利用可能|選択可能|使用可能|適用可能)/u.test(r) && !/^を(?:用い|使い|利用し|使用し|適用し|実施し)た(?:[一-鿿ァ-ヺ]|こと)/u.test(r) },
  { marker: /の(?:利用例|使用例|活用例|適用例|特徴|性質|実演|仕組み|手順|工程|一工程|段階|使い方|用途|原理|具体例|図(?=に|で|を)|構造|記号|項(?:目)?(?=に|で|へ)|欄)|では(?=まず|最初に|先に|はじめに)/gu,
    role: 'method', confidence: .79,
    accepts: (l, r) => !l || /[、，「『]$|(?:のが|のは|にある|による|を示す|に当たる|の|で一)$/u.test(l) && l.length + r.length > 14 },
  // 量と名称の対応は、数詞を名称の外側に残す。
  { marker: /(?:が|は|に対応|に換算|に切り替|で統一)/gu, role: 'result', confidence: .89,
    accepts: (l, r) => /(?:^|[、，：:])[一1１]$/u.test(l) && /等し|に対応|に当たる|に相当|にあたる/u.test(r) ||
      /^(?:に換算|に切り替|で統一)/u.test(r) && (unitClause.test(l + r) || /[一1１]とする$/u.test(l)) && /(?:を|とする)[「『]?$/u.test(l) }
];

/** 1 文の中から説明対象を一つだけ選び、引用符を除いた原稿上の UTF-16 範囲を返す。 */
export function locateTechnicalSubject(text: string): Subject | undefined {
  if (text.length < 6 || text.length > 240 || /[。！？\r\n\x60]/u.test(text.slice(0, -1)) || denied.test(text) || qualified.test(text)) return;
  if (text.match(/[「『]/gu)?.length !== text.match(/[」』]/gu)?.length) return;
  const found = new Map<number, Subject>();
  // 複数の構文が見る同じ助詞の左側を何度も解析しない。
  const nouns = new Map<number, ReturnType<typeof nounBefore>>();
  for (const frame of frames) {
    for (const match of text.matchAll(frame.marker)) {
      const at = match.index!;
      if (!nouns.has(at)) nouns.set(at, nounBefore(text, at));
      const noun = nouns.get(at);
      if (!noun || /(?:とき|際|場合|こと)の|べき|^(?:こと|なく|ない|別の)/u.test(noun.name)) continue;
      const left = text.slice(0, noun.start), right = text.slice(at);
      if (frame.accepts && !frame.accepts(left, right)) continue;
      let confidence = frame.confidence;
      if (frame.role === 'method') {
        // 見出しの説明中にも「～を使う」が現れる。手段を表す従属節の目的語とは区別する。
        if (!left && /^の(?:利用例|使用例|活用例|適用例|特徴|実演|用途|使い方|原理)/u.test(right)) confidence = .94;
        if (/^(?:を(?:採用|選択|使用|適用|利用)する(?:か|とき|場合)|を使う場合)/u.test(right) ||
            /(?:にも|に|で)$/u.test(left) && /^(?:も|各|その|この)/u.test(noun.name) ||
            /[てで]?[一-鿿]{1,8}の.+/u.test(noun.name) && left && !/[、，「『]$/u.test(left)) confidence -= .10;
      }
      const prior = found.get(noun.start);
      if (!prior || confidence > prior.confidence) {
        found.set(noun.start, { ...noun, role: frame.role, confidence });
      }
    }
  }
  // 見出しや作業報告で定義が省略されても、単独の長い外来語は表記だけ検討できる。
  // 製品番号、複合語の一部、列挙、説明対象が既に複数ある文は対象にしない。
  if (!found.size) {
    const [word, other] = text.matchAll(/[ァ-ヺー]{5,}/gu);
    if (!word || other || word[0].length > 32) return;
    const start = word.index!, end = start + word[0].length;
    if (/[・一-鿿々a-zA-Z0-9_-]$/u.test(text.slice(0, start)) || !/^(?:[がはをのにでへ、。]|$)/u.test(text.slice(end))) return;
    return { start, end, name: word[0], role: 'spelling', confidence: .5 };
  }
  const [best, next] = [...found.values()].sort((a, b) => b.confidence - a.confidence);
  if (!best || next && best.confidence - next.confidence < .045) return;
  return best;
}
