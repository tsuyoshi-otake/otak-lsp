"""対象語を隠した周辺表現から語を予測する疎な重みを作る。原文は保存しない。"""
from collections import Counter, defaultdict
import hashlib
import json
from math import log, sqrt
from pathlib import Path
import re
import struct
import sys
import unicodedata

# 文字種の境界はサーバーと共通。表記が長いときも二文字ずつ分けて数える。
unit = re.compile('[一-鿿々]{2,}|[ァ-ヺー]{2,}|[a-z][a-z0-9]+')
ignore = re.compile('^(?:一般|名称|目的|用語|必要|重要|種類|特徴|同様|作業|日本|利用|使用|意味|手法|手順|実際|対象|内容|場合|確認|基本|例示|種類|記録|記述|作成|説明|状態|部分|比較|方法|関係|採用|可能|計算|定義|実施|要素|方式|参照|機能|方式|機能|情報|構造|表示|動作|作動|取得|構成|記載|規定|異常|業務|他方|多数|必要性|英語|資料|現在|特定|結果|主な|原因|詳細|通称|通常|設定|複数|別名|値段|データ|タイプ|システム|サービス|リスト|ソフト|グループ|ファイル|目的|処理)$')
label = re.compile('[一-鿿々ァ-ヺーa-zA-Z0-9]{2,14}$')
def normal(s):
    return unicodedata.normalize('NFKC', s).lower().replace('サーバー', 'サーバ').replace('コンピューター', 'コンピュータ')

def features(s):
    for word in unit.findall(s):
        if ignore.fullmatch(word):
            continue
        for i in range(len(word)-1):
            yield (ord(word[i]) << 16) | ord(word[i+1])

def documents(files):
    for f in files:
        with open(f, encoding='utf-8') as stream:
            for line in stream:
                yield json.loads(line)

def windows(title, text, mentions):
    # 同じ記事で強調された複数語も別々に扱い、それぞれを中心にした狭い窓を使う。
    if label.fullmatch(title) and not ignore.fullmatch(title):
        yield title, text[:125], text[:1150], 1
    used = {title}
    for term, pos in mentions:
        if not label.fullmatch(term) or term in used or ignore.fullmatch(term):
            continue
        used.add(term)
        yield term, text[max(0,pos-22):pos+72], text[max(0,pos-115):pos+215], 0

def learn(files):
    # 2パスで記事頻度と条件付き頻度を求める。出現頻度の高い手掛かりは弱くする。
    counts, freq = Counter(), Counter()
    number = 0
    articles, fields, groups = [], {}, Counter()
    for page, title, categories, text, mentions in documents(files):
        articles.append(page)
        fields[page] = list(dict.fromkeys(categories))
        groups.update(fields[page])
        number += 1
        freq.update(set(features(normal(text[:1400]))))
        counts.update(w for w, *_ in windows(title, text, mentions))
    idf = {k: max(0, log((number+5)/(v+5))) for k, v in freq.items()}
    selected = {}
    for page, title, categories, text, mentions in documents(files):
        for name, near, far, primary in windows(title, text, mentions):
            if counts[name] > 5 and not primary:
                continue
            mask = normal(name)
            # 対象語の文字だけでは予測できないよう、その出現箇所を伏せる。
            local = set(features(normal(near).replace(mask, ' ')))
            total = Counter(features(normal(far).replace(mask, ' ')))
            if len(total) < 4:
                continue
            weights = {}
            for token, n in total.items():
                rarity = idf.get(token, 0)
                value = (1 + (token in local) * 1.15 + log(n)*0.65) * sqrt(rarity)
                if value > 1.45:
                    weights[token] = min(255, round(value*21))
            if len(weights) < 4:
                continue
            score = (primary, len(weights))
            if name not in selected or score > selected[name][0]:
                selected[name] = score, page, sorted(weights.items(), key=lambda x: (-x[1], x[0]))[:52 if primary else 25]
    ordered = sorted(selected)
    print(number, '記事', len(ordered), '出力語', flush=True)
    domains = {s: i+1 for i, s in enumerate(sorted(k for k,v in groups.items() if 2 <= v <= 240))}
    if len(domains) > 65535:
        raise ValueError('分野番号が上限を超えました')
    tags = []
    for name in ordered:
        info, page, _ = selected[name]
        scope = [domains[c] for c in fields[page] if c in domains][:4]
        scope.extend([0] * (4 - len(scope)))
        tags.extend([page * 2 + info[0], scope[0] | (scope[1] << 16), scope[2] | (scope[3] << 16)])
    return ordered, selected, articles, tags

def export(dest, names, selected, articles, tags):
    # 24ビットの語番号と8ビットの重み。逆引きの候補数には上限を設ける。
    postings = defaultdict(list)
    strings = bytearray()
    offsets = [0]
    for i, name in enumerate(names):
        strings.extend(name.encode('utf-8'))
        offsets.append(len(strings))
        _, _, weights = selected[name]
        for token, weight in weights:
            postings[token].append((weight, i))
    index = []
    ends = [0]
    data = bytearray()
    for token, pairs in sorted(postings.items()):
        index.append(token)
        for w, i in sorted(pairs, key=lambda p: (-p[0],p[1]))[:160]:
            data.extend(struct.pack('<I', (w << 24) | i))
        ends.append(len(data)//4)
    with open(dest, 'wb') as out:
        out.write(struct.pack('<4sIII', b'TCX2', len(names), len(index), len(data)//4))
        for values in (offsets, index, ends, tags):
            out.write(struct.pack('<%dI' % len(values), *values))
        out.write(data)
        out.write(strings)
    # 原本への参照を残す。ページIDで記事と履歴を辿れる。
    if articles:
        paths = Path(dest).with_suffix('.ids')
        paths.write_text('\n'.join(map(str, sorted(set(articles)))) + '\n', encoding='ascii', newline='\n')
    print(len(data)//4, '重み', hashlib.sha256(Path(dest).read_bytes()).hexdigest(), flush=True)

def positives(source):
    # 高頻度の定型文片を落とし、複数の独立した用例に残る周辺の特徴を学習する。
    counts, frequency = defaultdict(Counter), Counter()
    number, documents_per_name = 0, Counter()
    with open(source, encoding='utf-8') as rows:
        for line in rows:
            name, context = json.loads(line)
            keys = set(features(normal(context)))
            if len(keys) < 2 or ignore.fullmatch(name):
                continue
            number += 1
            documents_per_name[name] += 1
            counts[name].update(keys)
            frequency.update(keys)
    selected = {}
    for name, hits in counts.items():
        size = documents_per_name[name]
        weights = {}
        for key, count in hits.items():
            if count < max(4, size * .12):
                continue
            ratio = (count / size) / (frequency[key] / number)
            if ratio >= 12:
                weights[key] = min(255, round(29 * log(ratio) * sqrt(count/size)))
        if len(weights) >= 2:
            selected[name] = None, None, sorted(weights.items(), key=lambda it: (-it[1], it[0]))[:32]
    names = sorted(selected)
    print(number, '正用例', len(names), '出力語')
    return names, selected, [], [0] * (3 * len(names))

if __name__ == '__main__':
    if sys.argv[1] == '--usage':
        export(sys.argv[3], *positives(sys.argv[2]))
    else:
        export(sys.argv[1], *learn(sys.argv[2:]))
