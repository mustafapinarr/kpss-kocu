import json
import pathlib

d = json.loads((pathlib.Path(__file__).resolve().parent.parent / "data" / "playlists.json").read_text(encoding="utf-8"))
for k, v in d.items():
    print("=" * 78)
    print(f"{k.upper()} - {v['playlist_title']} ({v['count']} video)")
    for x in v["videos"]:
        print(f"  {x['no']:>3}. [{x['duration'] // 60:>3}dk] {x['title'][:95]}")
