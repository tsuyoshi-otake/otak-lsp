"""e-Govの分野別XMLから重複のない原文を抽出する。入力は分野番号.zip。"""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

CATEGORIES = [21, 28, 35, 42, 32, 25, 15, 31, 20, 30]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def records(folder, category):
    with zipfile.ZipFile(folder / f"{category}.zip") as archive:
        for name in sorted(archive.namelist()):
            if not name.endswith(".xml"):
                continue
            law = ET.fromstring(archive.read(name))
            for index, sentence in enumerate(law.iter("Sentence"), 1):
                text = sentence.text or ""
                if (len(sentence) or not 24 <= len(text) <= 128 or
                        not text.endswith("。") or re.search(r"[\r\n\t]", text)):
                    continue
                yield dict(category=category, law=Path(name).stem, sentence=index,
                           sha256=digest(text.encode()), text=text)


def main(folder, output):
    seen = set()
    for previous in ["round10", "round12"]:
        for line in (Path(__file__).parent.parent / previous / "public.jsonl").read_text(encoding="utf8").splitlines():
            seen.add(json.loads(line)["sha256"])
    sampled, pool = [], []
    for category in CATEGORIES:
        entries = []
        for entry in records(folder, category):
            if entry["sha256"] not in seen:
                seen.add(entry["sha256"])
                entries.append(entry)
        entries.sort(key=lambda r: r["sha256"])
        print(category, len(entries), flush=True)
        sampled.extend(entries[:3000])
        pool.extend(entries[3000:])
    # 少ない分野の不足分だけ、残りの全分野からハッシュ順で補う。
    pool.sort(key=lambda r: r["sha256"])
    shortage = 30000 - len(sampled)
    sampled.extend(pool[:shortage])
    if len(sampled) != 30000:
        raise ValueError("抽出可能な文が3万件に達しません")
    for name, rows in [("laws", sampled), ("secondary", pool[shortage:shortage + 50000])]:
        with (output / (name + ".jsonl")).open("x", encoding="utf8", newline="\n") as f:
            for i, entry in enumerate(rows, 1):
                f.write(json.dumps({"id": f"R000_{i:05}", **entry}, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
