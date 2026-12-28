/*
 * Rose, after the "Digital Rose" reel (instagram.com/reel/DhYO4L6InZE). The petals, stem, leaves,
 * letter layout and pose are the reel's own code; the sepals, camera, light and arrival times are
 * worked out from its frames. Everything here is a pure function of time.
 */
import type { Rose, Shape } from './roses';

export const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const rnd = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };

export const GROWN = 11.4, WITHER = 70, PERIOD = 80; // open, blown away, and the next rose
/** The wind crosses from the left: how long it takes to reach a place, and then to carry a letter out of sight. */
export const WIND = { wait: 1.5, x: 1.1, y: -0.5, chance: 1.7, fade: 4.2 };
export const KIND = { petal: 0, stem: 1, leaf: 2, sepal: 3, wing: 4, body: 5, dew: 6, dust: 7 } as const;
export type Kind = typeof KIND[keyof typeof KIND];
export interface Sheet { kind: Kind; at: number; nu: number; nv: number; k: number } // a grid of points, from point `at`

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const NS = 44, NV = 36, STEM = 90, ROUND = 13, NL = 70, NW = 25, NP = 30, NQ = 11, WU = 32, WV = 10;
const BLADES = [[-0.78, 1.3, 0.8, 0.5], [-1.1, -1.25, 0.88, 0.46], [-1.45, 0.7, 0.62, 0.62]];

export function sheetsOf(shape: Shape): Sheet[] {
  const out: Sheet[] = [];
  let at = 0;
  const add = (kind: Kind, nu: number, nv: number, k = 0) => { out.push({ kind, at, nu, nv, k }); at += nu * nv; };
  for (let i = 0; i < shape.petals; i++) add(KIND.petal, NS, NV, i / (shape.petals - 1));
  add(KIND.stem, STEM, ROUND);
  for (let i = 0; i < 3; i++) add(KIND.leaf, NL, NW, i);
  for (let i = 0; i < 5; i++) add(KIND.sepal, NP, NQ, i);
  add(KIND.wing, WU, WV, -1);
  add(KIND.wing, WU, WV, 1);
  add(KIND.body, 14, 7);
  return out;
}
export const pointsIn = (sheets: Sheet[]) => { const s = sheets[sheets.length - 1]; return s.at + s.nu * s.nv; };

/** Petals on a golden-angle spiral, from bud to bloom. */
function growPetals(out: Float32Array, sheets: Sheet[], shape: Shape, bloom: number, t: number) {
  for (let i = 0; i < shape.petals; i++) {
    const k = sheets[i].k;
    // every petal leans out from the bud, outer ones first
    const opening = smooth(0, 0.55, bloom - 0.45 * (1 - k));
    const lean = lerp(0.02, 0.98, k ** 1.5) * lerp(0.2, 1, opening) * shape.lean;
    const spread = lerp(1.75, 0.8, k ** 0.7) * shape.spread, turn = i * GOLDEN;
    const curl = lerp(0.1, 1.75, k) * opening * shape.lip, shutting = 0.62 * Math.sqrt(k) * (1 - opening), tight = lerp(15, 4.6, k ** 0.8);
    for (let a = 0; a < NS; a++) {
      const s = -1 + 2 * a / (NS - 1), azimuth = turn + s * spread, sin = Math.sin(azimuth), cos = Math.cos(azimuth);
      // walk up the petal: integrate its profile
      const step = lerp(0.98, 1.06, k) * (1 - 0.34 * Math.abs(s) ** 2.8) * shape.length / NV, flare = 0.55 + 0.75 * s * s, wave = Math.sin(5 * s + 9 * k + 0.9 * t) * k * shape.ruffle;
      let radius = 0, height = 0, o = (sheets[i].at + a * NV) * 4;
      for (let b = 0; b < NV; b++, o += 4) {
        const angle = lean + (1 - lean / 1.6) * CUP(b, tight) + LIP[b] * curl * flare - SHUT[b] * shutting;
        radius += Math.sin(angle) * step;
        height += Math.cos(angle) * step;
        const ruffle = wave * CUBE[b], r = radius * (1 + 0.07 * s) + 0.022 * ruffle + 0.2 * k * HEEL[b] * (1 - opening);
        out[o] = r * sin;
        out[o + 1] = height + 0.03 * ruffle - 0.1 * k;
        out[o + 2] = r * cos;
      }
    }
  }
}
const V = Array.from({ length: NV }, (_, b) => b / (NV - 1));
const LIP = V.map(v => smooth(0.55, 1, v)), SHUT = V.map(v => smooth(0.25, 1, v)), HEEL = V.map(v => smooth(0, 0.3, v)), CUBE = V.map(v => v ** 3);
const CUP = (b: number, tight: number) => 1.45 * Math.exp(-V[b] * tight);

/** A bent tube: lines of verse climbing towards the flower. */
function growStem(out: Float32Array, sheet: Sheet, t: number) {
  for (let a = 0; a < STEM; a++) {
    const y = lerp(-1.95, 0.03, a / (STEM - 1)), bend = 0.16 * Math.sin(1.1 * y) + 0.012 * Math.sin(0.8 * t) * y, z = 0.05 * Math.cos(1.4 * y) - 0.05;
    const radius = 0.04 + 0.055 * smooth(-0.22, 0.03, y);
    for (let b = 0; b < ROUND; b++) {
      const o = (sheet.at + a * ROUND + b) * 4, w = b / (ROUND - 1) * Math.PI * 2;
      out[o] = bend + radius * Math.sin(w);
      out[o + 1] = y;
      out[o + 2] = z - radius * Math.cos(w); // the seam is round the back
    }
  }
}
/** Serrated blades: (height, heading, length, lift) each. */
function growLeaves(out: Float32Array, sheets: Sheet[], t: number) {
  for (const sheet of sheets) {
    const [y0, heading, size, lift] = BLADES[sheet.k], sin = Math.sin(heading), cos = Math.cos(heading), root = 0.16 * Math.sin(1.1 * y0);
    for (let a = 0; a < NL; a++) {
      const u = a / (NL - 1), width = 0.27 * Math.max(0, Math.sin(Math.PI * u ** 0.75)) ** 0.85 * (1 + 0.1 * Math.abs((u * 11) % 1 - 0.5));
      const rise = lift * Math.sin(1.9 * u) - 0.62 * u ** 2.6 + 0.02 * Math.sin(1.3 * t + 4 * u);
      for (let b = 0; b < NW; b++) {
        const s = -1 + 2 * b / (NW - 1), o = (sheet.at + a * NW + b) * 4, far = u + 0.05 * Math.abs(s) * (1 - u), side = s * width;
        out[o] = size * (far * sin + side * cos) + root;
        out[o + 1] = y0 + size * (rise + 0.3 * width * Math.abs(s));
        out[o + 2] = size * (far * cos - side * sin);
      }
    }
  }
}
/** Five small green blades holding the flower: a level star under the bud, folded down under the bloom. */
function growSepals(out: Float32Array, sheets: Sheet[], bloom: number) {
  const fold = smooth(0.3, 1, bloom);
  for (const sheet of sheets) {
    const a0 = sheet.k * 2 * Math.PI / 5 + 0.3, sin = Math.sin(a0), cos = Math.cos(a0);
    let far = 0.03, up = -0.13;
    for (let a = 0; a < NP; a++) {
      const u = a / (NP - 1), tilt = lerp(-0.25 + 0.95 * u, -0.35 - 0.75 * u, fold), width = 0.135 * Math.max(0, Math.sin(Math.PI * u ** 0.62)) ** 0.8;
      far += Math.cos(tilt) * 0.46 / NP;
      up += Math.sin(tilt) * 0.46 / NP;
      for (let b = 0; b < NQ; b++) {
        const s = -1 + 2 * b / (NQ - 1), o = (sheet.at + a * NQ + b) * 4, side = s * width;
        out[o] = far * sin + side * cos;
        out[o + 1] = up + 0.25 * width * s * s;
        out[o + 2] = far * cos - side * sin;
      }
    }
  }
}

/** The whole flower at time t. */
export function pose(out: Float32Array, sheets: Sheet[], shape: Shape, t: number, grown?: number) {
  const bloom = grown ?? 0.16 + 0.84 * smooth(5.6, GROWN, t), breath = 0.012 * Math.sin(1.6 * t), sway = 0.03 * Math.sin(0.9 * t);
  const n = shape.petals;
  growPetals(out, sheets, shape, bloom + breath, t);
  growStem(out, sheets[n], t);
  growLeaves(out, sheets.slice(n + 1, n + 4), t);
  growSepals(out, sheets.slice(n + 4, n + 9), bloom);
  for (let o = 0, end = sheets[n + 9].at * 4; o < end; o += 4) out[o] += sway * smooth(-2.4, 0.6, out[o + 1]);
}

/** When a point of a sheet is reached by the growing flower, and how long its letter takes to fly there. */
export function birth(sheet: Sheet, u: number, v: number): number {
  if (sheet.kind === KIND.stem) return 1.1 * u;
  if (sheet.kind === KIND.leaf) return 1.25 + 0.16 * (2 - sheet.k) + 0.85 * u;
  if (sheet.kind === KIND.sepal) return 1.9 + 0.5 * u;
  return 1.4 + 2.1 * sheet.k ** 0.72 + 0.3 * v;
}
export const FLIGHT = [1.35, 0.5, 0.7, 0.6, 0, 0, 0, 0];

const ADVANCE = 0.66; // character width / height
const LEADING = 0.86; // row pitch / height
const interp = (x: number, xs: ArrayLike<number>, ys: (i: number) => number) => {
  let i = 0;
  while (i < xs.length - 2 && xs[i + 1] < x) i++;
  const k = (x - xs[i]) / (xs[i + 1] - xs[i] || 1);
  return lerp(ys(i), ys(i + 1), Math.min(1, Math.max(0, k)));
};
export interface Row { v: number; letters: { u: number; size: number }[] }
/** Typeset one curved sheet: rows along u, each holding as many letters as fit. */
export function layText(points: Float32Array, sheet: Sheet, size: number): Row[] {
  const { nu, nv, at } = sheet, p = (a: number, b: number, c: number) => points[(at + a * nv + b) * 4 + c];
  const gap = (a: number, b: number, a2: number, b2: number) => Math.hypot(p(a, b, 0) - p(a2, b2, 0), p(a, b, 1) - p(a2, b2, 1), p(a, b, 2) - p(a2, b2, 2));
  // arc length along v: how many rows fit on this sheet, and below each point, column by column
  const rise = [0], fit = Array.from({ length: nu }, () => [0]);
  for (let b = 0; b < nv - 1; b++) {
    let most = 0;
    for (let a = 0; a < nu; a++) { const d = gap(a, b + 1, a, b); most = Math.max(most, d); fit[a].push(fit[a][b] + d / (size * LEADING)); }
    rise.push(rise[b] + most);
  }
  const rows = Math.max(Math.floor(rise[nv - 1] / (size * LEADING)), 2), out: Row[] = [];
  let below: number[] = new Array(nu).fill(0);
  for (let row = 0; row < rows; row++) {
    const v = interp((row + 0.5) / rows * rise[nv - 1], rise, i => i), j = Math.min(Math.floor(v), nv - 2), f = v - j;
    // tight curves receive more, smaller characters
    const pack = Array.from({ length: nu }, (_, a) => {
      const c = Math.min(nu - 2, Math.max(1, a)), l = gap(c - 1, j, c, j) + 1e-6;
      return 1 + 0.35 * smooth(2, 14, Math.hypot(...[0, 1, 2].map(n => p(c - 1, j, n) - 2 * p(c, j, n) + p(c + 1, j, n))) / (l * l));
    });
    const walk = [0], line = (a: number, n: number) => lerp(p(a, j, n), p(a, j + 1, n), f);
    for (let a = 1; a < nu; a++) walk.push(walk[a - 1] + Math.hypot(...[0, 1, 2].map(n => line(a, n) - line(a - 1, n))) * (pack[a] + pack[a - 1]) / 2);
    const count = Math.floor(walk[nu - 1] / (size * ADVANCE));
    if (count < 1) continue;
    // where the sheet narrows, skip rows instead of overlapping
    const here = fit.map(r => lerp(r[j], r[j + 1], f) + 0.5), letters: Row['letters'] = [];
    for (let i = 0; i < count; i++) {
      const u = interp((i + 0.5) / count * walk[nu - 1], walk, a => a), a = Math.min(Math.floor(u), nu - 2), g = u - a;
      if (Math.floor(lerp(here[a], here[a + 1], g)) > Math.floor(lerp(below[a], below[a + 1], g))) letters.push({ u, size: size / lerp(pack[a], pack[a + 1], g) });
    }
    below = here;
    if (letters.length) out.push({ v, letters });
  }
  return out;
}

export const FLOATS = 12; // point, points per row, kind, right | u, v, size, letter | birth, chance, let go, up
export interface Letters { data: Float32Array; count: number; dust: number }
const SIZE = [0.029, 0.027, 0.041, 0.036, 0.034, 0.03];
export const DUST = 1200;

/** Every letter of a rose, bound to a place on its sheets. */
export function typeset(rose: Rose, sheets: Sheet[]): Letters {
  const points = new Float32Array(pointsIn(sheets) * 4), data: number[] = [];
  pose(points, sheets, rose.shape, 0, 1);
  butterfly(points, sheets, { x: 0, y: 0, z: 0, heading: 0, pitch: 0, open: 1.4 });
  const add = (sheet: Sheet, u: number, v: number, size: number, char: string, right: number, up: number, born: number, go: number) => {
    data.push(sheet.at, sheet.nv, sheet.kind, right, u, v, size, char.charCodeAt(0) - 32, born, rnd(data.length, 3), go, up);
  };
  sheets.forEach((sheet, n) => {
    // lines are the right way up seen from the front: petals nearer the viewer read towards the rim, those behind towards the heart
    const right = sheet.kind === KIND.petal ? (Math.cos(n * GOLDEN - 0.35) >= 0 ? 1 : -1) : sheet.kind === KIND.leaf && sheet.k === 1 ? -1 : 1;
    const up = sheet.kind === KIND.petal ? -right : right;
    const rows = layText(points, sheet, SIZE[sheet.kind]);
    if (up > 0) rows.reverse();
    let c = 0;
    for (const { v, letters } of rows) {
      if (right < 0) letters.reverse();
      for (const { u, size } of letters) {
        const char = rose.text[c++ % (rose.text.length + 1)] ?? ' ';
        if (char === ' ') continue;
        const id = data.length / FLOATS, a = u / (sheet.nu - 1), b = v / (sheet.nv - 1);
        const born = birth(sheet, a, b) + (sheet.kind === KIND.petal ? 2.3 : 0.25) * rnd(id, 1);
        // one in nine lets go some time after the flower opens, the petals' first
        add(sheet, u, v, size, char, right, up, born, sheet.kind < KIND.wing && rnd(id, 5) < 0.115 ? 10 + (WITHER - 10) * rnd(id, 6) : 1e4);
      }
    }
  });
  // dew sits on the outer petals and the leaves: a drop, and its glint
  const wet = sheets.filter(s => (s.kind === KIND.petal && s.k > 0.35) || s.kind === KIND.leaf);
  for (let i = 0; i < 95; i++) {
    const sheet = wet[Math.floor(rnd(i, 21) * wet.length)], u = (0.12 + 0.76 * rnd(i, 22)) * (sheet.nu - 1), v = (sheet.kind === KIND.petal ? 0.6 + 0.36 * rnd(i, 23) : 0.2 + 0.6 * rnd(i, 23)) * (sheet.nv - 1), size = 0.028 + 0.03 * rnd(i, 24) ** 2;
    for (const [char, scale] of [['o', 1], ['+', 2]] as const) add({ ...sheet, kind: KIND.dew }, u, v, size * scale, char, 1, 1, 12 + 6 * rnd(i, 25), char === 'o' ? 0 : 1);
  }
  const count = data.length / FLOATS;
  for (let i = 0; i < DUST; i++) data.push(0, 0, KIND.dust, 1, rnd(i, 31), rnd(i, 32), 0.03 + 0.012 * rnd(i, 33), rose.text.replaceAll(' ', '').charCodeAt(i % 60) - 32, 9 + 7 * rnd(i, 34), rnd(i, 35), rnd(i, 36), 1);
  return { data: new Float32Array(data), count, dust: DUST };
}

/** The reel's camera, worked out from where the leaves and stem fall in its frames; then it keeps slowly looking round. */
const LOOK = [[0, -0.64], [0.7, -0.6], [1.35, -0.54], [2, -0.43], [2.7, -0.27], [3.6, -0.222], [5.3, -0.215], [7, -0.216], [9, -0.275], [12, -0.335], [14.6, -0.34]];
export const FOCAL = 6, DISTANCE = 7.5;
export function camera(t: number): { yaw: number; pitch: number; look: number } {
  let i = 0;
  while (i < LOOK.length - 2 && LOOK[i + 1][0] < t) i++;
  const slope = (n: number) => (n < 1 || n > LOOK.length - 2 ? 0 : (LOOK[n + 1][1] - LOOK[n - 1][1]) / (LOOK[n + 1][0] - LOOK[n - 1][0]));
  const [t0, y0] = LOOK[i], [t1, y1] = LOOK[i + 1], h = t1 - t0, k = Math.min(1, Math.max(0, (t - t0) / h)), q = 1 - k;
  return {
    yaw: t < 14.5 ? 0.43 - 0.0585 * (14.5 - t) : 0.43 + 0.5 * Math.sin((t - 14.5) * 0.117),
    pitch: lerp(-0.08, 0.42, smooth(2.8, 11, t)),
    look: q * q * (1 + 2 * k) * y0 + k * k * (3 - 2 * k) * y1 + h * k * q * (q * slope(i) - k * slope(i + 1)),
  };
}

export interface Perch { x: number; y: number; z: number; heading: number; pitch: number; open: number /* how far the wings are spread from closed */ }
/** A mission blue: two pairs of wings and a body. */
export function butterfly(out: Float32Array, sheets: Sheet[], at: Perch) {
  const [left, right, body] = sheets.slice(-3), ch = Math.cos(at.heading), sh = Math.sin(at.heading), cp = Math.cos(at.pitch), sp = Math.sin(at.pitch);
  const put = (o: number, side: number, up: number, ahead: number) => { // ahead is the way it faces
    const f = ahead * cp - up * sp, y = ahead * sp + up * cp;
    out[o] = at.x + side * ch + f * sh;
    out[o + 1] = at.y + y;
    out[o + 2] = at.z - side * sh + f * ch;
  };
  for (const sheet of [left, right]) {
    for (let a = 0; a < WU; a++) {
      const w = lerp(1.25, -1.3, a / (WU - 1)), fore = Math.max(0, Math.cos((w - 0.62) * 1.25)) ** 0.7, hind = 0.82 * Math.max(0, Math.cos((w + 0.72) * 1.45)) ** 0.7, reach = 0.27 * Math.max(fore, hind, 0.3);
      for (let b = 0; b < WV; b++) {
        const r = reach * (0.06 + 0.94 * b / (WV - 1)), flat = r * Math.cos(w), lift = at.open - (w < -0.1 ? 0.12 : 0);
        put((sheet.at + a * WV + b) * 4, sheet.k * flat * Math.sin(lift), 0.02 + flat * Math.cos(lift), r * Math.sin(w));
      }
    }
  }
  for (let a = 0; a < 14; a++) {
    const l = a / 13, girth = 0.013 * Math.sin(Math.PI * (0.12 + 0.8 * l)) + 0.005;
    for (let b = 0; b < 7; b++) put((body.at + a * 7 + b) * 4, girth * Math.sin(b / 6 * 2 * Math.PI), 0.02 + girth * Math.cos(b / 6 * 2 * Math.PI), lerp(-0.12, 0.1, l));
  }
}
export const VISIT = { comes: 24, lands: 30, leaves: 52, gone: 57 };
/** Where the butterfly is: it flutters in from the side, settles on a petal, and is off well before the wind comes. */
export function perch(points: Float32Array, sheets: Sheet[], shape: Shape, t: number): Perch | undefined {
  if (t < VISIT.comes || t > VISIT.gone) return undefined;
  // on the rim of a petal towards the front, clear of its neighbours
  let best = 0, score = -9;
  for (let i = Math.floor(shape.petals * 0.45); i < shape.petals * 0.75; i++) { const q = Math.cos(i * GOLDEN); if (q > score) { score = q; best = i; } }
  const o = (sheets[best].at + (NS / 2 | 0) * NV + 33) * 4, x = points[o], y = points[o + 1] + 0.035, z = points[o + 2];
  const away = t < VISIT.lands ? 1 - smooth(VISIT.comes, VISIT.lands, t) : smooth(VISIT.leaves, VISIT.gone, t), out = t < VISIT.lands ? 1 : -1;
  const flap = 0.85 + 0.7 * Math.sin(t * 27), rest = 0.14 + 1.1 * (0.5 - 0.5 * Math.cos((t - VISIT.lands) * 1.55)) ** 1.6, flying = smooth(0, 0.06, away);
  return {
    x: x + out * 3.4 * away ** 1.2 + 0.22 * Math.sin(t * 2.3) * flying,
    y: y + 1.5 * away ** 0.8 * (1 - 0.45 * away) + 0.12 * Math.sin(t * 5.1) * flying,
    z: z + 0.7 * Math.sin(Math.PI * away) + 0.1 * Math.cos(t * 3.1) * flying,
    heading: lerp(-1.15, -out * 1.35, flying) + 0.35 * Math.sin(t * 1.9) * flying, pitch: lerp(-0.12, 0.25, flying),
    open: lerp(rest, flap, flying),
  };
}
