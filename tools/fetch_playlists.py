"""Playlist meta verisini (video basligi + sure) cekip data/playlists.json olarak kaydeder."""

import json
import pathlib

from yt_dlp import YoutubeDL

PLAYLISTS = {
    "matematik": "PL8xiaE-wCWlYAj1jWjyNJzKBGLVZjwPOm",
    "tarih": "PL8xiaE-wCWlasUydAJNlOorH26JeqHHDm",
    "cografya": "PL8xiaE-wCWlazXUFGM80i8j4CTFGBzJVv",
    "turkce": "PL8xiaE-wCWlZGfQ9HJpPDYA2RHhi0H8EK",
    "vatandaslik": "PL8xiaE-wCWlZALodapxNorFztLbH0fq3Z",
}

OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "playlists.json"

opts = {
    "quiet": True,
    "no_warnings": True,
    "extract_flat": True,
    "skip_download": True,
}

result = {}
with YoutubeDL(opts) as ydl:
    for ders, plid in PLAYLISTS.items():
        info = ydl.extract_info(f"https://www.youtube.com/playlist?list={plid}", download=False)
        videos = []
        for i, e in enumerate(info.get("entries") or [], start=1):
            if not e:
                continue
            videos.append(
                {
                    "no": i,
                    "id": e.get("id"),
                    "title": (e.get("title") or "").strip(),
                    "duration": e.get("duration") or 0,
                }
            )
        total = sum(v["duration"] for v in videos)
        result[ders] = {
            "playlist_id": plid,
            "playlist_title": info.get("title"),
            "count": len(videos),
            "total_seconds": total,
            "videos": videos,
        }
        print(f"{ders}: {len(videos)} video, {total / 3600:.1f} saat", flush=True)

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"\nkaydedildi -> {OUT}")
