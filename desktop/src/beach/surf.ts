/*
 * ASCII Baker Beach from straight above, after the waves.py on screen in @leo.code.art's reel
 * (instagram.com/reels/DhFWFbMz2Wg). The editor shows all of waves(t), and it is followed in waves()
 * below. drift, beach and sea never appear, so they are measured from the frames.
 *
 * Places on the beach are in the reel's pixels: `d` runs from the sea up the sand, `s` along the shore.
 */
import { hash, smooth } from '../jellyfish/scene';

export const SECONDS = 14;
export const WIDE = 720; // the reel's panel, 135 letters by 100
export const TALL = 800;
export const CW = WIDE / 135;
export const CH = 8;
const FOAM = ' .:~+oxO08@';
export const GLYPHS = FOAM + "-=i*%#,;()/\\|_^v<>'";
export type RGB = readonly [number, number, number];
const TAU = Math.PI * 2;
const code = (c: string) => GLYPHS.indexOf(c);
const codes = (s: string) => Uint8Array.from(s, code);
export const rnd = (a: number, b: number) => hash(a, b) / 4294967296;
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---- noise -------------------------------------------------------------------------------------
const LATTICE = new Float32Array(65536);
for (let i = 0; i < 65536; i++) LATTICE[i] = rnd(i & 255, i >> 8);
/** Smooth noise from 0 to 1. It repeats every `turn` in y, so what moves by `turn` a loop ends where it began. */
function noise(x: number, y: number, turn = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = xi & 255, b = (xi + 1) & 255;
  const r = (((yi % turn) + turn) % turn) << 8, q = ((((yi + 1) % turn) + turn) % turn) << 8;
  const top = LATTICE[r + a] + (LATTICE[r + b] - LATTICE[r + a]) * u, low = LATTICE[q + a] + (LATTICE[q + b] - LATTICE[q + a]) * u;
  return top + (low - top) * v;
}

// ---- measured from the reel --------------------------------------------------------------------
const DRIFT = [562.8, -80.1, -82.9, -9.7, 92.4, -4.8, -7.1, 9.6, 4.8, -3.4, 4.1]; // the waterline: two swells a loop
const COAST = [-35, -17, 3, 26, 33, 17, -23, -40, -17, -17, -8, 3, 2, 8, 10, 9, 7, -14, -31, -37, -10, 23, 33, 25, 30]; // and its bends, every 40 from s = -600
// each second of the loop: how far the white reaches behind the waterline, and how thick it is
const REACH = [112, 112, 80, 52, 48, 88, 118, 128, 112, 88, 50, 42, 48, 92];
const THICK = [0.66, 0.62, 0.58, 0.42, 0.42, 0.68, 0.6, 0.66, 0.62, 0.5, 0.34, 0.25, 0.32, 0.76];
const ROLL = [0.4, 0.4, 0.6, 0.9, 1, 0.5, 0.5, 0.7, 1.1, 1.7, 2, 1.9, 1.5, 0.6]; // and how much shows of the crests further out
function looped(table: number[], t: number) {
  const i = Math.floor(t), k = smooth(t - i), n = table.length;
  return table[i % n] + (table[(i + 1) % n] - table[i % n]) * k;
}
export function swash(t: number) {
  let e = DRIFT[0];
  for (let h = 1; h < 6; h++) e += DRIFT[2 * h - 1] * Math.cos(TAU * h * t / SECONDS) + DRIFT[2 * h] * Math.sin(TAU * h * t / SECONDS);
  return e;
}
function coast(s: number) {
  const k = (s + 600) / 40, i = Math.floor(k), inside = smooth((490 - Math.abs(s + 120)) / 80);
  const seen = inside > 0 ? COAST[Math.max(0, Math.min(24, i))] * (1 - k + i) + COAST[Math.max(0, Math.min(24, i + 1))] * (k - i) : 0;
  return seen * inside + (1 - inside) * 90 * (noise(s / 125 + 40, 7.5) - 0.5);
}
/** drift(t, SWELL): how far up the sand the water reaches at s. */
function drift(t: number, s: number) {
  const a = TAU * t / SECONDS, c = Math.cos(a), w = Math.sin(a);
  return swash(t) + coast(s) + 52 * (noise(s / 78 + 0.9 * c, 20 + 0.9 * w) - 0.5) + 26 * (noise(s / 27 + 1.4 * w, 60 + 1.4 * c) - 0.5);
}
export const HIGH = 762; // the big wave's reach, before the bends
export const HIGH_AT = 8.65;

const SAND: RGB[] = [[236, 164, 92], [250, 198, 122], [210, 122, 64], [184, 90, 44], [255, 230, 168]];
const WHITE: RGB = [232, 238, 240], TEAL: RGB = [84, 206, 178], AQUA: RGB = [112, 214, 214], BLUE: RGB = [40, 128, 196], DAMP: RGB = [196, 206, 208];
const GRAIN = codes('......::,;'), RARE = codes('*o*+*');
const WHITES = codes('oxO0O8800@8@@0@%#*'), TEALS = codes('~+=x+o~oix'), DIMS = codes('-~=:~-=~'), GLEAM = codes('-_~-_');
const STEP = 0.1, BIN = 8, D0 = 380, LEVELS = 64; // the tables below: tenths of a second, 8 px of shore, 8 px of sand

export type Beach = ReturnType<typeof createBeach>;
export function createBeach() {
  let cols = 0, rows = 0, col = 0, row = 0, cos = 1, sin = 0, grow = 1, s0 = 0, bins = 1;
  let D = new Float32Array(0), S = new Float32Array(0), at = new Uint16Array(0); // each cell's place, and its bin of shore
  let grain = new Uint8Array(0), cells = new Uint8Array(0); // four bytes a cell: colour, then letter
  let tides = new Float32Array(0), edge = new Float32Array(0), dry = new Float32Array(0);
  const LOOP = Math.round(SECONDS / STEP);

  /** The window, in cells from the panel's corner; w and h are its size in the reel's pixels. The shore always runs corner to corner. */
  function view(c0: number, r0: number, nc: number, nr: number, w: number, h: number) {
    [col, row, cols, rows] = [c0, r0, nc, nr];
    const lean = Math.atan(0.8073 * w / h);
    cos = Math.cos(lean);
    sin = Math.sin(lean);
    grow = Math.max(1, (w * cos + h * sin) / 2 / 526);
    const n = cols * rows, half = (w * sin + h * cos) / 2 + 60;
    s0 = -112 - half;
    bins = Math.ceil(2 * half / BIN) + 2;
    D = new Float32Array(n);
    S = new Float32Array(n);
    at = new Uint16Array(n);
    cells = new Uint8Array(n * 4);
    grain = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [d, s] = place((col + i % cols + 0.5) * CW, (row + Math.floor(i / cols) + 0.5) * CH);
      D[i] = d;
      S[i] = s;
      at[i] = Math.max(0, Math.min(bins - 1, Math.round((s - s0) / BIN)));
      speck(i, d, s);
    }
    tides = new Float32Array(LOOP * bins);
    for (let k = 0; k < LOOP; k++) for (let b = 0; b < bins; b++) tides[k * bins + b] = drift(k * STEP, s0 + b * BIN);
    edge = new Float32Array(bins);
    dry = new Float32Array(bins * LEVELS);
  }
  /** From the panel's pixels to a place on the beach, and back. */
  const place = (x: number, y: number): [number, number] => [(x - 360) * cos + (y - 400) * sin + 526, (x - 360) * sin - (y - 400) * cos - 112];
  const spot = (d: number, s: number): [number, number] => [360 + (d - 526) * cos + (s + 112) * sin, 400 + (d - 526) * sin - (s + 112) * cos];
  const cellAt = (d: number, s: number) => {
    const [x, y] = spot(d, s), c = Math.floor(x / CW) - col, r = Math.floor(y / CH) - row;
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
  };

  /** One cell of dry sand. It never moves. */
  function speck(i: number, d: number, s: number) {
    const c = col + i % cols + 5000, r = row + Math.floor(i / cols) + 5000, k = rnd(c, r), far = (d - 526) / grow + 526;
    const rest = Math.min(0.3, 0.9 * (grow - 1)), light = (rest + (1 - rest) * (1 - smooth((far - 600) / 235))) * // the reel fades to black; a bigger beach never quite does
       (0.6 + 0.8 * noise(s / 170 + 9, d / 120)) * (0.62 + 0.6 * noise(s / 30, d / 24 + 80));
    if (k > 0.95 * Math.min(1, 0.16 + 1.9 * light)) return;
    const rare = rnd(r, c + 9) < 0.035, tone = SAND[Math.floor(rnd(c * 3, r) * 5)], a = Math.min(1, light * (0.5 + 1.1 * rnd(r * 5, c) ** 2) * (rare ? 1.4 : 0.92));
    if (a < 0.04) return;
    for (let h = 0; h < 3; h++) grain[i * 4 + h] = tone[h] * a;
    grain[i * 4 + 3] = rare ? RARE[Math.floor(rnd(c, r * 7) * 5)] : GRAIN[Math.floor(rnd(c * 11, r) * 10)];
  }

  /** The waterline at any time, from the table. */
  function reach(t: number, b: number) {
    const k = ((t % SECONDS + SECONDS) % SECONDS) / STEP, i = Math.floor(k) % LOOP, f = k - Math.floor(k);
    return tides[i * bins + b] * (1 - f) + tides[(i + 1) % LOOP * bins + b] * f;
  }
  const bin = (s: number) => Math.max(0, Math.min(bins - 1, Math.round((s - s0) / BIN)));
  const waterline = (t: number, s: number) => reach(t, bin(s));
  /** Seconds since the water was last over this place; Infinity if it never comes this far. */
  const sinceWet = (d: number, s: number) => {
    const l = Math.floor((d - D0) / BIN);
    return l < 0 ? 0 : l >= LEVELS ? Infinity : dry[bin(s) * LEVELS + l];
  };
  const wetAt = (i: number) => edge[at[i]] > D[i];
  const middle = (i: number): [number, number] => [D[i], S[i]];

  const ink = (i: number, g: number, c: RGB, a: number) => {
    i *= 4;
    cells[i] = Math.min(255, c[0] * a);
    cells[i + 1] = Math.min(255, c[1] * a);
    cells[i + 2] = Math.min(255, c[2] * a);
    cells[i + 3] = g;
  };

  /** Finds the waterline now, and how long each stretch of sand has been drying. */
  function tide(t: number) {
    for (let b = 0; b < bins; b++) {
      edge[b] = reach(t, b);
      let level = 0;
      for (let k = 0; k < LOOP && level < LEVELS; k++) {
        const top = Math.min(LEVELS, Math.ceil((reach(t - k * STEP, b) - D0) / BIN));
        while (level < top) dry[b * LEVELS + level++] = k * STEP;
      }
      while (level < LEVELS) dry[b * LEVELS + level++] = Infinity;
    }
  }

  /** chars, rgb = beach(t, edge): the speckled sand, pale and shining where a wave has just been. */
  function beach(i: number, d: number, s: number) {
    const g = i * 4, l = Math.floor((d - D0) / BIN), age = l < 0 ? 0 : l >= LEVELS ? Infinity : dry[at[i] * LEVELS + l];
    if (age > 9) {
      for (let h = 0; h < 4; h++) cells[g + h] = grain[g + h];
      return;
    }
    const wet = 1 - smooth(age / 9), k = rnd(i, 77);
    if (age < 3 && k < 0.16 * (1 - age / 3)) return ink(i, code(k < 0.05 ? 'o' : k < 0.08 ? '*' : ':'), WHITE, 0.75 * (1 - age / 3.4)); // the last bubbles
    const sheen = wet * (noise(s / 50 + 3, d / 12) - 0.5) * 2.6;
    if (sheen > 0.08 + 0.45 * k) return ink(i, GLEAM[Math.floor(k * 50) % 5], [104, 150, 164], 0.18 + 0.5 * sheen);
    // the grains themselves go grey, and wet sand holds its light a little further up the beach
    const pale = 1 - smooth((age - 0.6) / 3), lum = Math.max(grain[g], 90 * pale * k), a = 1 - 0.3 * wet;
    for (let h = 0; h < 3; h++) cells[g + h] = (grain[g + h] + ((DAMP[h] / 255) * lum - grain[g + h]) * pale) * a;
    cells[g + 3] = grain[g + 3] || (pale > 0.3 ? GRAIN[Math.floor(k * 10)] : 0);
  }

  /** surf = sea(t, edge, v, FOAM, SWELL): one cell of water, `u` behind the waterline. False where it is blank. */
  function sea(i: number, u: number, s: number, d: number, t: number, wide: number, thick: number, rolls: number, c: number, w: number): boolean {
    const k = rnd(i, 5);
    if (u < 0) { // spray thrown ahead of the wave
      const f = 1 + u / 54, p = (0.35 + 0.6 * thick) * f * f;
      if (u < -54 || k > p) return false;
      ink(i, code(k < p * 0.3 ? 'o' : k < p * 0.5 ? '*' : k < p * 0.65 ? '+' : k < p * 0.8 ? ':' : '.'), k < p * 0.7 ? WHITE : AQUA, (0.35 + 0.65 * f) * (0.35 + 0.65 * rnd(i, 6)));
      return true;
    }
    let foam = 0;
    if (u < 330) {
      // the lace is carried by the water: it is laid out from the waterline, and pulled out as the wave drains
      const pull = 0.8 + wide / 420, wx = noise(s / 58 + 0.8 * c, u / 50 + 30 + 0.8 * w) - 0.5, wy = noise(s / 46 + 90 + 0.7 * w, u / 54 + 10 + 0.7 * c) - 0.5;
      const x = s / 38 + 1.7 * wx, y = u / (27 * pull) + 1.7 * wy;
      const big = noise(x + 0.7 * c, y + 0.7 * w + 100), small = noise(x * 2.2 + 1.2 * w, y * 2.2 + 1.2 * c + 160), h = 0.55 * big + 0.45 * small;
      const strand = Math.max(0, 1 - Math.abs(h - 0.47) * 13), fine = Math.max(0, 1 - Math.abs(small - 0.5) * 9);
      const env = 1 - smooth((u / wide - 0.62) / 0.95), lip = Math.max(0, 1 - u / 24);
      foam = env * (0.8 * thick + 2.7 * (h - 0.5) + 0.36 * strand + 0.16 * fine) + 0.36 * lip * (0.45 + thick) + 0.1 * (k - 0.5);
    }
    if (foam > 0.55) {
      const b = Math.min(1, (foam - 0.55) / 0.12), a = Math.min(1, 0.8 + 0.6 * (foam - 0.55));
      ink(i, WHITES[Math.max(0, Math.min(17, Math.floor((foam - 0.55) * 22 + 11 * k - 1)))], b < 1 && k > b ? AQUA : WHITE, a);
      return true;
    }
    // open water: long faint crests, rolling in
    const roll = 12 * t / SECONDS, m = 0.6 * noise(s / 96 + 20, d / 38 - roll, 12) + 0.4 * noise(s / 37 + 60, d / 17 - 2 * roll, 24), crest = Math.max(0, 1 - Math.abs(m - 0.5) * 11);
    const patch = smooth((noise(s / 190 + 5, d / 150 - roll / 4, 3) - 0.3) * 2.4), out = u / grow, rest = Math.min(0.3, 0.9 * (grow - 1)), deep = rest + (1 - rest) * (1 - smooth((out - 40) / 440));
    const near = (0.22 + 0.1 * rolls) * (1 - smooth((u - 40) / 150)) * clamp(3.4 * (m - 0.36)) * (0.6 + 0.8 * rnd(i, 12)), glint = Math.max(foam * 0.95, near) + crest * patch * deep * 0.42 * rolls;
    if (glint < 0.05) return false;
    const blue = clamp((out - 90) / 170 + 0.3 * rolls * (m - 0.3) + 0.8 * (rnd(i, 9) - 0.6) + (m - 0.5)), a = Math.min(1, 0.1 + 1.5 * glint);
    ink(i, glint > 0.3 ? TEALS[Math.floor(k * 10)] : DIMS[Math.floor(k * 8)], [TEAL[0] + (BLUE[0] - TEAL[0]) * blue, TEAL[1] + (BLUE[1] - TEAL[1]) * blue, TEAL[2] + (BLUE[2] - TEAL[2]) * blue], a);
    return true;
  }

  /** def waves(t), as the reel has it. */
  function waves(t: number) {
    t %= SECONDS;
    tide(t); // edge, v = drift(t, SWELL)
    const wide = looped(REACH, t), thick = looped(THICK, t), rolls = looped(ROLL, t), c = Math.cos(TAU * t / SECONDS), w = Math.sin(TAU * t / SECONDS);
    for (let i = 0; i < D.length; i++) {
      const d = D[i], s = S[i], u = edge[at[i]] - d;
      if (sea(i, u, s, d, t, wide, thick, rolls, c, w)) continue; // chars[wet] = surf.letters[wet]; rgb[wet] = surf.rgb[wet]
      if (u < 0) beach(i, d, s); // chars, rgb = beach(t, edge)
      else ink(i, 0, WHITE, 0);
    }
    return { cols, rows, cells }; // return chars, rgb
  }

  return {
    view, waves, place, spot, cellAt, waterline, sinceWet, wetAt, middle, ink,
    get cols() { return cols; },
    get rows() { return rows; },
    /** The stretch of shore in view. */
    get shore(): [number, number] { return [s0 + 60, -224 - s0 - 60]; },
  };
}
