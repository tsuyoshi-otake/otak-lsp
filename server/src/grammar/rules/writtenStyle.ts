import { Sentence } from '../../../../shared/src/advancedTypes';

// 短縮形は会話では自然なので、文書を特徴付ける表現が同一の文にある場合に限る。
const FORMAL = /当該|本(?:法|条|規則|件|案|稿|調査|校|館|制度|研究|書|学|資料|報告|事業|県|市|町|村|会)|当[社館校院局課署庁市県町村会]|以下に|上記|下記|前述|所定|別途|及び|並びに|又は|若しくは|現時点|原則として|に限り|に係る|において|に際し|に基づ|に先立ち|ものとする|である|を要する|を禁ずる|禁止する|ことが望ましい|おそれがある|場合がある|されたい|と認める|を求める|[一-龯]{2}者は|っていう(?:見解|判断|認識|課題|問題|意見|特徴|条件|結論)/u;
const ADMINISTRATIVE = /(?:申請|申込|提出|調査|検証|集計|交付|配布|対象|審査|登録|事業|規定|許可|施設|機器|利用|使用|確認|実施|制度|報告|規則|資料|受付|行政|委員|年度|記載|体制|市役所|研修|操作|保管|貸与|受講|業務|検査|税額|所管|記入|職員|申告|管理|公表|提供|改正|改定|契約|各種|指導|測定|変更|協議|安全|記録|適用|運用|調整|期限|請求|送付|委託|原則|公示|調達|防災|措置|義務|料金|代金|費用|実験|提示|計画|判明|準備|金額|条件|権利|責任|検討|基準|機関|署名|任期|手続|事前|複製|技術|取扱|発生|注意|輸送|工事|作業|工程|通達|規格|協力)/gu;
const WRITTEN_SYNTAX = /[一-龯]{2}(?:ため|する|した|を行|された)|[一-龯]{2}を[一-龯]{2}し|[一-龯]{2}の[一-龯]{2}を|^(?:市|県|府|村|町|政府|機関)は/u;

export interface WrittenForm {
  start: number;
  end: number;
  replacement: string;
}

function expandContraction(sentence: Sentence, index: number): WrittenForm | undefined {
  const { tokens, text, start: offset } = sentence;
  const token = tokens[index];
  const previous = tokens[index - 1];
  if (!previous || previous.end !== token.start) return undefined;
  const { start, surface } = token;
  const tail = text.slice(start - offset, start - offset + 12);
  const fix = (length: number, replacement: string) => ({ start, end: start + length, replacement });
  if (previous.isVerb() && previous.conjugationForm.startsWith('連用')) {
    const before = tokens[index - 2];
    // 「証としてたな卸」のように「として」の後ろの仮名が過去の助動詞に分かれる場合がある。
    if (previous.baseForm === 'する' && before?.surface === 'と' && before.isParticle() && before.end === previous.start) return undefined;
    if (tokens[index + 1]?.surface === 'た' && tokens[index + 2]?.posDetail1 === '終助詞') return undefined;
    if (/^[てで]る$/u.test(token.baseForm) && /^[てで](?:る|た|な[いくかけ])/u.test(tail) ||
        token.posDetail1 === '接続助詞' && /^[てで]ま[すしせ]/u.test(tail)) {
      return fix(1, surface[0] + 'い');
    }
    if (token.baseForm === 'とく' || token.baseForm === 'どく') {
      return fix(1, surface[0] === 'と' ? 'てお' : 'でお');
    }
    if (/^[ちじ]ゃ(?:う|っ[たて]|いま|わな)/u.test(tail)) {
      return fix(2, surface[0] === 'ち' ? 'てしま' : 'でしま');
    }
  }
  if (token.posDetail1 === '接続助詞' && /^[ちじ]ゃ(?:いけ|なら)/u.test(tail)) {
    return fix(2, surface[0] === 'ち' ? 'ては' : 'では');
  }
  if (surface === 'なきゃ' && token.baseForm === 'ない' && /^なきゃ(?:なら|いけ)/u.test(tail)) return fix(3, 'なければ');
  if (surface === 'っていう' && token.isParticle()) return fix(4, 'という');
  if (surface === 'じゃ' && token.isParticle() && /^じゃな[いかくけ]/u.test(tail)) return fix(2, 'では');
  if (surface === 'ん' && token.posDetail1 === '非自立' && tail.startsWith('んである')) return fix(1, 'の');
  if (token.baseForm === 'だ' && tail.startsWith('だけど、')) return fix(3, 'であるが');
  if (token.baseForm === 'だ' && tail.startsWith('なんで、')) return fix(3, 'であるため');
  if (surface === 'けども' && previous.conjugation === '特殊・タ') return fix(3, 'ものの');
  return undefined;
}

export function writtenForms(sentence: Sentence): WrittenForm[] {
  const { text, tokens } = sentence;
  if (!/[てで](?:る|た|な|ま)|[ちじ]ゃ|[とど][くい]|なきゃ|っていう|んで|けど/u.test(text) || /[「」『』“”]|[？?]|[よねぞさ]。[\s]*$/u.test(text)) return [];
  const terms = text.match(ADMINISTRATIVE)?.length ?? 0;
  if (!FORMAL.test(text) && terms < 2 && !(terms && WRITTEN_SYNTAX.test(text))) return [];
  const changes: WrittenForm[] = [];
  for (let i = 1; i < tokens.length; i++) {
    const correction = expandContraction(sentence, i);
    if (correction) changes.push(correction);
  }
  return changes;
}
