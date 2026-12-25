import { Token } from '../../../../shared/src/types';
import { ProofreadingRuleContext } from './proofreadingRuleTypes';
import { typingVariants } from './kanaSpellingIndex';

// 日常の普通名詞。固有名詞や製品名は文書内での反復を根拠にする。
const vocabulary = [
  'エレベーター エスカレーター マンション アパート ベランダ バルコニー インターホン エントランス',
  'カーテン カーペット クッション ソファー テーブル ベッドルーム キッチン トイレットペーパー',
  'シャンプー ドライヤー タオルケット ハンカチ カレンダー リモコン ストーブ エアコン',
  'スーツケース リュック ランドセル アクセサリー ネックレス イヤリング ブレスレット サングラス',
  'スニーカー ジャケット セーター スカート ワンピース パジャマ エプロン ヘルメット',
  'バッテリー ハンドル ブレーキ オートバイ トラック タクシー バスケット バスターミナル',
  'スーパーマーケット コンビニエンスストア レストラン コーヒーショップ カフェテリア デパート',
  'メニュー ドレッシング デザート アイスクリーム チョコレート キャラメル ビスケット',
  'ドーナツ ホットケーキ シュークリーム プリン アーモンド チーズケーキ ヨーグルト',
  'オムレツ オムライス ハンバーグ ハンバーガー ホットドッグ サンドイッチ スパゲッティ',
  'カレーライス ソーセージ コロッケ ブロッコリー アスパラガス カリフラワー アボカド',
  'グレープフルーツ パイナップル オレンジ レモネード ミネラルウォーター',
  'オリーブオイル マヨネーズ ケチャップ マーガリン フライパン オーブン トースター',
  'アレルギー リハビリ リハビリテーション クリニック インフルエンザ ストレス カウンセリング',
  'トレーニング ウォーキング ジョギング サッカー バドミントン バスケットボール バレーボール',
  'ラケット ユニフォーム スタジアム グラウンド オリンピック マラソン キャンプ テント',
  'オーケストラ コンサート クラシック バイオリン トランペット サックス フルート チケット',
  'クリスマス ハロウィーン パーティー バースデー プレゼント サプライズ イベント アルバム',
  'ボランティア サークル ワークショップ アンケート ディスカッション プレゼンテーション',
  'コミュニケーション シミュレーション シミュレーター デモンストレーション リハーサル',
  'スケジュール カリキュラム セミナー パンフレット ポスター チラシ アナウンス メッセージ',
  'ジャーナリスト ニュース インタビュー アナウンサー テレビジョン ドキュメンタリー',
  'リュックサック バックパック ハンドバッグ トートバッグ ショルダーバッグ ポシェット',
  'コインロッカー パスポート ストラップ カメラマン グラスファイバー トッピング',
  'ティッシュ ティッシュペーパー キッチンペーパー ペーパータオル ウェットティッシュ',
  'ラップフィルム アルミホイル ポリバケツ ビニールシート ビニールテープ ハンドソープ',
  'タンブラー コーヒーメーカー ジューサー オーブントースター ミキサー ドライバー',
  'クレジットカード キャッシュカード ショッピングカート スマートフォン イヤホン',
  'ホワイトボード ブラックボード キーボード スコアボード テーブルクロス スクリーン',
  'スキャナー カートリッジ コンセント タッチパネル プロジェクター ディスプレイ',
  'デジタルカメラ ビデオカメラ カメラケース コーヒーカップ ティーカップ マグカップ',
  'ビニールバッグ ボールペン クリップボード ファイルケース リングファイル',
  'トンネル ガードレール バイパス ロータリー モノレール プラットホーム',
  'スプーン フォーク ナプキン トレイ テーブルマット ソーサー ポット',
  'マフラー スカーフ ネクタイ ブラウス カーディガン レインコート サンダル',
  'ハーモニカ オルガン クラリネット シンバル タンバリン ピアニカ',
].join(' ').split(' ');

// 終端の長音や「サンドウィッチ」等、表記の選択であるものは補わない。
const accepted = new Set([...vocabulary, 'サンドウィッチ', 'サンドイチ', 'スパゲティ',
  'スパゲッティー', 'スパゲッテイ', 'グランド', 'ドーナッツ', 'ハロウィン', 'ヴァイオリン',
  'スキャナ', 'ディスプレー', 'プロジェクタ', 'キイボード', 'ホワイトボート']);
const small = 'ァィゥェォャュョッ';
const large = 'アイウエオヤユヨツ';
function* spellings(word: string) {
  yield* typingVariants(word);
  for (let i = 1; i < word.length; i++) {
    const index = small.indexOf(word[i]);
    if (index >= 0) yield word.slice(0, i) + large[index] + word.slice(i + 1);
    if (word[i] === 'ン' || word[i] === 'ソ') {
      yield word.slice(0, i) + (word[i] === 'ン' ? 'ソ' : 'ン') + word.slice(i + 1);
    }
  }
}

function indexWord(index: Map<string, string | null>, word: string, minimum = 4) {
  for (const variant of spellings(word)) {
    if (variant.length < minimum || accepted.has(variant)) continue;
    const previous = index.get(variant);
    index.set(variant, previous === undefined || previous === word ? word : null);
  }
}
const standard = new Map<string, string | null>();
for (const word of vocabulary) indexWord(standard, word);

// 三文字の普通名詞は人名にもなりやすいので、転置だけを対象に用途を示す語を要求する。
const shortNouns = new Map<string, { preferred: string; cue: RegExp } | null>();
function shortTerms(words: string, cue: RegExp) {
  for (const preferred of words.split(' ')) {
    for (const variant of typingVariants(preferred)) {
      if (variant.length !== 3 || accepted.has(variant)) continue;
      shortNouns.set(variant, shortNouns.has(variant) ? null : { preferred, cue });
    }
  }
}
shortTerms('ピアノ ギター ドラム ラッパ', /音|楽|奏|曲|弾|鍵盤|習|練習|演|教室|調律|舞台|部屋|教え/u);
shortTerms('タオル シャツ コート ズボン', /洗|干|ぬら|濡|絞|拭|掛|巻|着|脱|畳|風呂|衣類|布|入浴|首|手拭/u);
shortTerms('レモン バナナ トマト メロン', /果|野菜|皮|食|味|切|刻|煮|焼|炒|冷|甘|酸|畑|農/u);

// 色・原料・サイズを示す語に限って複合語の後半を照合する。任意の名称を切り分けない。
const qualifier = /^(?:ホワイト|ブラック|ミルク|ビター|ダーク|スイート|ナッツ|フルーツ|バニラ|チョコレート|チョコ|ストロベリー|マンゴー|イチゴ|レモン|ミント|キャラメル|ココア|コーヒー|ソフト|ミニ|ジャンボ|キッズ|ベビー|スポーツ|アウトドア|オフィス|ポータブル|デジタル|ハンド)/u;

// 短い語の転置や促音の脱落は、修飾語と組み合わさる場合だけ調べる。
const shortBases = new Map<string, string | null>();
for (const word of ['カメラ', 'カップ', 'バッグ', 'パック', 'ボード', 'マット', 'ラック', 'ケース']) {
  indexWord(shortBases, word, 3);
}

function compoundSpelling(word: string): string | undefined {
  const prefix = qualifier.exec(word)?.[0];
  if (!prefix) return;
  const tail = word.slice(prefix.length);
  const base = standard.has(tail) ? standard.get(tail) : shortBases.get(tail);
  return base ? prefix + base : undefined;
}

// 辞書に別表記でも載る濁点は普通名詞としての表記に限定する。
const voiced = new Map([['バトミントン', 'バドミントン']]);

/** 普通名詞の候補を単語全体で一意に決める。文書内の造語は checkRepeatedTerms が扱う。 */
export function* katakanaSpellings(ctx: ProofreadingRuleContext, starts: ReadonlyMap<number, Token>) {
  // 「と」は並列の助詞にもなるため、末尾までが既知語で、直前が単独の名詞でない場合に絞る。
  for (const match of ctx.text.matchAll(/[ァ-ヶー]{3,16}[卜と]/gu)) {
    const word = match[0], start = match.index!;
    const preferred = word.slice(0, -1) + 'ト';
    const tail = ctx.text.slice(start + word.length, start + word.length + 4);
    if (!accepted.has(preferred) && !accepted.has(preferred.replace(/^(?:ウェブ|オンライン|デジタル|ミニ|チャリティー)/u, ''))) continue;
    if (word.endsWith('と') && (!/^(?:[をがはのにもで]|用紙|調査|結果|回答|会場)/u.test(tail) ||
        starts.get(start)?.baseForm === word.slice(0, -1))) continue;
    if (!ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    yield { start, word, preferred };
  }
  for (const match of ctx.text.matchAll(/[ァ-ヶー]{3,}/gu)) {
    const word = match[0], start = match.index!;
    if (word.length > 16 || accepted.has(word) ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    const short = shortNouns.get(word);
    if (short) {
      const left = ctx.text.slice(Math.max(0, start - 15), start).split(/[。！？\n]/u).pop() ?? '';
      const right = ctx.text.slice(start + word.length, start + word.length + 15).split(/[。！？\n]/u)[0];
      if (!short.cue.test(left + right) || !/^[をがのはにもとで]/u.test(right)) continue;
    }
    const preferred = short?.preferred ?? voiced.get(word) ?? (standard.has(word) ? standard.get(word) : compoundSpelling(word));
    if (!preferred) continue;
    const token = starts.get(start);
    if (!token?.isNoun()) continue;
    if (token.surface !== word) {
      const next = starts.get(token.end);
      if (!next || next.posDetail1 === '固有名詞' || token.surface + next.surface !== word) continue;
      // 一字落ちた色名が人名に分割されても、残る普通名詞と正式な複合語が一致する場合は補える。
      const prefix = qualifier.exec(preferred)?.[0];
      const lostPrefixLetter = prefix && token.surface.length + 1 === prefix.length &&
        standard.has(word) && next.isNoun() && prefix + next.surface === preferred;
      // 複合語の前半の末尾を一字落とすと、前後とも既知の名詞に分かれる場合がある。
      const lostJoin = token.surface.length >= 2 && next.surface.length >= 2 &&
        token.posDetail1 === '一般' && next.posDetail1 === '一般' && preferred.length === word.length + 1 &&
        preferred.startsWith(token.surface) && preferred.endsWith(next.surface);
      if (!lostPrefixLetter && !lostJoin && (token.posDetail1 === '固有名詞' ||
          !(token.surface === preferred || token.posDetail1 === '代名詞' ||
            token.surface === prefix && next.baseForm === '*'))) continue;
    } else if (token.posDetail1 === '固有名詞' || token.baseForm !== '*' && !voiced.has(word)) continue;
    if (/[A-Za-z0-9_・]$/u.test(ctx.text[start - 1] ?? '') ||
        /^(?:[A-Za-z0-9_・]|さん|氏|様|選手|社長|株式会社)/u.test(ctx.text.slice(start + word.length, start + word.length + 5))) continue;
    yield { start, word, preferred };
  }
}
