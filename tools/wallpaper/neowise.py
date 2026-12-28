#!/usr/bin/env python3
"""Draws public/backgrounds/neowise.png, the wallpaper unlocked by finding every secret.

Pixel art (480x324) of Jared's photo "neowise" (Flickr 50665012948). The photo supplies the star
positions around the comet; the sky, tail and trees are drawn with ordered dithering.
Run: python3 -B tools/wallpaper/neowise.py [--preview out.png] (needs Pillow only).
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / 'public' / 'photos' / 'neowise.webp'
OUT = ROOT / 'public' / 'backgrounds' / 'neowise.png'
W, H = 480, 324
HEAD = (300, 150)        # the comet's head in the wallpaper
PHOTO_HEAD = (238, 355)  # and in the photo at 455x683
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
SKY = [(5, 7, 16), (7, 11, 23), (9, 16, 31), (12, 22, 40), (16, 30, 48), (22, 40, 56), (32, 52, 62), (46, 66, 68)]
TAIL = [None, (34, 58, 74), (62, 92, 106), (110, 142, 148), (172, 198, 194), (226, 240, 228)]
GLOW = [(0, 0, (255, 255, 255)), (1, 0, (214, 255, 236)), (-1, 0, (150, 240, 206)), (0, 1, (150, 240, 206)),
        (1, 1, (96, 196, 164)), (-1, 1, (60, 140, 124)), (0, -1, (224, 255, 240)), (1, -1, (190, 240, 222)),
        (2, 0, (96, 196, 164)), (-1, -1, (96, 196, 164)), (0, 2, (60, 140, 124)), (1, 2, (44, 104, 98)),
        (2, 1, (44, 104, 98)), (-2, 0, (44, 104, 98))]
BRIGHT = [(44, 38), (118, 92), (203, 24), (392, 46), (441, 120), (74, 170), (168, 206), (420, 212), (250, 74), (352, 236)]


def dither(level, x, y):
    whole = int(level)
    return whole + (level - whole > (BAYER[y % 4][x % 4] + 0.5) / 16)


def sky(x, y):
    top = len(SKY) - 1.01
    haze = math.exp(-((x - 330 + 0.55 * y) / 70) ** 2) * 0.9 * (1 - y / H)  # a faint band leaning across
    return SKY[min(len(SKY) - 1, dither(min(top, (y / (H * 0.92)) ** 1.7 * top + haze), x, y))]


def photo_stars():
    """Local brightness peaks of the photo's sky, brightest first."""
    px = Image.open(PHOTO).convert('L').resize((455, 683), Image.LANCZOS).load()
    near = [(i, j) for i in range(-2, 3) for j in range(-2, 3)]
    stars = [(px[x, y], x, y) for y in range(4, 540) for x in range(4, 451)
             if px[x, y] > 46 and px[x, y] == max(px[x + i, y + j] for i, j in near)]
    return sorted(stars, reverse=True)


def branch(px, x, y, angle, steps, colour, leaf):
    for _ in range(steps):
        x += math.cos(angle) * 1.6
        y += math.sin(angle) * 1.6
        angle += random.uniform(-0.14, 0.14)
        if 0 <= x < W and 0 <= y < H:
            px[int(x), int(y)] = colour
        for side in (-1, 1):
            turn = angle + side * random.uniform(0.5, 1.0)
            for j in range(int(random.uniform(leaf * 0.5, leaf))):
                a, b = x + math.cos(turn) * j, y + math.sin(turn) * j
                if 0 <= a < W and 0 <= b < H:
                    px[int(a), int(b)] = colour


def treeline(px, base, amp, colour, step, leaf, seed):
    random.seed(seed)
    tops = [base + amp * (math.sin(x / 47 + seed) + 0.6 * math.sin(x / 19 + seed * 2) + 0.35 * math.sin(x / 8.3 + seed * 3)) for x in range(W)]
    for x, top in enumerate(tops):
        for y in range(int(top), H):
            px[x, y] = colour
    for x in range(0, W, step):
        for _ in range(3):
            branch(px, x + random.uniform(-4, 4), tops[x] + random.uniform(0, 5), -math.pi / 2 + random.uniform(-0.9, 0.9), random.randint(5, 13), colour, leaf)


def draw():
    random.seed(7)
    image = Image.new('RGB', (W, H))
    px = image.load()
    for y in range(H):
        for x in range(W):
            px[x, y] = sky(x, y)
    for value, x, y in photo_stars():
        X, Y = round(HEAD[0] + (x - PHOTO_HEAD[0]) * 0.62), round(HEAD[1] + (y - PHOTO_HEAD[1]) * 0.62)
        if 0 <= X < W and 0 <= Y < 262 and not (abs(X - HEAD[0]) < 4 and abs(Y - HEAD[1]) < 4):
            px[X, Y] = (236, 242, 255) if value > 120 else (176, 190, 214) if value > 70 else (112, 130, 160)
    for _ in range(420):  # the photo is narrower than the wallpaper: fill the rest of the sky
        x, y = random.randrange(W), int(random.random() ** 1.15 * 262)
        if HEAD[0] - 150 < x < HEAD[0] + 145 and random.random() < 0.55:
            continue
        px[x, y] = random.choice([(72, 90, 122), (92, 110, 142), (92, 110, 142), (128, 146, 178), (178, 192, 216)])
    for x, y in BRIGHT:
        px[x, y] = (255, 255, 250)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            px[x + dx, y + dy] = (120, 142, 186)
    for i in range(118):  # the tail fans up and to the right
        t = i / 118
        half = 1 + t * 13
        x0, y0 = HEAD[0] + i * 0.36 + t * t * 10, HEAD[1] - i
        for k in range(-20, 24):
            glow = max(0, 1 - abs(k / half if k < 0 else k / (half * 1.25))) * (1 - t) ** 1.35
            X = int(x0 + k)
            level = dither(glow * 4.6, X, y0)
            if level and 0 <= X < W and sum(px[X, y0]) < sum(TAIL[min(level, 5)]):
                px[X, y0] = TAIL[min(level, 5)]
    for dx, dy, colour in GLOW:
        px[HEAD[0] + dx, HEAD[1] + dy] = colour
    treeline(px, 282, 9, (13, 24, 30), 6, 5, 3)
    treeline(px, 296, 11, (8, 15, 20), 6, 6, 9)
    treeline(px, 312, 8, (4, 7, 11), 7, 6, 5)
    return image


if __name__ == '__main__':
    art = draw()
    if '--preview' in sys.argv:
        art.resize((W * 3, H * 3), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])
    else:
        art.save(OUT, optimize=True)
