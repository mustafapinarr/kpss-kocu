"""Kalan video yukunu ve gunluk gereken tempoyu hesaplar."""

import json
import pathlib
from datetime import date

from build_plan import EXAM_DATE, KONU_BITIS

DATA = pathlib.Path(__file__).resolve().parent.parent / "data" / "playlists.json"
data = json.loads(DATA.read_text(encoding="utf-8"))

# kacinci videoda oldugumuz (bu video henuz izlenmedi -> bu dahil kalan)
CURRENT = {
    "matematik": 31,
    "tarih": 19,
    "cografya": 7,
    "turkce": 1,
    "vatandaslik": 1,
}

SORU = {"matematik": 30, "tarih": 27, "cografya": 18, "turkce": 30, "vatandaslik": 9}

TODAY = date.today()

total_left = 0.0
total_all = 0.0
print(f"{'Ders':<12}{'Toplam':>8}{'Kalan':>8}{'Saat(tp)':>10}{'Saat(kalan)':>13}{'Ort.video':>11}{'Soru':>6}")
print("-" * 70)
for ders, d in data.items():
    vids = d["videos"]
    left = [v for v in vids if v["no"] >= CURRENT[ders]]
    h_all = d["total_seconds"] / 3600
    h_left = sum(v["duration"] for v in left) / 3600
    avg = (d["total_seconds"] / d["count"]) / 60
    total_left += h_left
    total_all += h_all
    print(
        f"{ders:<12}{d['count']:>8}{len(left):>8}{h_all:>10.1f}{h_left:>13.1f}"
        f"{avg:>10.0f}dk{SORU[ders]:>6}"
    )
print("-" * 70)
print(f"{'TOPLAM':<12}{sum(d['count'] for d in data.values()):>8}"
      f"{'':>8}{total_all:>10.1f}{total_left:>13.1f}")

konu_gun = (KONU_BITIS - TODAY).days
sinav_gun = (EXAM_DATE - TODAY).days
print(f"\nBugun: {TODAY} | Tahmini sinav: {EXAM_DATE} -> {sinav_gun} gun")
print(f"Konu bitis hedefi: {KONU_BITIS} -> {konu_gun} gun (haftada 6 gun calisirsa {konu_gun*6//7} calisma gunu)")

calisma_gun = konu_gun * 6 // 7
for hiz in (1.0, 1.25, 1.5):
    izleme = total_left / hiz
    # her 1 saat videoya ~1 saat soru/tekrar
    toplam_is = izleme * 2
    print(f"\n{hiz}x hiz -> izleme {izleme:.0f}s + soru/tekrar {izleme:.0f}s = {toplam_is:.0f} saat")
    if calisma_gun <= 0:
        continue
    print(f"   {calisma_gun} calisma gununde gunluk gereken: {toplam_is/calisma_gun:.1f} saat")
