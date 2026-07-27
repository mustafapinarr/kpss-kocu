"""Uygulama ikonlarini uretir (assets/icons/)."""

import pathlib

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BG_TOP = (99, 102, 241)
BG_BOTTOM = (13, 20, 40)
ACCENT = (34, 211, 238)


def find_font(size: int):
    for name in ("seguibl.ttf", "seguisb.ttf", "arialbd.ttf", "segoeui.ttf", "arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def build(size: int, rounded: bool) -> Image.Image:
    img = Image.new("RGB", (size, size), BG_BOTTOM)
    d = ImageDraw.Draw(img)

    # dikey degrade
    for y in range(size):
        t = y / max(1, size - 1)
        col = tuple(round(BG_TOP[i] * (1 - t) ** 1.7 + BG_BOTTOM[i] * (1 - (1 - t) ** 1.7)) for i in range(3))
        d.line([(0, y), (size, y)], fill=col)

    # sol ustte yumusak parlama
    glow = Image.new("L", (size, size), 0)
    gd = ImageDraw.Draw(glow)
    r = int(size * 0.85)
    gd.ellipse([-r // 2, -r // 1.6, r, r // 1.6], fill=90)
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.11))
    img.paste(Image.new("RGB", (size, size), (255, 255, 255)), (0, 0), glow)

    f_big = find_font(int(size * 0.295))
    f_sm = find_font(int(size * 0.088))

    d.text((size / 2, size * 0.405), "KPSS", font=f_big, fill=(255, 255, 255), anchor="mm")
    d.text((size / 2, size * 0.60), "ORTAÖĞRETİM", font=f_sm, fill=(186, 200, 255), anchor="mm")

    # alt vurgu cizgisi
    w, hh = size * 0.30, max(3, size * 0.020)
    y0 = size * 0.705
    d.rounded_rectangle([size / 2 - w / 2, y0, size / 2 + w / 2, y0 + hh],
                        radius=hh / 2, fill=ACCENT)

    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
        out = Image.new("RGB", (size, size), (8, 12, 24))
        out.paste(img, (0, 0), mask)
        return out
    return img


for size, name, rounded in [
    (192, "icon-192.png", False),
    (512, "icon-512.png", False),
    (180, "apple-touch-icon.png", False),
]:
    build(size, rounded).save(OUT / name)
    print("->", OUT / name)
