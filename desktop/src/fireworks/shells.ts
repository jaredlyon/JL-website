/*
 * The fireworks. Every spark is a pure function of its shell's age, so the show can be drawn at any
 * moment without having played what came before.
 */
import { hash, smooth } from '../jellyfish/scene';
import { clamp, FLOATS, KIND, mix, put, type RGB, type Sheet } from './marks';
import { deck, ISLE, SHORE } from './skyline';

const rnd = (a: number, b: number) => hash(a, b) / 4294967296;
const TAU = Math.PI * 2;
export const HUE = {
  white: [1, 0.96, 0.86], gold: [1, 0.74, 0.32], amber: [1, 0.55, 0.16], red: [1, 0.27, 0.24], orange: [1, 0.48, 0.16], pink: [1, 0.44, 0.68], magenta: [1, 0.36, 0.92],
  violet: [0.72, 0.48, 1], blue: [0.38, 0.6, 1], teal: [0.2, 0.9, 0.85], green: [0.3, 1, 0.45], lime: [0.75, 1, 0.3],
} satisfies Record<string, RGB>;
type Hue = keyof typeof HUE;
const EMBER: RGB = [0.62, 0.24, 0.08], BROWN: RGB = [0.5, 0.33, 0.13], FILL: RGB = [0.92, 0.6, 0.24];

export type Kind = 'opening' | 'peony' | 'willow' | 'palm' | 'ring' | 'saturn' | 'crossette' | 'crackle' | 'waterfall' | 'comets' | 'mine';
/** `at` is when it breaks; u runs from -1 to 1 across the show, y is the height it breaks at, r how far it reaches. */
export interface Shell { at: number; kind: Kind; u: number; y: number; r: number; hue: Hue; tip?: Hue; seed: number }
const RISE = 1.5; // seconds in the air before a shell breaks
const LIFE: Record<Kind, number> = { opening: 14.5, peony: 2.4, willow: 7, palm: 3.4, ring: 2.3, saturn: 2.6, crossette: 2.7, crackle: 3.6, waterfall: 15, comets: 2.3, mine: 1.7 };
const GROUND = new Set<Kind>(['waterfall', 'comets', 'mine']); // these start from the water or the bridge

// ---- the program: the reel's own shell, then four acts and a finale -----------------------------
export const SHOW = 90;
const s = (at: number, kind: Kind, u: number, y: number, r: number, hue: Hue, tip?: Hue): Omit<Shell, 'seed'> => ({ at, kind, u, y, r, hue, tip });
export const PROGRAM: Shell[] = [
  s(3.5, 'opening', 0, 255, 203, 'white'),
  // peonies and rings, one or two at a time
  s(19.4, 'peony', -0.35, 300, 118, 'red'), s(21.4, 'peony', 0.4, 270, 128, 'blue', 'white'), s(23.4, 'ring', 0, 330, 112, 'teal'), s(25.2, 'peony', -0.5, 250, 122, 'green', 'gold'),
  s(26.4, 'ring', 0.45, 310, 104, 'pink'), s(28.2, 'peony', 0.05, 235, 142, 'violet', 'pink'), s(30, 'ring', -0.45, 330, 100, 'gold'), s(30.4, 'ring', 0.5, 250, 100, 'lime'), s(32.4, 'peony', 0.15, 290, 136, 'orange', 'white'), s(34, 'peony', -0.4, 260, 118, 'magenta', 'blue'),
  // palms and crossettes, with comets fanning up from the barges
  s(36, 'comets', -0.5, 0, 210, 'gold'), s(36.35, 'comets', 0, 0, 230, 'white'), s(36.7, 'comets', 0.5, 0, 210, 'gold'), s(38.2, 'palm', 0, 290, 152, 'gold', 'green'), s(40.4, 'crossette', -0.45, 280, 116, 'red'), s(41.2, 'crossette', 0.45, 300, 116, 'teal'),
  s(43.2, 'palm', -0.4, 260, 146, 'gold', 'red'), s(44.2, 'comets', 0.45, 0, 220, 'teal'), s(44.6, 'comets', -0.05, 0, 240, 'pink'), s(45.8, 'palm', 0.45, 280, 148, 'white', 'violet'), s(47.6, 'crossette', 0, 250, 132, 'gold'), s(49, 'mine', -0.5, 0, 190, 'violet'), s(49.3, 'mine', 0, 0, 210, 'orange'), s(49.6, 'mine', 0.5, 0, 190, 'violet'), s(50.6, 'palm', 0.05, 270, 158, 'amber', 'gold'),
  // crackle and saturns, three or four at a time
  s(52.6, 'saturn', -0.4, 270, 112, 'blue', 'gold'), s(53.4, 'crackle', 0.4, 290, 122, 'gold'), s(54.6, 'peony', 0, 230, 128, 'red', 'white'), s(55.8, 'crackle', -0.45, 320, 118, 'white'), s(56.8, 'saturn', 0.45, 250, 116, 'violet', 'teal'), s(57.8, 'crackle', 0, 300, 138, 'gold'), s(59, 'ring', -0.5, 240, 106, 'pink'),
  s(59.6, 'saturn', 0.1, 260, 120, 'orange', 'blue'), s(60.6, 'crackle', 0.5, 310, 120, 'teal'), s(61.4, 'peony', -0.4, 260, 128, 'lime', 'green'), s(62.4, 'crackle', 0.05, 240, 142, 'white'), s(63.4, 'saturn', -0.1, 320, 114, 'magenta', 'gold'),
  // the finale: the bridge pours, a barrage of ten at a time, then willows that hang over the city
  s(65.5, 'waterfall', 0, 0, 0, 'white'), s(66.4, 'mine', -0.55, 0, 210, 'gold'), s(66.7, 'mine', 0.55, 0, 210, 'gold'),
  s(67.4, 'peony', -0.5, 270, 118, 'red'), s(67.8, 'peony', 0.45, 250, 122, 'blue', 'white'), s(68.2, 'crackle', 0, 310, 128, 'gold'), s(68.6, 'ring', -0.2, 230, 112, 'teal'), s(69, 'crossette', 0.55, 320, 104, 'pink'), s(69.3, 'peony', -0.6, 330, 108, 'green'), s(69.7, 'saturn', 0.2, 220, 112, 'violet', 'gold'),
  s(70.1, 'comets', -0.3, 0, 250, 'white'), s(70.2, 'comets', 0.3, 0, 250, 'white'), s(70.6, 'peony', 0, 280, 138, 'orange', 'red'), s(71, 'crackle', -0.5, 240, 124, 'white'), s(71.3, 'palm', 0.5, 270, 132, 'gold', 'red'), s(71.7, 'peony', -0.15, 340, 112, 'magenta'), s(72.1, 'peony', 0.35, 210, 128, 'teal', 'white'), s(72.5, 'crackle', 0.1, 250, 138, 'gold'),
  s(70.9, 'ring', 0.6, 250, 104, 'lime'), s(71.5, 'mine', -0.6, 0, 220, 'teal'), s(71.9, 'mine', 0.6, 0, 220, 'teal'), s(72.3, 'saturn', -0.3, 270, 112, 'pink', 'lime'), s(72.7, 'crossette', 0.2, 330, 108, 'gold'), s(73, 'peony', 0.6, 300, 112, 'green', 'lime'), s(73.4, 'comets', 0, 0, 260, 'gold'), s(73.8, 'ring', 0.25, 270, 116, 'white'),
  s(72.9, 'mine', 0, 0, 240, 'red'), s(73.2, 'peony', -0.45, 230, 138, 'blue', 'violet'), s(73.6, 'crackle', 0.5, 320, 118, 'white'), s(74, 'peony', 0, 220, 158, 'red', 'gold'),
  s(75.4, 'willow', -0.46, 190, 150, 'gold'), s(76, 'willow', 0.46, 182, 150, 'gold'), s(77, 'willow', 0, 178, 172, 'gold'),
].map((shell, seed) => ({ ...shell, seed: seed + 1 }));

/** Where the show stands on a stage from x0 to x1: how far it spreads, and whether there is room to fire everything twice. */
export function layout(x0: number, x1: number) {
  const half = (x1 - x0) / 2;
  return { spread: clamp(half * 0.82, 250, 640), echo: half > 800 ? (390 + half) / 2 : 0 };
}

// ---- sparks -------------------------------------------------------------------------------------
/** One star with drag k and gravity g, `age` seconds after it was let go at (x, y), and the trail it has left over the last `tail` seconds. */
function streak(on: Sheet, x: number, y: number, vx: number, vy: number, k: number, g: number, age: number, tail: number, n: number, head: number, size: number, c: RGB, old: RGB, a: number, born = 0) {
  for (let j = 0; j <= n; j++) {
    const at = age - tail * j / Math.max(1, n);
    if (at < born) break;
    const e = Math.exp(-k * at), d = (1 - e) / k, fade = 1 - j / (n + 1);
    const px = x + vx * d, py = y + vy * d + g * (at - d) / k;
    if (py > SHORE) continue; // it goes out in the water
    if (!j) put(on, px, py, head, size, 0, c, a);
    else put(on, px, py, j > n * 0.6 && j % 2 ? KIND.dot : KIND.bar, j > n * 0.6 && j % 2 ? 1.9 : 5, Math.atan2(vy * e + g * d, vx * e), mix(old, c, fade), a * 0.75 * fade ** 1.2);
  }
}
/** The i-th of n directions spread evenly over a ball. */
function way(i: number, n: number, seed: number): [number, number, number] {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), phi = i * 2.399963 + seed, pace = 0.94 + 0.12 * rnd(seed * 97 + i, 5);
  return [r * Math.cos(phi) * pace, r * Math.sin(phi) * pace, z];
}
/** The light of the break itself. */
function flash(on: Sheet, x: number, y: number, age: number, size: number, c: RGB) {
  const a = 1 - age / 0.3;
  if (a <= 0) return;
  for (let k = 0; k < 8; k++) {
    const th = k * TAU / 8, long = size * (k % 2 ? 0.5 : 1);
    for (let r = 5; r < long; r += 5.5) put(on, x + r * Math.cos(th), y + r * Math.sin(th), KIND.bar, 4.8, th, c, a * (1 - r / long) + 0.1 * a);
  }
  put(on, x, y, KIND.star, 12, 0, c, a);
}
const twinkle = (seed: number, t: number) => 0.55 + 0.45 * Math.sin(seed * 12.9 + t * (17 + seed % 7));
const heads = [KIND.star, KIND.star, KIND.plus, KIND.cross];

/** Up it goes, with sky.fuse()'s "|!:.+'" trailing after it. */
function climb(on: Sheet, x: number, y: number, k: number, seed: number, long: number, bright: number) {
  const at = (q: number) => 1 - (1 - q) ** 2.1, x0 = x + 14 * (rnd(seed, 3) - 0.5);
  for (let j = 0; j < 11; j++) {
    const q = k - j * long;
    if (q < 0) break;
    const px = x0 + (x - x0) * q + (j > 2 ? 2.4 * (rnd(seed + j, Math.floor(k * 60)) - 0.5) : 0), py = SHORE + (y - SHORE) * at(q);
    put(on, px, py, [KIND.bar, KIND.bar, KIND.dot, KIND.dot, KIND.plus, KIND.dot][j % 6], j % 6 < 2 ? 6 : j % 6 === 4 ? 4 : 2, Math.PI / 2, mix(HUE.white, HUE.amber, j / 11), bright * (1 - j / 12));
  }
}

export const OPENING_SIZE = 0.78; // so that all of it clears the Transamerica Pyramid
/** The reel's shell at the reel's size, as its fireworks(t) runs it: `age` is t - BREAK. */
function opening(on: Sheet, x: number, y: number, age: number) {
  flash(on, x, y, age, 58, HUE.white);
  // spread = age * (1 - .27*exp(-age)): the chrysanthemum opens at once, then hangs, still growing
  const spread = age * (1 - 0.27 * Math.exp(-age)), reach = (q: number) => 200 * q / (0.15 + q) + 18 * q, r = reach(spread) * Math.min(1, 0.3 + 2.8 * age);
  if (age < 4) {
    const a = (1 - smooth((age - 1.9) / 2)) * Math.min(1, r / 130) ** 1.6, hollow = 0.06 + 0.72 * smooth((age - 0.4) / 2.2);
    for (let i = 0; i < 230; i++) {
      const [ux, uy] = way(i, 230, 1), th = Math.atan2(uy, ux);
      for (let j = 0; j < 15; j++) {
        const f = hollow + (1 - hollow) * j / 14, old = 1 - j / 14, tip = j === 14, speck = old > 0.75 && j % 2;
        put(on, x + ux * r * f, y + uy * r * f, tip ? KIND.star : speck ? KIND.dot : KIND.bar, tip ? 6.8 : speck ? 2 : 6, tip ? 0 : th, mix(HUE.white, HUE.gold, old * smooth(age / 1.4)), a * (tip ? 1 : 0.62 - 0.34 * old * smooth(age)));
      }
    }
  }
  for (let i = 0; i < 100; i++) { // for shell in satellites: small coloured ones in the middle, then white ones all over
    const small = i < 14, delay = small ? 0.35 + 0.9 * rnd(i, 21) : 1.35 + 3.9 * rnd(i, 22) ** 1.25, life = small ? 2 : 1.5, dt = age - delay;
    if (dt < 0 || dt > life) continue;
    const th = rnd(i, 23) * TAU, m = Math.sqrt(rnd(i, 24)) * (small ? 100 : 0.93 * reach(delay)), cx = x + m * Math.cos(th), cy = y + m * Math.sin(th);
    if (small) ball(on, cx, cy, dt / life, 30, 30, HUE[(['red', 'pink', 'violet', 'blue', 'teal', 'green', 'amber', 'magenta'] as const)[i % 8]], i);
    else {
      if (dt < 0.35) put(on, cx, cy, KIND.star, 11, 0, HUE.white, 1 - dt / 0.35);
      const out = 38 * (1 - Math.exp(-3.4 * dt)), a = 1 - smooth((dt - 0.6) / 0.9);
      for (let k = 0; k < 24; k++) {
        const w = way(k, 24, i), dir = Math.atan2(w[1], w[0]);
        for (let j = 0; j < 4; j++) put(on, cx + w[0] * out * (1 - j * 0.2), cy + w[1] * out * (1 - j * 0.2) + 5 * dt * dt, j ? KIND.bar : KIND.dot, j ? 4.2 : 2.8, dir, HUE.white, a * (0.85 - 0.17 * j));
      }
    }
  }
  const dust = smooth((age - 1.9) / 1.9) * (1 - smooth((age - 6) / 2.8));
  if (dust > 0) for (let i = 0; i < 5200; i++) { // gold fills the whole ball and starts to sink
    const th = rnd(i, 31) * TAU, m = Math.sqrt(rnd(i, 32)) * Math.min(r, 285), fall = 12 * Math.max(0, age - 2.4) * (0.6 + 0.8 * rnd(i, 33));
    const px = x + m * Math.cos(th), py = y + 0.96 * m * Math.sin(th) + fall;
    if (py < SHORE - 4) put(on, px, py, i % 5 ? KIND.bar : KIND.dot, i % 5 ? 6 : 2.6, Math.PI / 2 + 0.5 * (rnd(i, 34) - 0.5) + 0.25 * Math.cos(th), i % 9 ? FILL : HUE.white, dust * (i % 9 ? 1.05 : 1.2) * twinkle(i, age * 0.5));
  }
  if (age > 4.4) for (let i = 0; i < 96; i++) { // for branch in willow: sky.cascade(branch, age, fall)
    const life = 9.6 + 4.6 * rnd(i, 41), a = smooth((age - 4.6) / 2.6) * (1 - smooth((age - life + 1.2) / 1.2));
    if (a <= 0) continue;
    const ux = -0.98 + 1.96 * (i + 5 * rnd(i, 42)) / 100, dome = y - 212 * Math.sqrt(1 - ux * ux) * (0.5 + 0.5 * rnd(i, 43));
    const y0 = dome + 70 * rnd(i, 46) ** 2 + 6 * (age - 4) + 34 * Math.max(0, age - 8), y1 = dome + 70 * (rnd(i, 47) - 0.5) + 292 * (1 - Math.exp(-0.29 * (age - 3))) + 9 * Math.max(0, age - 8), n = Math.max(1, Math.round((y1 - y0) / 7.6)), red = mix(HUE.gold, EMBER, smooth((age - 6) / 3));
    for (let j = 0; j < n; j++) {
      const f = j / n, py = y0 + (y1 - y0) * f, k = rnd(i * 57, Math.round((py + 900) / 7.6));
      if (py > SHORE - 3) break;
      put(on, x + 262 * ux + 9 * ux * f * f, py, k < 0.34 ? KIND.dot : k < 0.42 ? KIND.plus : KIND.bar, k < 0.34 ? 2.1 : k < 0.42 ? 4.6 : 6.4, Math.PI / 2 - 0.1 * ux * f, f < 0.35 ? mix(red, HUE.gold, f / 0.35) : mix(HUE.gold, HUE.white, clamp((f - 0.35) / 0.3)), a * (0.45 + 0.65 * f) * (0.75 + 0.35 * twinkle(i + j, age * 0.3)));
    }
    const below = y1 + 14 + 96 * rnd(i, 44) + 5 * (age - 6); // and the stars that ran ahead of it
    if (age > 5.6 && below < SHORE - 6) put(on, x + 270 * ux + 18 * (rnd(i, 45) - 0.5), below, heads[i % 4], 6.6, 0, HUE.white, a * twinkle(i, age * 0.4) * smooth((age - 5.6) / 1.5));
  }
}

/** A ball of coloured stars with no trails; k runs from 0 to 1 over its life. */
function ball(on: Sheet, x: number, y: number, k: number, r: number, n: number, c: RGB, seed: number, tip: RGB = c, sink = 6) {
  const out = r * (1 - Math.exp(-4.2 * k)) / 0.985, a = (1 - smooth((k - 0.55) / 0.45)) * (0.9 + 0.1 * k);
  const col = mix(c, tip, smooth((k - 0.3) / 0.25)), white = mix(HUE.white, col, smooth(k / 0.12));
  for (let i = 0; i < n; i++) {
    const [ux, uy, uz] = way(i, n, seed);
    put(on, x + ux * out, y + uy * out + sink * k * k * 3, k > 0.62 && i % 3 ? KIND.ring : heads[(i + seed) % 4], (k > 0.62 ? 5 : 7) * (0.86 + 0.14 * uz), 0, white, a * (1.1 + 0.3 * uz) * (k > 0.5 ? twinkle(i, k * 5) + 0.25 : 1));
  }
}
function ring(on: Sheet, x: number, y: number, age: number, life: number, r: number, c: RGB, seed: number) {
  const out = r * (1 - Math.exp(-2.6 * age)), a = 1 - smooth((age - life * 0.5) / (life * 0.5)), tilt = 0.24 + 0.5 * rnd(seed, 61), lean = (rnd(seed, 62) - 0.5) * 1.5;
  for (let i = 0; i < 46; i++) for (let j = 0; j < 3; j++) {
    const th = i * TAU / 46, m = out * (1 - 0.07 * j), px = Math.cos(th) * m, py = Math.sin(th) * m * tilt;
    put(on, x + px * Math.cos(lean) - py * Math.sin(lean), y + px * Math.sin(lean) + py * Math.cos(lean) + 5 * age * age, j ? KIND.dot : heads[i % 2], j ? 2.6 : 7, 0, c, a * (j ? 0.6 / j : 1.25));
  }
}

const burst: Record<Kind, (on: Sheet, f: Shell, x: number, age: number, edge: [number, number]) => void> = {
  opening: (on, f, x, age) => {
    let o = on.count * FLOATS;
    opening(on, x, f.y, age);
    for (const d = on.data; o < on.count * FLOATS; o += FLOATS) { // brought down from the reel's size, and burnt out before it reaches the city
      d[o] = x + (d[o] - x) * OPENING_SIZE;
      d[o + 1] = f.y + (d[o + 1] - f.y) * OPENING_SIZE;
      d[o + 2] *= 0.85; // or the colours would run together into white
      const left = 1 - smooth((d[o + 1] - 462 - 18 * rnd(Math.round(d[o] / 6) + 900, 71)) / 36);
      for (let h = 4; h < 7; h++) d[o + h] *= left;
    }
  },
  peony: (on, f, x, age) => ball(on, x, f.y, age / LIFE.peony, f.r, Math.round(f.r * 1.15), HUE[f.hue], f.seed, HUE[f.tip ?? f.hue]),
  ring: (on, f, x, age) => {
    ring(on, x, f.y, age, LIFE.ring, f.r, HUE[f.hue], f.seed);
    ball(on, x, f.y, age / LIFE.ring, f.r * 0.24, 16, HUE.white, f.seed);
  },
  saturn: (on, f, x, age) => {
    ball(on, x, f.y, age / LIFE.saturn, f.r * 0.6, 78, HUE[f.hue], f.seed);
    ring(on, x, f.y, age, LIFE.saturn, f.r * 1.18, HUE[f.tip ?? 'gold'], f.seed);
  },
  willow: (on, f, x, age) => {
    const a = 1 - smooth((age - 3.8) / 2.6); // the lowest sparks go out just above the rooftops
    for (let i = 0; i < 104; i++) {
      const [ux, uy, uz] = way(i, 104, f.seed), k = 1.15, v = f.r * k * 0.95;
      streak(on, x, f.y, ux * v, uy * v - 26, k, 40, age, Math.min(age, 2.7), 24, heads[i % 4], 5.6, mix(HUE.white, HUE.gold, 0.3 + 0.4 * smooth(age)), age < 1 ? HUE.gold : BROWN, a * (0.95 + 0.4 * uz) * (0.6 + 0.4 * twinkle(i, age * 0.4)));
    }
  },
  palm: (on, f, x, age) => {
    const a = 1 - smooth((age - 1.7) / 1.7), k = 1.5, n = 11;
    for (let i = 0; i < n; i++) {
      const th = TAU * (i + 0.5 * rnd(f.seed, i)) / n, v = f.r * k * (0.8 + 0.3 * rnd(f.seed, i + 40)), vx = Math.cos(th) * v, vy = Math.sin(th) * v * 0.9 - 30;
      for (const off of [-2, 0, 2]) streak(on, x + off * Math.sin(th), f.y + off * Math.cos(th), vx, vy, k, 88, age, Math.min(age, 1.5), 15, off ? KIND.dot : KIND.star, off ? 2.4 : 9, mix(HUE.white, HUE[f.hue], smooth(age / 0.5)), EMBER, a * (off ? 0.7 : 1));
      if (age > 0.4) for (const side of [-1, 1]) streak(on, x, f.y, vx * 0.94 - vy * 0.1 * side, vy * 0.94 + vx * 0.1 * side, k, 96, age, 0.4, 4, KIND.plus, 4.6, HUE[f.tip ?? f.hue], EMBER, a * 0.85); // fronds
    }
    for (let h = 0; h < 26; h++) { // the trunk it climbed on
      const y = f.y + (SHORE - f.y) * (h + 0.5) / 26, gone = smooth((age - 0.2 - h * 0.02) / 1.5);
      put(on, x + 2.6 * (rnd(f.seed + h, 70) - 0.5), y, h % 3 ? KIND.bar : KIND.dot, h % 3 ? 5.6 : 2.2, Math.PI / 2, HUE.amber, 0.6 * (1 - gone) * (1 - h / 30));
    }
  },
  crossette: (on, f, x, age) => {
    const split = 0.85, k = 1.3, v = f.r * k * 1.25, d = (1 - Math.exp(-k * split)) / k;
    for (let i = 0; i < 15; i++) {
      const [ux, uy] = way(i, 15, f.seed), c = HUE[f.hue];
      if (age < split) { streak(on, x, f.y, ux * v, uy * v, k, 22, age, 0.42, 8, KIND.star, 6.6, HUE.white, HUE.gold, 0.95); continue; }
      const px = x + ux * v * d, py = f.y + uy * v * d + 22 * (split - d) / k, dt = age - split, turn = 0.5 + rnd(f.seed, i) * 0.8, a = 1 - smooth((dt - 0.8) / 1);
      if (dt < 0.16) put(on, px, py, KIND.star, 11, 0, HUE.white, 1 - dt / 0.16);
      for (let q = 0; q < 4; q++) streak(on, px, py, Math.cos(turn + q * TAU / 4) * 92, Math.sin(turn + q * TAU / 4) * 92, 2, 26, dt, 0.5, 6, heads[q % 4], 6, c, c, a);
    }
  },
  crackle: (on, f, x, age) => {
    const c = HUE[f.hue], k = 2.4, v = f.r * k;
    if (age < 1.7) for (let i = 0; i < 90; i++) {
      const [ux, uy] = way(i, 90, f.seed);
      streak(on, x, f.y, ux * v, uy * v, k, 16, age, 0.45, 6, KIND.dot, 2.8, c, EMBER, 0.75 * (1 - smooth((age - 0.7) / 1)));
    }
    for (let i = 0; i < 480; i++) { // then each fragment snaps, wherever it had got to
      const dt = age - 0.75 - 2.5 * rnd(f.seed * 7, i) ** 1.4;
      if (dt < 0 || dt > 0.17) continue;
      const th = rnd(f.seed * 7, i + 400) * TAU, m = f.r * (0.25 + 0.8 * Math.sqrt(rnd(f.seed * 7, i + 800)));
      put(on, x + m * Math.cos(th), f.y + m * Math.sin(th) + 9 * age * age * 0.5, heads[i % 4], 9.5 - 26 * dt, 0, i % 4 ? HUE.white : c, 1.15 - dt * 4);
    }
  },
  waterfall: (on, _f, _x, age, [x0]) => {
    const a = smooth(age / 1.6) * (1 - smooth((age - 11.5) / 3.5));
    for (let x = Math.max(ISLE, x0 - 8), i = 0; x < 160; x += 3.1, i++) {
      const drop = deck(x) - 3, open = smooth((age * 260 - Math.abs(x - 160)) / 120); // it catches from the city end
      for (let j = 0; j < 6; j++) {
        const q = (age * (0.95 + 0.3 * rnd(i, 81)) + j / 6 + rnd(i, 82)) % 1;
        put(on, x + 1.6 * (rnd(i + j * 300, 83) - 0.5) * (1 + 2 * q), SHORE - drop * (1 - q ** 1.5), j % 3 ? KIND.bar : KIND.dot, j % 3 ? 5.2 : 2.4, Math.PI / 2, mix(HUE.white, HUE.gold, q), a * open * (1.05 - 0.6 * q));
      }
      if (i % 2) put(on, x, SHORE + 1, KIND.dot, 2.6, 0, HUE.white, a * open * twinkle(i, age));
    }
  },
  comets: (on, f, x, age) => {
    for (let i = 0; i < 9; i++) {
      const th = -Math.PI / 2 + (i - 4) * 0.15, wait = Math.abs(i - 4) * 0.05, k = 0.95, v = f.r * 1.85 * (1 - 0.03 * Math.abs(i - 4));
      if (age > wait) streak(on, x, SHORE, Math.cos(th) * v, Math.sin(th) * v, k, 120, age - wait, 0.62, 15, KIND.star, 7, i % 2 ? HUE.white : HUE[f.hue], EMBER, 1 - smooth((age - wait - 1.1) / 0.9));
    }
  },
  mine: (on, f, x, age) => {
    const a = 1 - smooth((age - 0.8) / 0.9);
    for (let i = 0; i < 52; i++) {
      const th = -Math.PI / 2 + (rnd(f.seed, i) - 0.5) * 0.95, k = 1.9, v = f.r * k * (0.35 + 0.8 * rnd(f.seed, i + 90));
      streak(on, x, SHORE, Math.cos(th) * v, Math.sin(th) * v, k, 95, age, 0.24, 3, heads[i % 4], 5.6, HUE[f.hue], HUE.amber, a);
    }
  },
};

/** Fires whatever is in the air `t` seconds into the show, on a stage from x0 to x1. */
export function fire(on: Sheet, t: number, edge: [number, number]) {
  const { spread, echo } = layout(...edge);
  for (const f of PROGRAM) {
    const age = t - f.at, rise = f.kind === 'opening' ? 3.5 : RISE, wait = f.kind === 'waterfall' ? 0 : 0.35;
    if (age < -rise || age > LIFE[f.kind] + wait) continue;
    const once = (x: number, shell: Shell, since: number) => {
      if (since >= 0 && since < LIFE[f.kind]) {
        if (!GROUND.has(f.kind) && f.kind !== 'opening') flash(on, x, f.y, since, f.r * 0.3, HUE.white);
        burst[f.kind](on, shell, x, since, edge);
      } else if (since < 0 && since > -rise && !GROUND.has(f.kind)) climb(on, x, f.y, 1 + since / rise, shell.seed, f.kind === 'opening' ? 0.014 : 0.03, f.kind === 'opening' ? 1 : 0.8);
    };
    once(360 + f.u * spread, f, age);
    if (echo && f.kind !== 'opening' && f.kind !== 'waterfall') for (const side of [-1, 1]) once(360 + side * echo + f.u * 180, { ...f, seed: f.seed + 100 * side + 300 }, age - 0.15 - 0.1 * side);
  }
}
export { LIFE };
