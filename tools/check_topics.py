import json
import pathlib
import re

txt = (pathlib.Path(__file__).resolve().parent.parent / "assets" / "js" / "data.js").read_text(encoding="utf-8")
data = json.loads(re.sub(r"^.*?window\.KPSS_DATA = ", "", txt, flags=re.S).rstrip().rstrip(";"))
for s in data["subjects"]:
    print("=" * 70)
    print(s["name"], f"({len(s['topics'])} konu)")
    for t in s["topics"]:
        kinds = "".join(sorted({v["kind"][0] for v in t["videos"]}))
        print(f"  [{t['from']:>3}-{t['to']:>3}] {t['dk']:>4}dk {len(t['videos'])}v ({kinds})  {t['name']}")
