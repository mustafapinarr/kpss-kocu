"""JS dosyalarinin sozdizimini dogrular."""

import pathlib
import sys

import esprima

ROOT = pathlib.Path(__file__).resolve().parent.parent
files = sorted((ROOT / "assets" / "js").glob("*.js")) + [ROOT / "sw.js"]

bad = 0
for f in files:
    src = f.read_text(encoding="utf-8")
    try:
        esprima.parseScript(src, options={"tolerant": False})
        print(f"OK   {f.name} ({len(src)} bayt)")
    except Exception as e:  # noqa: BLE001
        bad += 1
        print(f"HATA {f.name}: {e}")

sys.exit(1 if bad else 0)
