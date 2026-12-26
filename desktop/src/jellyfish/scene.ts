/*
 * ASCII Jellyfish, rebuilt from the jellyfish.py on screen in @dwcminh.ascii's reel
 * (instagram.com/reels/Dfv8tyuSaig). The editor only ever shows parts of the file, cut at the
 * right edge: bell_shape, bell_pose, arm, tentacle, dropped, the colour wave in scene, glints,
 * make_bursts and the start of sparks are ported as written. Everything else (timings,
 * camera, pose, letters, assembly, flares, the sea around it) is rebuilt from the frames.
 */

export const COLS = 90; // the reel's 720 x 864 art panel in 8 x 12 px cells
export const ROWS = 72;

const TAU = Math.PI * 2;
const PERIOD = 2.0; // one beat every two seconds; the first lands at T_BEAT
const T_BEAT = 0.3;
const T_UNROLL = 1.2; // the bell is written from the crown down to the rim
const T_ARMS = [2.5, 4.5];
const T_TENT = [3.0, 4.7];
const TENT_DROP = 1.1;
const T_LIGHT = 6.3; // lights-on: the first colour wave
const T_SWIM = 8.3; // from here every beat sheds a ring of glints
const T_FINALE = [16.3, 18.3]; // the last two beats before the colours start over throw fireworks

const BELL_R = 1.0;
const BELL_H = 1.2;
const CURL = 1.9; // how far round the dome curls before the rim
const FLARE = 0.06;
const LAPPETS = 16; // scallops round the rim
const PETALS = 8; // petals painted on the dome
const RIM_LAG = 0.20; // the squeeze reaches the rim this much later than the crown
const RIM_R = BELL_R * Math.sin(CURL) ** 0.9 * (1 + FLARE);
const SPIN = 0.22;

const N_ARMS = 4;
const ARM_LEN = 2.1;
const ARM_WIDE = 0.45;
const ARM_LAG = 0.45;
const ARM_M = 72;
const ARM_N = 13;

const N_TENT = 14;
const TENT_LEN = 2.2;
const TENT_LAG = 0.6;
const TENT_M = 120;

const WAY_BELL = 0.45;
const WAY_ARM = 0.85; // how far along the body the arm and tentacle tips sit
const WAY_TENT = 0.90;
const WAVE_SPEED = 1.2;

const CAM_Y = -0.95;
const CAM_Z = 9;
const FX = 191; // cells per unit of x / depth
const FY = 127.5;
const ROW0 = 41;
const LIGHT = norm([-0.5, 0.75, 0.6]);

// A glyph ramp from faint to dense; the bell and arms are written in it.
const RAMP = ':;il1!jrtcz=+<>{}()[]vxnuoeaQ0%B8&$#@';

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const WHITE: RGB = [1, 1, 1];

// bell, petal, inside, arms, tentacles. Palette 0 is the animal before lights-on.
const PALETTES: RGB[][] = [
  ['#2a52c8', '#e6eefa', '#3348a8', '#8f8ee0', '#8a92b8'],
  ['#2aa8c8', '#9ec8f0', '#7a5ab8', '#e070a8', '#9cb4c4'],
  ['#d8487c', '#f2d25a', '#8a4ad0', '#5fd8e8', '#c0b4c8'],
  ['#4cb878', '#d4ec9c', '#a8b048', '#e8a050', '#a8c0b4'],
  ['#e86a48', '#f8b868', '#a83c1c', '#c8b4a4', '#b4a8d0'],
  ['#4a6cb0', '#78e0f0', '#9a88e0', '#e8d8a8', '#b0a8a4'],
  ['#d86858', '#f4e2a0', '#a03c34', '#ecdcdc', '#b89098'],
  ['#3aaccc', '#eaf4f8', '#4a8a9a', '#e8c4d4', '#d4ccd0'],
].map(p => p.map(hex));
const BELL = 0, PETAL = 1, INSIDE = 2, ARMS = 3, TENT = 4;
// The opening plays once; after it the colour wave keeps cycling through every palette, back
// through the opening blue, and the glints, fireworks and flashes repeat with it.
const CYCLE = PALETTES.length * PERIOD;
const pal = (k: number) => (k < 0 ? 0 : k % PALETTES.length);
const SPARK_INK: RGB[] = ['#ffffff', '#8ff0ff', '#ffe27a', '#ff8fd0', '#9dff9a'].map(hex);
const PALE = (c: RGB, k: number): RGB => [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k];

function norm(v: number[]): RGB {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
const clip = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export function smooth(x: number): number {
  const k = clip(x, 0, 1);
  return k * k * (3 - 2 * k);
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The pulse: 0 at rest, 1 fully squeezed. The bell snaps shut after each beat, then relaxes. */
export function squeeze(t: number): number {
  if (t < T_BEAT + PERIOD) return 0; // the first beat is spent forming
  const ph = (t - T_BEAT) % PERIOD;
  return smooth(ph / 0.5) * (1 - smooth((ph - 0.5) / 1.4));
}

// The body's pose: it faces the viewer while it forms, then rights itself, leans and bobs.
function pose(t: number) {
  const sway = smooth((t - 2.6) / 1.6);
  return {
    pitch: 0.12 + 0.25 * (1 - smooth((t - 1.5) / 2.0)),
    roll: 0.28 * Math.sin(3.36 - 0.42 * t) * sway,
    ox: 0.18 * Math.sin(0.23 * t + 0.4) * sway,
    // it forms low in the water and the first squeeze lifts it into place
    oy: 0.07 * Math.sin(TAU * (t - T_BEAT) / PERIOD - 1.2) * smooth((t - T_SWIM + 1) / 2) - 0.9 * (1 - smooth((t - 2.2) / 0.9)),
  };
}

/** Moves a point of the resting animal to where the body is at time t. */
function carry(x: number, y: number, z: number, t: number, out: number[] | Float32Array, o = 0) {
  const { pitch, roll, ox, oy } = pose(t);
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = x * cr - y * sr;
  const y1 = x * sr + y * cr;
  out[o] = x1 + ox;
  out[o + 1] = y1 * cp + z * sp + oy;
  out[o + 2] = -y1 * sp + z * cp;
}

// ---- the frame buffer -------------------------------------------------------------
export interface Frame {
  glyph: Uint16Array; // char code per cell, 0 = empty
  rgb: Float32Array; // 0..1 per channel
  sparks: number;
  beats: number;
  tentacles: number;
  colours: number;
}

const N = COLS * ROWS;
const depth = new Float32Array(N);
const frame: Frame = { glyph: new Uint16Array(N), rgb: new Float32Array(N * 3), sparks: 0, beats: 0, tentacles: 0, colours: 0 };
const C = (ch: string) => ch.charCodeAt(0);
const DASH = C('-'), UNDER = C('_'), SLASH = C('/'), BAR = C('|'), BACK = C('\\'), STAR = C('*'), PLUS = C('+'), DOT = C('.');

function put(col: number, row: number, z: number, ch: number, r: number, g: number, b: number) {
  const c = Math.round(col), w = Math.round(row);
  if (c < 0 || c >= COLS || w < 0 || w >= ROWS) return;
  const i = w * COLS + c;
  if (z >= depth[i]) return;
  depth[i] = z;
  frame.glyph[i] = ch;
  frame.rgb[i * 3] = r;
  frame.rgb[i * 3 + 1] = g;
  frame.rgb[i * 3 + 2] = b;
}

/** Camera space (x right, y up, z = depth) and the cell a world point lands in. */
const cam = [0, 0, 0];
function toCam(x: number, y: number, z: number) {
  cam[0] = x;
  cam[1] = y - CAM_Y;
  cam[2] = CAM_Z - z;
  return cam;
}
const colOf = (c: number[]) => COLS / 2 + FX * c[0] / c[2];
const rowOf = (c: number[]) => ROW0 - FY * c[1] / c[2];

/** The stroke that draws a line heading (dx, dy) on screen, y up; cells are 8 x 12 px. */
export function slopeChar(dx: number, dy: number, under = false): number {
  let a = Math.atan2(dy, dx);
  if (a < 0) a += Math.PI;
  const flat = Math.PI / 14; // only near-level and near-plumb lines get - and |
  if (a < flat || a >= Math.PI - flat) return under ? UNDER : DASH;
  if (a < Math.PI / 2 - flat) return SLASH;
  if (a < Math.PI / 2 + flat) return BAR;
  return BACK;
}
const fog = (z: number) => clip(1.15 - 0.10 * (z - CAM_Z), 0.55, 1);

// ---- the colour wave (scene in the reel) ------------------------------------------
let change = -1, oldP = 0, newP = 0, wave = -9;
const tint: RGB = [0, 0, 0];
let tintLum = 0;
/** way: how far down the body a point is; ink: its part. The wave front itself is white-hot. */
function lit(way: number, ink: number, lum: number, inkOverride?: (p: RGB[]) => RGB) {
  const on = smooth((wave - way) / 0.2);
  const band = (change === 0 ? 1.0 : 0.85) * Math.exp(-(((wave - way) / 0.09) ** 2));
  const a = inkOverride ? inkOverride(PALETTES[oldP]) : PALETTES[oldP][ink];
  const b = inkOverride ? inkOverride(PALETTES[newP]) : PALETTES[newP][ink];
  const k = clip(band, 0, 1) * 0.85;
  for (let j = 0; j < 3; j++) {
    const c = a[j] + (b[j] - a[j]) * on;
    tint[j] = c + (WHITE[j] - c) * k;
  }
  tintLum = lum + 0.55 * band;
}

function writeLetter(col: number, row: number, z: number, lum: number, jitter: number) {
  const l = clip(lum + jitter, 0, 0.999);
  const f = fog(z) * (0.30 + 0.85 * l);
  put(col, row, z, RAMP.charCodeAt(Math.floor(l * RAMP.length)), Math.min(1, tint[0] * f), Math.min(1, tint[1] * f), Math.min(1, tint[2] * f));
}
function writeStroke(col: number, row: number, z: number, ch: number, bright: number) {
  const f = fog(z) * bright;
  put(col, row, z, ch, Math.min(1, tint[0] * f), Math.min(1, tint[1] * f), Math.min(1, tint[2] * f));
}

// ---- surfaces: the bell and the arms --------------------------------------------------
const JITTER = Float32Array.from({ length: 16384 }, rng(7)).map(v => (v - 0.5) * 0.16);

/** Shades a grid of world points (na x nb, b wraps if `wrap`): lit faces get letters,
 *  grazing faces get the stroke of their outline, the last row of a is an edge line. */
function surface(P: Float32Array, na: number, nb: number, wrap: boolean, edgeA: boolean, edgeB: boolean,
  shade: (a: number, b: number, front: boolean, nl: number) => { way: number; ink: number; lum: number; under?: boolean; inkOverride?: (p: RGB[]) => RGB }) {
  const du = [0, 0, 0], dv = [0, 0, 0];
  for (let a = 0; a < na; a++) {
    for (let b = 0; b < nb; b++) {
      const i = (a * nb + b) * 3;
      const a0 = Math.max(0, a - 1), a1 = Math.min(na - 1, a + 1);
      const b0 = wrap ? (b + nb - 1) % nb : Math.max(0, b - 1), b1 = wrap ? (b + 1) % nb : Math.min(nb - 1, b + 1);
      for (let j = 0; j < 3; j++) {
        du[j] = P[(a1 * nb + b) * 3 + j] - P[(a0 * nb + b) * 3 + j];
        dv[j] = P[(a * nb + b1) * 3 + j] - P[(a * nb + b0) * 3 + j];
      }
      const n = norm([dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]]);
      const x = P[i], y = P[i + 1], z = P[i + 2];
      const vv = norm([-x, CAM_Y - y, CAM_Z - z]);
      const facing = n[0] * vv[0] + n[1] * vv[1] + n[2] * vv[2];
      const nl = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      const c = toCam(x, y, z);
      const col = colOf(c), row = rowOf(c), zz = c[2];
      const s = shade(a, b, facing >= 0, facing >= 0 ? nl : -nl);
      lit(s.way, s.ink, s.lum, s.inkOverride);
      const onEdgeA = edgeA && a === na - 1, onEdgeB = edgeB && (b === 0 || b === nb - 1);
      if (onEdgeA || onEdgeB) {
        // outline along the edge: its screen heading from the neighbours along it
        const d = onEdgeA ? dv : du;
        writeStroke(col, row, zz - 0.02, slopeChar(d[0], d[1] - d[2] * 0.02, s.under), 1.0);
      } else if (Math.abs(facing) < 0.16) {
        // seen edge-on: draw the outline, running across the projected normal
        writeStroke(col, row, zz - 0.01, slopeChar(-n[1], n[0]), 0.95);
      } else {
        writeLetter(col, row, zz, tintLum, JITTER[(a * 131 + b) & 16383]);
      }
    }
  }
}

const NU = 50, NTH = 200;
const bellP = new Float32Array(NU * NTH * 3);
const bellU = Float32Array.from({ length: NU }, (_, i) => 0.02 + 0.98 * i / (NU - 1));
const bellTh = Float32Array.from({ length: NTH }, (_, j) => j * TAU / NTH);
const shape = [0, 0, 0, 0, 0, 0, 0];

let curl = CURL, grow = 1; // while it forms the bell is a small closed ball that swells and unrolls
/** The part of a point of the bell that never changes (u = 0 at the crown, 1 at the rim; th
 *  goes round): how wide and how tall the dome is there, with its scalloped edge. */
function bellShape(u: number, th: number) {
  const a = u * curl;
  shape[0] = u;
  shape[1] = grow * BELL_R * Math.sin(a) ** 0.9 * (1 + 0.06 * u ** 6 * Math.cos(LAPPETS * th));
  shape[2] = FLARE * u ** 8;
  shape[3] = 0.34 * u ** 1.6;
  shape[4] = grow * BELL_H * (Math.cos(a) - Math.cos(curl)) / (1 - Math.cos(curl));
  shape[5] = Math.cos(th);
  shape[6] = Math.sin(th);
  return shape;
}
/** ...and the part that moves: squeezing pulls the rim in and stretches the dome taller; the
 *  squeeze starts at the crown and reaches the rim a moment later. */
function bellPose(sh: number[], t: number, out: number[] | Float32Array, o = 0) {
  const [u, wide, flare, tuck, tall, cos, sin] = sh;
  const c = squeeze(t - RIM_LAG * u);
  const r = wide * (1 + flare - tuck * c);
  const co = Math.cos(SPIN * t), si = Math.sin(SPIN * t);
  carry(r * (cos * co - sin * si), tall * (1 + 0.15 * c), r * (sin * co + cos * si), t, out, o);
}

function drawBell(t: number) {
  const reach = smooth(t / T_UNROLL); // as far as it has unrolled
  let rows = 0;
  while (rows < NU && bellU[rows] <= Math.max(reach, 0.02)) rows++;
  if (rows < 2) return;
  for (let a = 0; a < rows; a++) for (let b = 0; b < NTH; b++) bellPose(bellShape(bellU[a], bellTh[b]), t, bellP, (a * NTH + b) * 3);
  surface(bellP, rows, NTH, true, true, false, (a, b, front, nl) => {
    const u = bellU[a];
    const petal = u < 0.92 && Math.cos(PETALS * bellTh[b]) > 0.3;
    if (!front) return { way: WAY_BELL * u, ink: INSIDE, lum: 0.14 + 0.32 * Math.max(0, nl) };
    return { way: WAY_BELL * u, ink: petal ? PETAL : BELL, lum: (petal ? 0.42 : 0.22) + (petal ? 0.58 : 0.7) * Math.max(0, nl) ** 0.9, under: true };
  });
}

// ---- arms: four frilled ribbons hanging from the mouth ------------------------------
const armP = new Float32Array(ARM_M * ARM_N * 3);
const ARM_S = Float32Array.from({ length: ARM_M }, (_, i) => i / (ARM_M - 1));
const ARM_W = Float32Array.from({ length: ARM_N }, (_, j) => -1 + 2 * j / (ARM_N - 1));

/** s runs down the arm, w across it; g is how far it has unfurled (0..1). */
function arm(k: number, s: number, w: number, t: number, g: number, out: Float32Array, o: number) {
  const td = t - RIM_LAG - ARM_LAG * s * g;
  const c = squeeze(td);
  const th = k * TAU / N_ARMS + 0.4 + SPIN * td + 1.5 * s * g + 0.30 * Math.sin(0.9 * t - 2.2 * s + k);
  const bow = (0.04 + 0.12 * Math.sin(Math.PI * s ** 0.8)) * (1 - 0.45 * c); // bows out
  const y = 0.12 - ARM_LEN * g * s * (1 + 0.10 * c);
  const twist = th + 1.2 + 2.6 * s; // the ribbon twists as it falls
  const wide = ARM_WIDE * (0.35 + 0.65 * g) * clip(1 - s, 0, 1) ** 0.55 * smooth(0.25 + 6 * s);
  const frill = 0.05 * Math.abs(w) ** 1.5 * Math.sin(13 * s - 3.2 * t + 2.6 * w + 2 * k);
  const x = bow * Math.cos(th) + wide * w * Math.cos(twist) - frill * Math.sin(twist);
  const z = bow * Math.sin(th) + wide * w * Math.sin(twist) + frill * Math.cos(twist);
  carry(x, y + 0.025 * Math.abs(w) * Math.sin(9 * s - 2 * t + k), z, td, out, o);
}
function drawArms(t: number) {
  const g = smooth((t - T_ARMS[0]) / (T_ARMS[1] - T_ARMS[0])); // how far the arms have grown
  if (g <= 0) return;
  for (let k = 0; k < N_ARMS; k++) {
    for (let a = 0; a < ARM_M; a++) for (let b = 0; b < ARM_N; b++) arm(k, ARM_S[a], ARM_W[b], t, g, armP, (a * ARM_N + b) * 3);
    surface(armP, ARM_M, ARM_N, false, false, true, (a, b, _front, nl) => {
      const e = smooth((Math.abs(ARM_W[b]) - 0.55) / 0.4); // the ribbon pales towards its edges
      return {
        way: WAY_BELL + (WAY_ARM - WAY_BELL) * ARM_S[a],
        ink: ARMS,
        lum: 0.30 + 0.62 * Math.abs(nl),
        inkOverride: p => { const c = p[ARMS], q = PALE(c, 0.55); return [c[0] + (q[0] - c[0]) * e, c[1] + (q[1] - c[1]) * e, c[2] + (q[2] - c[2]) * e]; },
      };
    });
  }
}

// ---- tentacles -------------------------------------------------------------------------
const _rng = rng(3);
const TENT_TH = Float32Array.from({ length: N_TENT }, (_, i) => i * TAU / N_TENT + 0.2);
const TENT_PH = Float32Array.from({ length: N_TENT }, () => _rng() * TAU);
const TENT_T0 = Float32Array.from({ length: N_TENT }, (_, i) => T_TENT[0] + (T_TENT[1] - T_TENT[0]) * i / (N_TENT - 1)); // one after another round the rim

/** Every tentacle at once: s runs down each, g is how far each has dropped (0..1). */
function tentacle(i: number, s: number, t: number, g: number, out: number[], w = 0) {
  const reach = TENT_LEN * g * s;
  const td = t - RIM_LAG - TENT_LAG * reach;
  const c = squeeze(td);
  const ph = TENT_PH[i];
  const th = TENT_TH[i] + SPIN * td + 0.55 * s * Math.sin(0.8 * t - 2.6 * reach + ph);
  let r = 0.97 * RIM_R * (1 - 0.34 * c) * (1 - 0.30 * smooth(1.1 * reach));
  r = r + 0.13 * s ** 0.7 * Math.sin(1.7 * t - 6.5 * reach + 3 * ph);
  const y = -reach * (1 + 0.08 * c) + 0.02 * s * Math.sin(2.3 * t - 7 * reach + ph);
  // w: across the tentacle; the reel draws each one as a band of strokes a few cells wide
  carry(r * Math.cos(th) - w * Math.sin(th), y, r * Math.sin(th) + w * Math.cos(th), td, out);
}
function dropped(t: number, i: number) {
  const g = clip((t - TENT_T0[i]) / TENT_DROP, 0, 1);
  return 1 - (1 - g) ** 2; // falls fast, then settles
}

const tp = [0, 0, 0];
const TENT_W = 0.06; // half the width of a tentacle's band at the rim
const BAND = [-1, -1 / 3, 1 / 3, 1];
function drawTentacles(t: number) {
  let prevCol = 0, prevRow = 0;
  for (let i = 0; i < N_TENT; i++) {
    const g = dropped(t, i);
    if (g <= 0) continue;
    for (let m = 0; m < TENT_M; m++) {
      const s = m / (TENT_M - 1);
      tentacle(i, s, t, g, tp);
      const c = toCam(tp[0], tp[1], tp[2]);
      const col = colOf(c), row = rowOf(c);
      if (m > 0) {
        const stroke = slopeChar((col - prevCol) * 8, (prevRow - row) * 12);
        lit(WAY_BELL + (WAY_TENT - WAY_BELL) * s, TENT, 0.7);
        const bright = 0.8 + 0.3 * (1 - s) + 0.5 * (tintLum - 0.7);
        for (const w of BAND) {
          tentacle(i, s, t, g, tp, w * TENT_W * (1 - 0.6 * s));
          const e = toCam(tp[0], tp[1], tp[2]);
          writeStroke(colOf(e), rowOf(e), e[2], stroke, bright);
        }
      }
      prevCol = col;
      prevRow = row;
    }
  }
}

// ---- assembly: points in the water spiral in and settle onto the unrolling bell ----------
const N_MOTE = 240;
const motes = (() => {
  const r = rng(21);
  return Array.from({ length: N_MOTE }, () => {
    const u = 0.04 + 0.96 * r() ** 0.7;
    let lo = 0, hi = 1; // they land from the crown down over the first two seconds
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (smooth(mid) < u) lo = mid; else hi = mid; }
    const rad = 1.4 + 1.8 * r(), ang = Math.floor(r() * 5) * TAU / 5 + (r() - 0.5) * 0.4 + 0.5 * rad; // in five spiral streams
    return { u, th: r() * TAU, arrive: lo * 2.0, dur: 1.1 + 0.8 * r(), off: [rad * Math.cos(ang), rad * Math.sin(ang) * 0.8, (r() - 0.5) * 0.6] };
  });
})();
const mp = [0, 0, 0];
function drawMotes(t: number) {
  for (const m of motes) {
    const k = (t - (m.arrive - m.dur)) / m.dur;
    if (k < 0 || k >= 1) continue;
    bellPose(bellShape(m.u, m.th), t, mp);
    const sw = 3.2 * (1 - k), f = (1 - k) ** 1.2;
    // they spiral in across the face of the water, round the line of sight
    const ox = m.off[0] * Math.cos(sw) - m.off[1] * Math.sin(sw), oy = m.off[0] * Math.sin(sw) + m.off[1] * Math.cos(sw);
    const c = toCam(mp[0] + ox * f, mp[1] + oy * f, mp[2] + m.off[2] * f);
    const b = 0.35 + 0.65 * k;
    put(colOf(c), rowOf(c), c[2] - 0.05, k > 0.75 ? STAR : PLUS, b, b, b);
  }
}

// ---- glints: after the animal starts swimming, each beat sheds a ring of stars at the rim --
const GLINT_LIFE = 1.9, N_GLINTS = 16; // a ring dies before the next beat sheds another
const GLINT_T0 = T_SWIM + 0.30; // each ring leaves as the bell snaps shut
const GLINT = (() => { const r = rng(14); return Array.from({ length: CYCLE / PERIOD }, () => Array.from({ length: N_GLINTS }, () => [r(), r()])); })();
const gc = [0, 0, 0], gx = [0, 0, 0], gz = [0, 0, 0];
function glints(t: number) {
  let stars = 0;
  const n = Math.floor((t - GLINT_T0) / PERIOD);
  const t0 = GLINT_T0 + n * PERIOD, age = t - t0;
  if (n >= 0 && age < GLINT_LIFE) {
    const ring = GLINT[n % GLINT.length];
    carry(0, 0, 0, t0, gc); // the rim, where it was when the ring left
    carry(1, 0, 0, t0, gx);
    carry(0, 0, 1, t0, gz);
    const r = 0.9 * RIM_R + 1.15 * (1 - Math.exp(-1.5 * age));
    const fade = (1 - age / GLINT_LIFE) ** 0.6;
    for (let k = 0; k < N_GLINTS; k++) {
      const a = (ring[k][0] + k) * TAU / N_GLINTS;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = gc[0] + r * (ca * (gx[0] - gc[0]) + sa * (gz[0] - gc[0]));
      const y = gc[1] + r * (ca * (gx[1] - gc[1]) + sa * (gz[1] - gc[1])) - (0.10 * age + 0.05 * age * age);
      const z = gc[2] + r * (ca * (gx[2] - gc[2]) + sa * (gz[2] - gc[2]));
      const twinkle = clip(Math.sin(t * (5 + 6 * ring[k][1]) + ring[k][0] * 50), 0, 1);
      const star = twinkle > 0.6;
      if (star) stars++;
      const b = fade * (0.55 + 0.45 * twinkle);
      const c = toCam(x, y, z);
      put(colOf(c), rowOf(c), c[2] - 0.05, star ? STAR : PLUS, b, b, b);
    }
  }
  return stars;
}

// ---- fireworks: the last two beats throw sparks all round. Each spark is a head with a tail
// behind it along its own path; they slow in the water, flicker and crumble to dust. --------
const DRAG = 1.7, TAILS = 5, TAIL_GAP = 0.035, BURST_SPARKS = 80, BURST_SPEED = 6;
function fibSphere(n: number) {
  const ga = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y);
    return [r * Math.cos(ga * i), y, r * Math.sin(ga * i)];
  });
}
/** The latest time at or before t that something first due at t0 recurs, once a cycle; -1 before t0. */
const recur = (t: number, t0: number) => (t < t0 ? -1 : t0 + Math.floor((t - t0) / CYCLE) * CYCLE);
const BURSTS = T_FINALE.map((_, bi) => {
  const r = rng(12 + bi), n = BURST_SPARKS;
  const ways = fibSphere(n);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ways[i], ways[j]] = [ways[j], ways[i]]; }
  return ways.map(w0 => {
    const w = norm([w0[0], w0[1] + 0.10, -Math.abs(w0[2] * 0.55)]); // all thrown away from the viewer
    const v = BURST_SPEED * (0.45 + 0.55 * r());
    return {
      start: [0.3 * w[0], 0.3 * w[1], 0.3 * w[2]], // from the crown, wherever it is when the burst goes off
      vel: [w[0] * v, w[1] * v, w[2] * v], ink: SPARK_INK[Math.floor(r() * SPARK_INK.length)],
      life: 1.4 + 0.8 * r(), seed: r() * TAU,
    };
  });
});
const sp = [0, 0, 0], centre = [0, 0, 0];
function at(s: (typeof BURSTS)[number][number], age: number) {
  const k = (1 - Math.exp(-DRAG * Math.max(age, 0))) / DRAG;
  sp[0] = centre[0] + s.start[0] + s.vel[0] * k;
  sp[1] = centre[1] + s.start[1] + s.vel[1] * k - 0.07 * age * age; // and they begin to sink
  sp[2] = centre[2] + s.start[2] + s.vel[2] * k;
  return sp;
}
function sparks(t: number) {
  let live = 0;
  T_FINALE.forEach((tb, bi) => {
    const t0 = recur(t, tb + 0.30), age = t - t0;
    if (t0 < 0 || age >= 2.3) return;
    carry(0, 0.30, 0, t0, centre);
    for (const s of BURSTS[bi]) live += spark(s, age);
  });
  return live;
}
/** Draws one spark of a burst `age` seconds old; 1 while it still flies, 0 once it is dying. */
function spark(s: (typeof BURSTS)[number][number], age: number) {
  const head = toCam(...(at(s, age) as [number, number, number])).slice();
  const back = toCam(...(at(s, age - TAIL_GAP) as [number, number, number])).slice();
  const stroke = slopeChar(head[0] / head[2] - back[0] / back[2], head[1] / head[2] - back[1] / back[2]);
  const dying = age > s.life - 0.6;
  const flick = dying ? Math.sin(age * 38 + s.seed) > -0.2 : true;
  const live = dying ? 0 : 1;
  if (age >= s.life) { // crumbled: a little dust where it died
    const d = 1 - (age - s.life) / 0.5;
    if (d > 0 && flick) put(colOf(head), rowOf(head), head[2] - 0.05, DOT, s.ink[0] * d * 0.6, s.ink[1] * d * 0.6, s.ink[2] * d * 0.6);
    return live;
  }
  if (!flick) return live;
  for (let j = TAILS; j >= 0; j--) {
    const c = j === 0 ? head : toCam(...(at(s, age - j * TAIL_GAP) as [number, number, number]));
    const b = (j === 0 ? 1 : 0.85 - j * 0.13) * (dying ? 0.75 : 1);
    put(colOf(c), rowOf(c), c[2] - 0.05, stroke, s.ink[0] * b, s.ink[1] * b, s.ink[2] * b);
  }
  return live;
}

/** The flash on the crown as each finale beat lands, just before the sparks fly. */
const fc = [0, 0, 0];
function flares(t: number) {
  for (const tb0 of T_FINALE) {
    const tb = recur(t, tb0);
    if (tb < 0 || t >= tb + 0.45) continue;
    const k = smooth((t - tb) / 0.3) * (1 - smooth((t - tb - 0.3) / 0.15));
    carry(0, BELL_H + 0.35, 0, t, fc);
    const c = toCam(fc[0], fc[1], fc[2]);
    const col = colOf(c), row = rowOf(c), z = c[2] - 1;
    const ray = (dc: number, dr: number, len: number, ch: number, step: number) => {
      for (let d = step; d <= len; d += step) {
        const b = k * (1 - d / (len + 1)) * 0.95;
        put(col + dc * d, row + dr * d, z, ch, b, b, b * 0.9);
      }
    };
    put(col, row, z - 0.1, STAR, k, k, k);
    ray(1, 0, Math.round(18 * k), DASH, 2);
    ray(-1, 0, Math.round(18 * k), DASH, 2);
    ray(0, 1, Math.round(5 * k), BAR, 1);
    ray(0, -1, Math.round(7 * k), BAR, 1);
    for (const [dc, dr, ch] of [[1, -1, SLASH], [-1, 1, SLASH], [1, 1, BACK], [-1, -1, BACK]] as const) ray(dc, dr, Math.round(4 * k), ch, 1);
  }
}

// ---- the sea: stars, drifting specks and small jellies far behind ----------------------
type Star = { c: number; w: number; vy: number; ch: number; b: number; tw: number; ph: number };
const starTiles = new Map<string, Star[]>();
type Emit = (col: number, row: number, ch: number, r: number, g: number, b: number) => void;
/** The stars of one panel-sized tile of sea, so they can fill a window of any shape; tile 0,0
 *  sits behind the panel. Emits cells in panel coordinates, t in seconds. */
export function seaStars(t: number, tx: number, ty: number, emit: Emit) {
  const key = `${tx},${ty}`;
  let stars = starTiles.get(key);
  if (!stars) {
    const r = rng(5 + tx * 7919 + ty * 104729);
    stars = Array.from({ length: 150 }, () => ({ c: r() * COLS, w: r() * ROWS, vy: (r() - 0.5) * 0.25, ch: r() < 0.7 ? PLUS : DOT, b: 0.25 + 0.45 * r(), tw: 0.5 + 2.5 * r(), ph: r() * TAU }));
    starTiles.set(key, stars);
  }
  for (const s of stars) {
    const w = ((s.w + s.vy * t) % ROWS + ROWS) % ROWS;
    const b = s.b * (0.6 + 0.4 * Math.sin(s.tw * t + s.ph));
    emit(Math.floor(s.c) + tx * COLS, Math.floor(w) + ty * ROWS, s.ch, 0.42 * b + 0.1, 0.52 * b + 0.1, 0.85 * b + 0.12);
  }
}

// Small jellies far behind. Each swims in a vertical lane with others, evenly spaced and all at
// the lane's speed, so none ever overlap. Lanes repeat every LANE_GAP columns across the whole
// window and run its full height; the two that would sit behind the big jelly only appear above
// and below the panel, fading out as they near it.
const SPRITE = [' .-""-. ', '/      \\', '(      )', ' -.~~.- '];
const LEGS = [0, 2, 5, 7]; // spread evenly from rim to rim under the 8-cell bell
const RED = hex('#d86464'), VIOLET = hex('#9a78e0'), CYAN = hex('#3cc0d8'), TEAL = hex('#40b0c0'), PURPLE = hex('#8a70d8');
const INKS = [RED, VIOLET, CYAN, TEAL, PURPLE];
const LANE0 = 5, LANE_GAP = 23, FADE_ROWS = 8, PAREN_L = C('('), PAREN_R = C(')');
type Lane = { col: number; period: number; speed: number; phase: number; sway: number; inks?: RGB[]; legs?: number[] };
// The reel's own five keep their colours: red, cyan and purple sink down the left edge, violet
// and teal rise up the right.
const REEL_LANES = new Map<number, Lane>([
  [0, { col: LANE0, period: 24, speed: 0.3, phase: 15, sway: 0, inks: [RED, CYAN, PURPLE], legs: [4, 4, 5] }],
  [3, { col: LANE0 + 3 * LANE_GAP, period: 36, speed: -0.25, phase: 17, sway: 1, inks: [VIOLET, TEAL], legs: [5, 4] }],
]);
const lanes = new Map<number, Lane>();
function lane(n: number): Lane {
  let l = REEL_LANES.get(n) ?? lanes.get(n);
  if (!l) {
    const r = rng(31 + n * 7919);
    l = { col: LANE0 + n * LANE_GAP, period: 24 + 12 * r(), speed: (r() < 0.5 ? -1 : 1) * (0.2 + 0.15 * r()), phase: 36 * r(), sway: TAU * r() };
    lanes.set(n, l);
  }
  return l;
}
export function hash(a: number, b: number) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b, 0xc2b2ae35);
  h ^= h >>> 15;
  return (Math.imul(h, 0x27d4eb2f) ^ (h >>> 13)) >>> 0;
}

/** The small jellies whose cells fall in columns c0..c1 and rows r0..r1 (panel coordinates,
 *  any range, beyond the panel too) at time t in seconds. */
export function seaJellies(t: number, c0: number, c1: number, r0: number, r1: number, emit: Emit) {
  for (let n = Math.floor((c0 - LANE0 - 10) / LANE_GAP); n <= Math.ceil((c1 - LANE0 + 2) / LANE_GAP); n++) {
    const l = lane(n);
    const behind = n === 1 || n === 2; // these columns sit behind the big jelly
    const base = l.phase + l.speed * t;
    for (let k = Math.floor((r0 - 10 - base) / l.period); k <= Math.ceil((r1 + 1 - base) / l.period); k++) {
      const h = hash(n, k);
      const nth = ((k % 6) + 6) % 6; // reel lanes cycle 3 or 2 looks; 6 covers both
      const ink = l.inks ? l.inks[nth % l.inks.length] : INKS[h % INKS.length];
      const height = SPRITE.length + (l.legs ? l.legs[nth % l.legs.length] : 4 + ((h >>> 8) & 1));
      const top = base + k * l.period + 0.5 * Math.sin(0.7 * t + 2.3 * k + n);
      const left = l.col + 1.2 * Math.sin(0.21 * t + l.sway + k);
      for (let r = 0; r < height; r++) {
        const row = Math.round(top + r);
        let b = r < SPRITE.length ? 0.62 : 0.62 - 0.07 * (r - SPRITE.length);
        if (behind) {
          const d = row < 0 ? -row : row - (ROWS - 1);
          if (d <= 0) continue;
          b *= Math.min(1, d / FADE_ROWS);
        }
        const cr = ink[0] * b, cg = ink[1] * b, cb = ink[2] * b;
        if (r < SPRITE.length) {
          const line = SPRITE[r];
          for (let x = 0; x < 8; x++) if (line[x] !== ' ') emit(Math.round(left + x), row, line.charCodeAt(x), cr, cg, cb);
        } else {
          for (let leg = 0; leg < LEGS.length; leg++) emit(Math.round(left + LEGS[leg]), row, Math.sin(2.2 * t - 1.3 * r + 1.7 * leg) > 0 ? PAREN_L : PAREN_R, cr, cg, cb);
        }
      }
    }
  }
}

/** Everything at time t: seconds since the piece appeared. Nothing wraps; after the opening
 *  the colours, glints and fireworks repeat every CYCLE while the body sways on. */
export function render(time: number): Frame {
  const t = Math.max(time, 0);
  depth.fill(Infinity);
  frame.glyph.fill(0);
  grow = smooth(t / 1.4);
  curl = CURL + (Math.PI * 0.96 - CURL) * (1 - smooth((t - 1.6) / 1.4));
  change = Math.floor((t - T_LIGHT) / PERIOD); // how many waves have set off
  oldP = pal(change);
  newP = pal(change + 1);
  wave = change >= 0 ? (t - T_LIGHT - change * PERIOD) * WAVE_SPEED : -9.0;

  drawBell(t);
  drawArms(t);
  drawTentacles(t);
  drawMotes(t);
  const stars = glints(t);
  const live = sparks(t);
  flares(t);

  frame.sparks = live + stars;
  frame.beats = Math.max(1, Math.floor((t - T_BEAT) / PERIOD) + 1);
  frame.tentacles = TENT_T0.reduce((n, t0) => n + (t >= t0 ? 1 : 0), 0);
  frame.colours = change < 0 ? 0 : newP;
  return frame;
}
