"""前回と別の10分野の法令から、原文と人工誤り用の素材を別々に選ぶ。"""
import json
from pathlib import Path
import sys

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))
from round13.sample_laws import records

CATEGORIES = [11, 12, 13, 16, 24, 27, 34, 36, 19, 14]


def read(path):
    with path.open(encoding="utf8") as f:
        for line in f:
            yield json.loads(line)


def main(root):
    # 前回の素材を含めて同じ法令IDの別条項も外す。
    seen = set()
    law_ids = set()
    for name in ("laws", "secondary"):
        for entry in read(root / "old" / (name + ".jsonl")):
            seen.add(entry["sha256"])
            law_ids.add(entry["law"].split("_")[0])
    for previous in ("round10", "round12"):
        seen.update(row["sha256"] for row in read(BASE / previous / "public.jsonl"))

    selected, extra = [], []
    for category in CATEGORIES:
        entries = []
        for entry in records(root / "laws", category):
            if entry["law"].split("_")[0] in law_ids or entry["sha256"] in seen:
                continue
            seen.add(entry["sha256"])
            entries.append(entry)
        entries.sort(key=lambda row: row["sha256"])
        print(category, len(entries), flush=True)
        if len(entries) < 3000:
            raise ValueError(f"分野{category}の原文が不足しています")
        selected.extend(entries[:3000])
        extra.extend(entries[3000:9000])
    extra.sort(key=lambda row: row["sha256"])
    for name, rows in [("laws", selected), ("secondary", extra)]:
        with (root / (name + ".jsonl")).open("x", encoding="utf8", newline="\n") as f:
            for i, entry in enumerate(rows, 1):
                f.write(json.dumps({"id": f"R000_F{i:05}", **entry}, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
