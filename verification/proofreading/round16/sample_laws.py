"""第15回までの素材と本文が重ならない法令・国会会議録を抽出する。"""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

BASE = Path(__file__).resolve().parent.parent


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def normalized(text):
    text = unicodedata.normalize("NFKC", text).lower()
    return digest("".join(c for c in text if not c.isspace() and unicodedata.category(c)[0] not in "PS"))


def prior(root):
    seen = set()
    def load(path):
        with path.open(encoding="utf8") as src:
            for line in src:
                row = json.loads(line)
                if "bad" in row:
                    seen.update([normalized(row["bad"]), normalized(row["good"])])
                elif "text" in row:
                    seen.add(normalized(row["text"]))
                else:
                    seen.add(row["sha256"])
    for name in ["round10", "round12"]:
        for file in ["pairs", "public"]:
            load(BASE / name / (file + ".jsonl"))
    for folder in [root / "prev/old", root / "prev", root]:
        for name in ["laws", "stress"]:
            load(folder / (name + ".jsonl"))
        if folder != root:
            load(folder / "secondary.jsonl")
    load(root / "feedback.jsonl")
    return seen


def ruby_text(node):
    if node.tag == "Rt":
        return ""
    return (node.text or "") + "".join(ruby_text(child) + (child.tail or "") for child in node)


def laws(root):
    for i in range(1, 51):
        with ZipFile(root / "laws" / f"{i}.zip") as archive:
            for name in sorted(archive.namelist()):
                if not name.endswith(".xml"):
                    continue
                tree = ElementTree.fromstring(archive.read(name))
                for j, node in enumerate(tree.iter("Sentence"), 1):
                    if any(x.tag not in ("Sentence", "Ruby", "Rt") for x in node.iter()):
                        continue
                    text = ruby_text(node)
                    if 10 <= len(text) <= 600 and text.endswith("。") and not re.search(r"[\n\r\t]", text):
                        yield "法令", Path(name).stem, j, text, i


def meetings(root):
    for i in range(1, 181, 10):
        data = json.loads((root / "diet" / f"{i}.json").read_bytes())
        for meeting in data["meetingRecord"]:
            for speech in meeting["speechRecord"]:
                if not speech["speechOrder"]:
                    continue
                body = re.sub(r"^○[^　\n]{1,80}　", "", speech["speech"], count=1)
                for j, sentence in enumerate(body.split("。")[:-1], 1):
                    text = sentence.strip() + "。"
                    if not 24 <= len(text) <= 180 or re.search(r"[\n\r\t○〔〕「」【】（）…]", text):
                        continue
                    yield "国会会議録", speech["speechID"], j, text, i


def select(candidates, seen):
    rows = []
    for category, source, index, text, file in candidates:
        key = normalized(text)
        if key in seen or digest(text) in seen:
            continue
        seen.add(key)
        rows.append(dict(category=category, law=source, sentence=index, text=text, sha256=digest(text), file=file))
    return sorted(rows, key=lambda r: r["sha256"])


def write(path, rows):
    with path.open("x", encoding="utf8", newline="\n") as out:
        for i, row in enumerate(rows, 1):
            out.write(json.dumps(dict(id=f"R000_H{i:06}", **row), ensure_ascii=False, separators=(",", ":")) + "\n")


def main(root):
    seen = prior(root)
    legal = select(laws(root), seen)
    print("法令", len(legal), flush=True)
    diet = select(meetings(root), seen)
    print("会議録", len(diet), flush=True)
    if len(legal) < 255000 or len(diet) < 100000:
        raise ValueError("未使用の原文が不足しています")
    write(root / "new/laws.jsonl", legal[:200000] + diet[:100000])
    write(root / "new/secondary.jsonl", legal[200000:])


if __name__ == "__main__":
    main(Path(sys.argv[1]))
