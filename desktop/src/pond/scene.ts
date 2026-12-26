/*
 * ASCII Koi Pond, rebuilt from the living-pond.js on screen in @lucentride.studio's reel
 * (instagram.com/reels/DgsCZU3tN1j). The editor shows about 80 of its 1,100 lines, cut at the right
 * edge. Ported as written: WAVES, koi A's path, the cues, the flowers' projection (plot) and the
 * order things are laid down in composite. Koi B and C, the pads, willow, flowers, light and colours
 * are measured from the frames. Everything turns a whole number of times in LOOP seconds, so the end
 * runs straight into the start.
 */
import { hash, rng, smooth } from '../jellyfish/scene';

export const COLS = 108; // the reel's 720 x 933 art panel in square cells
export const ROWS = 140;
export const LOOP = 20;
const CELL = 1 / COLS; // the pond is measured in panel widths: x 0-1, y 0-1.296 down

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hash2 = (a: number, b: number) => hash(a, b) / 4294967296;
type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const mul = (a: RGB, b: RGB): RGB => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

/** The marks a cell can hold; the shader in pond.ts knows their shapes by these numbers. */
export const MARK = { none: 0, dash: 1, dot: 2, speck: 3, scale: 4, leaf: 5, tile: 6, stem: 7, glint: 8, petal: 9, vein: 10 } as const;

// the reel cuts to its music: a bar is 2.638 s
const CUE = { pass: 6.88, petal: 9.51, peak: 11.5, evening: 12.16, open: 14.79, dawn: 17.4 };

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

// ---- the day: teal morning, gold from 4 s, a rose dusk at 14 s, blue night, and home again --
let gold = 0, night = 0, rose = 0;
function setLight(t: number) {
  gold = smooth((t - 2.8) / 2.6) * (1 - smooth((t - 12.9) / 2));
  night = smooth((t - 13) / 2.4) * (1 - smooth((t - 17.5) / 2.3));
  rose = Math.exp(-(((t - 14.2) / 0.9) ** 2));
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
let slopes = new Float64Array(0); // slope x, slope y and height at every other column of one row

function water(t: number) {
  const { cols, rows } = G;
  // the waves are smooth from cell to cell: work them out at even columns and blend for the odd ones
  const first = Math.floor(G.col / 2), halves = Math.floor((G.col + cols) / 2) - first + 1;
  if (acrossS.length !== halves * NW || laidAt !== first) {
    laidAt = first;
    acrossS = new Float64Array(halves * NW);
    acrossC = new Float64Array(halves * NW);
    slopes = new Float64Array(halves * 3);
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
  const spark = lit([255, 246, 238], [255, 244, 214], [214, 236, 255]);
  for (let j = 0, c = 0; j < rows; j++) {
    const y = (G.row + j + 0.5) * CELL;
    for (let k = 0; k < NW; k++) {
      const b = WAVES[k].ky * y - WAVES[k].w * t + WAVES[k].ph;
      downS[k] = Math.sin(b);
      downC[k] = Math.cos(b);
    }
    for (let i = 0, o = 0; i < halves; i++) {
      let gx = 0, gy = 0, e = 0;
      for (let k = 0; k < NW; k++, o++) {
        const cos = acrossC[o] * downC[k] - acrossS[o] * downS[k];
        gx += KX[k] * cos;
        gy += KY[k] * cos;
        e += KE[k] * (acrossS[o] * downC[k] + acrossC[o] * downS[k]);
      }
      slopes[i * 3] = gx;
      slopes[i * 3 + 1] = gy;
      slopes[i * 3 + 2] = e;
    }
    for (let i = 0; i < cols; i++, c++) {
      const at = (G.col + i) / 2 - first, o = Math.floor(at) * 3, n = at % 1 ? o + 3 : o;
      const gx = (slopes[o] + slopes[n]) / 2, gy = (slopes[o + 1] + slopes[n + 1]) / 2, e = (slopes[o + 2] + slopes[n + 2]) / 2;
      // crests gather the light: a dappled pool in the sun, soft drifting patches in the deep
      const sun = G.sun[c], lee = 1 - G.shade[c], fine = gx * 1.3 - gy;
      const E = smooth((e * (1.6 - 0.75 * sun) - 0.24 + 1.32 * sun + 0.45 * sun * fine) / 1.6) * (0.5 + 0.5 * sun) * lee;
      const near = Math.sqrt(sun) * smooth((E - 0.3) / 0.62), k1 = smooth(E * 1.35);
      // away from the pool, slopes that face the low sun pick up its colour
      const amber = smooth((gx * 3 - gy - 0.72) / 0.7) * (1 - smooth(sun * 1.8)) * (1 - 0.6 * k1) * Math.max(gold, rose);
      const base = 0.88 + 0.18 * G.floor[c], dim = (0.5 + 0.5 * lee) * (0.8 + 0.2 * smooth(sun * 2 + 0.6 * k1)) * (1 + 0.3 * sun * fine), haze = 0.6 * sun;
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
    }
  }
}

// ---- koi -----------------------------------------------------------------------------------
// each koi follows a hand drawn closed path: [t, x, y, depth]. the head leads, the spine follows the
// path by arc length, and a travelling wave grows stronger toward the tail. A rises out of the deep,
// finds the sun at 4.2s and passes over B, who swims lower, at 6.88s. then they drift apart and come
// home by 20s.
type Coat = 'kohaku' | 'yamabuki' | 'platinum';
const KOI: { coat: Coat; len: number; wid: number; beat: number; keys: number[][] }[] = [
  { coat: 'kohaku', len: 0.31, wid: 0.1, beat: 15,
    keys: [[0, 0.4, 1.02, 0.42], [1.6, 0.34, 0.9, 0.36], [3.0, 0.29, 0.66, 0.26], [4.2, 0.293, 0.505, 0.18],
      [5.4, 0.35, 0.44, 0.18], [6.2, 0.41, 0.415, 0.17], [7.2, 0.52, 0.405, 0.17],
      [8.6, 0.655, 0.48, 0.18], [9.4, 0.7, 0.4, 0.18], [10.2, 0.655, 0.335, 0.16],
      [CUE.peak, 0.45, 0.47, 0.14], [12.6, 0.37, 0.66, 0.2], [14.2, 0.44, 0.9, 0.32],
      [16.4, 0.55, 1.1, 0.42], [17.8, 0.5, 1.13, 0.44], [19, 0.445, 1.09, 0.43]] },
  { coat: 'yamabuki', len: 0.28, wid: 0.092, beat: 14,
    keys: [[0, 1.06, 0.66, 0.3], [2.0, 0.93, 0.6, 0.31], [3.6, 0.8, 0.545, 0.33], [5, 0.665, 0.475, 0.35],
      [6.1, 0.54, 0.445, 0.36], [CUE.pass, 0.465, 0.44, 0.36], [8, 0.385, 0.41, 0.28], [9, 0.3, 0.338, 0.2],
      [10, 0.215, 0.24, 0.17], [11, 0.225, 0.17, 0.17], [12, 0.37, 0.15, 0.18], [13, 0.5, 0.137, 0.2],
      [14, 0.6, 0.175, 0.24], [15, 0.735, 0.235, 0.28], [16, 0.86, 0.34, 0.3], [17, 0.95, 0.43, 0.3], [18.4, 1.02, 0.53, 0.3]] },
  { coat: 'platinum', len: 0.17, wid: 0.044, beat: 18,
    keys: [[0, 0.73, 0.88, 0.5], [1, 0.685, 0.87, 0.5], [2, 0.63, 0.89, 0.5], [3, 0.583, 0.912, 0.5], [4, 0.55, 0.937, 0.5],
      [5, 0.515, 0.966, 0.5], [6, 0.506, 0.995, 0.5], [7, 0.517, 1.04, 0.5], [8, 0.552, 1.087, 0.5], [9, 0.585, 1.12, 0.5],
      [10, 0.614, 1.145, 0.5], [11, 0.656, 1.14, 0.5], [12, 0.705, 1.12, 0.5], [13, 0.768, 1.087, 0.5], [14, 0.81, 1.06, 0.5],
      [15, 0.842, 1.033, 0.5], [16, 0.853, 1.004, 0.5], [17, 0.828, 0.962, 0.5], [18, 0.8, 0.927, 0.5], [19, 0.763, 0.898, 0.5]] },
];
const STEPS = 800; // points on each closed path
/** Each path as evenly timed points, with the distance swum so far. */
const PATHS = KOI.map(({ keys }) => {
  const n = keys.length, at = (i: number) => { const k = keys[((i % n) + n) % n]; return [k[0] + Math.floor(i / n) * LOOP, k[1], k[2], k[3]]; };
  const pts: number[][] = [];
  let i = 0, s = 0;
  for (let m = 0; m <= STEPS; m++) {
    const t = m * LOOP / STEPS;
    while (at(i + 1)[0] <= t) i++;
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), h = c[0] - b[0], u = (t - b[0]) / h;
    const p = [1, 2, 3].map(j => {
      const mb = (c[j] - a[j]) / (c[0] - a[0]) * h, mc = (d[j] - b[j]) / (d[0] - b[0]) * h;
      return b[j] * (2 * u ** 3 - 3 * u * u + 1) + mb * (u ** 3 - 2 * u * u + u) + c[j] * (3 * u * u - 2 * u ** 3) + mc * (u ** 3 - u * u);
    });
    if (m) s += Math.hypot(p[0] - pts[m - 1][0], p[1] - pts[m - 1][1]);
    pts.push([...p, s]);
  }
  return pts;
});

/** Where a koi's nose is at time t: x, y, depth. */
export function nose(koi: number, t: number) {
  const f = (t % LOOP) / LOOP * STEPS, i = Math.floor(f), a = PATHS[koi][i], b = PATHS[koi][i + 1];
  return [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * (f - i));
}

const NS = 64; // points down a spine
/** The koi posed last, nose to tail: x, y and the unit tangent. */
export const spine = Array.from({ length: NS + 1 }, () => [0, 0, 0, 0]);
export function pose(k: number, t: number) {
  const { len, beat } = KOI[k], path = PATHS[k], total = path[STEPS][3];
  const f = (t % LOOP) / LOOP * STEPS, i0 = Math.floor(f);
  const s0 = path[i0][3] + (path[i0 + 1][3] - path[i0][3]) * (f - i0);
  let i = i0, lap = 0;
  for (let m = 0; m <= NS; m++) {
    const s = s0 - len * m / NS; // back along the way it came, into the end of the last loop if need be
    while (path[i][3] - lap > s) if (--i < 0) { i = STEPS - 1; lap = total; }
    const a = path[i], b = path[i + 1], u = (s + lap - a[3]) / (b[3] - a[3] || 1);
    spine[m][0] = a[0] + (b[0] - a[0]) * u;
    spine[m][1] = a[1] + (b[1] - a[1]) * u;
  }
  const tangent = () => {
    for (let m = 0; m <= NS; m++) {
      const a = spine[Math.max(0, m - 2)], b = spine[Math.min(NS, m + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      spine[m][2] = (b[0] - a[0]) / l;
      spine[m][3] = (b[1] - a[1]) / l;
    }
  };
  tangent();
  for (let m = 0; m <= NS; m++) {
    const s = m / NS, sway = 0.065 * len * (0.12 + s ** 1.7) * Math.sin(TAU * (beat * t / LOOP - 0.9 * s));
    const p = spine[m];
    p[0] -= p[3] * sway;
    p[1] += p[2] * sway;
  }
  tangent();
}

const girth = (s: number) => 0.86 * (s < 0.28 ? (1 - (1 - s / 0.28) ** 2) ** 0.55 : 1 - 0.84 * ((s - 0.28) / 0.72) ** 1.05);
const RED = [[0.2, -0.85, 0.17, 0.5], [0.27, 0.5, 0.22, 0.62], [0.56, 0.15, 0.14, 1.1], [0.8, -0.4, 0.08, 0.9]]; // a kohaku's patches: s, q, size
function coatOf(coat: Coat, s: number, q: number): RGB {
  if (coat === 'platinum') return mix([196, 204, 198], [150, 158, 154], smooth((s - 0.2) / 0.8));
  if (coat === 'yamabuki') return mix([255, 226, 104], [250, 158, 48], smooth((Math.abs(q + 0.25) - 0.15) / 0.7));
  for (const [ps, pq, ds, dq] of RED) if (((s - ps) / ds) ** 2 + ((q - pq) / dq) ** 2 < 1) return [240, 98, 50];
  return s < 0.9 ? [242, 226, 206] : [205, 190, 175];
}

/** Calls `each` for every cell of the koi posed in `spine`, fins first. fin: 1 on tail and side fins. */
function skin(k: number, t: number, each: (x: number, y: number, s: number, q: number, angle: number, fin: number, side: number) => void) {
  const { len, wid, beat } = KOI[k];
  const fan = (ox: number, oy: number, dir: number, spread: number, reach: number, fork: number) => {
    for (let a = -1; a <= 1; a += 0.1) for (let r = 0; r <= 1; r += 0.09) {
      const th = dir + a * spread, l = r * reach * (1 - fork + fork * Math.abs(a));
      each(ox + Math.cos(th) * l, oy + Math.sin(th) * l, 1, a, th, 1, 0);
    }
  };
  const shoulder = spine[Math.round(NS * 0.27)], w0 = wid / 2 * 0.8, flap = 0.25 * Math.sin(TAU * beat * t / LOOP);
  for (const side of [-1, 1]) fan(shoulder[0] - shoulder[3] * w0 * side, shoulder[1] + shoulder[2] * w0 * side, Math.atan2(shoulder[3], shoulder[2]) + side * (0.7 + flap * side), 0.36, len * 0.15, 0);
  const end = spine[NS];
  fan(end[0] - end[2] * 0.01, end[1] - end[3] * 0.01, Math.atan2(end[3], end[2]), 0.6, len * 0.33, 0.4);
  for (let m = 0; m <= NS; m++) {
    const s = m / NS, [x, y, tx, ty] = spine[m], w = wid / 2 * girth(s), n = Math.ceil(w / CELL * 1.6);
    for (let i = -n; i <= n; i++) {
      const q = i / n;
      each(x - ty * w * q, y + tx * w * q, s, q, Math.atan2(ty, tx), 0, (ty * 0.55 - tx * 0.7) * q);
    }
  }
}

/** A koi's shadow on the water below it, further off the shallower it swims. */
function koiShade(k: number, t: number) {
  const d = nose(k, t)[2], off = 0.02 + 0.05 * (0.5 - d);
  pose(k, t);
  skin(k, t, (x, y, _s, _q, _a, fin) => {
    const c = cellAt(x + off, y + off * 1.3);
    if (c >= 0) G.shade[c] = Math.max(G.shade[c], fin ? 0.2 : 0.5);
  });
}
function rasterKoi(k: number, t: number) {
  const { coat } = KOI[k], d = nose(k, t)[2], haze = clamp(1.15 * d - 0.14, 0.02, 0.5);
  const sea = lit([40, 110, 108], [62, 98, 74], [44, 88, 112]);
  const sunny = lit([1, 1, 1], [1.08, 1, 0.84], [0.8, 0.82, 0.95]), shine = lit([255, 240, 226], [255, 232, 150], [206, 206, 224]);
  pose(k, t);
  skin(k, t, (x, y, s, q, angle, fin, side) => {
    const c = cellAt(x, y);
    if (c < 0) return;
    if (fin) {
      const col = mix(mul(coat === 'yamabuki' ? [226, 178, 110] : [208, 200, 188], sunny), sea, haze + 0.15);
      lay(c, MARK.leaf, angle, col, mul(col, [0.4, 0.4, 0.4]), 0.45);
      return;
    }
    const l = clamp(0.86 + 0.42 * side - 0.3 * q ** 4, 0.35, 1.2) * (hash2(Math.round(s * 40), Math.round(q * 9) + k) * 0.16 + 0.9);
    // the lit flank turns pale, and gold in the afternoon
    const sheen = smooth((side + 0.1) / 0.8) * (1 - d) * (0.45 + 0.4 * gold);
    const col = mix(mix(mul(mul(coatOf(coat, s, q), sunny), [l, l, l]), shine, sheen), sea, haze);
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
interface Flower { x: number; y: number; size: number; open: (t: number) => number }
const FLOWERS: Flower[] = [
  { x: 0.858, y: 0.226, size: 0.1, open: () => 1 },
  // the middle one opens through the afternoon and shuts again before dawn
  { x: 0.64, y: 0.405, size: 0.1, open: t => 0.1 + 0.9 * smooth((t - 6.6) / 6.2) * (1 - smooth((t - 16) / 2.8)) },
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
    if (h < 0.13) flowers.push({ x: x - r * 0.5, y: y - r * 0.6, size: 0.07, open: () => (h < 0.08 ? 1 : 0.2) });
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
    const off = Math.atan2(Math.sin(Math.atan2(v, u) - p.notch), Math.cos(Math.atan2(v, u) - p.notch));
    if (d > 0.18 && Math.abs(off) < 0.2) continue; // the slit every lily pad has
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
function rasterFlowers(t: number) {
  G.fz.fill(-9);
  const day = lit([1, 1, 1], [1.04, 0.98, 0.9], [0.78, 0.76, 0.86]);
  shown.flowers.forEach((f, fi) => {
    const open = f.open(t), size = f.size * (0.62 + 0.38 * open);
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
// 9.51s, then rides the current toward the pads and slides under them before the loop comes round --
const PETAL = { flower: 0, loose: 7.9, land: CUE.petal, at: [0.583, 0.288], rest: [0.7, 0.445] };
function rasterPetal(t: number) {
  if (t < PETAL.loose) return;
  const f = FLOWERS[PETAL.flower], from = [f.x - f.size * 0.55, f.y + f.size * 0.35];
  const fall = clamp((t - PETAL.loose) / (PETAL.land - PETAL.loose), 0, 1), drift = smooth((t - PETAL.land) / (LOOP - PETAL.land - 0.3));
  const x = from[0] + (PETAL.at[0] - from[0]) * fall + (PETAL.rest[0] - PETAL.at[0]) * drift + 0.012 * Math.sin(fall * 9) * (1 - fall);
  const y = from[1] + (PETAL.at[1] - from[1]) * fall - 0.02 * Math.sin(Math.PI * fall) + (PETAL.rest[1] - PETAL.at[1]) * drift;
  const turn = 0.2 + 1.7 * fall - 1.5 * drift;
  const col = lit([244, 178, 190], [250, 190, 192], [186, 150, 182]);
  for (let a = -1; a <= 1; a += 0.12) for (let q = -1; q <= 1; q += 0.4) {
    const u = a * 0.028, v = q * 0.011 * Math.sqrt(1 - a * a);
    const c = cellAt(x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn));
    if (c >= 0) put(c, MARK.scale, turn, mul(col, q < 0 ? [1, 1, 1] : [0.84, 0.8, 0.82]), mul(col, [0.5, 0.36, 0.42]));
  }
}

// ---- the dragonfly ---------------------------------------------------------------------------
// a small blue dragonfly drifts in from the top right at 10.3s in the gold light during the peak, and
// settles on a petal of the lotus on the bar at 12.16s. it rests through dusk, adjusts its wings
// twice, and is away on the bar at 17.40s as daylight comes back.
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
  const sunny = lit([228, 206, 88], [240, 206, 74], [172, 170, 84]), ground = lit([32, 60, 24], [44, 63, 20], [18, 46, 24]), groundD = lit([14, 48, 24], [18, 48, 17], [11, 40, 23]);
  const at = (col: number, row: number) => cellAt((col + 0.5) * CELL, (row + 0.5) * CELL);
  frond(t, (col, row, mark, angle, leaf, x) => {
    const c = at(col, row);
    if (c < 0) return;
    const g = gilt(x), h = hash2(col + 2000, row);
    const tone = leaf ? mix(green, sunny, clamp(g * 1.15 - 0.35 * h, 0, 1)) : mul(mix(green, sunny, 0.3 * g), [0.85, 0.85, 0.85]);
    const o = c * 4;
    put(c, mark, angle, tone, mix([G.ground[o], G.ground[o + 1], G.ground[o + 2]], ground, leaf ? 0.6 : 0.4));
  });
  for (let i = 0; i < G.cols; i++) {
    const col = G.col + i, x = (col + 0.5) * CELL, h = hash2(col + 3000, 1);
    const sway = 0.09 * Math.sin(TAU * (3 * t / LOOP + x * 0.7)), lean = [0.38, -0.42, 0, 0.42, -0.36, 0.3][Math.floor(hash2(Math.floor((col + 4000) / 4), 8) * 6)] + sway;
    const deep = (fringe(x) + 0.022 * (h - 0.5) + 0.03 * (hash2(Math.floor((col + 5000) / 5), 6) - 0.5)) / CELL, g = gilt(x);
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
let laidOut: Uint8ClampedArray | null = null;
function composite(t: number): Pond {
  if (laidOut !== G.ink) { laidOut = G.ink; shown = garden(); strands = strandsFor(); }
  setLight(t);
  G.shade.fill(0);
  // the hanging strands throw moving shadows down on the water, and so do the pads and the koi
  frond(t, (col, row, _mark, _angle, leaf) => { const c = cellAt((col + 0.5) * CELL + 0.045, (row + 0.5) * CELL + 0.05); if (c >= 0) G.shade[c] = leaf ? 0.45 : 0.25; });
  for (const p of shown.pads) eachPadCell(p, t, 0.016, 0.024, c => { G.shade[c] = 0.6; });
  const order = KOI.map((_, k) => k).sort((a, b) => nose(b, t)[2] - nose(a, t)[2]); // deepest first
  for (const k of order) koiShade(k, t);
  water(t);
  for (const k of order) rasterKoi(k, t);
  rasterPetal(t);
  rasterPads(t);
  rasterFlowers(t);
  rasterDragonfly(t);
  rasterWillow(t);
  return G;
}

/** The pond at time t, in seconds; it comes round again every LOOP. */
export const pond = (t: number): Pond => composite(((t % LOOP) + LOOP) % LOOP);
