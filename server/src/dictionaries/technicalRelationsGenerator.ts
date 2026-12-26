// 文中で説明対象と判定済みの名称を、限定部・性質・語幹に分ける。
// 説明だけから性質を一つに決められる場合に限り、その部分を組み直す。
interface Construction {
  part: RegExp;
  infer: (description: string, part: string) => string | undefined;
}

function either(first: boolean, second: boolean, a: string, b: string): string | undefined {
  if (first === second) return;
  return first ? a : b;
}

// 表のどちらを残すかと、どんな条件で組にするかは別の軸。
// 例えば等値で照合するという記述だけでは内部・外部は区別できない。
function preservedRows(d: string): string | undefined {
  if (!/行|レコード|テーブル|左表|右表|データベース|SQL/u.test(d)) return;
  const only = /(?:一致|合致|対応)(?:する|した|している)(?:行|もの|組|レコード)(?:だけ|のみ)/u.test(d);
  const unmatched = /(?:不|未)一致|一致しな|合致しな|(?:対応|相手|相方|一致)(?:する行|先|するレコード)?が(?:いな|な)|(?:片方|一方|片側)(?:の表)?(?:にしか|にだけ|だけに)/u.test(d);
  if (only) return unmatched ? undefined : '内部';
  if (!unmatched || !/残[すしさ]|保持|含め|返[すし]|取[りる]出/u.test(d) ||
      /残さな|残されな|残らな|含めな|返さな|保持しな|取り除|捨て|省[くき]|削除す/u.test(d)) return;
  const both = /両(?:側|方|表)|左右(?:とも|の(?:未|不)一致)|左(?:表|側)?(?:と|および|及び)右(?:表|側)?/u.test(d);
  const left = /左(?:表|側|の表)?(?:の(?:表|行|レコード))?(?:のすべて|を|も|から|だけ|は|に限)/u.test(d);
  const right = /右(?:表|側|の表)?(?:の(?:表|行|レコード))?(?:のすべて|を|も|から|だけ|は|に限)/u.test(d);
  if (both && /[左右](?:表|側)?(?:だけ|のみ|に限)/u.test(d)) return;
  const side = both ? '完全' : either(left, right, '左', '右');
  return side && side + '外部';
}

function joinCondition(d: string): string | undefined {
  const cartesian = /直積|(?:すべて|全て|全)(?:の)?組み?合[わせ]/u.test(d);
  const common = /(?:共通|同じ).{0,8}(?:コード|番号|値|キー|列)で|(?:値|キー|番号|列)が(?:一致|等しい)/u.test(d);
  const rows = /表|テーブル|行|列|件|レコード/u.test(d);
  if (!rows) return;
  if (/同じ表|同一テーブル/u.test(d) && /別名|自分自身|自身と/u.test(d)) {
    return cartesian ? undefined : '自己';
  }
  return either(cartesian, common, '交差', '等価');
}

function joinKey(d: string): string | undefined {
  const geometry = /座標|点|地物|位置/u.test(d) && /区域|領域|ポリゴン|境界|内部/u.test(d) && /含まれ|含む|内側|重な|交差/u.test(d);
  const attribute = /(?:同じ|共通|一致).{0,10}(?:コード|番号|識別子|キー|列)(?!がな|を持た)|(?:番号|コード|キー)が一致/u.test(d) &&
    /表|地図|地域|行政区|テーブル|列/u.test(d);
  return either(geometry, attribute, '空間', '属性');
}

// 通信路の向きと、送受信が時間的に重なるかを区別する。
function duplex(d: string): string | undefined {
  const one = /(?:一|1|片)方向(?:のみ|だけ|に限)|(?:送信|伝送)方向が(?:一つ|一方向)しか|一方.{0,6}送信専用.{0,16}受信専用/u.test(d);
  const both = /双方向|双方|両方向|両端|相互|送受信|送信と受信|受信と送信/u.test(d);
  if (one === both) return;
  if (one) return /送信|送り手|送る|伝え|流れ|発信/u.test(d) ? '単向' : undefined;
  const alternate = /交互|切り替え|切替|時間を分け|同時.{0,10}(?:できな|行えな|行えず|不可|できず)/u.test(d);
  const concurrent = /(?<!と)同時(?:に|の)?(?:送受信|送信|受信|双方向|送る|送れ|やり取|行える|行う|できる|可能)(?!が?できな|は?できず)|(?:送受信|送信と受信|受信と送信).{0,8}同時(?:に)?(?:できる|可能)/u.test(d);
  const degree = either(alternate, concurrent, '半', '全');
  return degree && degree + '二重';
}

// 分配する資源と、資源を共有する信号・利用者の両方を要する。
function division(d: string): string | undefined {
  if (!/信号|回線|伝送路|光ファイバー?|端末|利用者|通信|チャンネル/u.test(d)) return;
  const time = /時間.{0,8}(?:区切|分け|交替)|タイムスロット/u.test(d);
  const frequency = /周波数帯|異なる周波数/u.test(d) && /別々|異なる|割り当て|分け|重ならな/u.test(d);
  const wavelength = /(?:異なる|別々の)(?:波長|色の光)|波長ごと/u.test(d) && /光|ファイバー?/u.test(d);
  if (wavelength) return time || frequency ? undefined : '波長';
  return either(time, frequency, '時', '周波数');
}

function routing(d: string): string | undefined {
  if (!/経路|転送先|宛先/u.test(d) || !/ルータ|隣接|経路情報|中継|ルート/u.test(d)) return;
  const dynamic = /交換|広告|通知|学習/u.test(d) && /自動.{0,8}(?:変更|更新|切り替|選択)(?!しない|せず)/u.test(d);
  const fixed = /手動|手作業|管理者/u.test(d) && /固定|設定|指定|登録/u.test(d);
  return either(fixed, dynamic, '静的', '動的');
}

// 三角行列の名が表すのは値が残る側。零の側だけでは対角行列も該当する。
function triangular(d: string): string | undefined {
  if (!/対角線|対角成分/u.test(d)) return;
  const side = /([上下])(?:側|方)?(?:に|は|の|が).{0,14}?(非零|(?:ゼロ|零|0|０)で(?:は)?ない|(?:すべて|全て|全部|いずれも)(?:が|は)?(?:ゼロ|零|0|０))/gu;
  const zero = new Set<string>(), nonzero = new Set<string>();
  for (const [, position, value] of d.matchAll(side)) {
    (/非零|ない/u.test(value) ? nonzero : zero).add(position);
  }
  if (zero.size !== 1 || nonzero.size !== 1) return;
  return either(nonzero.has('上') && zero.has('下'), nonzero.has('下') && zero.has('上'), '上', '下');
}

function basis(d: string): string | undefined {
  // 「対角以外の全成分」の全称は行列全体には及ばない。
  if (/非零|(?:零|ゼロ|[0０])で(?:は)?ない/u.test(d)) return;
  if (/対角|以外|残り|ほかの|その他/u.test(d)) {
    const diagonal = /対角(?:線上|線)?の?(?:全(?:要素|成分)|(?:要素|成分)?(?:が|は)?(?:すべて|全て|全部))(?:が|は)?[一1１](?![0-9０-９十百部])/u.test(d);
    const outside = /(?:以外|ほか|他|残り).{0,12}(?:すべて|全て|全部|全成分|全要素).{0,6}(?:零|ゼロ|[0０])/u.test(d);
    return diagonal && outside ? '単位' : undefined;
  }
  if (/(?:全成分|すべての(?:要素|成分)|(?:成分|要素)(?:は|が)(?:全て|すべて))(?:が|は)?(?:零|ゼロ|[0０])/u.test(d)) return '零';
}

function vectorScale(d: string): string | undefined {
  const length = /(?:長さ|ノルム|大きさ|二乗和の平方根)(?:が|も|は)(零|ゼロ|[一1１0０])(?=$|[をでのにだと、。]|になる)/u.exec(d);
  if (!length) return;
  const unit = /[一1１]/u.test(length[1]);
  if (unit && /方向|正規化|二乗和/u.test(d)) return '単位';
  if (!unit && /(?:全成分|各成分|要素).{0,8}(?:零|ゼロ|[0０])/u.test(d)) return '零';
}

function vectorLayout(d: string): string | undefined {
  if (!/要素|成分|数値|データ/u.test(d) || !/複数|並[べぶ]|配置/u.test(d)) return;
  return either(/(?:横|横方向).{0,6}(?:一列|1列|並)|(?:一|1)行に/u.test(d),
    /(?:縦|縦方向).{0,6}(?:一列|1列|並)|(?:列数が|列数は)[一1]/u.test(d), '行', '列');
}

function cameraLight(d: string): string | undefined {
  if (!/被写体|カメラ|撮影/u.test(d)) return;
  const front = /カメラの(?:後ろ|背後|後方)|被写体の正面から/u.test(d);
  const back = /被写体の(?:背後|後方|後ろ)|カメラに向(?:か|け)/u.test(d);
  return either(front, back, '順', '逆');
}

function lightPosition(d: string): string | undefined {
  if (!/被写体|照明|光源/u.test(d) || !/陰影|(?<!撮)[影陰](?:が|を|の)/u.test(d)) return;
  return either(/(?:真上|上方)に|上から/u.test(d), /真横|横から|左右から|側面から/u.test(d), 'トップ', 'サイド');
}

function sizing(d: string, part: string): string | undefined {
  const width = /横幅|横(?:の|方向の)(?:大きさ|寸法)|(?<!高)幅(?:を|の|が)/u.test(d);
  const height = /高さ|縦(?:の|方向の)(?:大きさ|寸法)/u.test(d);
  const axis = either(width, height, 'width', 'height');
  if (!axis) return;
  const lower = /下限|最小幅|最小の高さ/u.test(d), upper = /上限|最大幅|最大の高さ/u.test(d);
  // 幅だけの説明では、指定済みの上限や下限を取り消す理由にならない。
  if (lower && upper || !lower && !upper && part.includes('-')) return;
  return (lower ? 'min-' : upper ? 'max-' : '') + axis;
}

function concurrency(d: string): string | undefined {
  if (!/更新|書き込|書き戻|保存|トランザクション/u.test(d)) return;
  const early = /(?:読[みむ]|参照|取得).{0,15}(?:ロック|施錠)(?:を取得|を確保|する|して|をかけ)/u.test(d);
  const late = /(?:更新|保存|書き込|確定).{0,14}(?:版番号|バージョン|リビジョン|タイムスタンプ).{0,10}(?:照合|確認|一致|検査|比較|変化)/u.test(d);
  return either(early, late && /ロックせず|競合|衝突|他の.{0,8}更新/u.test(d), '悲観', '楽観');
}

// 偏差の現在値、履歴、変化率を独立に復元する。複数項なら原稿の記法に応じて連結する。
function regulator(d: string, part: string): string | undefined {
  if (!/偏差|目標.{0,8}差|制御量|操作量|出力/u.test(d)) return;
  const p = /(?:偏差|目標との差)(?:に比例|に.{0,6}係数を掛け)|比例(?:項|動作|、)/u.test(d);
  const i = /(?:偏差|差の)(?:を|の)?.{0,12}(?:累積|積み上げ|積分|積算)(?!せず|しな)|積分(?:項|動作|、)/u.test(d);
  const diff = /偏差(?:が変わる速さ|の変化率|の時間微分)|微分(?:項|動作|の三項)/u.test(d);
  const binary = /全開.{0,5}全閉|オン.{0,5}オフ/u.test(d) && /二状態|二つの状態|二段階|中間.{0,8}(?:ない|ず)/u.test(d);
  const terms = (p ? 'P' : '') + (i ? 'I' : '') + (diff ? 'D' : '');
  if (binary) return !terms ? '二位置' : undefined;
  if (!terms || /(?:比例|積分|微分)(?:項)?(?:を|は)?(?:使わ|含ま|除く|加えない)/u.test(d)) return;
  if (terms.length > 1) return /組み合わせ|加算|合わせ|併用|足し合わせ/u.test(d) ? terms : undefined;
  if (/^[PID]+$/u.test(part)) return;
  return p ? '比例' : i ? '積分' : '微分';
}

function feedback(d: string): string | undefined {
  const measured = /出力|実測値|制御量/u.test(d) && /(?:目標|設定).{0,8}(?:差|ずれ|偏差)/u.test(d);
  const anticipated = /外乱|負荷変動/u.test(d) && /現れる前|生じる前|先回り|予測/u.test(d);
  return either(measured, anticipated, 'バック', 'フォワード');
}

function forming(d: string): string | undefined {
  if (!/金属|鋼|材料|素材|圧縮|成形/u.test(d)) return;
  const hot = /再結晶温度(?:より(?:も)?高|を超|以上)/u.test(d);
  const cold = /再結晶温度(?:より(?:も)?低|を下回|未満)/u.test(d);
  return either(hot, cold, '熱', '冷');
}

function circulation(d: string, part: string): string | undefined {
  const medium = part.slice(-1);
  if (medium === '気' ? !/空気|外気|室内|換気/u.test(d) : !d.includes(medium)) return;
  // 流れを作る駆動機器の説明から、その周囲の流路の名称は決まらない。
  if (/羽根車|ファン|電動|動力|モーター?|駆動|送風機/u.test(d)) return;
  const inward = /(?:屋外|外部|外気|新鮮な空気|給水源).{0,18}(?:取り込|取り入|送り込|供給)|(?:室内|槽内|内部)[へに].{0,8}(?:導|流し込|取り込|供給)/u.test(d);
  const outward = /(?:屋外|室外|外部|機外|外へ).{0,8}(?:排出|放出|流す|逃が|送り出)|(?:室内|槽内|内部)から.{0,16}(?:抜く|排出|放出|外へ)/u.test(d);
  const direction = either(inward, outward, '給', '排');
  return direction && direction + medium;
}

// 染める対象が糸か布かと、織る操作との前後関係を調べる。
function dyeing(d: string): string | undefined {
  const thread = /糸を.{0,8}染め.{0,30}織/u.test(d);
  const cloth = /織(?:っ|り).{0,22}(?:色を付け|染色|染める)/u.test(d);
  return either(thread, cloth, '先', '後');
}

// 一致するのは語幹の直前の部分だけ。固有の接頭部や「方式」「処理」等は保持する。
const forms: readonly Construction[] = [
  { part: /(?:(?:左|右|完全)外部|内部)(?=結合)/u, infer: preservedRows },
  { part: /(?:交差|等価)(?=結合)/u, infer: joinCondition },
  { part: /(?:空間|属性)(?=結合)/u, infer: joinKey },
  { part: /(?:単向|[半全]二重)(?=通信|伝送)/u, infer: duplex },
  { part: /(?:時|周波数|波長)(?=分割(?:多重|多元接続))/u, infer: division },
  { part: /(?:静的|動的)(?=経路制御|ルーティング)/u, infer: routing },
  { part: /(?:悲観|楽観)(?=的(?:排他制御|ロック|並行性制御))/u, infer: concurrency },
  { part: /(?:比例|微分|積分|二位置|(?<![A-Za-z])P(?:ID?|D))(?=制御|調節器)/u, infer: regulator },
  { part: /(?<=フィード)(?:バック|フォワード)(?=制御|補償)/u, infer: feedback },
  { part: /[熱冷](?=間(?:鍛造|加工|圧延|押出|引抜|成形))/u, infer: forming },
  { part: /[給排][気水液油](?=(?:口|管|弁|ダクト)$)/u, infer: circulation },
  { part: /[先後](?=染め)/u, infer: dyeing },
  { part: /[上下](?=三角行列)/u, infer: triangular },
  { part: /(?:単位|零)(?=行列)/u, infer: basis },
  { part: /(?:単位|零)(?=ベクトル)/u, infer: vectorScale },
  { part: /[行列](?=ベクトル)/u, infer: vectorLayout },
  { part: /[順逆](?=光(?:撮影|照明)?$)/u, infer: cameraLight },
  { part: /(?:サイド|トップ)(?=ライト(?:照明)?$)/u, infer: lightPosition },
  // 識別子の途中を独立した語にしない。未知の接頭辞や綴りの誤りは語義から補わない。
  { part: /^(?:min-|max-)?(?:width|height)(?=プロパティ$)/u, infer: sizing },
  { part: /(?<=^font-)(?:size|weight)(?=プロパティ$)/u,
    infer: d => either(/(?:文字|書体)の(?:大きさ|サイズ)/u.test(d), /太字|太さ/u.test(d), 'size', 'weight') },
  { part: /^(?:word|letter)(?=-spacingプロパティ$)/u,
    infer: d => either(/単語(?:間|同士|どうし|を区切)/u.test(d), /文字(?:間|同士|どうし)|字間を(?:広げ|変更|調整)/u.test(d), 'word', 'letter') }
];

/** 位置特定は呼び出し元が行い、ここではその語全体の置換候補だけを返す。 */
export function inferRelationalName(text: string, slot: { start: number; end: number; name: string }): string | undefined {
  const { start, end, name } = slot;
  if (text.length > 240 || !Number.isInteger(start) || !Number.isInteger(end) ||
      start < 0 || end > text.length || text.slice(start, end) !== name ||
      /[。！？\n\r]/u.test(text.slice(0, -1))) return;
  const form = forms.find(item => item.part.test(name));
  if (!form) return;
  const match = form.part.exec(name)!;
  if (/[非不反無]$/u.test(name.slice(0, match.index))) return;
  const d = text.slice(0, start) + ' ' + text.slice(end);
  if (d.includes(name) || /違い|比較|誤り|誤用|代わり|とは呼ばな|ではな|に該当しな|と定義しな|といえな|を使わ|一方で/u.test(d)) return;
  if (name.endsWith('プロパティ') && !/CSS|スタイルシート/u.test(d)) return;
  const component = form.infer(d, match[0]);
  if (!component) return;
  const result = name.replace(form.part, component);
  return result !== name && !d.includes(result) ? result : undefined;
}
