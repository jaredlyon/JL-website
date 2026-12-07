#!/usr/bin/env python3
"""Draws public/backgrounds/baker-beach.png, the default Waffle 98 wallpaper.

Pixel art (480x324, the whole frame) of Jared's film photo "golden gate @ baker beach"
(baker-beach-source.jpg, his Flickr 55030317274). The photo supplies the silhouettes and the
light; every colour is a hand-picked ramp, shaded with ordered dithering. The bridge, far hills,
rocks, fence, people and flowers are drawn by hand. Run: python3 -B tools/wallpaper/draw.py
[--preview out.png] (needs Pillow only).
"""
import colorsys
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'public' / 'backgrounds' / 'baker-beach.png'
W, H = 480, 324
HORIZON = 206  # first water row

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

# Ramps run dark to light; shadows lean cool, highlights warm.
RAMPS = {
    'sky': [(96, 152, 198), (112, 165, 206), (130, 177, 213), (149, 189, 220), (168, 200, 226), (187, 211, 231), (204, 221, 235), (218, 229, 238)],
    'cloud': [(208, 220, 234), (224, 230, 238), (238, 239, 240), (249, 246, 240), (255, 253, 247)],
    'hill': [(44, 76, 84), (62, 96, 94), (86, 118, 102), (112, 138, 110), (140, 154, 118), (168, 166, 128), (192, 180, 140)],
    'far': [(104, 132, 142), (126, 150, 158), (148, 168, 176), (170, 186, 194)],
    'fard': [(58, 92, 92), (76, 108, 100), (98, 126, 110)],
    'water': [(30, 92, 116), (42, 108, 128), (56, 124, 140), (74, 142, 152), (100, 160, 164), (136, 184, 182), (176, 208, 202)],
    'foam': [(170, 196, 200), (204, 220, 220), (232, 238, 234), (252, 252, 246)],
    'sand': [(104, 80, 58), (128, 100, 68), (150, 120, 78), (170, 140, 92), (190, 162, 112), (208, 184, 136)],
    'dune': [(120, 114, 50), (148, 136, 58), (176, 158, 70), (200, 182, 90), (220, 204, 118)],
    'path': [(168, 142, 88), (190, 166, 104), (210, 190, 126), (226, 210, 152)],
    'grass': [(40, 66, 36), (58, 84, 38), (80, 104, 42), (104, 124, 48), (128, 140, 56), (154, 156, 68), (180, 172, 86)],
    'cliff': [(92, 76, 58), (122, 100, 66), (152, 126, 78), (178, 152, 94), (202, 178, 118), (222, 202, 146)],
    'tree': [(10, 22, 20), (16, 34, 24), (26, 50, 30), (42, 68, 36), (62, 88, 44)],
    'rock': [(46, 52, 54), (74, 76, 70), (106, 102, 88), (142, 134, 112), (186, 180, 162), (224, 220, 206)],
}
# Sky, cloud and water are smooth ordered-dither gradients (band width per ramp step). The land is flat
# clusters with a thin checker band between ramp steps, so it is as crisp as the hand-drawn bridge.
SOFT = {'sky': 1.0, 'cloud': 0.8, 'water': 0.75, 'foam': 0.6}
BAND = (0.36, 0.64)  # the part of each ramp step that is checkered

# International Orange, by distance: near tower, far tower, under the deck.
IO = {'light': (214, 98, 70), 'mid': (184, 76, 60), 'dark': (140, 58, 52), 'deep': (96, 46, 50)}
IO_FAR = {'light': (206, 116, 92), 'mid': (176, 94, 80), 'dark': (132, 74, 72)}
CABLE = (150, 76, 70)
CONCRETE = [(150, 152, 148), (182, 182, 172), (210, 206, 192)]


def hsv(p):
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    return h * 360, s, v


def lerp_points(points, x):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return points[0][1] if x < points[0][0] else points[-1][1]


def deck_y(x):
    """Top row of the roadway (it arches very slightly)."""
    return lerp_points([(243, 190), (250, 189), (265, 187), (280, 185), (300, 183.4), (330, 182), (360, 182), (392, 182)], x)


def cliff_edge(y):
    """Left edge of the near cliff above the waterline; the bridge's south end hides behind it."""
    return lerp_points([(0, 397), (177, 397), (180, 394), (185, 388), (190, 383), (195, 380), (200, 375), (205, 372)], y)


def polygon_mask(points):
    mask = Image.new('1', (W, H), 0)
    ImageDraw.Draw(mask).polygon(points, fill=1)
    return mask.load()


def main():
    photo = Image.open(HERE / 'baker-beach-source.jpg').convert('RGB')
    base = photo.filter(ImageFilter.MedianFilter(5)).resize((W, H), Image.LANCZOS)
    bp = base.load()
    for y in range(H):  # the scan's dark left edge
        for x in range(3):
            bp[x, y] = bp[3, y]

    # Plates without the bridge: towers and deck take their neighbours, a median drops the cables.
    def erase_bridge(plate):
        pp = plate.load()
        for y in range(118, 210):
            for x in range(329, 347):
                pp[x, y] = pp[x - 19, y]
            for x in range(257, 244, -1):
                pp[x, y] = pp[x + 13, y]
        for x in range(240, 395):
            d = int(deck_y(x))
            for y in range(d - 2, d + 5):
                pp[x, y] = pp[x, d + 6] if x < 262 else pp[x, d - 4]  # the Marin end runs in front of hillside

    clean = base.copy()  # smooth: decides what each pixel is made of
    erase_bridge(clean)
    clean = clean.filter(ImageFilter.MedianFilter(5))
    cp = clean.load()
    sharp = photo.filter(ImageFilter.MedianFilter(3)).resize((W, H), Image.LANCZOS)  # crisp: decides its light
    shp = sharp.load()
    for y in range(H):
        for x in range(3):
            shp[x, y] = shp[3, y]
    erase_bridge(sharp)
    box = (228, 118, 396, 212)
    sharp.paste(sharp.crop(box).filter(ImageFilter.MedianFilter(3)), box)
    plain = sharp.convert('L')
    crisp = plain.filter(ImageFilter.UnsharpMask(radius=2, percent=90, threshold=0)).load()
    plain = plain.load()
    soft = clean.convert('L').filter(ImageFilter.GaussianBlur(0.6)).load()

    # --- materials -------------------------------------------------------------------------
    names = list(RAMPS)
    M = {name: i for i, name in enumerate(names)}

    def classify(x, y):
        p = cp[x, y]
        h, s, v = hsv(p)
        if y < HORIZON:
            if x >= cliff_edge(y) and y > 112 and not (v > 0.70 and (s < 0.2 or 185 <= h <= 250)):
                if v < 0.36 or (x >= 420 and v < 0.5):
                    return M['tree']
                return M['cliff'] if (h < 52 and v > 0.45) else M['grass']
            if x < 250 and y >= 145 and v < 0.72:
                return M['hill']
            return M['cloud'] if (v > 0.84 and p[2] - p[0] < 6 and y > 100) else M['sky']
        shore = max(284 - 0.13 * x, 300 - 0.3 * x)  # below the wash line; "green" above it is shallow water, not grass
        if 160 <= h <= 215 and s > 0.2:
            return M['water']
        if v > 0.74 and s < 0.17:
            return M['foam']
        if x >= 330 and y < 236 and h < 52:
            return M['cliff']
        if x >= 400 and v < 0.3:
            return M['tree']
        if h >= 56:
            return M['grass'] if (y > shore or x > 335) else M['water']
        if h >= 45 and s > 0.5:
            return M['dune'] if (y > shore or x > 335) else M['sand']
        if v > 0.7 and s < 0.52 and h >= 41 and y > 225:
            return M['path']
        return M['sand']

    mat = Image.new('P', (W, H))
    mp = mat.load()
    for y in range(H):
        for x in range(W):
            mp[x, y] = classify(x, y)
    mat = mat.filter(ImageFilter.ModeFilter(5))
    mp = mat.load()

    # Hand-drawn land behind the bridge and the rocks off the point.
    lime_point = polygon_mask([(243, 191), (250, 190), (258, 191), (266, 193), (275, 197), (279, 206), (243, 206)])
    far = polygon_mask([(292, 192), (298, 189), (305, 187), (318, 187), (332, 188), (350, 189), (364, 190), (373, 193), (373, 206), (292, 206)])
    fard = polygon_mask([(268, 200), (273, 196), (278, 193), (284, 191), (292, 191), (301, 192), (309, 195), (315, 198), (321, 202), (325, 206), (268, 206)])
    rocks = [
        polygon_mask([(254, 216), (255, 211), (258, 209), (263, 208), (268, 209), (272, 212), (274, 215), (274, 216)]),
        polygon_mask([(279, 218), (283, 215), (290, 214), (296, 216), (299, 218)]),
        polygon_mask([(296, 223), (300, 221), (306, 220), (312, 221), (318, 219), (326, 220), (333, 218), (340, 219), (346, 216), (352, 217),
                      (358, 214), (364, 215), (368, 217), (371, 221), (371, 224), (350, 225), (330, 225), (310, 224)]),
    ]
    synthetic = {}  # materials whose light is drawn, not read from the photo
    rnd = random.Random(98)
    for y in range(180, HORIZON):
        for x in range(240, 376):
            if x >= cliff_edge(y) and mp[x, y] in (M['cliff'], M['grass'], M['tree']):
                continue
            if fard[x, y]:
                mp[x, y] = M['fard']
                synthetic[x, y] = 0.25 + 0.45 * (y - 190) / 16 + rnd.uniform(-0.2, 0.2)
            elif far[x, y]:
                mp[x, y] = M['far']
                synthetic[x, y] = 0.75 - 0.5 * (y - 187) / 19 + rnd.uniform(-0.15, 0.15)
            elif lime_point[x, y]:
                mp[x, y] = M['hill']
                synthetic[x, y] = 0.62 - 0.25 * (y - 190) / 16 + rnd.uniform(-0.1, 0.1)
    for index, rock in enumerate(rocks):
        for x in range(250, 376):
            depth = 0
            for y in range(205, 228):
                if not rock[x, y]:
                    continue
                mp[x, y] = M['rock']
                if index:  # the low reef is drawn: a lit top edge over a dark, wet body
                    synthetic[x, y] = (0.64, 0.47)[depth] if depth < 2 else 0.27 + rnd.uniform(-0.07, 0.07)
                depth += 1
    for y in range(275, 292):  # puddles the classifier read as open water
        for x in range(0, 47):
            if (mp[x, y] == M['water'] and (x >= 34 or y >= 281)) or (mp[x, y] == M['foam'] and x >= 34 and y >= 276):
                mp[x, y] = M['sand']

    # --- light -----------------------------------------------------------------------------
    def light(x, y):
        name = names[mp[x, y]]
        if name == 'cloud':
            return soft[x, y]
        if name in SOFT:
            return plain[x, y]
        for nx, ny in ((x - 2, y), (x + 2, y), (x, y - 2), (x, y + 2)):  # sharpening rings the edge of a material
            if 0 <= nx < W and 0 <= ny < H and mp[nx, ny] != mp[x, y]:
                return plain[x, y]
        return crisp[x, y]

    lum = [[light(x, y) for x in range(W)] for y in range(H)]
    spans = {}
    for name in names:
        values = sorted(lum[y][x] for y in range(H) for x in range(W) if mp[x, y] == M[name])
        if values:
            spans[name] = (values[len(values) * 2 // 100], values[len(values) * 98 // 100])

    def position(x, y, name):
        if name == 'sky':  # a drawn gradient: deepest top right, palest at the horizon
            return min(1.0, (y / 168) ** 0.85) - 0.07 * (x / W) * (1 - y / 200 if y < 200 else 0)
        if (x, y) in synthetic:
            return synthetic[x, y]
        lo, hi = spans[name]
        return (lum[y][x] - lo) / max(1, hi - lo)

    # Half steps for the land: even = a flat ramp colour, odd = the checker between it and the next one.
    steps = Image.new('L', (W, H))
    sp = steps.load()
    for y in range(H):
        for x in range(W):
            name = names[mp[x, y]]
            if name not in SOFT:
                t = max(0.0, min(0.9999, position(x, y, name))) * (len(RAMPS[name]) - 1)
                f = t - int(t)
                sp[x, y] = 2 * int(t) + (0 if f < BAND[0] else 1 if f < BAND[1] else 2)
    raw = steps.load()
    moded = steps.filter(ImageFilter.ModeFilter(3)).load()  # no stray pixels: clusters only

    def step_at(x, y):  # the filter must not pull a neighbouring material's steps across an edge
        for ny in range(max(0, y - 1), min(H, y + 2)):
            for nx in range(max(0, x - 1), min(W, x + 2)):
                if mp[nx, ny] != mp[x, y]:
                    return raw[x, y]
        return moded[x, y]

    sp = {(x, y): step_at(x, y) for y in range(H) for x in range(W)}
    for y in range(285, 294):  # no black hole under the oxalis
        for x in range(386, 399):
            sp[x, y] = max(sp[x, y], 6)

    art = Image.new('RGB', (W, H))
    ap = art.load()
    for y in range(H):
        for x in range(W):
            name = names[mp[x, y]]
            ramp = RAMPS[name]
            if name in SOFT:
                t = max(0.0, min(0.9999, position(x, y, name))) * (len(ramp) - 1)
                f = (t - int(t) - 0.5) / SOFT[name] + 0.5
                ap[x, y] = ramp[int(t) + (f > (BAYER[y & 3][x & 3] + 0.5) / 16)]
            else:
                step = min(sp[x, y], 2 * (len(ramp) - 1))
                ap[x, y] = ramp[min(len(ramp) - 1, step // 2 + (step & 1 and (x + y) & 1))]

    front = [[y < HORIZON and x >= cliff_edge(y) and names[mp[x, y]] in ('cliff', 'grass', 'tree') for x in range(W)] for y in range(H)]

    def put(x, y, colour, alpha=1.0):
        x, y = int(round(x)), int(round(y))
        if not (0 <= x < W and 0 <= y < H) or front[y][x]:
            return
        if alpha >= 1:
            ap[x, y] = colour
        else:
            b = ap[x, y]
            ap[x, y] = tuple(round(b[i] + (colour[i] - b[i]) * alpha) for i in range(3))

    def line(x0, y0, x1, y1, colour, alpha=1.0):
        steps = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
        seen = set()
        for i in range(steps + 1):
            p = (int(round(x0 + (x1 - x0) * i / steps)), int(round(y0 + (y1 - y0) * i / steps)))
            if p not in seen:
                seen.add(p)
                put(p[0], p[1], colour, alpha)

    def rect(x0, y0, x1, y1, colour, alpha=1.0):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                put(x, y, colour, alpha)

    def curve(fn, x0, x1, colour, alpha):
        previous = None
        for x in range(x0, x1 + 1):
            point = (x, fn(x))
            if previous:
                line(previous[0], previous[1], point[0], point[1], colour, alpha)
            previous = point

    # --- Fort Baker on the far shore -----------------------------------------------------------
    for x, colour in [(262, (206, 138, 116)), (263, (206, 138, 116)), (267, (228, 224, 212)), (272, (206, 138, 116)), (273, (206, 138, 116)),
                      (277, (228, 224, 212)), (282, (206, 138, 116)), (286, (228, 224, 212)), (287, (206, 138, 116)), (293, (206, 138, 116)),
                      (294, (206, 138, 116)), (299, (228, 224, 212)), (304, (206, 138, 116)), (310, (228, 224, 212))]:
        put(x, 204, colour)
    for _ in range(26):  # houses catching the sun on the far hills
        x, y = rnd.randrange(300, 371), rnd.randrange(194, 204)
        if names[mp[x, y]] == 'far':
            put(x, y, (224, 226, 222), 0.75)

    # --- Golden Gate Bridge --------------------------------------------------------------------
    def near_cable(x):  # west cable, between the left legs
        return 184 - (0.02847 if x < 281 else 0.02153) * (x - 281) ** 2

    def far_cable(x):  # east cable, between the right legs
        return 184.5 - (0.0253 if x < 290 else 0.02053) * (x - 290) ** 2

    def south_near(x):  # backstays to the San Francisco anchorage
        t = (x - 334) / 38
        return 129 + 50 * t + 2 * 4 * t * (1 - t) * 0.5

    def south_far(x):
        t = (x - 343) / 43
        return 128 + 54 * t + 2 * 4 * t * (1 - t) * 0.5

    # far cable and its hangers first, so the towers stand in front of them
    plate = art.copy().load()
    curve(far_cable, 256, 341, CABLE, 0.5)
    curve(south_far, 344, 386, CABLE, 0.5)
    line(254, 154, 243, 189, CABLE, 0.45)
    for x in range(258, 331, 3):
        top = max(near_cable(x), far_cable(x)) if 262 < x < 300 else near_cable(x)
        for y in range(int(top) + 1, int(deck_y(x))):
            put(x, y, (190, 120, 108), 0.34)
    for x in range(347, 371, 3):
        for y in range(int(south_far(x)) + 1, int(deck_y(x))):
            put(x, y, (190, 120, 108), 0.34)
    for x in (240, 243, 246):
        for y in range(int(lerp_points([(236, 186), (248, 153)], x)) + 1, int(deck_y(max(243, x)))):
            put(x, y, (190, 120, 108), 0.28)
    for x0, x1, y0, y1 in ((250, 253, 153, 188), (335, 340, 127, 181)):  # nothing tangles inside the portals
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                put(x, y, plate[x, y])

    # north tower (far, hazier)
    for y in range(153, 190):
        put(248, y, IO_FAR['light']); put(249, y, IO_FAR['mid'])
        put(254, y, IO_FAR['light']); put(255, y, IO_FAR['mid'])
    put(248, 152, IO_FAR['mid']); put(255, 152, IO_FAR['mid'])
    for y in (153, 162, 170, 178):
        rect(250, y, 253, y, IO_FAR['light']); rect(250, y + 1, 253, y + 1, IO_FAR['dark'])
    rect(248, 191, 255, 204, IO_FAR['dark'])
    rect(250, 192, 253, 198, (112, 70, 72))
    rect(247, 203, 256, 205, (104, 66, 70))

    # south tower (near): two legs, four portal struts, widening toward the roadway
    for y in range(127, 186):
        wide = 1 if y >= 158 else 0
        rect(332 - wide, y, 333, y, IO['light']); put(334, y, IO['dark'])
        rect(341, y, 342 + wide, y, IO['light']); put(343 + wide, y, IO['dark'])
        put(341, y, IO['mid'])
    put(332, 126, IO['mid']); put(343, 126, IO['mid'])
    for top, bottom in ((127, 129), (141, 143), (153, 156), (167, 170)):
        rect(332 if top == 127 else 335, top, 343 if top == 127 else 340, bottom, IO['light'])
        rect(335, bottom, 340, bottom, IO['mid'])
        rect(335, bottom + 1, 340, bottom + 1, IO['dark'])
    rect(332, 127, 343, 127, (232, 124, 92))  # sunlit cap
    # below the roadway: shadowed legs and the X bracing
    for y in range(186, 207):
        rect(331, y, 334, y, IO['dark']); put(334, y, IO['deep'])
        rect(341, y, 344, y, IO['dark']); put(344, y, IO['deep'])
    for y0 in (187, 196):
        line(335, y0, 340, y0 + 8, IO['dark']); line(340, y0, 335, y0 + 8, IO['dark'])
    rect(335, 195, 340, 195, IO['deep'])
    rect(329, 204, 346, 206, (112, 72, 70))
    rect(322, 207, 352, 207, CONCRETE[2]); rect(322, 208, 352, 208, CONCRETE[1]); rect(323, 209, 351, 209, CONCRETE[0], 0.6)

    # San Francisco anchorage: two concrete pylons with the arch over Fort Point between them
    for y in range(184, 204):
        for x in range(374, 388):
            put(x, y, (104, 52, 54) if (x + y) % 2 and y < 192 else (74, 42, 50))
    for cx, (lo, hi) in ((372, (177, 205)), (388, (177, 205))):
        rect(cx - 1, lo, cx + 2, lo, CONCRETE[2])
        for y in range(lo + 1, hi + 1):
            put(cx - 1, y, CONCRETE[2]); put(cx, y, CONCRETE[2]); put(cx + 1, y, CONCRETE[1]); put(cx + 2, y, CONCRETE[0])

    # roadway: sunlit rail, truss, shadow; it thins toward Marin
    for x in range(243, 393):
        d = int(round(deck_y(x)))
        if x < 256:
            put(x, d, (176, 96, 80)); put(x, d + 1, (112, 62, 62))
        else:
            put(x, d, (196, 92, 70)); put(x, d + 1, (136, 60, 54)); put(x, d + 2, (88, 46, 50))

    # near cable last: it runs to the left legs, in front of everything
    curve(near_cable, 256, 331, CABLE, 0.85)
    curve(south_near, 335, 372, CABLE, 0.8)
    line(248, 153, 236, 186, CABLE, 0.7)

    # --- the beach ----------------------------------------------------------------------------
    RUST, RUST_DARK, PALE = (182, 100, 58), (118, 62, 44), (222, 204, 160)
    posts = [(54, 274, 306, RUST), (99, 268, 297, RUST), (136, 263, 289, RUST), (167, 259, 279, RUST), (194, 254, 274, RUST),
             (215, 248, 272, RUST), (234, 246, 267, PALE), (251, 247, 262, RUST), (265, 247, 259, RUST), (278, 244, 256, RUST),
             (290, 242, 255, PALE), (299, 239, 251, RUST), (309, 238, 250, RUST), (316, 236, 248, RUST), (323, 234, 247, RUST),
             (331, 231, 247, PALE), (338, 229, 246, RUST), (345, 228, 245, RUST), (351, 228, 243, RUST), (358, 228, 241, RUST),
             (364, 228, 240, RUST), (369, 229, 239, RUST), (374, 229, 238, RUST), (378, 230, 237, RUST), (383, 230, 236, RUST),
             (387, 230, 235, RUST), (391, 229, 234, RUST), (394, 228, 233, RUST), (398, 228, 232, RUST), (401, 227, 231, RUST),
             (404, 227, 231, RUST), (407, 227, 230, RUST)]
    # wire mesh between the posts: a crosshatch up close, a rusty veil far away
    for (x0, t0, b0, _), (x1, t1, b1, _) in zip(posts, posts[1:]):
        for x in range(x0, x1):
            f = (x - x0) / (x1 - x0)
            top, bottom = t0 + (t1 - t0) * f, b0 + (b1 - b0) * f
            for y in range(int(top) + 1, int(bottom) + 1):
                if names[mp[x, y]] in ('grass', 'dune') and y > bottom - 3:
                    continue  # grass tufts stand in front of the mesh
                if x < 240:
                    if (x + y) % 2 == 0:
                        put(x, y, (74, 52, 44), 0.26)
                else:
                    put(x, y, (150, 92, 58), 0.30 if (x + y) % 2 else 0.18)
            put(x, int(round(top)) + 1, (92, 62, 50), 0.5)
    for x0 in range(0, 54):  # the mesh runs on out of frame
        f = (x0 - 54) / 45
        top, bottom = 274 - 6 * f, 306 - 9 * f
        for y in range(int(top) + 1, min(H, int(bottom) + 1)):
            if (x0 + y) % 2 == 0:
                put(x0, y, (74, 52, 44), 0.26)
        put(x0, int(round(top)) + 1, (92, 62, 50), 0.5)
    for x, top, bottom, colour in posts:
        dark = RUST_DARK if colour == RUST else (168, 150, 112)
        if x < 180:  # near posts are two pixels wide
            rect(x, top, x, bottom, colour); rect(x + 1, top + 1, x + 1, bottom, dark)
        else:
            rect(x, top, x, bottom, colour)
            put(x, bottom, dark)

    for x in range(297, 338):  # wash along the foot of the reef
        bottom = max((y for y in range(212, 228) if rocks[2][x, y]), default=None)
        if bottom and names[mp[x, bottom + 1]] == 'water' and x % 3:
            put(x, bottom + 1, (232, 238, 234), 0.7)

    # walkers, a dog and waders
    for x, y, shirt in ((173, 256, (60, 72, 110)), (175, 256, (226, 226, 220)), (231, 242, (40, 44, 60))):
        put(x, y, (64, 48, 44)); put(x, y + 1, shirt); put(x, y + 2, shirt); put(x, y + 3, (44, 44, 56)); put(x, y + 4, (44, 44, 56))
    rect(158, 262, 160, 262, (40, 36, 36)); put(160, 261, (40, 36, 36)); put(158, 263, (40, 36, 36)); put(160, 263, (40, 36, 36))
    for x, y in ((284, 230), (306, 229)):
        put(x, y, (64, 48, 44)); put(x, y + 1, (40, 50, 70)); put(x, y + 2, (40, 50, 70))

    # yellow oxalis by the path, pink ice-plant along the fence
    for x, y, colour in ((390, 289, (236, 208, 44)), (391, 288, (252, 232, 84)), (392, 288, (236, 208, 44)), (393, 289, (252, 232, 84)),
                         (392, 290, (236, 208, 44)), (394, 288, (236, 208, 44)), (391, 290, (200, 170, 40)), (395, 290, (252, 232, 84)),
                         (388, 291, (236, 208, 44)), (393, 286, (252, 232, 84)), (396, 287, (200, 170, 40))):
        put(x, y, colour)
    for x, y in ((346, 249), (352, 247), (356, 250), (329, 252), (338, 251), (363, 246), (301, 258), (286, 262), (425, 267), (441, 258)):
        put(x, y, (226, 132, 172)); put(x + 1, y, (198, 100, 148))

    art = art.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    art.save(OUT, optimize=True)
    print(f'{OUT} {art.size} {len(art.getcolors())} colours {OUT.stat().st_size} bytes')
    if '--preview' in sys.argv:
        art.convert('RGB').resize((W * 3, H * 3), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])


if __name__ == '__main__':
    main()
