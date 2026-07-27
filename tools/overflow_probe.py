"""Yatay tasmaya sebep olan elementleri bulmak icin gecici teshis sayfasi uretir."""

import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / "index.html").read_text(encoding="utf-8")

DEBUG = """
<script>
setTimeout(function () {
  var vw = document.documentElement.clientWidth;
  var out = ['vw=' + vw + '  docScrollWidth=' + document.documentElement.scrollWidth];
  var all = document.querySelectorAll('body *');
  var bad = [];
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    var r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.right > vw + 1 || el.scrollWidth > el.clientWidth + 1) {
      bad.push(el);
    }
  }
  for (var j = 0; j < Math.min(bad.length, 30); j++) {
    var e = bad[j], b = e.getBoundingClientRect();
    out.push((e.tagName + (e.id ? '#' + e.id : '') +
      (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) +
      '  w=' + Math.round(b.width) + ' right=' + Math.round(b.right) +
      ' scrollW=' + e.scrollWidth + ' clientW=' + e.clientWidth);
  }
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#000;color:#0f0;' +
    'font:11px monospace;z-index:99999;padding:10px;white-space:pre-wrap;overflow:auto';
  d.textContent = out.join('\\n');
  document.body.appendChild(d);
}, 1200);
</script>
</body>"""

(ROOT / "_debug.html").write_text(src.replace("</body>", DEBUG), encoding="utf-8")
print("-> _debug.html")
