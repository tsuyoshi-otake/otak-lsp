"""日本語の技術文脈を抽出する。Python 3.13の標準ライブラリだけを使用。"""
import bz2
import hashlib
import html
import json
from pathlib import Path
import re
import sys

# 配布元の分割ファイルを一つずつ確認して、標準名前空間の文章だけを集計する。
SHA1 = {
    "1bf9085a41d5148e9f59f8b3b177df6e6b2084c2",
    "3bd21c12565f2c3a391e0f6c9d9d73554f4b1e97",
    "7c3f13d38108bacd4fdf3f2e4dee40b4cea6ccfc",
    "45ceb2b76bae6a528f07ba5d1e91d31905fedd27",
    "9dd140a92393697653567978b2c9d1d515e05684",
    "68e91d2ec7ac0ae3248ab1b381f256de1ec08c55",
    "fb56f743702a8c732b2026dd718f92d4bdd655f4",
}
field = re.compile(
    '工学|科学|物理|統計|数学|力学|数学|幾何|代数|解析学|確率|測定|文字組|印刷|写真|映像|音響|録音|撮影|カメラ|'
    '生物学|生理学|遺伝|化学|天文|地球|測量|気象|雲|水文|海洋|光学|結晶|機械|工業|装置|部品|工具|金属|加工|'
    '産業技術|建築|建設|土木|構造|水道|材料|電気|電子|エネルギー|電力|電池|無線|通信|信号|回路|磁気|電磁|電波|'
    '機器|技術|用語|機構|航空|船舶|航海|宇宙|情報|プロトコル|ネットワーク|暗号|符号|メモリ|インターネット|'
    'ディスプレイ|コンピュータ|オーディオ|プログラミング|データ|ソフトウェア|ハードウェア|ストレージ|製造|'
    'アルゴリズム|流通|会計|経営|金融|経済|工法|数量|単位|計測|制御|輸送|物流|交通|車両|品質|安全|設計|'
    '医学|医療|薬理|心理学|論理学|地質|地形|設備|水理|ロボット|センサ|画像|動画|放射|半導体|プロセッサ|'
    '規格|冷却|燃料|工事|機関車|熱|溶接|組版|製版|流体|地震|交通|生産|電算|計算|水力|農業|生態学|言語学')
exclude = re.compile(
    '年生|年没|人物|出身|テレビ番組|テレビドラマ|映画|楽曲|の小説|の漫画|アルバム|曖昧さ回避|[都府県市郡区町村]の|'
    '一覧|学校|大学|企業|日本の[男女]|駅$|シリーズ|の艦船|の船舶|年設立|の車両|製品|の機種|人工衛星|の航空機')
name = re.compile('[一-鿿々ァ-ヺーa-zA-Z0-9][一-鿿々ァ-ヺーa-zA-Z0-9ぁ-ん]{1,14}')
category = re.compile(r"\[\[(?:Category|カテゴリ):([^|\]\n]+)", re.I)
heading = re.compile(r"<title>(.*?)</title>\s*<ns>0</ns>\s*<id>(\d+)</id>")
link = re.compile(r"\[\[([^\[\]\n]+?)\]\]")
refs = re.compile(r"<ref\b[^>]*?/>|<ref\b[^>]*>.*?</ref>|<!--.*?-->|<[^>]{1,256}>", re.S)
markup = re.compile(r"\{\{[^{}]*\}\}|\{\|.*?\|\}", re.S)
content = re.compile(r"(?:^|\n)[ \t]*[「『']*[^\W\d_].{0,82}?(?:は|とは|を|が|の|に|という)", re.M)
bold = re.compile("'''([^'\\n]{2,15})'''")

def pages(stream):
    carry = b""
    while block := stream.read(1 << 20):
        *parts, carry = (carry + block).split(b"</page>")
        for part in parts:
            if b"<ns>0</ns>" in part and b"<redirect " not in part:
                yield part

def extract(page):
    header = heading.search(page[:1500].decode('utf-8', 'ignore'))
    if not header:
        return
    title = header[1].split(' (', 1)[0]
    if not name.fullmatch(title) or title.endswith(('一覧', '大学', '会社')):
        return
    data = page.split(b'<text ', 1)[-1].partition(b'>')[2].rsplit(b'</text>', 1)[0]
    cats = category.findall(data[-5000:].decode('utf-8', 'ignore'))
    if not any(field.search(c) for c in cats) or any(exclude.search(c) for c in cats):
        return
    raw = html.unescape(data[:24000].decode('utf-8', 'ignore'))
    text = refs.sub('', raw)
    for _ in range(3):
        text = markup.sub('', text)
    text = '\n'.join(line for line in text.split('\n') if line and not line.startswith(('|', '!', '{', '}', '#', '==', '*', ':', '[[ファイル:', '[[File:', '[[Category:')))
    text = link.sub(lambda m: m[1].split('|')[-1], text)
    start = content.search(text)
    if not start:
        return
    text = text[start.start():].strip()[:3000]
    # 強調表示された関連語も独立した位置として集計する。表題や語義の転載はしない。
    mentions = [(m[1], m.start()) for m in bold.finditer(text) if name.fullmatch(m[1])][:18]
    return int(header[2]), title, cats[:12], text, mentions

def main(source, destination):
    with open(source, 'rb') as raw:
        if hashlib.file_digest(raw, 'sha1').hexdigest() not in SHA1:
            raise ValueError('原本が一致しません')
    count = 0
    with bz2.open(source, 'rb') as infile, open(destination, 'x', encoding='utf-8', newline='\n') as out:
        for page in pages(infile):
            row = extract(page)
            if row:
                out.write(json.dumps(row, ensure_ascii=False)+'\n')
                count += 1
    print(Path(source).name, count, flush=True)

if __name__ == '__main__':
    main(*sys.argv[1:])
