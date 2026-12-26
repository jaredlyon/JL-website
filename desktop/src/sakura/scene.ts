/*
 * ASCII Cherry Blossom, rebuilt from the sakura.py on screen in @leo.code.art's reel
 * (instagram.com/reels/DhGIcUczjRo). The editor shows the whole file, and spring() below is it line
 * for line, but the drawing is all in an `orchard` module the reel never opens. Those seven
 * functions are rebuilt from the frames: the wind, growth, blossom places, petals and stars are
 * measured from them.
 */
import { hash, smooth } from '../jellyfish/scene';
import { BLOSSOMS } from './blossoms';

export const COLS = 180; // the reel's 720 x 756 art panel in 4 x 6 px cells
export const ROWS = 126;

/** Every letter the piece uses; `letters` holds places in this string, 0 = empty. */
export const GLYPHS = ' ·•+-|:;il]/\\()VXYnzsrOSN%m8#@';
const L = (ch: string) => GLYPHS.indexOf(ch);
/** Every colour the piece uses; `rgb` holds places in this list. */
export const INKS = [
  '#2c2021', '#4c3837', '#70524e', '#906b61', '#ab8370', '#c49b83', // wood, dark to light
  '#94304f', '#b24868', '#cb627f', '#de7d97', '#ea96ab', '#f3abbc', '#f9c0cd', '#fcd5de', '#feeaef', '#ffffff', // blossom
  '#3a3a3d', '#5a5a5e', '#7a7a7e', '#9a9a9e', '#bcbcbf', '#dededf', '#ffffff', // stars, buds and growing tips
  '#3a111b', '#64202f', '#93384c', '#c0617a', // petals fading on the ground
];
const WOOD = 0, PINK = 6, GREY = 16, FALLEN = 23;

const clip = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const rand = (a: number, b: number) => hash(a, b) / 4294967296;
const pick = (from: number[], r: number) => from[Math.floor(r * from.length)];
const glyphs = (s: string) => Array.from(s, L);

// ---- the cells on show: any window onto the panel's grid, beyond its edges too -------------
export interface Tree { letters: Uint8Array; rgb: Uint8Array; col: number; row: number; cols: number; rows: number }
const tree: Tree = { letters: new Uint8Array(0), rgb: new Uint8Array(0), col: 0, row: 0, cols: 0, rows: 0 };
export function view(col: number, row: number, cols: number, rows: number) {
  Object.assign(tree, { letters: new Uint8Array(cols * rows), rgb: new Uint8Array(cols * rows), col, row, cols, rows });
}
/** Writes a cell; `behind` leaves whatever is already there. */
function put(col: number, row: number, letter: number, ink: number, behind = false) {
  const c = col - tree.col, r = row - tree.row;
  if (c < 0 || c >= tree.cols || r < 0 || r >= tree.rows) return;
  const i = r * tree.cols + c;
  if (behind && tree.letters[i]) return;
  tree.letters[i] = letter;
  tree.rgb[i] = ink;
}

// ---- growth and breeze ---------------------------------------------------------------------
const FORK_C = 86, FORK_R = 88, BASE_R = 120;
const TRUNK = (BASE_R - FORK_R) * 6; // px of growth from the ground to the fork
const T_FORK = 1.75;
const FULL = 620; // everything is open well before this

/** How far the tree has grown, in px from the ground: up the trunk, then out from the fork,
 *  slowing as it goes. */
function growth(t: number) {
  if (t < T_FORK) return Math.min(TRUNK, 120 * t);
  return Math.min(FULL, TRUNK + (Math.sqrt(4.62e-5 + 1.155e-4 * (t - T_FORK)) - 0.0068) / 5.77e-5);
}

type Wind = (col: number, row: number) => number;
/** How many columns the wind moves a spot: a gust every 4 s, crossing from left to right,
 *  strongest at the crown and nothing at the trunk. */
function breeze(t: number): Wind {
  return (col, row) => 3.8 * (1 - clip((row - 22) / 78, 0, 1) ** 1.7) * Math.sin(Math.PI / 2 * (t - 2.4 - 0.6 * (col - 14) / 150));
}

// ---- the tree's plan: each blossom hangs on the nearest one closer to the fork -------------
interface Bud { col: number; row: number; tone: number; reach: number; parent: number; width: number }
const reachOf = (col: number, row: number) => TRUNK + Math.hypot((col - FORK_C) * 4, (row - FORK_R) * 6);
const buds: Bud[] = [];
for (let i = 0; i < BLOSSOMS.length; i += 3) {
  const col = BLOSSOMS[i], row = BLOSSOMS[i + 1];
  let parent = -1, near = Infinity;
  buds.forEach((b, j) => {
    const d = Math.hypot((b.col - col) * 4, (b.row - row) * 6);
    if (d < near) { near = d; parent = j; }
  });
  if (reachOf(col, row) - TRUNK < 60) parent = -1; // the first ones grow from the fork itself
  buds.push({ col, row, tone: BLOSSOMS[i + 2], reach: reachOf(col, row), parent, width: 1 });
}
for (let i = buds.length - 1; i >= 0; i--) if (buds[i].parent >= 0) buds[buds[i].parent].width += buds[i].width;
for (const b of buds) b.width = 4 * Math.sqrt(b.width / buds.length); // a limb is as thick as what it carries

// ---- wood ----------------------------------------------------------------------------------
// left and right edge of the trunk every 4 rows, from the fork down to the ground
const EDGES = [[71, 95], [79, 94], [81, 92], [82, 92], [83, 93], [83, 93], [81, 91], [80, 91], [78, 92]];
const BAR = L('|'), COLON = L(':'), SLASH = L('/'), BACK = L('\\'), DASH = L('-');
const KNOTS = glyphs('/\\/\\il]:');
const TIP = glyphs('#8@%');
const TIP_PX = 16; // the growing end is white-hot this far back

function wood(col: number, row: number, letter: number, shade: number, stage: number, reach: number) {
  if (reach > stage) return;
  if (stage - reach < TIP_PX) put(col, row, pick(TIP, rand(col, row)), GREY + 5 + (stage - reach < 10 ? 1 : 0));
  else put(col, row, letter, WOOD + clip(Math.round(shade), 0, 5));
}

function branches(_t: number, stage: number, wind: Wind): Tree {
  tree.letters.fill(0);
  for (const b of buds) {
    const from = b.parent < 0 ? { col: FORK_C + clip((b.col - FORK_C) * 0.3, -6, 5), row: FORK_R + 3 } : buds[b.parent];
    const dc = b.col - from.col, dr = b.row - from.row;
    const steps = Math.ceil(Math.max(Math.abs(dc), Math.abs(dr))) * 2 || 1;
    const slope = Math.abs(dr) * 6 > Math.abs(dc) * 12 ? BAR : Math.abs(dc) * 4 > Math.abs(dr) * 18 ? DASH : dc * dr < 0 ? SLASH : BACK;
    const half = Math.floor(b.width / 2 + 0.5);
    for (let k = 0; k <= steps; k++) {
      const c = from.col + dc * k / steps, r = from.row + dr * k / steps;
      const reach = reachOf(c, r);
      if (reach > stage) break;
      const at = Math.round(c + wind(c, r));
      for (let w = -half; w <= half; w++) wood(at + w, Math.round(r), slope, 0.6 + b.width * 0.7, stage, reach);
    }
  }
  for (let row = FORK_R; row < BASE_R; row++) {
    const k = (row - FORK_R) / 4, i = Math.floor(k), f = k - i;
    const left = EDGES[i][0] + (EDGES[i + 1][0] - EDGES[i][0]) * f, right = EDGES[i][1] + (EDGES[i + 1][1] - EDGES[i][1]) * f;
    const mid = (left + right) / 2, half = (right - left) / 2;
    const notch = 3.5 - (row - FORK_R); // the fork opens between its two limbs
    for (let col = Math.round(left); col <= Math.round(right); col++) {
      if (Math.abs(col - 84) < notch) continue;
      const u = (col - mid) / half; // -1 at the left edge, 1 at the right
      const h = rand(col * 3 + 1, row * 7 + 5);
      // the bark's grain: straight cords, broken by knots down the middle
      const letter = h < 0.34 - 0.3 * u * u ? pick(KNOTS, h * 2.9) : rand(col, 77) < 0.55 ? BAR : COLON;
      const shade = 3.2 - 1.7 * (u - 0.25) ** 2 + (h - 0.5) - 1.8 * smooth((row - 114) / 6);
      wood(Math.round(col + wind(col, row)), row, letter, shade, stage, (BASE_R - row) * 6 + 14 * u * u);
    }
  }
  // roots, spreading into the dark
  for (let d = -17; d <= 17; d++) {
    const far = Math.abs(d) / 17, h = rand(d, 991);
    if (h > far * 0.4) wood(85 + d, BASE_R, h < 0.7 ? DASH : COLON, 2 - 2 * far, stage, 60 * far);
    if (h < 0.75 && far > 0.25) wood(85 + Math.round(d * 1.15), BASE_R + 1, d < 0 ? SLASH : BACK, 1.6 - 1.6 * far, stage, 70 * far);
  }
  return tree;
}

// ---- blossom -------------------------------------------------------------------------------
const PALE = glyphs('8#%@S•mN'), ROSE = glyphs('XVXn•sXzOYV•'), DEEP = glyphs('VX•rYz');
const UNFOLD = 28; // px of growth from bud to full colour

/** How open each blossom is, 0 to 1. */
function unfold(stage: number) {
  return (b: Bud) => clip((stage - b.reach) / UNFOLD, 0, 1);
}

function flowers(_tree: Tree, bloom: (b: Bud) => number, wind: Wind) {
  buds.forEach((b, n) => {
    const open = bloom(b);
    if (open <= 0) return;
    const at = b.col + Math.round(wind(b.col, b.row));
    const rx = 4.7 * (0.6 + 0.4 * open), ry = 2.4 * (0.7 + 0.3 * open);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1) continue;
        const h = rand(n * 64 + dx, dy * 97 + n), g = rand(dx * 31 + n, n * 5 + dy);
        const tone = clip(b.tone + (h - 0.5) * 3 - dy * 0.5 + 0.9 - 2.2 * ((dx / rx) ** 2 + (dy / ry) ** 2) ** 2, 0, 9);
        const letter = pick(tone > 6.8 ? PALE : tone > 2 ? ROSE : DEEP, g);
        // a bud is grey, whitens, then takes its colour
        if (open < 0.55) put(at + dx, b.row + dy, letter, GREY + clip(Math.round(2.4 + 5 * open + h), 2, 6));
        else put(at + dx, b.row + dy, letter, PINK + Math.round(tone));
      }
    }
  });
}

// ---- petals: once the crown is full they let go of its outer blossoms, ride the gusts down
// and fade where they land -------------------------------------------------------------------
const T_PETALS = 7.5;
const PETALS = 400;
const FALL_MAX = 9, REST = 2.4; // seconds in the air, then on the ground
const GUST = 15, DRIFT = 3; // columns a second: at a gust's height, and the steady push to the right
const BODY = glyphs('OVX%VO•X'), EDGE = glyphs('(/;\\)•');
// the blossoms with open air below or beside them
const OUTER = buds.filter(b =>
  !buds.some(o => Math.abs(o.col - b.col) < 5 && o.row > b.row + 2)
  || !buds.some(o => Math.abs(o.row - b.row) < 4 && o.col > b.col + 3)
  || !buds.some(o => Math.abs(o.row - b.row) < 4 && o.col < b.col - 3));

/** How far the gusts have carried something by time t; they blow the way the crown is leaning. */
const blown = (t: number) => DRIFT * t - GUST * 2 / Math.PI * Math.cos(Math.PI / 2 * (t - 2.7));

/** Where petal `id` is at time t, or null before its first fall and between falls. */
export function petal(id: number, t: number) {
  const life = FALL_MAX + REST + 2 * rand(id, 2); // each falls again and again, from somewhere new
  const begin = T_PETALS + life * rand(id, 1); // evenly spread, so they thicken until about 20 s and then hold steady
  const turn = Math.floor((t - begin) / life);
  if (turn < 0) return null;
  const t0 = begin + turn * life, age = t - t0;
  const seed = hash(id, turn + 10);
  const from = OUTER[Math.floor(rand(seed, 3) * OUTER.length)];
  const land = BASE_R - 3 + Math.floor(5 * rand(seed, 6));
  const speed = Math.max(7 + 5 * rand(seed, 7), (land - from.row) / FALL_MAX); // always lands before it goes round again
  const fall = Math.min(age, (land - from.row) / speed);
  const rest = age - fall;
  if (rest > REST) return null;
  const light = 0.35 + 1.3 * rand(seed, 8), phase = 6.3 * rand(seed, 9); // light ones are pushed further
  const start = from.col + breeze(t0)(from.col, from.row);
  const col = start + light * (blown(t0 + fall) - blown(t0)) + 1.8 * (Math.sin(2.4 * fall + phase) - Math.sin(phase));
  return { col, row: from.row + speed * fall, start, age, fall, rest, seed };
}

function sparks(_tree: Tree, t: number) {
  for (let id = 0; id < PETALS; id++) {
    const p = petal(id, t);
    if (!p) continue;
    const { age, fall, rest, seed } = p, col = Math.round(p.col), row = Math.round(p.row);
    const tone = 3 + Math.floor(6 * rand(seed, 11));
    const ink = rest > 0.5 ? FALLEN + 3 - clip(Math.floor((rest - 0.5) / 0.48), 0, 3) : PINK + (age < 0.25 ? 1 : tone);
    const spin = Math.floor(fall * 5) + seed % 7; // it tumbles until it lands
    put(col, row, pick(BODY, rand(seed, spin)), ink);
    const shape = rand(seed + 1, spin);
    if (shape < 0.55) put(col + (shape < 0.28 ? -1 : 1), row, pick(EDGE, shape / 0.55), ink);
    if (shape > 0.4 && shape < 0.7) put(col, row - 1, pick(BODY, (shape - 0.4) / 0.3), ink);
  }
}

// ---- stars: one in nine cells of sky, all the way to the window's edges --------------------
const DOT = L('·'), STAR = L('•'), PLUS = L('+');
function twinkle(shown: Tree, t: number) {
  const dawn = smooth(t / 0.6);
  for (let row = shown.row; row < shown.row + shown.rows; row++) {
    for (let col = shown.col; col < shown.col + shown.cols; col++) {
      const h = rand(col + 4096, row + 8192);
      if (h > 0.115) continue;
      const k = h / 0.115; // 0 for the few brightest
      const beat = Math.max(0, Math.sin(Math.PI * 2 * (t / (1.5 + 1.6 * rand(col, row + 50)) + rand(row, col + 90)))) ** 3;
      const glow = dawn * (k < 0.5 ? 0.35 + 0.65 * beat : 0.05 + 0.45 * rand(col, row) + 0.15 * beat);
      const ink = GREY + clip(Math.round(6 * glow), 0, 6);
      if (k < 0.07 && glow > 0.7) { // the brightest flare into a cross
        put(col, row, PLUS, GREY + 6, true);
        for (const s of [-1, 1]) {
          put(col + s, row, DASH, ink - 3, true);
          put(col, row + s, BAR, ink - 3, true);
        }
      } else put(col, row, glow > 0.6 ? STAR : DOT, ink, true);
    }
  }
}

/** Everything at time t, in seconds since the piece appeared. The reel is cut at 20 s; here the
 *  tree grows once and then the wind, petals and stars carry on without a seam. */
export function spring(t: number): Tree {
  const stage = growth(t);
  const wind = breeze(t);
  const tree = branches(t, stage, wind);
  const bloom = unfold(stage);
  flowers(tree, bloom, wind);
  sparks(tree, t);
  twinkle(tree, t);
  return tree;
}
