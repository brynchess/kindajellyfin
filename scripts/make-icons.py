#!/usr/bin/env python3
"""Rysuje ikonę i Top Shelf Apple TV do apps/tv/assets (wymaga Pillow)."""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent.parent / 'apps/tv/assets'
OUT.mkdir(parents=True, exist_ok=True)
BASE, GLOW, INK = (23, 19, 26), (238, 154, 106), (251, 246, 239)

def back(w, h):
    s = Image.new('L', (w // 8, h // 8), 0)
    cx, cy, r = s.width / 2, s.height * 0.55, s.height * 0.95
    s.putdata([int(150 * max(0, 1 - math.hypot(x - cx, y - cy) / r) ** 1.6) for y in range(s.height) for x in range(s.width)])
    mask = s.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(h / 60))
    return Image.composite(Image.new('RGB', (w, h), GLOW), Image.new('RGB', (w, h), BASE), mask)

def jelly(w, h, size):
    """Meduza z trójkątem odtwarzania w kloszu, na przezroczystym tle."""
    k = 3
    im = Image.new('RGBA', (w * k, h * k), (*INK, 0))
    d = ImageDraw.Draw(im)
    s, cx, top = size * k, w * k / 2, (h - size) * k / 2
    dome = s * 0.6
    d.pieslice([cx - s * 0.42, top, cx + s * 0.42, top + dome * 2 * 0.92], 180, 360, fill=INK)
    edge = top + dome * 0.92
    for i in range(4):
        x0 = cx + (i - 1.5) * s * 0.21
        length, r = s * (0.4 if i in (1, 2) else 0.28), s * 0.042
        for t in range(241):
            p = t / 240
            x, y, q = x0 + math.sin(p * math.pi * 2 + i) * s * 0.03 * min(1, p * 3), edge - r + p * length, r * (1 - p * 0.45)
            d.ellipse([x - q, y - q, x + q, y + q], fill=INK)
    a, ty = s * 0.13, top + dome * 0.56
    d.polygon([(cx - a * 0.8, ty - a), (cx - a * 0.8, ty + a), (cx + a * 1.05, ty)], fill=(*GLOW, 255))
    return im.resize((w, h), Image.LANCZOS)

for name, w, h in [('icon', 1280, 768), ('small', 400, 240), ('small2x', 800, 480)]:
    back(w, h).save(OUT / f'{name}-back.png', optimize=True)
    jelly(w, h, int(h * 0.66)).save(OUT / f'{name}-front.png', optimize=True)
for name, w, h in [('shelf', 1920, 720), ('shelf2x', 3840, 1440), ('shelf-wide', 2320, 720), ('shelf-wide2x', 4640, 1440)]:
    im = back(w, h).convert('RGBA')
    im.alpha_composite(jelly(w, h, int(h * 0.55)))
    im.convert('RGB').save(OUT / f'{name}.png', optimize=True)

# Android TV wyświetla baner zamiast nazwy aplikacji.
from PIL import ImageFont
for name, w, h, size in [('android-icon', 512, 512, 310), ('android-banner', 320, 180, 90)]:
    im = back(w, h).convert('RGBA')
    im.alpha_composite(jelly(w, h, size), (0, -20 if w == 320 else 0))
    if w == 320:
        font = ImageFont.truetype(str(OUT / 'fonts/KindaBold.ttf'), 26)
        ImageDraw.Draw(im).text((160, 143), 'kindajellyfin', font=font, anchor='mm', fill=INK)
    im.convert('RGB').save(OUT / f'{name}.png', optimize=True)
