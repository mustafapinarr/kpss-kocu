"""app.js'i minimal bir DOM taklidiyle calistirip tum ekranlarin
hatasiz render edildigini ve dogru icerigi urettigini dogrular."""

import json
import pathlib
import sys

from py_mini_racer import MiniRacer

ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ROOT / "assets" / "js"

SHIM = """
var window = globalThis;
var _ls = {};
var localStorage = {
  getItem: function (k) { return k in _ls ? _ls[k] : null; },
  setItem: function (k, v) { _ls[k] = String(v); },
  removeItem: function (k) { delete _ls[k]; }
};
var _logs = [];
var console = {
  log: function (m) { _logs.push(String(m)); },
  warn: function (m) { _logs.push('WARN ' + m); },
  error: function (m) { _logs.push('ERR ' + m); }
};
var navigator = {};
var location = { protocol: 'file:', hash: '' };
window.scrollY = 0;
window.scrollTo = function () {};
window.addEventListener = function () {};
var _html = {};

function El(sel) {
  this.sel = sel;
  this.style = {};
  this.dataset = {};
  this.value = '';
  this.textContent = '';
  this._html = '';
  this.files = [];
  this.classList = {
    _s: {},
    add: function (c) { this._s[c] = 1; },
    remove: function (c) { delete this._s[c]; },
    toggle: function (c, on) { if (on) this._s[c] = 1; else delete this._s[c]; },
    contains: function (c) { return !!this._s[c]; }
  };
}
Object.defineProperty(El.prototype, 'innerHTML', {
  get: function () { return this._html; },
  set: function (v) { this._html = String(v); _html[this.sel] = this._html; }
});
El.prototype.addEventListener = function () {};
El.prototype.closest = function () { return null; };
El.prototype.click = function () {};
El.prototype.querySelector = function () { return new El('inner'); };

var _els = {};
var document = {
  querySelector: function (sel) { return _els[sel] || (_els[sel] = new El(sel)); },
  querySelectorAll: function () { return []; },
  addEventListener: function () {},
  createElement: function () { return new El('tmp'); }
};
function setInterval() { return 0; }
function setTimeout() { return 0; }
function clearTimeout() {}
"""

PROBE = """
JSON.stringify({
  logs: _logs,
  html: _html,
  streak: Store.streak(),
  planGun: Scheduler.build().days.length,
  lazyKeys: Object.keys(LAZY).length,
  lazyDers: LAZY['s:matematik'](),
  lazyKonu: (LAZY['s:matematik'](), LAZY['t:matematik:0']()),
  lazyHafta: LAZY['w:3']()
});
"""


def main() -> int:
    ctx = MiniRacer()
    ctx.eval(SHIM)
    for name in ("data.js", "store.js", "scheduler.js"):
        ctx.eval((JS / name).read_text(encoding="utf-8"))
    ctx.eval("Dates.today = () => Dates.add(Store.data.meta.examDate, -89);")
    try:
        ctx.eval((JS / "app.js").read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        print("app.js CALISMA HATASI:")
        print(e)
        return 1

    res = json.loads(ctx.eval(PROBE))
    html = res["html"]

    print(f"  render edilen bolum sayisi: {len(html)}")
    print(f"  plan gun sayisi           : {res['planGun']}")
    if res["logs"]:
        print("  konsol:", res["logs"][:5])

    beklenen = {
        "#bugun-ozet": ["konu bitti", "gün seri"],
        "#bugun-gorevler": ["Bugünün planı", "chk"],
        "#ilerleme-ozet": ["Türkçe", "Matematik", "Tarih", "Coğrafya", "Vatandaşlık"],
        "#plan-ozet": ["çalışma günü", "yeniden hesaplanır"],
        "#faz-ozet": ["hafta", "Takvim"],
        "#plan-liste": ["hafta"],
        "#deneme-fazi": ["TAM DENEME", "deneme + full tekrar"],
        "#taktikler": ["80+ için taktikler", "4 yanlış 1 doğruyu siler", "ÖSYM sınav takvimini"],
        "#ders-ozet": ["Türkçe"],
        "#ders-liste": ["Türkçe", "Matematik", "Vatandaşlık", "s:tarih"],
        "#puan-ozet": ["Puan durumu", "hedef net karnesi".capitalize()[:5]],
        "#deneme-grafik": ["Puan gelişimi"],
        "#deneme-liste": ["Deneme geçmişi"],
        "#hata-defteri": ["Hata defteri"],
        "#dn-grid": ["Doğru", "Yanlış", "Net"],
        "#dn-sonuc": ["GY net", "tahmini P94"],
        "#cf-ilerleme": ["video izlendi"],
        "#kaynak-bilgi": ["Tahmini sınav tarihi", "22 Ekim 2028", "Başvuru", "Soru dağılımı"],
    }

    fail = 0
    for sel, parcalar in beklenen.items():
        icerik = html.get(sel)
        if not icerik:
            print(f"  FAIL {sel}: hic render edilmemis")
            fail += 1
            continue
        eksik = [p for p in parcalar if p.lower() not in icerik.lower()]
        if eksik:
            print(f"  FAIL {sel}: eksik icerik {eksik}")
            fail += 1
        else:
            print(f"  OK   {sel} ({len(icerik)} bayt)")

    # tembel yuklenen bolumler
    print()
    ilk_boyut = sum(len(v) for v in html.values())
    print(f"  ilk yuklemede uretilen HTML: {ilk_boyut / 1024:.0f} KB "
          f"({res['lazyKeys']} bolum talep uzerine yuklenecek)")
    if ilk_boyut > 160 * 1024:
        print("  FAIL ilk yukleme hala cok buyuk")
        fail += 1
    else:
        print("  OK   ilk yukleme boyutu makul")

    for ad, icerik, parcalar in [
        ("ders (matematik)", res["lazyDers"], ["Mehmet Bilge YILDIZ", "Sayı Problemleri", "t:matematik:"]),
        ("konu videolari", res["lazyKonu"], ["youtube.com/watch?v=", "chk"]),
        ("plan haftasi", res["lazyHafta"], ["dk", "chk"]),
    ]:
        eksik = [p for p in parcalar if p.lower() not in icerik.lower()]
        if eksik:
            print(f"  FAIL tembel yukleme {ad}: eksik {eksik}")
            fail += 1
        else:
            print(f"  OK   tembel yukleme {ad} ({len(icerik)} bayt)")

    # gorev satirlarinda YouTube linkleri olusmus mu
    g = html.get("#bugun-gorevler", "")
    n_link = g.count("youtube.com/watch?v=")
    print(f"\n  bugunun planinda {n_link} video linki var")
    if n_link < 2:
        print("  FAIL bugunun planinda video linki yok")
        fail += 1

    if "undefined" in g or "NaN" in g:
        print("  FAIL bugunun planinda undefined/NaN var")
        fail += 1
    else:
        print("  OK   undefined/NaN yok")

    print()
    if fail:
        print(f"{fail} DOGRULAMA BASARISIZ")
        return 1
    print("ARAYUZ DOGRULAMALARI GECTI")
    return 0


sys.exit(main())
