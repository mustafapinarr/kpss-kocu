"""data/playlists.json -> assets/js/data.js

Video basliklarini temizler, konu gruplarina ayirir ve uygulamanin
kullandigi tek veri dosyasini uretir.
"""

import json
import pathlib
import re
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "playlists.json"
OUT = ROOT / "assets" / "js" / "data.js"

EXAM_DATE = "2026-10-25"
KONU_BITIS = "2026-10-05"

AUTHORS = [
    "Mehmet Bilge YILDIZ",
    "Ahmet Uğur KARAKUZA",
    "Hakan TOPCAN",
    "Yusuf Bayraktar",
    "Yasin Yıldız",
]

# window: programin hangi diliminde bu ders aktif olsun (0=bugun, 1=konu bitis)
SUBJECTS = [
    {
        "key": "turkce",
        "name": "Türkçe",
        "short": "TÜR",
        "color": "#f97316",
        "soru": 30,
        "hedefNet": 19,
        "dkPerSoru": 1.2,
        "window": [0.0, 1.0],
        "author": "Yusuf Bayraktar",
        "done": 0,
        "kitapNot": "Paragraf her gün 10-15 soru — asla ara verilmez.",
    },
    {
        "key": "matematik",
        "name": "Matematik",
        "short": "MAT",
        "color": "#3b82f6",
        "soru": 30,
        "hedefNet": 16,
        "dkPerSoru": 1.5,
        "window": [0.0, 1.0],
        "author": "Mehmet Bilge YILDIZ",
        "done": 30,
        "kitapNot": "Her konu bitince soru bankasından o konuyu bitirmeden geçme.",
    },
    {
        "key": "tarih",
        "name": "Tarih",
        "short": "TAR",
        "color": "#ef4444",
        "soru": 27,
        "hedefNet": 16,
        "dkPerSoru": 0.8,
        "window": [0.0, 1.0],
        "author": "Ahmet Uğur KARAKUZA",
        "done": 18,
        "kitapNot": "İnkılap tarihi + Kurtuluş Savaşı bloğu en çok soru gelen yer, iki kez tekrar.",
    },
    {
        "key": "cografya",
        "name": "Coğrafya",
        "short": "COĞ",
        "color": "#22c55e",
        "soru": 18,
        "hedefNet": 11,
        "dkPerSoru": 0.8,
        "window": [0.12, 1.0],
        "author": "Hakan TOPCAN",
        "done": 6,
        "kitapNot": "Yanında dilsiz Türkiye haritası olmadan çalışmak zaman kaybı.",
    },
    {
        "key": "vatandaslik",
        "name": "Vatandaşlık",
        "short": "VAT",
        "color": "#a855f7",
        "soru": 9,
        "hedefNet": 7,
        "dkPerSoru": 0.8,
        "window": [0.0, 0.45],
        "author": "Yasin Yıldız",
        "done": 0,
        "kitapNot": "En kısa müfredat, en garanti net. Erken bitir, ayda bir tekrar et.",
    },
]

INTRO_PAT = re.compile(
    r"(Tanıtım|Nasıl Çalışmalıyız|Sınav Rehberliği|Hangi Konudan Kaç Soru|Ders Notu|Soru Bankası Tanıtım)",
    re.IGNORECASE,
)
TEKRAR_PAT = re.compile(r"(Konu Tekrar[ıi]|Genel Tekrar[ıi]|Soru Çözümü)", re.IGNORECASE)
KART_PAT = re.compile(r"Bilgi Kart[ıi]", re.IGNORECASE)
SORUKART_PAT = re.compile(r"Soru Kart[ıi]", re.IGNORECASE)

TRAIL_PATS = [
    r"\s*ve\s*Soru\s*Çözümü\s*$",
    r"\s*Konu\s*Tekrar[ıi].*$",
    r"\s*Genel\s*Tekrar[ıi].*$",
    r"\s*Soru\s*Çözümü\s*$",
    r"\s*Bilgi\s*Kart[ıi]\s*$",
    r"\s*Soru\s*Kart[ıi]\s*$",
    r"\s*\(.*?\)\s*$",
]

NOTES = {
    ("turkce", 3): "Bu ve sonraki video aynı isimle yüklenmiş; biri 3. bölüm olabilir. İkisine de göz at.",
}

# ayni konunun farkli yazilmis hallerini birlestir
ALIASES = {
    "Türkiyenin Coğrafi Konumu": "Türkiye'nin Coğrafi Konumu",
    "Türkiyede Nüfus ve Yerleşme": "Türkiye'de Nüfus ve Yerleşme",
    "Tek Çift Sayılar": "Tek - Çift Sayılar",
    "Türkiye de Toprak Tipleri": "Türkiye'de Toprak Tipleri",
}

# tekrar/kart videosu olmasina ragmen onceki konuya baglanmasi gerekenler
ATTACH_PREV = {("turkce", 13), ("turkce", 24)}


def strip_author(title: str) -> str:
    t = title.strip()
    for a in AUTHORS:
        t = re.sub(r"\s*-?\s*" + re.escape(a) + r"\s*$", "", t)
    return t.strip(" -")


def clean_title(title: str) -> str:
    t = strip_author(title)
    t = re.sub(r"^\d+\s*-\s*", "", t)
    return t.strip()


def topic_of(clean: str) -> str:
    t = re.split(r"\s*\d+\.\s*Bölüm", clean)[0]
    t = re.sub(r"\s*\+\s*", " + ", t)
    for p in TRAIL_PATS:
        t = re.sub(p, "", t, flags=re.IGNORECASE)
    t = re.sub(r"\s+", " ", t).strip(" -+")
    t = t or clean
    return ALIASES.get(t, t)


def same_family(a: str, b: str) -> bool:
    """Iki konu adinin ilk iki kelimesi ayniysa ayni konu ailesi sayilir."""
    ta, tb = a.lower().split()[:2], b.lower().split()[:2]
    return bool(ta) and ta == tb


def kind_of(clean: str) -> str:
    if KART_PAT.search(clean):
        return "kart"
    if SORUKART_PAT.search(clean):
        return "sorukart"
    if INTRO_PAT.search(clean):
        return "intro"
    if TEKRAR_PAT.search(clean) and not re.search(r"\d+\.\s*Bölüm", clean):
        return "tekrar"
    return "konu"


def main() -> None:
    raw = json.loads(SRC.read_text(encoding="utf-8"))
    out_subjects = []

    for cfg in SUBJECTS:
        pl = raw[cfg["key"]]
        topics: list[dict] = []
        for v in pl["videos"]:
            clean = clean_title(v["title"])
            kind = kind_of(clean)
            topic = topic_of(clean)
            item = {
                "no": v["no"],
                "id": v["id"],
                "title": clean,
                "dk": round(v["duration"] / 60),
                "kind": kind,
            }
            note = NOTES.get((cfg["key"], v["no"]))
            if note:
                item["note"] = note

            # tekrar / kart videolari ayni konu ailesindeyse onceki konuya baglanir
            attach = (cfg["key"], v["no"]) in ATTACH_PREV
            if topics and (attach or (
                kind in ("tekrar", "kart", "sorukart")
                and same_family(topic, topics[-1]["name"])
            )):
                topics[-1]["videos"].append(item)
                continue
            if topics and topics[-1]["name"] == topic:
                topics[-1]["videos"].append(item)
            else:
                topics.append({"name": topic, "videos": [item]})

        for t in topics:
            t["dk"] = sum(x["dk"] for x in t["videos"])
            t["from"] = t["videos"][0]["no"]
            t["to"] = t["videos"][-1]["no"]

        out_subjects.append(
            {
                **{k: cfg[k] for k in
                   ("key", "name", "short", "color", "soru", "hedefNet",
                    "dkPerSoru", "window", "author", "kitapNot")},
                "playlistId": pl["playlist_id"],
                "playlistTitle": pl["playlist_title"],
                "videoCount": pl["count"],
                "totalDk": round(pl["total_seconds"] / 60),
                "initialDone": cfg["done"],
                "topics": topics,
            }
        )

    data = {
        "meta": {
            "examDate": EXAM_DATE,
            "konuBitis": KONU_BITIS,
            "examName": "2026 KPSS Ortaöğretim",
            "basvuru": {"start": "2026-08-27", "end": "2026-09-08", "gec": "2026-09-15"},
            "sonuc": "2026-11-19",
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        },
        "scoring": {
            "base": 54.775,
            "gyPerNet": 0.3162,
            "gkPerNet": 0.4772,
            "guncelSoru": 6,
            "guncelHedefNet": 2,
        },
        "defaults": {
            "dailyMinutes": 330,
            "reserveMinutes": 30,
            "speed": 1.0,
            "soruRatio": 0.8,
            "restDay": 0,
            "sundayDenemeMinutes": 180,
            "examTime": "10:15",
        },
        "subjects": out_subjects,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    js = "// Bu dosya tools/build_plan.py tarafindan uretilir. Elle duzenlemeyin.\n"
    js += "window.KPSS_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
    OUT.write_text(js, encoding="utf-8")

    print(f"-> {OUT}")
    for s in out_subjects:
        kalan = sum(
            v["dk"] for t in s["topics"] for v in t["videos"] if v["no"] > s["initialDone"]
        )
        print(f"  {s['name']:<12} {len(s['topics']):>3} konu, {s['videoCount']:>3} video, "
              f"kalan {kalan / 60:>5.1f} saat")


if __name__ == "__main__":
    main()
