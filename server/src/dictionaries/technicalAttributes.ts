import type { TechnicalContext } from './technicalContextFeatures';

// 一つの性質は複数の概念が共有する。例えば「可逆」だけでは形式を決められない。
// 名称の部品と、その部品が満たす必要のある性質・両立しない性質を対応付ける。
type Attribute = readonly [string, readonly RegExp[], (readonly RegExp[])?];
interface Concept {
  constituent: RegExp;
  subject: RegExp;
  choices: readonly Attribute[];
}

const labels = /(?:正解|教師)(?:の)?(?:付き|ラベル|データ)|ラベル付[きけ]/u;
const noLabels = /(?:ラベル|正解|教師データ).{0,9}(?:使わ|付け|与え|用い|付与し|含ま)(?:ず|ない|なく)|ラベルなし|正解のない/u;
const reward = /報酬|リターン/u;
const signal = /音声|録音|音楽|音響|音源|音質|音の波形|生演奏/u;
const lossless = /(?<!不|非)可逆|完全に(?:戻|復元)|(?:元|圧縮前).{0,15}(?:一致|同じ|戻せ|復元でき)|一ビットも.{0,6}(?:変え|失わ)/u;
const lossy = /非可逆|不可逆|失われ|(?:捨て|間引|取り除|削っ).{0,15}(?:圧縮|小さく)|元に戻せない/u;
const alpha = /透明|透過|アルファチャンネル/u;
const training = /訓練|学習用|学習時|学習データ/u;
const validation = /未知|新し[いく]|評価用|テスト(?:用|データ)|検証用|汎化/u;

const concepts: readonly Concept[] = [
  {
    constituent: /(?:半教師あり|自己教師あり|教師なし|教師あり|強化|転移|オンライン|バッチ)(?=学習)/u,
    subject: /学習|訓練|モデル|ラベル|事例|データ|予測|パラメータ|報酬/u,
    choices: [
      ['半教師あり', [labels, /一部|少量|少数|わずか/u, /ラベルなし|ラベルのな|正解のな|正解なし|ラベルがな|未ラベル|正解が付いていな|正解の付かない|残り/u]],
      ['自己教師あり', [/(?:入力|データ|文章|画像|文).{0,12}(?:隠|マスク|自身|自体|そのもの|一部)/u,
        /予測(?:対象|させ|する)|正解を(?:作|生成)|教師信号/u], [reward]],
      ['教師なし', [noLabels, /分類群|クラスタ|類似度|似たもの|グループ|構造を発見/u], [reward, /隠し|マスク/u]],
      ['強化', [reward, /行動|方策|環境|エージェント/u]],
      ['転移', [/(?:別|他|異な).{0,9}(?:課題|タスク|用途|分野)/u, /学習済み|重み|事前学習/u]],
      ['オンライン', [/(?:一件|1件|逐次|届く|到着|得るたび)/u, /(?:重み|係数|モデル|パラメータ).{0,10}更新/u], [/まとめて更新|一括/u]],
      ['バッチ', [/(?:データ全体|全件|すべてのデータ|全ての事例|一括|まとめて)/u, /(?:重み|係数|モデル|パラメータ).{0,10}更新/u], [/逐次|一件ごと/u]]
    ]
  },
  {
    constituent: /(?:過学習|学習不足)/u, subject: training,
    choices: [
      ['過学習', [validation, /(?:訓練|学習).{0,18}(?:誤差.{0,4}(?:小さ|低[いく])|良好|当てはま|高精度|よく適合)/u,
        /(?:未知|評価|テスト|検証|汎化).{0,22}(?:誤差.{0,4}大き|悪化|下が|低下|通用しな|外れ|合わな)/u]],
      ['学習不足', [validation, /(?:表現力|能力|複雑さ).{0,10}(?:足り|不足|低)|単純すぎ/u,
        /(?:適合しな|当てはまら|精度が低|誤差が大き|捉えられな)/u]]
    ]
  },
  {
    constituent: /(?:モノラル|ステレオ)(?=収録|録音|信号|出力|入力|音声|音源|再生|方式|$)/u, subject: signal,
    choices: [
      ['モノラル', [/(?:一つ|1つ|単一|1|一)(?:の)?チャンネル/u, /左右.{0,10}(?:同じ|同一|分けず|区別せず)/u]],
      ['ステレオ', [/(?:二つ|2つ|二|2)(?:の)?チャンネル/u, /左右.{0,9}(?:独立|別々|分け|異な)|定位|方向感/u]]
    ]
  },
  {
    constituent: /(?:MIDI|WAV|MP3|FLAC|AAC|Opus|PCM)(?=形式|音源|データ|ファイル|符号化|方式|$)/u, subject: /演奏|楽器|音声|録音|音楽|音質|音源|波形/u,
    choices: [
      ['MIDI', [/音の高さ|音符|鍵盤|発音|ノートオン/u, /強さ|強弱|音量|ベロシティ/u, /時刻|長さ|タイミング|演奏情報/u]],
      ['WAV', [/RIFF|ウェーブ|WAVEチャンク/u, /PCM|非圧縮|無圧縮/u]],
      ['FLAC', [lossless, /圧縮/u, signal], [lossy, /Apple|ALAC/u]],
      ['Opus', [/遅延/u, /双方向|通話|会議|対話/u, /可変|切り替|符号化|コーデック/u]],
      ['MP3', [/MPEG[-－ ]?1/iu, /Layer[- ]?(?:3|III)|レイヤー?3/iu]]
    ]
  },
  {
    constituent: /(?:APNG|PNG|JPEG|GIF|BMP|DNG|RAW|SVG|PSD|TIFF|AVIF)(?=形式|画像|データ|ファイル|符号化|方式|$)/u, subject: /画像|写真|イラスト|カメラ|図形|描画|画素|色数/u,
    choices: [
      ['RAW', [/撮像|センサー?|撮影/u, /現像前|未現像|現像する前|撮影後.{0,12}(?:色温度|ホワイトバランス)/u], [/ネガ|変換先|に変換/u]],
      ['DNG', [/デジタルネガ|Digital Negative/iu, /アドビ|Adobe/iu, /未現像|撮像|RAW/u]],
      ['SVG', [/XML/iu, /ベクタ|座標|図形|パス|曲線/u]],
      ['PNG', [lossless, alpha, /圧縮/u], [lossy, /動画|アニメ|動き|フレーム/u]],
      ['APNG', [/PNG/u, /複数.{0,6}フレーム|アニメーション/u, alpha]],
      ['GIF', [/256色|二百五十六色/u, /アニメ|フレーム|パレット/u]],
      ['PSD', [/レイヤー?/u, /Photoshop|フォトショップ/iu]],
      ['AVIF', [/AV1/iu, /静止画/u]],
      ['JPEG', [lossy, /写真/u, /離散コサイン|DCT|8[×x]8/iu]]
    ]
  },
  {
    constituent: /(?:CSV|TSV|JSON Lines|JSON配列|XML|Parquet)(?=形式|データ|ファイル|方式|出力|$)/u,
    subject: /データ|フィールド|項目|レコード|行|列|表|値|区切/u,
    choices: [
      ['CSV', [/カンマ|コンマ/u, /区切|分離/u], [/タブ/u]],
      ['TSV', [/タブ(?:文字|コード|で|を|区切)/u, /区切|分離/u], [/カンマ|コンマ/u]],
      ['JSON Lines', [/JSON|オブジェクト/u, /一行|1行|行ごと/u, /一件|1件|一つ|1つ|独立|改行/u]],
      ['JSON配列', [/角括弧|大括弧|\[\]/u, /JSON|オブジェクト/u, /カンマ|コンマ|要素/u]],
      ['XML', [/開始タグ/u, /終了タグ/u, /属性|階層|要素|入れ子/u]],
      ['Parquet', [/列指向|列単位|列ごと/u, /圧縮/u, /分析|分散|読み出|必要な列/u]]
    ]
  }
];

// 原語を候補と同じ条件で照合する。複数の説明が成立したときと、
// 置換対象以外にも候補の名称が出現する場合は断定しない。
export function inferAttribute(context: TechnicalContext): string | undefined {
  const { subject: { name }, description } = context;
  for (const { constituent, subject, choices } of concepts) {
    const match = constituent.exec(name);
    if (!match || !subject.test(description)) continue;
    const matches = choices.filter(([, required, forbidden]) =>
      required.every(pattern => pattern.test(description)) &&
      !forbidden?.some(pattern => pattern.test(description)));
    if (matches.length !== 1 || matches[0][0] === match[0]) return;
    const result = name.replace(constituent, matches[0][0]);
    if (!description.includes(result)) return result;
  }
}
