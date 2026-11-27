"""Builds the portrait assets from assets-src/website-pic.jpg.

Writes src/assets/portrait-gray.png (144x144, 8-bit grey; the runtime re-dithers it),
public/portrait.png (144x144, 1-bit Atkinson dither; the no-JS image)
and public/portrait-photo.jpg (576x576 colour; the omp skin's photo).
Run from the repo root: python3 scripts/make-portrait.py
"""
from PIL import Image, ImageFilter, ImageOps

SIZE = 144
src = Image.open("assets-src/website-pic.jpg")
w = src.width
crop = src.crop((0, int(0.08 * w), int(0.72 * w), int(0.80 * w)))
crop.convert("RGB").resize((576, 576), Image.LANCZOS).save(
    "public/portrait-photo.jpg", quality=82, optimize=True, progressive=True
)
gray = ImageOps.autocontrast(crop.convert("L"), cutoff=2).resize((SIZE, SIZE), Image.LANCZOS)
# Sharpen and darken midtones so eyes and mouth survive a 1-bit dither (picked by eye at 3x).
gray = gray.filter(ImageFilter.UnsharpMask(radius=2, percent=120, threshold=2))
gray = gray.point(lambda v: round(255 * (v / 255) ** 1.4))
gray.save("src/assets/portrait-gray.png")

px = [float(v) for v in gray.getdata()]
out = Image.new("1", (SIZE, SIZE))
for y in range(SIZE):
    for x in range(SIZE):
        i = y * SIZE + x
        new = 255 if px[i] > 127 else 0
        err = (px[i] - new) / 8
        out.putpixel((x, y), new)
        for dx, dy in ((1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < SIZE and ny < SIZE:
                px[ny * SIZE + nx] += err
out.save("public/portrait.png")
