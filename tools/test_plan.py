"""Program motorunu gercek bir JS motorunda calistirip dogrular."""

import json
import pathlib
import sys
from datetime import date, timedelta

from py_mini_racer import MiniRacer

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / "assets" / "js"

PRELUDE = """
var window = globalThis;
var _ls = {};
var localStorage = {
  getItem: function (k) { return k in _ls ? _ls[k] : null; },
  setItem: function (k, v) { _ls[k] = String(v); },
  removeItem: function (k) { delete _ls[k]; }
};
var console = { log: function () {}, warn: function () {}, error: function () {} };
"""

HARNESS = """
function report() {
  Store.init();
  var plan = Scheduler.build();
  var byDay = plan.days.map(function (d) {
    var vids = d.items.filter(function (i) { return i.type === 'video'; });
    return {
      date: d.date, kind: d.kind, dk: d.dk, n: d.items.length,
      videoDk: vids.reduce(function (a, i) { return a + i.dk; }, 0),
      dersler: [...new Set(vids.map(function (i) { return i.subject; }))]
    };
  });
  var sched = {};
  var dup = [];
  var seen = {};
  plan.days.forEach(function (d) {
    d.items.forEach(function (i) {
      if (i.type !== 'video') return;
      sched[i.subject] = (sched[i.subject] || 0) + 1;
      var k = i.subject + '#' + i.no;
      if (seen[k]) dup.push(k); else seen[k] = 1;
    });
  });
  var rem = {};
  Store.data.subjects.forEach(function (s) { rem[s.key] = Store.remaining(s.key).length; });

  // her dersin son gorundugu gun
  var lastDay = {};
  plan.days.forEach(function (d) {
    d.items.forEach(function (i) { if (i.type === 'video') lastDay[i.subject] = d.date; });
  });

  return {
    stats: plan.stats, konuBitis: Store.config.konuBitis,
    konuGun: plan.days.filter(function (d) { return d.kind === 'konu'; }).length,
    denemeGun: plan.days.filter(function (d) { return d.kind === 'deneme'; }).length,
    scheduled: sched, remaining: rem, duplicates: dup, lastDay: lastDay,
    denemeFazi: plan.denemeFazi.length,
    ilk: byDay.slice(0, 6), son: byDay.slice(-4),
    maxDk: Math.max.apply(null, byDay.filter(function (d) { return d.kind === 'konu'; })
      .map(function (d) { return d.dk; })),
    pace: Scheduler.pace(),
    hedef: Score.hedef(),
    // ÖSYM'nin yayimlanmis net-puan tablosundan kontrol noktalari
    tablo: [
      { gy: 15, gk: 20, beklenen: 69.062, hesap: Score.fromNets(15, 20) },
      { gy: 35, gk: 30, beklenen: 80.158, hesap: Score.fromNets(35, 30) },
      { gy: 40, gk: 40, beklenen: 86.511, hesap: Score.fromNets(40, 40) },
      { gy: 50, gk: 50, beklenen: 94.445, hesap: Score.fromNets(50, 50) }
    ]
  };
}
JSON.stringify(report());
"""


def run(extra_js: str = "") -> dict:
    ctx = MiniRacer()
    ctx.eval(PRELUDE)
    for name in ("data.js", "store.js", "scheduler.js"):
        ctx.eval((JS / name).read_text(encoding="utf-8"))
    # Aynı hazırlık dönemini takvim gününden bağımsız olarak test et.
    ctx.eval("Dates.today = () => Dates.add(Store.data.meta.examDate, -89);")
    if extra_js:
        ctx.eval(extra_js)
    return json.loads(ctx.eval(HARNESS))


def hh(dk):
    return f"{dk / 60:.1f} sa"


fail = 0


def check(cond, msg):
    global fail
    print(("  OK   " if cond else "  FAIL ") + msg)
    if not cond:
        fail += 1


print("=== VARSAYILAN AYARLAR (5.5 sa/gun, 1x hiz, 0.8x soru, Pazar deneme) ===")
r = run()
s = r["stats"]
print(f"  calisma gunu   : {s['studyDayCount']}")
print(f"  konu yuku      : {hh(s['totalWork'])}")
print(f"  kapasite       : {hh(s['capacity'])}  (gunluk {s['budget']:.0f} dk)")
print(f"  doluluk        : {s['doluluk'] * 100:.1f}%")
print(f"  gunluk gereken : {s['neededDaily']:.0f} dk")
print(f"  sigiyor mu     : {s['fits']}  (acik {s['eksikDk']:.0f} dk)")
print(f"  en yuklu gun   : {r['maxDk']} dk")
print(f"  deneme fazi    : {r['denemeFazi']} gun")
print(f"  hedef karne    : {r['hedef']['toplam']:.0f} net -> {r['hedef']['puan']:.1f} puan "
      f"(GY {r['hedef']['gy']:.0f} / GK {r['hedef']['gk']:.0f})")

print("\n  Ilk gunler:")
for d in r["ilk"]:
    print(f"    {d['date']} {d['kind']:<7} {d['dk']:>4} dk  {d['n']:>2} gorev  {', '.join(d['dersler'])}")
print("  Son gunler:")
for d in r["son"]:
    print(f"    {d['date']} {d['kind']:<7} {d['dk']:>4} dk  {d['n']:>2} gorev  {', '.join(d['dersler'])}")

print("\n  Dersin son islendigi gun:")
for k, v in r["lastDay"].items():
    print(f"    {k:<12} {v}")

print("\n=== DOGRULAMALAR ===")
check(s["fits"], "Program varsayilan ayarlarla sigiyor")
check(not r["duplicates"], f"Ayni video iki gune atanmamis ({len(r['duplicates'])} tekrar)")
for k, n in r["remaining"].items():
    check(r["scheduled"].get(k, 0) == n,
          f"{k}: kalan {n} video, planlanan {r['scheduled'].get(k, 0)}")
check(r["maxDk"] <= s["budget"] * 1.45, f"Hicbir gun butceyi asiri asmiyor (max {r['maxDk']} dk)")
check(r["lastDay"]["vatandaslik"] < r["lastDay"]["tarih"],
      "Vatandaslik, Tarih'ten once bitiyor (erken net garantisi)")
check(r["denemeFazi"] == 19, f"Deneme fazi 19 gun ({r['denemeFazi']})")
check(r["hedef"]["puan"] >= 82, f"Hedef karne 80'in uzerinde pay birakiyor ({r['hedef']['puan']:.1f})")
for t in r["tablo"]:
    check(abs(t["hesap"] - t["beklenen"]) < 0.02,
          f"Puan formulu: GY {t['gy']} / GK {t['gk']} -> {t['hesap']:.3f} "
          f"(ÖSYM tablosu {t['beklenen']})")
check(date.fromisoformat(r["lastDay"]["turkce"]) >= date.fromisoformat(r["konuBitis"]) - timedelta(days=10),
      f"Türkçe programin sonuna kadar yayiliyor (son: {r['lastDay']['turkce']})")

print("\n=== SENARYO: gunluk sure 200 dk'ya dusurulurse ===")
r2 = run("Store.init(); Store.setConfig({dailyMinutes:200});")
print(f"  sigiyor mu: {r2['stats']['fits']}  acik: {hh(r2['stats']['eksikDk'])}  "
      f"gerekli gunluk: {r2['stats']['neededDaily']:.0f} dk")
check(not r2["stats"]["fits"], "Yetersiz surede uyari tetikleniyor")

print("\n=== SENARYO: 1.25x hiz ===")
r3 = run("Store.init(); Store.setConfig({speed:1.25});")
print(f"  konu yuku {hh(r3['stats']['totalWork'])}, doluluk {r3['stats']['doluluk'] * 100:.1f}%, "
      f"gunluk gereken {r3['stats']['neededDaily']:.0f} dk")
check(r3["stats"]["totalWork"] < s["totalWork"], "Hiz artinca yuk azaliyor")

print("\n=== SENARYO: her sey izlendi ===")
r4 = run("""Store.init();
Store.data.subjects.forEach(function(s){
  s.topics.forEach(function(t){t.videos.forEach(function(v){Store.state.watched[s.key][v.no]='x';});});
});
Store.save();""")
check(r4["stats"]["totalWork"] < 1, "Konular bitince plan bosaliyor")
check(all(v == 0 for v in r4["remaining"].values()), "Kalan video kalmiyor")

print()
if fail:
    print(f"{fail} DOGRULAMA BASARISIZ")
    sys.exit(1)
print("TUM DOGRULAMALAR GECTI")
