"""e-Gov 法令の本文を前回までの原文・素材と照合し、第15回の原文と加工用に分ける。"""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata
from xml.etree import ElementTree
import zipfile

BASE = Path(__file__).resolve().parent.parent


def signature(text):
    return hashlib.sha256(text.encode()).hexdigest()


def records(args):
    root, category = args
    result = []
    with zipfile.ZipFile(root / "laws" / f"{category}.zip") as archive:
        for name in sorted(archive.namelist()):
            if not name.endswith(".xml"):
                continue
            law = Path(name).stem
            tree = ElementTree.fromstring(archive.read(name))
            for index, node in enumerate(tree.iter("Sentence"), 1):
                text = node.text or ""
                if len(node) or not 18 <= len(text) <= 200 or not text.endswith("。") or re.search(r"[\r\n\t]", text):
                    continue
                result.append((signature(text), category, law, index, text))
    return result


def simplified(text):
    s = unicodedata.normalize("NFKC", text).lower()
    return "".join(c for c in s if not c.isspace() and unicodedata.category(c)[0] not in "PS")


def rows(file):
    with file.open(encoding="utf8") as source:
        for line in source:
            yield json.loads(line)


def main(root):
    excluded = set()
    for previous in [BASE / "round10/public.jsonl", BASE / "round12/public.jsonl",
                     *(folder / file for folder in [root / "prev/old", root / "prev"]
                       for file in ["laws.jsonl", "secondary.jsonl"])]:
        for row in rows(previous):
            excluded.add(row["sha256"])
            if "text" in row:
                excluded.add(signature(simplified(row["text"])))
    candidates = []
    with concurrent.futures.ProcessPoolExecutor(max_workers=5) as workers:
        for group in workers.map(records, ((root, k) for k in range(1, 51))):
            for record in group:
                digest = record[0]
                if digest in excluded:
                    continue
                short = signature(simplified(record[-1]))
                if short in excluded:
                    continue
                excluded.update([digest, short])
                candidates.append(record)
            print(len(candidates), flush=True)

    if len(candidates) < 350300:
        raise ValueError("法令の原文・予備・加工用素材が合計35万300文に達しません")
    candidates.sort()
    # 初回に調整へ使った300文を別枠に保存し、評価には未使用の末尾300文で補う。
    main_sample = candidates[:300000]
    feedback = main_sample[999::1000]
    main_sample[999::1000] = candidates[-300:]
    for target, sample in [("laws", main_sample), ("feedback", feedback),
                           ("secondary", candidates[300000:-300])]:
        with (root / f"{target}.jsonl").open("x", encoding="utf8", newline="\n") as out:
            for n, (digest, category, law, index, text) in enumerate(sample, 1):
                key = f"R000_C{n:06}" if target == "feedback" else f"R000_H{n:06}"
                row = dict(id=key, category=category, law=law, sentence=index, text=text, sha256=digest)
                out.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
