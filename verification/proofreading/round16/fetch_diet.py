"""国会会議録の会議単位出力を順番に取得する。最後のページまで続けず、評価に必要な範囲に限る。"""
import json
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def download(folder, pages):
    folder.mkdir(exist_ok=True)
    start = 1
    for _ in range(pages):
        file = folder / f"{start}.json"
        if not file.exists():
            params = {"from": "2022-01-01", "until": "2025-12-31", "nameOfMeeting": "予算委員会",
                      "maximumRecords": 10, "startRecord": start, "recordPacking": "json"}
            url = "https://kokkai.ndl.go.jp/api/meeting?" + urllib.parse.urlencode(params)
            for retry in range(4):
                try:
                    with urllib.request.urlopen(url, timeout=90) as stream:
                        data = stream.read()
                    if len(json.loads(data)["meetingRecord"]) != 10:
                        raise ValueError("会議が10件そろいません")
                    file.write_bytes(data)
                    time.sleep(4)
                    break
                except (urllib.error.URLError, TimeoutError) as err:
                    if retry == 3:
                        raise
                    delay = getattr(err, "headers", {}).get("Retry-After")
                    time.sleep(max(int(delay) if delay and delay.isdecimal() else 0, 5 * 2**retry + random.random()))
        result = json.loads(file.read_bytes())
        print(start, sum(s["speech"].count("。") for m in result["meetingRecord"] for s in m["speechRecord"]), flush=True)
        start = result["nextRecordPosition"]


if __name__ == "__main__":
    download(Path(sys.argv[1]) / "diet", int(sys.argv[2]))
