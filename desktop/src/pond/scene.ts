/*
 * ASCII Koi Pond, after the living-pond.js on screen in @lucentride.studio's reel
 * (instagram.com/reels/DgsCZU3tN1j). The editor shows about 80 of its 1,100 lines, cut at the right
 * edge. Ported as written: WAVES, the flowers' projection (plot) and the order things are laid down in
 * composite. The pads, willow, flowers, light and colours are measured from the frames. The koi
 * (koi.ts) are the pond's own, and its light, moon and seasons follow San Francisco's.
 *
 * The water, willow and pads turn a whole number of times in LOOP seconds, so they never show a seam.
 */
import { hash, rng, smooth } from '../jellyfish/scene';
import { sfClock } from '../sfmta/vendor/sftime.js';
import { lightAt } from '../sfmta/vendor/sky.js';
import { CQ, CS, girth, koiUnder, NS, pellets, pose, show, spine, swim, swimmers, type Koi, type RGB, type Swimmer } from './koi';
import { heights, smoothOver, span, splash, spread } from './ripples';

export const COLS = 108; // the reel's 720 x 933 art panel in square cells
export const ROWS = 140;
export const LOOP = 20;
const CELL = 1 / COLS; // the pond is measured in panel widths: x 0-1, y 0-1.296 down

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hash2 = (a: number, b: number) => hash(a, b) / 4294967296;
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const mul = (a: RGB, b: RGB): RGB => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** The marks a cell can hold; the shader in pond.ts knows their shapes by these numbers. */
export const MARK = { none: 0, dash: 1, dot: 2, speck: 3, scale: 4, leaf: 5, tile: 6, stem: 7, glint: 8, petal: 9, vein: 10 } as const;

// the reel cuts to its music: a bar is 2.638 s
const CUE = { petal: 9.51, evening: 12.16, open: 14.79, dawn: 17.4 };

// ---- the cells on show: any window onto the pond, beyond the reel's panel too ---------------
export interface Pond { cols: number; rows: number; ink: Uint8ClampedArray; ground: Uint8ClampedArray }
const G = {
  col: 0, row: 0, cols: 0, rows: 0,
  ink: new Uint8ClampedArray(0), // r, g, b, mark * 16 + angle
  ground: new Uint8ClampedArray(0), // r, g, b behind the mark
  sun: new Float32Array(0), // how much light reaches each cell
  floor: new Float32Array(0), // the stones on the bottom
  shade: new Float32Array(0), // shadows on the water, this frame
  fz: new Float32Array(0), // height of the flower petal in each cell, this frame
};
export function view(col: number, row: number, cols: number, rows: number) {
  const n = cols * rows;
  Object.assign(G, { col, row, cols, rows, ink: new Uint8ClampedArray(n * 4), ground: new Uint8ClampedArray(n * 4).fill(255), sun: new Float32Array(n), floor: new Float32Array(n), shade: new Float32Array(n), fz: new Float32Array(n) });
  for (let c = 0; c < n; c++) {
    const x = (col + c % cols + 0.5) * CELL, y = (row + Math.floor(c / cols) + 0.5) * CELL;
    // a pool of sun slants across the water from the top left; far off to either side there are more
    const u = -0.5 * (x - 0.36) + 0.87 * (y - 0.28), v = 0.87 * (x - 0.36) + 0.5 * (y - 0.28);
    const across = u - 1.7 * Math.round(u / 1.7), along = v - 1.9 * Math.round(v / 1.9);
    G.sun[c] = Math.exp(-((across / 0.28) ** 2) - (Math.abs(along) / 0.47) ** 3);
    const [f1, f2, id] = worley(x * 13, y * 13);
    G.floor[c] = clamp((f2 - f1) * 2.2, 0, 1) * (0.4 + 0.6 * id);
  }
  shown = garden();
  strands = strandsFor();
  smoothOver(col, row, cols, rows);
  show({ x0: col * CELL, y0: row * CELL, x1: (col + cols) * CELL, y1: (row + rows) * CELL }, shown.pads);
}
/** The cell a point falls in, or -1 outside the window. */
function cellAt(x: number, y: number) {
  const i = Math.floor(x / CELL) - G.col, j = Math.floor(y / CELL) - G.row;
  return i < 0 || j < 0 || i >= G.cols || j >= G.rows ? -1 : j * G.cols + i;
}
const code = (mark: number, angle: number) => mark * 16 + (Math.round(angle * (16 / Math.PI)) & 15);
function put(c: number, mark: number, angle: number, col: RGB, ground: RGB) {
  const o = c * 4, ink = G.ink, under = G.ground;
  ink[o] = col[0]; ink[o + 1] = col[1]; ink[o + 2] = col[2];
  ink[o + 3] = code(mark, angle);
  under[o] = ground[0]; under[o + 1] = ground[1]; under[o + 2] = ground[2];
}
/** Lays a mark over what is there: `a` is how solid it is, `under` how much it tints the ground. */
function lay(c: number, mark: number, angle: number, col: RGB, ground: RGB, a: number, under = a) {
  const o = c * 4;
  put(c, mark, angle, mix([G.ink[o], G.ink[o + 1], G.ink[o + 2]], col, a), mix([G.ground[o], G.ground[o + 1], G.ground[o + 2]], ground, under));
}

/** Distances to the nearest two stones and the nearest one's own number. */
function worley(x: number, y: number) {
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = Math.floor(x) + i, b = Math.floor(y) + j, h = hash2(a, b);
    const px = a + h, py = b + hash2(b + 57, a);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
  }
  return [f1, f2, id];
}

// ---- the day over San Francisco, by the same sun as the train strip: rose at sunrise, a teal
// morning, gold from late morning on, rose again at sunset, and blue all night -----------------
let gold = 0, night = 0, rose = 0;
let spring = 0, autumn = 0, winter = 0; // how far into each the pond is
let moon = 4, nightFrac = 0; // the moon in eighths, 0 new and 4 full; how much of the night has gone
/** 1 between two days of the year, easing in and out over a fortnight. */
const season = (day: number, from: number, to: number) => {
  const into = (day - from + 365) % 365, long = (to - from + 365) % 365;
  return smooth(into / 14) * smooth((long - into) / 14);
};
/** Sets the light and the season for a moment in time, in milliseconds. */
export function setSky(ms: number) {
  const clock = sfClock(ms), light = lightAt(clock), { sun } = light; // 0 at sunrise, 1 at sunset
  ({ moon, nightFrac } = light);
  spring = season(clock.dayOfYear, 64, 125);
  autumn = season(clock.dayOfYear, 278, 344);
  winter = season(clock.dayOfYear, 339, 56);
  gold = smooth((sun - 0.12) / 0.3);
  night = smooth((0.02 - sun) / 0.095) + smooth((sun - 0.98) / 0.095);
  rose = Math.exp(-((sun / 0.05) ** 2)) + Math.exp(-(((sun - 1) / 0.06) ** 2));
  return { gold, night, rose, spring, autumn, winter, moon };
}
/** A colour as it looks now, given how it looks by morning, midday and night. */
const lit = (m: RGB, g: RGB, n: RGB): RGB => mix(mix(m, g, gold), n, night);

// ---- water: a sum of travelling waves ------------------------------------------------------
// every wave turns a whole number of times per loop, so frame N is frame 0 again.
const WAVES = (() => {
  const r = rng(21), out: { kx: number; ky: number; w: number; amp: number; ph: number }[] = [];
  for (let i = 0; i < 40; i++) {
    const big = i < 3;
    const len = big ? [0.62, 0.45, 0.34][i] : 0.03 + 0.15 * Math.pow(r(), 0.7);
    const dir = big ? [0.35, 1.31, 2.44][i] : 2.36 + (r() - 0.5) * 2.6;
    const k = TAU / len;
    const turns = big ? i + 1 : Math.max(2, Math.round(2 + 9 * Math.sqrt(0.02 / len) * r()));
    const amp = (big ? 0.0016 : 0.0019) * Math.pow(len / 0.1, 1.2);
    out.push({ kx: Math.cos(dir) * k, ky: Math.sin(dir) * k, w: TAU * turns / LOOP, amp, ph: r() * TAU });
  }
  return out;
})();
const NW = WAVES.length;
const KX = Float64Array.from(WAVES, v => v.kx * v.amp), KY = Float64Array.from(WAVES, v => v.ky * v.amp), KE = Float64Array.from(WAVES, v => Math.hypot(v.kx, v.ky) * v.amp);
let acrossS = new Float64Array(0), acrossC = new Float64Array(0), laidAt = NaN;
const downS = new Float64Array(NW), downC = new Float64Array(NW);
let slopes = new Float64Array(0); // slope x, slope y and height at every other column of an even row
let slopesNext = slopes; // and of the even row below it

/** The waves along one row, at every other column. */
function waves(row: number, t: number, into: Float64Array) {
  const y = (row + 0.5) * CELL;
  for (let k = 0; k < NW; k++) {
    const b = WAVES[k].ky * y - WAVES[k].w * t + WAVES[k].ph;
    downS[k] = Math.sin(b);
    downC[k] = Math.cos(b);
  }
  for (let i = 0, o = 0; i < into.length; i += 3) {
    let gx = 0, gy = 0, e = 0;
    for (let k = 0; k < NW; k++, o++) {
      const cos = acrossC[o] * downC[k] - acrossS[o] * downS[k];
      gx += KX[k] * cos;
      gy += KY[k] * cos;
      e += KE[k] * (acrossS[o] * downC[k] + acrossC[o] * downS[k]);
    }
    into[i] = gx;
    into[i + 1] = gy;
    into[i + 2] = e;
  }
}

function water(t: number) {
  const { cols, rows } = G;
  // the waves are smooth from cell to cell: work them out at even columns and rows and blend for the odd ones
  const first = Math.floor(G.col / 2), halves = Math.floor((G.col + cols) / 2) - first + 1;
  if (acrossS.length !== halves * NW || laidAt !== first) {
    laidAt = first;
    acrossS = new Float64Array(halves * NW);
    acrossC = new Float64Array(halves * NW);
    slopes = new Float64Array(halves * 3);
    slopesNext = new Float64Array(halves * 3);
    // sin(a + b) from a per column and b per row, so no cell needs a sine of its own
    for (let i = 0; i < halves; i++) for (let k = 0; k < NW; k++) {
      const a = WAVES[k].kx * ((first + i) * 2 + 0.5) * CELL;
      acrossS[i * NW + k] = Math.sin(a);
      acrossC[i * NW + k] = Math.cos(a);
    }
  }
  const deep = lit([38, 80, 80], [62, 86, 72], [46, 74, 84]), deepG = lit([7, 42, 44], [24, 44, 32], [16, 38, 47]);
  const glow = lit([62, 190, 172], [86, 178, 132], [62, 138, 168]), glowG = lit([16, 84, 80], [34, 84, 56], [18, 66, 82]);
  const bright = lit([186, 240, 222], [236, 240, 180], [140, 190, 214]), brightG = lit([74, 132, 108], [112, 126, 66], [50, 86, 98]);
  const warm = mix(mix(glow, [126, 104, 70], 0.9 * gold), [138, 104, 116], 0.9 * rose);
  const warmG = mix(mix(glowG, [58, 46, 28], gold), [58, 46, 52], 0.9 * rose);
  const low = Math.max(gold * (1 - night), rose); // how much of that colour there is to pick up
  const spark = lit([255, 246, 238], [255, 244, 214], [214, 236, 255]);
  // it crosses the open water below the lilies in the course of the night
  const moonlit = night > 0.02 && moon > 0, mx = 0.3 + 0.36 * nightFrac, my = 0.88 - 0.1 * Math.sin(Math.PI * nightFrac);
  for (let j = 0, c = 0; j < rows; j++) {
    const y = (G.row + j + 0.5) * CELL;
    if (!j) waves(G.row, t, slopes);
    if (j % 2 === 0) waves(G.row + j + 2, t, slopesNext);
    const down = j % 2 / 2;
    for (let i = 0; i < cols; i++, c++) {
      const at = (G.col + i) / 2 - first, o = Math.floor(at) * 3, n = at % 1 ? o + 3 : o;
      const blend = (h: number) => (slopes[o + h] + slopes[n + h]) / 2 * (1 - down) + (slopesNext[o + h] + slopesNext[n + h]) / 2 * down;
      const r = (j + 1) * span + i + 1; // and whatever has touched the water rides on them
      const rx = heights[r + 1] - heights[r - 1], ry = heights[r + span] - heights[r - span], relief = clamp(6 * (rx * 0.8 + ry * 0.6), -0.3, 0.7); // lit from the upper left
      const gx = blend(0) + 2 * rx, gy = blend(1) + 2 * ry, e = blend(2) + 3 * heights[r];
      // crests gather the light: a dappled pool in the sun, soft drifting patches in the deep
      const sun = G.sun[c], lee = 1 - G.shade[c], fine = gx * 1.3 - gy;
      const E = smooth((e * (1.6 - 0.75 * sun) - 0.24 + 1.32 * sun + 0.45 * sun * fine) / 1.6) * (0.5 + 0.5 * sun) * lee;
      const near = Math.sqrt(sun) * smooth((E - 0.3) / 0.62), k1 = smooth(E * 1.35);
      // away from the pool, slopes that face the low sun pick up its colour
      const amber = smooth((gx * 3 - gy - 0.72) / 0.7) * (1 - smooth(sun * 1.8)) * (1 - 0.6 * k1) * low;
      const base = 0.88 + 0.18 * G.floor[c], dim = (0.5 + 0.5 * lee) * (0.8 + 0.2 * smooth(sun * 2 + 0.6 * k1)) * (1 + 0.3 * sun * fine) * (1 + relief), haze = 0.6 * sun;
      const p = Math.max(k1, haze * 0.7), pg = Math.max(k1 * 0.6, haze), o4 = c * 4;
      for (let h = 0; h < 3; h++) { // by channel, not with mix(): this runs for every cell of every frame
        let v = deep[h] + (glow[h] - deep[h]) * p;
        v += (warm[h] - v) * amber * 0.7;
        G.ink[o4 + h] = (v + (bright[h] - v) * near) * dim;
        v = deepG[h] + (glowG[h] - deepG[h]) * pg;
        v += (warmG[h] - v) * amber * 0.4;
        G.ground[o4 + h] = (v + (brightG[h] - v) * near * 0.75) * base * dim;
      }
      let mark: number = MARK.dash, angle = 0;
      if (E > 0.5 - 0.17 * sun) mark = MARK.dot;
      else if ((E > 0.13 || amber > 0.25) && gx * gx + gy * gy > 0.005) angle = Math.atan2(gy, gx) + Math.PI / 2;
      else if (E < 0.02 && G.floor[c] < 0.05) mark = MARK.none;
      G.ink[o4 + 3] = code(mark, angle);
      // the sun itself, caught where the surface tilts just so
      if ((gx - 0.2) ** 2 + (gy + 0.2) ** 2 < 0.0005 + 0.013 * sun && e > 0.1 && lee > 0.7) lay(c, MARK.glint, 0, spark, spark, 1, 0.25);
      if (moonlit && Math.abs(y - my) < 4 * MOON) { // the moon, broken up by whatever moves the surface
        const u = ((G.col + i + 0.5) * CELL - mx + 0.01 * gx + 0.12 * rx) / MOON, v = (y - my + 0.01 * gy + 0.12 * ry) / MOON, d = Math.hypot(u, v);
        if (d < 4) moonshine(c, u, v, d, lee);
      }
    }
    if (j % 2) [slopes, slopesNext] = [slopesNext, slopes];
  }
}

const MOON = 0.064;
/** The moon's face at (u, v) in its own radii, `d` from its middle: lit on the right as it waxes, the left as it wanes. */
function moonshine(c: number, u: number, v: number, d: number, lee: number) {
  const o = c * 4, edge = Math.cos(TAU * moon / 8) * Math.sqrt(Math.max(0, 1 - v * v)), full = 1 - Math.abs(moon - 4) / 4;
  if (d < 1 && (moon <= 4 ? u : -u) > edge) {
    let sea = 0; // the grey seas on its face
    for (const [x, y, r] of [[-0.35, -0.3, 0.42], [0.3, -0.35, 0.3], [0.5, 0.05, 0.24], [-0.5, 0.25, 0.3]]) sea = Math.max(sea, 1 - smooth((Math.hypot(u - x, v - y) - r * 0.6) / (r * 0.6)));
    const tone = (1 - 0.3 * sea) * (1 - 0.22 * d ** 4);
    lay(c, MARK.dot, 0, mul([238, 238, 222], [tone, tone, tone]), mul([112, 128, 136], [tone, tone, tone]), night * lee * 0.92);
  }
  else for (let h = 0; h < 3; h++) G.ground[o + h] += [26, 34, 38][h] * full * night * lee * Math.exp(-((d / 1.7) ** 2)); // its glow on the water
}

// ---- koi -----------------------------------------------------------------------------------
/** Calls `each` for every cell of the koi posed in `spine`, fins first. fin: 1 on tail, side and back
 *  fins, where s runs from the root to the edge. */
function skin(k: Koi, beat: number, each: (x: number, y: number, s: number, q: number, angle: number, fin: number, side: number) => void) {
  const { len, wid } = k;
  const fan = (ox: number, oy: number, dir: number, spread: number, reach: number, fork: number) => {
    for (let a = -1; a <= 1; a += 0.1) for (let r = 0; r <= 1; r += 0.09) {
      const th = dir + a * spread, l = r * reach * (1 - fork + fork * Math.abs(a));
      each(ox + Math.cos(th) * l, oy + Math.sin(th) * l, r, a, th, 1, 0);
    }
  };
  const shoulder = spine[Math.round(NS * 0.24)], w0 = wid / 2 * 0.8, flap = 0.22 * Math.sin(beat);
  for (const side of [-1, 1]) fan(shoulder[0] - shoulder[3] * w0 * side, shoulder[1] + shoulder[2] * w0 * side, Math.atan2(shoulder[3], shoulder[2]) + side * (0.85 + flap * side), 0.42, len * 0.17, 0);
  const end = spine[NS];
  fan(end[0] - end[2] * 0.01, end[1] - end[3] * 0.01, Math.atan2(end[3], end[2]), 0.55, len * k.tail, 0.4);
  for (let m = 0; m <= NS; m++) {
    const s = m / NS, [x, y, tx, ty] = spine[m], w = wid / 2 * girth(k, s), n = Math.ceil(w / CELL * 1.6);
    for (let i = -n; i <= n; i++) {
      const q = i / n;
      each(x - ty * w * q, y + tx * w * q, s, q, Math.atan2(ty, tx), 0, (ty * 0.55 - tx * 0.7) * q);
    }
  }
  for (let m = Math.round(NS * 0.42); m < NS * 0.74; m++) each(spine[m][0], spine[m][1], 0.7, 0, Math.atan2(spine[m][3], spine[m][2]), 1, 0); // the back fin, folded
}

/** A koi's shadow on the water below it, further off the shallower it swims. */
function koiShade(f: Swimmer) {
  const off = 0.02 + 0.05 * Math.max(0, 0.5 - f.depth);
  pose(f);
  skin(f.koi, f.phase, (x, y, _s, _q, _a, fin) => {
    const c = cellAt(x + off, y + off * 1.3);
    if (c >= 0) G.shade[c] = Math.max(G.shade[c], fin ? 0.2 : 0.5);
  });
}
function rasterKoi(f: Swimmer) {
  const { koi: k, depth: d } = f, haze = clamp(1.25 * d - 0.14, 0.02, 0.56);
  const sea = lit([40, 110, 108], [62, 98, 74], [44, 88, 112]);
  const sunny = lit([1, 1, 1], [1.06, 1, 0.88], [0.82, 0.84, 0.96]), shine = lit([255, 240, 226], [255, 236, 170], [206, 206, 224]);
  pose(f);
  skin(k, f.phase, (x, y, s, q, angle, fin, side) => {
    const c = cellAt(x, y);
    if (c < 0) return;
    if (fin) {
      const col = mix(mul(s < 0.45 ? k.finBase : k.fin, sunny), sea, haze + 0.1);
      lay(c, MARK.leaf, angle, col, mul(col, [0.4, 0.4, 0.4]), 0.5);
      return;
    }
    const o = (Math.round(s * CS) * (CQ + 1) + Math.round((q + 1) / 2 * CQ)) * 3, paint: RGB = [k.coat[o], k.coat[o + 1], k.coat[o + 2]];
    const l = clamp(0.9 + 0.36 * side - 0.28 * q ** 4, 0.4, 1.2);
    // the lit flank turns pale, and gold in the afternoon; black takes less of it
    const sheen = smooth((side + 0.1) / 0.8) * (1 - d) * (0.2 + 0.2 * gold) * (0.3 + 0.7 * paint[0] / 255);
    const col = mix(mix(mul(mul(paint, sunny), [l, l, l]), shine, sheen), sea, haze);
    put(c, MARK.scale, angle, col, mul(col, [0.46, 0.44, 0.44]));
  });
}

// ---- lily pads -----------------------------------------------------------------------------
interface Pad { x: number; y: number; r: number; notch: number; sun: number }
const PADS: Pad[] = [
  { x: 0.886, y: 0.322, r: 0.108, notch: 1.95, sun: 0.05 }, { x: 0.717, y: 0.258, r: 0.065, notch: -0.35, sun: 0.4 },
  { x: 0.699, y: 0.453, r: 0.049, notch: 2.6, sun: 0.85 }, { x: 0.958, y: 0.618, r: 0.097, notch: 3.5, sun: 0.85 },
  { x: 0.775, y: 0.525, r: 0.087, notch: 0.6, sun: 1 }, { x: 0.842, y: 0.697, r: 0.061, notch: 1.7, sun: 0.75 },
  { x: 0.088, y: 1.056, r: 0.087, notch: 0.65, sun: 0.02 }, { x: 0.213, y: 1.176, r: 0.055, notch: -0.35, sun: 0.02 },
  { x: 0.963, y: 0.997, r: 0.079, notch: 2.3, sun: 0.02 }, { x: 0.84, y: 1.142, r: 0.062, notch: -0.65, sun: 0.02 },
];
interface Flower { x: number; y: number; size: number; open: () => number }
const FLOWERS: Flower[] = [
  { x: 0.858, y: 0.226, size: 0.1, open: () => 1 - 0.45 * night },
  // the middle one opens through the morning and shuts again at dusk
  { x: 0.64, y: 0.405, size: 0.1, open: () => 0.12 + 0.88 * gold * (1 - night) },
  { x: 0.93, y: 0.53, size: 0.09, open: () => 0.25 },
];
const PLOT = 0.42; // past the reel's panel, one plot of water may hold one pad
/** Every pad and flower that can show in the window: the reel's own, and more out past its edges. */
function garden() {
  const pads = [...PADS], flowers = [...FLOWERS];
  const x0 = G.col * CELL, y1 = (G.row + G.rows) * CELL, x1 = x0 + G.cols * CELL;
  for (let j = 0; j * PLOT < y1 + 0.1; j++) for (let i = Math.floor(x0 / PLOT) - 1; i * PLOT < x1 + 0.1; i++) {
    const h = hash2(i + 900, j + 40), r = 0.045 + 0.065 * hash2(j + 7, i + 300);
    const x = (i + 0.3 + 0.4 * hash2(i + 71, j)) * PLOT, y = (j + 0.45 + 0.3 * hash2(i, j + 313)) * PLOT;
    if (h > 0.62 || (x > -0.16 && x < 1.2 && y < 1.42)) continue;
    const sun = 0.9 * Math.exp(-(((-0.57 * (x - 0.4) + 0.82 * (y - 0.32)) / 0.3) ** 2));
    pads.push({ x, y, r, notch: h * 40, sun });
    if (h < 0.3) pads.push({ x: x + r * 1.25, y: y + r * 0.8, r: r * 0.6, notch: h * 70, sun });
    if (h < 0.13) flowers.push({ x: x - r * 0.5, y: y - r * 0.6, size: 0.07, open: () => (h < 0.08 ? 1 - 0.45 * night : 0.2) });
  }
  return { pads, flowers };
}
let shown = { pads: PADS, flowers: FLOWERS };

const bob = (p: { x: number; y: number }, t: number) => [p.x + 0.0045 * Math.sin(TAU * (t / LOOP + p.y * 3)), p.y + 0.003 * Math.sin(TAU * (2 * t / LOOP + p.x * 5))];
function eachPadCell(p: Pad, t: number, dx: number, dy: number, each: (c: number, u: number, v: number, d: number) => void) {
  const [px, py] = bob(p, t);
  for (let j = Math.floor((py - p.r) / CELL); j * CELL <= py + p.r; j++) for (let i = Math.floor((px - p.r) / CELL); i * CELL <= px + p.r; i++) {
    const u = ((i + 0.5) * CELL - px) / p.r, v = ((j + 0.5) * CELL - py) / p.r, d = Math.hypot(u, v);
    if (d > 1) continue;
    const off = (Math.atan2(v, u) - p.notch) / TAU;
    if (d > 0.18 && Math.abs(off - Math.round(off)) < 0.2 / TAU) continue; // the slit every lily pad has
    const c = cellAt((i + 0.5) * CELL + dx, (j + 0.5) * CELL + dy);
    if (c >= 0) each(c, u, v, d);
  }
}
const VEINS = 15;
function rasterPads(t: number) {
  const shadeC = lit([69, 107, 84], [75, 106, 77], [52, 86, 70]), shadeG = lit([18, 53, 31], [23, 52, 23], [12, 43, 28]);
  const sunC = lit([152, 208, 138], [160, 206, 118], [80, 126, 94]), sunG = lit([46, 96, 40], [52, 94, 32], [18, 56, 32]);
  const top = lit([222, 240, 190], [240, 246, 172], [104, 152, 112]);
  for (const p of shown.pads) {
    eachPadCell(p, t, 0, 0, (c, u, v, d) => {
      const face = clamp(0.62 - 0.45 * (u * 0.8 + v * 0.6) - 0.1 * d, 0, 1); // lit from the upper left
      const k = p.sun * (0.25 + 0.75 * face);
      let col = mix(shadeC, sunC, k), ground = mix(shadeG, sunG, k);
      col = mix(col, top, p.sun * smooth((face - 0.72) / 0.3));
      const a = Math.atan2(v, u), vein = (a - p.notch) * VEINS / TAU, nearVein = Math.abs(vein - Math.round(vein)) * TAU / VEINS * d * p.r / CELL;
      if (d > 1 - 0.9 * CELL / p.r) put(c, MARK.vein, a + Math.PI / 2, mix(col, [150, 190, 90], 0.35), ground);
      else if (d > 0.3 && nearVein < 0.42) put(c, MARK.vein, a, mul(mix(col, [190, 220, 120], 0.3), [1.08, 1.08, 1.08]), ground);
      else put(c, MARK.tile, 0, col, ground);
    });
  }
}

// ---- flowers: petals splatted into the grid with depth ----------------------------------------
const TILT = 0.94;
const WHORLS = [{ n: 8, len: 1, wide: 0.25, lift: 0.18 }, { n: 8, len: 0.76, wide: 0.2, lift: 0.45 }, { n: 6, len: 0.5, wide: 0.16, lift: 0.8 }];
type Rec = (c: number) => void;
function plot(X: number, Y: number, Z: number, f: { x: number; y: number }, rec: Rec) {
  const sz = 0.86 + 0.14 * clamp(f.y / 1.28, 0, 1);
  const sx = f.x + X * sz, sy = f.y - (Y * TILT + Z * 0.34) * sz;
  const c = cellAt(sx, sy), z = -0.34 * Y + 0.94 * Z;
  if (c < 0 || z <= G.fz[c]) return;
  G.fz[c] = z;
  rec(c);
}
let painted = '', blooms = new Uint32Array(0), bloomInk = new Uint32Array(0), bloomGround = new Uint32Array(0);
/** The flowers hardly change from one minute to the next, so they are worked out only when they do. */
function rasterFlowers() {
  const key = [G.col, G.row, G.cols, G.rows, gold.toFixed(2), night.toFixed(2), winter.toFixed(1)].join();
  const ink = new Uint32Array(G.ink.buffer), ground = new Uint32Array(G.ground.buffer);
  if (key !== painted) {
    painted = key;
    paintFlowers();
    blooms = Uint32Array.from(G.fz.keys()).filter(c => G.fz[c] > -9);
    bloomInk = blooms.map(c => ink[c]);
    bloomGround = blooms.map(c => ground[c]);
  }
  for (let i = 0; i < blooms.length; i++) { ink[blooms[i]] = bloomInk[i]; ground[blooms[i]] = bloomGround[i]; }
}
function paintFlowers() {
  G.fz.fill(-9);
  const day = lit([1, 1, 1], [1.04, 0.98, 0.9], [0.78, 0.76, 0.86]);
  shown.flowers.forEach((f, fi) => {
    if (fi && hash2(fi, 88) < 0.7 * winter) return; // only a few last the winter
    const open = f.open(), size = f.size * (0.62 + 0.38 * open);
    WHORLS.forEach((whorl, wi) => {
      for (let pi = 0; pi < whorl.n; pi++) {
        const phi = TAU * (pi + wi * 0.5) / whorl.n + 0.22 * (hash2(fi * 31 + wi, pi) - 0.5) + 0.3;
        const reach = size * whorl.len * (0.86 + 0.2 * hash2(pi, fi * 7 + wi));
        const lift = 1.35 + (whorl.lift - 1.35) * open; // shut petals stand up round the heart
        for (let a = 0; a <= 1; a += 0.07) {
          const w = whorl.wide * Math.sin(Math.PI * Math.min(1, a * 0.86 + 0.1)) ** 0.8;
          const r = reach * a * Math.cos(lift * (0.6 + 0.6 * a)), z = reach * a * Math.sin(lift * (0.6 + 0.6 * a));
          for (let q = -1; q <= 1; q += 0.25) {
            const across = size * w * q * (0.55 + 0.45 * open);
            plot(r * Math.cos(phi) - across * Math.sin(phi), r * Math.sin(phi) + across * Math.cos(phi), z + 0.004 * wi, f, c => {
              const edge = Math.max(Math.abs(q), a > 0.88 ? 1 : 0), h = hash2(fi * 977 + pi * 53 + Math.round(a * 14), Math.round(q * 4) + wi * 19);
              let col = mix([200, 138, 142], [112, 50, 60], smooth((edge - 0.45) / 0.45));
              col = mul(col, [0.72 + 0.5 * h, 0.72 + 0.5 * h, 0.72 + 0.5 * h]);
              if (h > 0.84 && edge < 0.9) col = mix(col, [255, 226, 226], 0.5 + 0.5 * (h - 0.84) / 0.16);
              put(c, MARK.petal, -phi, mul(col, day), mul([58, 33, 38], day));
            });
          }
        }
      }
    });
    if (open > 0.5) for (let i = 0; i < 46; i++) { // the gold heart
      const a = i * 2.4, r = size * 0.27 * Math.sqrt(i / 46) * open;
      plot(r * Math.cos(a), r * Math.sin(a), size * 0.5, f, c => put(c, MARK.dot, 0, mul([252, 218, 62], day), mul([124, 84, 14], day)));
    }
  });
}

// ---- the loose petal: it slips from the open lotus at 7.9s, touches the water on the phrase at
// 9.51s, then rides the current toward the pads and slides under them ------------------------------
const PETAL = { flower: 0, loose: 7.9, land: CUE.petal, at: [0.583, 0.288], rest: [0.7, 0.445] };
function rasterPetal(t: number) {
  if (t < PETAL.loose) return;
  const f = FLOWERS[PETAL.flower], from = [f.x - f.size * 0.55, f.y + f.size * 0.35];
  const fall = clamp((t - PETAL.loose) / (PETAL.land - PETAL.loose), 0, 1), drift = smooth((t - PETAL.land) / (LOOP - PETAL.land - 0.3));
  const x = from[0] + (PETAL.at[0] - from[0]) * fall + (PETAL.rest[0] - PETAL.at[0]) * drift + 0.012 * Math.sin(fall * 9) * (1 - fall);
  const y = from[1] + (PETAL.at[1] - from[1]) * fall - 0.02 * Math.sin(Math.PI * fall) + (PETAL.rest[1] - PETAL.at[1]) * drift;
  const turn = 0.2 + 1.7 * fall - 1.5 * drift;
  const col = lit([244, 178, 190], [250, 190, 192], [186, 150, 182]);
  petal(x, y, turn, 0.028, col);
}
/** One petal or leaf on the water, `long` from its middle to its tip. */
function petal(x: number, y: number, turn: number, long: number, col: RGB) {
  for (let a = -1; a <= 1; a += 0.0034 / long) for (let q = -1; q <= 1; q += 0.4) {
    const u = a * long, v = q * 0.4 * long * Math.sqrt(1 - a * a);
    const c = cellAt(x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn));
    if (c >= 0) put(c, MARK.scale, turn, mul(col, q < 0 ? [1, 1, 1] : [0.84, 0.8, 0.82]), mul(col, [0.5, 0.36, 0.42]));
  }
}

// ---- what the seasons leave on the water: cherry petals in spring, willow leaves in autumn --------
const DRIFT = 0.15; // one tile of water may hold one of them
function rasterDrift(t: number) {
  const day = lit([1, 1, 1], [1.02, 0.98, 0.9], [0.72, 0.72, 0.84]);
  for (let j = 1; j * DRIFT < (G.row + G.rows) * CELL; j++) for (let i = Math.floor(G.col * CELL / DRIFT) - 1; i * DRIFT < (G.col + G.cols) * CELL + DRIFT; i++) {
    const h = hash2(i + 1200, j + 70);
    if (h > 0.55 * Math.max(spring, autumn)) continue;
    const ph = hash2(j + 11, i + 1300), way = TAU * (t / LOOP + ph), x = (i + ph) * DRIFT + 0.03 * Math.cos(way), y = (j + 0.4 + 0.6 * hash2(i, j + 90)) * DRIFT + 0.014 * Math.sin(2 * way);
    const tint = hash2(i + 7, j + 400);
    petal(x, y, 6 * h + ph * 9 + 0.5 * Math.sin(way), 0.009 + 0.006 * tint, mul(spring > autumn ? mix([252, 208, 218], [240, 160, 182], tint) : mix([232, 190, 74], [206, 128, 48], tint), day));
  }
}

// ---- food, until it is eaten -------------------------------------------------------------------
function rasterFood() {
  const col = lit([226, 160, 92], [232, 164, 84], [186, 140, 104]);
  for (const p of pellets) {
    const c = cellAt(p.x, p.y - 0.4 * Math.max(0, p.fall));
    if (c >= 0) put(c, MARK.glint, 0, col, mul(col, [0.4, 0.36, 0.36]));
  }
}

// ---- fireflies, by night, near the willow ----------------------------------------------------
function rasterFireflies(t: number) {
  if (night < 0.3) return;
  const at = (n: number, ph: number) => Math.sin(TAU * (n * t / LOOP + ph));
  for (let i = Math.floor(G.col * CELL / 0.14) - 1; i * 0.14 < (G.col + G.cols) * CELL + 0.1; i++) {
    const h = hash2(i + 1500, 21), p = hash2(i + 1500, 22);
    if (h > 0.75) continue;
    const x = (i + p) * 0.14 + 0.05 * at(1, p) + 0.018 * at(3, h * 5), y = 0.2 + 0.3 * h + 0.045 * at(2, p * 3) + 0.014 * at(5, h);
    const glow = night * smooth(at(4 + Math.abs(i) % 3, p * 7) * 1.5 + 0.2); // it winks on and off
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const c = cellAt(x + dx * CELL, y + dy * CELL), near = Math.exp(-(dx * dx + dy * dy) / 1.8);
      if (c < 0) continue;
      if (dx || dy) for (let k = 0; k < 3; k++) G.ground[c * 4 + k] += [92, 96, 28][k] * glow * near;
      else lay(c, MARK.dot, 0, [250, 246, 150], [150, 150, 58], glow);
    }
  }
}

// ---- the dragonfly ---------------------------------------------------------------------------
// a small blue dragonfly drifts in from the top right at 10.3s and settles on a petal of the lotus on
// the bar at 12.16s. it rests, adjusts its wings twice, and is away on the bar at 17.40s.
const DRAGONFLY = { flower: 0, arrive: 10.3, land: CUE.evening, adjust: [CUE.open, 16.6], body: 0.08, wing: 0.047 };
/** Where the dragonfly is, or null while it is away. Both ways it crosses the pond's top edge. */
export function dragonfly(t: number) {
  const perch = [FLOWERS[0].x, FLOWERS[0].y + 0.078];
  if (t < DRAGONFLY.arrive || t > CUE.dawn + 1.5) return null;
  const inn = 1 - smooth((t - DRAGONFLY.arrive) / (DRAGONFLY.land - DRAGONFLY.arrive)), out = smooth((t - CUE.dawn) / 1.5);
  const flying = inn > 0 || out > 0;
  return { x: perch[0] + 0.12 * inn - 0.16 * out + (flying ? 0.012 * Math.sin(t * 7) * (inn + out) : 0), y: perch[1] - 0.46 * inn - 0.46 * out, flying };
}
function rasterDragonfly(t: number) {
  const d = dragonfly(t);
  if (!d) return;
  const stir = DRAGONFLY.adjust.some(a => t > a && t < a + 0.5);
  const beat = d.flying ? 0.55 + 0.45 * Math.sin(t * 70) : stir ? 0.8 + 0.2 * Math.sin(t * 40) : 1;
  const day = lit([1, 1, 1], [1, 1, 0.94], [0.8, 0.86, 1]);
  for (const side of [-1, 1]) for (const pair of [0, 1]) for (let a = 0.12; a <= 1; a += 0.1) {
    const c = cellAt(d.x + side * DRAGONFLY.wing * a * (0.55 + 0.45 * beat), d.y - 0.004 - pair * 0.017 + 0.010 * a * (1 - 2 * pair) + 0.02 * a * (1 - beat));
    if (c >= 0) lay(c, MARK.scale, side * 0.2, mul([244, 246, 244], day), mul([150, 156, 152], day), 0.9);
  }
  for (let a = 0; a <= 1; a += 0.09) {
    const c = cellAt(d.x, d.y + 0.006 - DRAGONFLY.body * a);
    if (c >= 0) put(c, MARK.scale, Math.PI / 2, a < 0.3 ? [120, 214, 232] : Math.round(a * 11) % 3 ? [30, 62, 108] : [130, 200, 236], [10, 22, 48]);
  }
}

// ---- willow: a fringe of leaves along the bank and long strands hanging from it ---------------
interface Strand { x: number; end: number; ph: number }
const REEL_STRANDS = [[0.02, 0.48], [0.058, 0.64], [0.105, 0.46], [0.164, 0.6], [0.135, 0.3], [0.2, 0.33], [0.24, 0.525], [0.29, 0.36], [0.325, 0.46], [0.37, 0.3], [0.415, 0.36], [0.47, 0.26],
  [0.785, 0.17], [0.85, 0.2], [0.9, 0.14], [0.955, 0.35], [0.985, 0.27]];
function strandsFor() {
  const out: Strand[] = REEL_STRANDS.map(([x, end], i) => ({ x, end, ph: hash2(i, 5) }));
  for (let i = Math.floor(G.col * CELL / 0.052); i * 0.052 < (G.col + G.cols) * CELL; i++) {
    const x = (i + 0.3 + 0.4 * hash2(i + 500, 3)) * 0.052;
    if ((x > -0.015 && x < 1.01) || Math.sin(x * 4.1) < -0.45) continue; // it hangs in clumps
    out.push({ x, end: 0.14 + 0.46 * hash2(i + 500, 9) ** 1.5, ph: hash2(i + 500, 5) });
  }
  return out;
}
let strands: Strand[] = [];
/** How far down the leaves on the bank reach. */
function fringe(x: number) {
  if (x < 0) return 0.075 + 0.025 * Math.cos(x * 5);
  if (x > 1) return 0.075 - 0.02 * Math.cos((x - 1) * 5);
  return 0.006 + 0.09 * (1 - smooth((x - 0.28) / 0.34)) + 0.044 * smooth((x - 0.72) / 0.2);
}
/** How gold the willow is: the sun is on the left of the reel's panel. */
const gilt = (x: number) => (x < 0 ? 0.5 + 0.2 * Math.cos(x * 3) : x > 1 ? 0.35 - 0.25 * Math.cos((x - 1) * 3) : 0.7 - 0.6 * smooth((x - 0.15) / 0.5));

/** The same as the year turns: gold all over by late autumn. */
const turned = (x: number) => { const g = gilt(x); return g + (1.15 - g) * 0.75 * autumn; };

/** Calls `each` for every cell of every strand: its stem, and leaves by turns to left and right. */
function frond(t: number, each: (col: number, row: number, mark: number, angle: number, leaf: boolean, x: number) => void) {
  for (const s of strands) {
    const rows = Math.round(s.end / CELL);
    let last = 0;
    for (let row = 0; row <= rows; row++) {
      const y = row * CELL, bend = 0.03 * y * Math.sin(TAU * (3 * t / LOOP + s.ph) - 3 * y) + 0.012 * y * Math.sin(TAU * (7 * t / LOOP + 3 * s.ph) - 9 * y);
      const col = Math.floor((s.x + bend) / CELL), way = row ? col - last : 0;
      last = col;
      each(col, row, MARK.stem, Math.PI / 2 - way * 0.6, false, s.x);
      const n = row + Math.floor(s.ph * 40), beat = n % 4, side = Math.floor(n / 4) % 2 ? 1 : -1;
      if (row < 4 || beat > 2 || hash2(Math.floor(n / 4), Math.floor(s.x * 999)) < 0.1) continue;
      if (beat < 2) each(col + side, row, MARK.leaf, Math.PI / 2 - side * 0.65, true, s.x);
      if (beat > 0) each(col + side * 2, row, MARK.leaf, Math.PI / 2 - side * 0.65, true, s.x);
    }
  }
}
function rasterWillow(t: number) {
  const green = lit([104, 172, 96], [112, 176, 82], [84, 134, 98]), dark = lit([62, 116, 76], [68, 112, 66], [50, 90, 70]);
  const sunny = mix(lit([228, 206, 88], [240, 206, 74], [172, 170, 84]), lit([232, 168, 62], [240, 164, 50], [170, 128, 72]), 0.7 * autumn), ground = lit([32, 60, 24], [44, 63, 20], [18, 46, 24]), groundD = lit([14, 48, 24], [18, 48, 17], [11, 40, 23]);
  const at = (col: number, row: number) => cellAt((col + 0.5) * CELL, (row + 0.5) * CELL);
  frond(t, (col, row, mark, angle, leaf, x) => {
    const c = at(col, row);
    if (c < 0) return;
    const g = turned(x), h = hash2(col + 2000, row);
    const tone = leaf ? mix(green, sunny, clamp(g * 1.15 - 0.35 * h, 0, 1)) : mul(mix(green, sunny, 0.3 * g), [0.85, 0.85, 0.85]);
    const o = c * 4;
    put(c, mark, angle, tone, mix([G.ground[o], G.ground[o + 1], G.ground[o + 2]], ground, leaf ? 0.6 : 0.4));
  });
  for (let i = 0; i < G.cols; i++) {
    const col = G.col + i, x = (col + 0.5) * CELL, h = hash2(col + 3000, 1);
    const sway = 0.09 * Math.sin(TAU * (3 * t / LOOP + x * 0.7)), lean = [0.38, -0.42, 0, 0.42, -0.36, 0.3][Math.floor(hash2(Math.floor((col + 4000) / 4), 8) * 6)] + sway;
    const deep = (fringe(x) + 0.022 * (h - 0.5) + 0.03 * (hash2(Math.floor((col + 5000) / 5), 6) - 0.5)) / CELL, g = turned(x);
    for (let row = Math.max(0, G.row); row < deep; row++) {
      const c = at(col, row);
      if (c < 0) continue;
      const speck = 0.5 * hash2(col + 2000, Math.floor(row / 3) + 77) + 0.5 * hash2(Math.floor((col + 2000) / 9), Math.floor(row / 5) + 31), k = hash2(col + 2000, row + 9);
      const tone = mix(mix(dark, green, clamp(g + 0.5 * k, 0, 1)), sunny, speck < g * 0.42 ? 0.45 + 0.55 * k : 0);
      put(c, lean > -0.1 && lean < 0.1 ? MARK.stem : MARK.leaf, Math.PI / 2 - lean, tone, mix(groundD, ground, clamp(g * 1.05, 0, 1)));
    }
  }
}

// ---- compositing: water, floor, koi, light, then type --------------------------------------
/** The petal and the dragonfly call once a minute, by day. */
const visits = (t: number) => Math.floor(t / LOOP) % 3 === 0 && night < 0.5;
let pointed: { x: number; y: number } | null = null;
/** Lets the `dt` seconds up to t pass: koi, food and ripples. `cursor` is where the visitor is pointing, if anywhere. */
export function advance(t: number, dt: number, cursor: { x: number; y: number } | null) {
  const moved = cursor && pointed ? Math.hypot(cursor.x - pointed.x, cursor.y - pointed.y) : 0;
  if (cursor && moved > 0.004) splash(cursor.x, cursor.y, Math.min(0.1, moved * 1.5), 1.5);
  pointed = cursor;
  const lands = t % LOOP - PETAL.land;
  if (visits(t) && lands >= 0 && lands < dt) splash(PETAL.at[0], PETAL.at[1], 0.22, 2);
  swim(dt, cursor);
  spread(dt);
}
/** The koi to be seen at a point, if one is; a lily pad or a flower hides it. */
export function koiAt(x: number, y: number): Koi | undefined {
  const c = cellAt(x, y), mark = c < 0 ? MARK.none : G.ink[c * 4 + 3] >> 4;
  return c < 0 || mark === MARK.tile || mark === MARK.vein || mark === MARK.petal ? undefined : koiUnder(x, y);
}

/** The pond at time t, in seconds, as advance() has left it. */
export function pond(t: number): Pond {
  const calling = visits(t);
  t = ((t % LOOP) + LOOP) % LOOP;
  G.shade.fill(0);
  // the hanging strands throw moving shadows down on the water, and so do the pads and the koi
  frond(t, (col, row, _mark, _angle, leaf) => { const c = cellAt((col + 0.5) * CELL + 0.045, (row + 0.5) * CELL + 0.05); if (c >= 0) G.shade[c] = leaf ? 0.45 : 0.25; });
  for (const p of shown.pads) eachPadCell(p, t, 0.016, 0.024, c => { G.shade[c] = 0.6; });
  const order = [...swimmers].sort((a, b) => b.depth - a.depth); // deepest first
  order.forEach(koiShade);
  water(t);
  order.forEach(rasterKoi);
  if (Math.max(spring, autumn) > 0) rasterDrift(t);
  if (calling) rasterPetal(t);
  rasterFood();
  rasterPads(t);
  rasterFlowers();
  if (calling) rasterDragonfly(t);
  rasterWillow(t);
  rasterFireflies(t);
  return G;
}
