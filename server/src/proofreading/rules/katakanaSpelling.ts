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
].join(' ').split(' ');

// 終端の長音や「サンドウィッチ」等、表記の選択であるものは補わない。
const accepted = new Set([...vocabulary, 'サンドウィッチ', 'サンドイチ', 'スパゲティ',
  'スパゲッティー', 'スパゲッテイ', 'グランド', 'ドーナッツ', 'ハロウィン', 'ヴァイオリン']);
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

function indexWord(index: Map<string, string | null>, word: string) {
  for (const variant of spellings(word)) {
    if (variant.length < 4 || accepted.has(variant)) continue;
    const previous = index.get(variant);
    index.set(variant, previous === undefined || previous === word ? word : null);
  }
}
const standard = new Map<string, string | null>();
for (const word of vocabulary) indexWord(standard, word);

// 色・原料・サイズを示す語に限って複合語の後半を照合する。任意の名称を切り分けない。
const qualifier = /^(?:ホワイト|ブラック|ミルク|ビター|ダーク|スイート|ナッツ|フルーツ|バニラ|チョコレート|チョコ|ストロベリー|マンゴー|イチゴ|レモン|ミント|キャラメル|ココア|コーヒー|ソフト|ミニ|ジャンボ|キッズ|ベビー|スポーツ|アウトドア|オフィス|ポータブル|デジタル|ハンド)/u;

// 辞書に別表記でも載る濁点は普通名詞としての表記に限定する。
const voiced = new Map([['バトミントン', 'バドミントン']]);

/** 普通名詞の候補を単語全体で一意に決める。文書内の造語は checkRepeatedTerms が扱う。 */
export function* katakanaSpellings(ctx: ProofreadingRuleContext, starts: ReadonlyMap<number, Token>) {
  for (const match of ctx.text.matchAll(/[ァ-ヶー]{4,}/gu)) {
    const word = match[0], start = match.index!;
    if (word.length > 16 || accepted.has(word) ||
        !ctx.checkInBrackets && ctx.bracketDetector.isInsideBracket(start, ctx.bracketRanges)) continue;
    const token = starts.get(start);
    if (!token?.isNoun() || token.posDetail1 === '固有名詞') continue;
    if (token.surface !== word) {
      // 語末の重複文字や転置した断片が別のトークンになる場合に限定する。
      const next = starts.get(token.end);
      if (!next || next.posDetail1 === '固有名詞' || token.surface + next.surface !== word ||
          !standard.has(word) || !(token.surface === standard.get(word) || token.posDetail1 === '代名詞')) continue;
    } else if (token.baseForm !== '*' && !voiced.has(word)) continue;
    if (/[A-Za-z0-9_・]$/u.test(ctx.text[start - 1] ?? '') ||
        /^(?:[A-Za-z0-9_・]|さん|氏|様|選手|社長|株式会社)/u.test(ctx.text.slice(start + word.length, start + word.length + 5))) continue;
    let preferred = voiced.get(word) ?? standard.get(word);
    if (!standard.has(word) && !preferred) {
      const prefix = qualifier.exec(word)?.[0];
      const base = prefix && standard.get(word.slice(prefix.length));
      if (base) preferred = prefix + base;
    }
    if (preferred) yield { start, word, preferred };
  }
}
