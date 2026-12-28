/*
 * San Francisco by night from Treasure Island. The order and the heights are the real ones (the
 * bearings run from 154 degrees at Yerba Buena Island to 285 at Alcatraz), drawn closer together so
 * that a square window holds everything from a Bay Bridge tower to the Golden Gate.
 */
import { hash, smooth } from '../jellyfish/scene';
import { BEAT_MS, crown, nightOf } from '../sfmta/vendor/crown.js';
import { sfClock } from '../sfmta/vendor/sftime.js';
import { clamp, KIND, put, type RGB, type Sheet } from './marks';

export const SHORE = 650; // y of the waterline, in the units of the reel's 720 x 732 panel
const rnd = (a: number, b: number) => hash(a, b) / 4294967296;
const TAU = Math.PI * 2;
const LEAF: RGB = [0.34, 0.56, 0.46], WARM: RGB = [1, 0.82, 0.55], COOL: RGB = [0.72, 0.86, 1], STEEL: RGB = [0.36, 0.5, 0.72], RED: RGB = [1, 0.2, 0.12], PALE: RGB = [0.95, 0.93, 0.86];
export const ORANGE: RGB = [0.95, 0.33, 0.16]; // International Orange

let drawing: Sheet | undefined; // scratch used only while raise() builds a skyline
const hides: ((x: number, h: number) => boolean)[] = []; // what already stands in front, by x and height
const inFront = (x: number, h: number) => hides.some(s => s(x, h));
/** Heights are measured up from the water. */
function mark(x: number, h: number, kind: number, size: number, angle: number, c: RGB, a: number) {
  if (!inFront(x, h)) put(drawing!, x, SHORE - h, kind, size, angle, c, a);
}
function line(x0: number, h0: number, x1: number, h1: number, c: RGB, a: number, gap = 5.4) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, h1 - h0) / gap)), angle = Math.atan2(h0 - h1, x1 - x0);
  for (let i = 0; i < n; i++) mark(x0 + (x1 - x0) * (i + 0.5) / n, h0 + (h1 - h0) * (i + 0.5) / n, KIND.bar, gap * 0.84, angle, c, a);
}

// ---- the Bay Bridge ----------------------------------------------------------------------------
const TOWERS = [70, -95, -320, -500]; // the last is nearest us, by Yerba Buena Island
const ENDS = [172, -207, -640]; // Rincon Hill, the anchorage in the middle, the island
const near = (x: number) => Math.max(0, 70 - x);
export const deck = (x: number) => 27 + 0.045 * near(x) - 6 * clamp((x - 70) / 102);
const top = (x: number) => 88 + 0.07 * near(x);
/** Height of the main cable at x. */
function cable(x: number) {
  const posts = [...TOWERS, ...ENDS].sort((a, b) => a - b), i = posts.findIndex(p => p >= x);
  if (i < 1) return 0;
  const l = posts[i - 1], r = posts[i], u = (x - l) / (r - l), at = (p: number) => (TOWERS.includes(p) ? top(p) : deck(p) + 3);
  const slack = TOWERS.includes(l) && TOWERS.includes(r) ? top(x) - deck(x) - 5 : 9;
  return at(l) + (at(r) - at(l)) * u - slack * 4 * u * (1 - u);
}
export interface BayLight { x: number; h: number }
function bayBridge(x0: number) {
  const from = Math.max(ENDS[2] + 0.01, x0 - 20);
  const bayLights: BayLight[] = [];
  for (let x = from; x < ENDS[0]; x += 5.4) {
    line(x, cable(x), Math.min(ENDS[0], x + 5.4), cable(Math.min(ENDS[0], x + 5.4)), STEEL, 0.75);
    line(x, deck(x), x + 5.4, deck(x + 5.4), STEEL, 0.7);
    line(x, deck(x) - 5, x + 5.4, deck(x + 5.4) - 5, STEEL, 0.4);
  }
  for (let x = Math.ceil(from / 27) * 27; x < ENDS[0]; x += 27) mark(x, deck(x) + 3, KIND.plus, 4.6, 0, PALE, 0.8);
  for (let x = Math.ceil(from / 6.6) * 6.6; x < ENDS[0] - 8; x += 6.6) for (let h = deck(x) + 6; h < cable(x) - 2; h += 5.6) bayLights.push({ x, h });
  for (const x of TOWERS) {
    if (x < x0 - 20) continue;
    const s = top(x) / 88, w = 4.6 * s;
    for (const side of [-1, 1]) line(x + side * w * 1.25, 0, x + side * w, top(x), COOL, 0.75, 6.5);
    for (let h = deck(x) + 8; h < top(x) - 11 * s; h += 13 * s) { line(x - w, h, x + w, h + 11 * s, STEEL, 0.6, 4); line(x + w, h, x - w, h + 11 * s, STEEL, 0.6, 4); }
    line(x - w, top(x), x + w, top(x), COOL, 0.8, 4);
  }
  if (ENDS[1] > x0) for (let h = 2; h < deck(ENDS[1]); h += 5) line(ENDS[1] - 9, h, ENDS[1] + 9, h, STEEL, 0.35, 5); // the anchorage
  if (x0 < ISLE) yerbaBuena(x0);
  return bayLights;
}

export const ISLE = -598; // where Yerba Buena Island comes down to the water
/** Height of the island at x: wooded, well above the road, with a bluff on the city side. */
export const isle = (x: number) => (108 * smooth((x + 890) / 140) - 30 * smooth((x + 750) / 105) + 2.5 * Math.sin(x * 0.11) + 1.5 * Math.sin(x * 0.31)) * (1 - smooth((x + 640) / (ISLE + 640)));
/** The island the bridge runs into, by a tunnel through its middle. */
function yerbaBuena(x0: number) {
  const mouth = ENDS[2], road = deck(mouth), wide = 8, spring = road + 5;
  const clear = (x: number, h: number) => (x > mouth ? Math.abs(h - deck(x) + 1) > 7 : x < mouth - 2 * wide - 3 || h < road - 9 || h > spring + wide + 4);
  // the tunnel's mouth, lit from inside
  for (const x of [mouth, mouth - 2 * wide]) line(x, road - 5, x, spring, PALE, 0.95, 4);
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * k / 6, b = Math.PI * (k + 1) / 6, x = mouth - wide;
    line(x + wide * Math.cos(a), spring + wide * Math.sin(a), x + wide * Math.cos(b), spring + wide * Math.sin(b), PALE, 0.95, 4.2);
  }
  for (let x = mouth - 2 * wide + 3; x < mouth - 1; x += 3.4) for (let h = road - 3; h < spring + 5; h += 3.6) mark(x, h, KIND.dot, 2.2, 0, WARM, 0.75);
  for (let x = Math.max(-890, x0 - 10); x < ISLE; x += 4.6) {
    const top = isle(x), i = Math.round(x * 10) + 20000;
    if (top > 5) for (const s of [-1, 1]) if (clear(x, top)) mark(x + s * 1.3, top + 1.5 * rnd(i, 1), KIND.bar, 4.4, Math.PI / 2 - s * 0.5, LEAF, 0.6); // treetops against the sky
    for (let h = 4; h < top - 5; h += 6.2) {
      const k = rnd(i, Math.round(h * 7)), px = x + 3 * (rnd(i, Math.round(h * 7) + 1) - 0.5);
      if (!clear(px, h)) continue;
      if (k < 0.07) mark(px, h, KIND.dot, 2, 0, k < 0.055 ? WARM : COOL, 0.75);
      else if (k < 0.55) mark(px, h + 5 * (rnd(i, Math.round(h * 7) + 2) - 0.5), KIND.bar, 3.6, Math.PI / 2 + (k < 0.3 ? 0.55 : -0.55), LEAF, 0.2 + 0.5 * k);
    }
    if (rnd(i, 3) < 0.6) mark(x, 2, KIND.dot, 2, 0, WARM, 0.7); // houses along the shore
  }
  hides.push((x, h) => h < isle(x));
}

// ---- hills, blocks and landmarks ---------------------------------------------------------------
function hill(x: number, half: number, high: number, seed: number, x0: number, x1: number, lights = 0.16) {
  if (x + half < x0 || x - half > x1) return;
  const at = (px: number) => high * smooth(1 - Math.abs(px - x) / half) * (0.9 + 0.1 * Math.sin(px * 0.13 + seed));
  for (let px = x - half; px < x + half; px += 5) {
    line(px, at(px), px + 5, at(px + 5), [0.3, 0.42, 0.5], 0.34, 5);
    for (let h = 3; h < at(px) - 3; h += 5) if (rnd(Math.round(px) + seed, Math.round(h)) < lights) mark(px + 3 * rnd(seed, Math.round(px + h)), h, KIND.dot, 1.7, 0, rnd(Math.round(px), 3) < 0.7 ? WARM : COOL, 0.42);
  }
  hides.push((px, h) => Math.abs(px - x) < half && h < at(px));
}
interface Block { lit?: number; edge?: number; tone?: RGB; crest?: boolean; gapX?: number; gapY?: number; bright?: number }
function block(x: number, w: number, high: number, seed: number, { lit = 0.42, edge = 0.32, tone = WARM, crest = false, gapX = 4.2, gapY = 5, bright = 0.5 }: Block = {}) {
  const l = x - w / 2, r = x + w / 2;
  line(l, 0, l, high, STEEL, edge, 6);
  line(r, 0, r, high, STEEL, edge, 6);
  line(l, high, r, high, STEEL, edge * 1.2, 4.5);
  if (crest) line(l + 1, high - 4, r - 1, high - 4, tone, bright, 4);
  const n = Math.max(1, Math.round((w - 3) / gapX));
  for (let h = 5; h < high - (crest ? 8 : 4); h += gapY) for (let i = 0; i < n; i++) {
    const k = rnd(seed * 31 + i, Math.round(h * 3));
    if (k < lit) mark(l + (i + 0.5) * w / n, h, KIND.dot, 1.9, 0, k < lit * 0.25 ? COOL : tone, bright * (0.55 + 0.9 * k / lit));
  }
  hides.push((px, h) => px > l - 1 && px < r + 1 && h < high + 1);
}

const CROWN = { x: 253, w: 27, high: 118, rows: [[1, 4], [0, 6], [0, 6], [0, 6], [0, 6], [0, 6]] as [number, number][] };
function salesforceTower() {
  const { x, w, high } = CROWN, half = (h: number) => w / 2 * (1 - 0.13 * (h / high) ** 2) * (h > high * 0.93 ? Math.sqrt(Math.max(0, 1 - ((h - high * 0.93) / (high * 0.07)) ** 2)) * 0.55 + 0.45 : 1);
  for (let h = 0; h < high; h += 6) for (const s of [-1, 1]) line(x + s * half(h), h, x + s * half(Math.min(high, h + 6)), Math.min(high, h + 6), COOL, 0.62, 6);
  line(x - half(high), high, x + half(high), high, COOL, 0.6, 4);
  for (let h = 5; h < high * 0.74; h += 5) for (let i = -3; i <= 3; i++) if (rnd(i + 50, h) < 0.62) mark(x + i * half(h) / 3.8, h, KIND.bar, 2.9, Math.PI / 2, i % 2 ? COOL : WARM, 0.36 + 0.24 * rnd(h, i + 9));
  hides.push((px, h) => Math.abs(px - x) < half(Math.min(high, h)) + 1 && h < high + 1);
}
function transamericaPyramid() {
  const x = 414, base = 19, high = 122, half = (h: number) => base * (1 - h / high) + 0.6;
  for (let h = 0; h < high - 2; h += 5.6) for (const s of [-1, 1]) line(x + s * half(h), h, x + s * half(h + 5.6), h + 5.6, PALE, 0.85, 5.6);
  for (let h = 6; h < high * 0.78; h += 4.6) for (let i = -4; i <= 4; i++) { const px = x + i * 4; if (Math.abs(px - x) < half(h) - 2 && rnd(i + 80, Math.round(h * 2)) < 0.6) mark(px, h, KIND.dot, 1.9, 0, WARM, 0.55); }
  for (const s of [-1, 1]) line(x + s * (half(62) + 2.4), 58, x + s * (half(86) + 2.4), 92, PALE, 0.6, 5.6); // the wings
  mark(x, high + 1, KIND.star, 6, 0, [1, 1, 0.95], 1);
  hides.push((px, h) => h < high && Math.abs(px - x) < half(h) + 1);
}
function ferryBuilding() {
  const x = 316;
  for (let px = x - 40; px <= x + 40; px += 4.4) { mark(px, 3.5, KIND.bar, 3.6, Math.PI / 2, WARM, 0.85); mark(px, 8.5, KIND.dot, 1.8, 0, WARM, 0.6); }
  line(x - 42, 11.5, x + 42, 11.5, PALE, 0.55, 4.4);
  for (const s of [-1, 1]) { line(x + s * 4, 11, x + s * 4, 33, PALE, 0.95, 5); line(x + s * 2.6, 33, x + s * 2.2, 40, PALE, 0.9, 4); line(x + s * 2.2, 40, x, 47, PALE, 0.9, 4); }
  mark(x, 26, KIND.ring, 5.4, 0, PALE, 0.95);
  line(x - 4, 33, x + 4, 33, PALE, 0.8, 4);
  hides.push((px, h) => (Math.abs(px - x) < 43 && h < 12.5) || (Math.abs(px - x) < 5 && h < 41));
}
function coitTower() {
  const x = 508, ground = 38;
  for (const s of [-1, 0, 1]) line(x + s * 3.6, ground, x + s * 3.3, ground + 27, [1, 0.9, 0.7], s ? 1 : 0.55, 5);
  line(x - 4.4, ground + 28, x + 4.4, ground + 28, [1, 0.9, 0.7], 1, 4);
  for (const i of [-1, 0, 1]) mark(x + i * 2.8, ground + 31, KIND.dot, 2, 0, WARM, 0.9);
  hides.push((px, h) => Math.abs(px - x) < 5 && h > ground - 4 && h < ground + 32);
  hill(x, 62, 42, 11, -1e4, 1e4, 0.34);
}
function goldenGate() {
  const towers = [640, 702], high = 44, road = 13, l = 600, r = 742;
  const sag = (x: number) => x < towers[0] ? road + (high - road) * ((x - l) / (towers[0] - l)) ** 1.5 : x > towers[1] ? road + (high - road) * ((r - x) / (r - towers[1])) ** 1.5 : road + 3 + (high - road - 3) * ((x - 671) / 31) ** 2;
  for (const x of towers) {
    for (const s of [-1, 1]) line(x + s * 2.6, 0, x + s * 2.1, high, ORANGE, 1, 5);
    for (const h of [20, 28, 36, high]) line(x - 2.4, h, x + 2.4, h, ORANGE, 0.95, 4.6);
  }
  for (let x = l; x < r; x += 4) {
    line(x, sag(x), x + 4, sag(x + 4), ORANGE, 0.8, 4);
    line(x, road, x + 4, road, ORANGE, 0.75, 4);
    if (sag(x) > road + 6) line(x, road + 1, x, sag(x) - 1, ORANGE, 0.24, 5);
  }
  for (let x = l + 6; x < r; x += 12) mark(x, road + 2, KIND.dot, 1.8, 0, WARM, 0.9);
}
const ROCK = 806;
function alcatraz() {
  for (const s of [-1, 1]) line(ROCK - 12 + s * 1.5, 19, ROCK - 12 + s * 1.1, 34, PALE, 0.8, 4);
  hides.push((px, h) => Math.abs(px - ROCK + 12) < 2 && h > 16 && h < 35);
  block(ROCK + 6, 26, 24, 61, { lit: 0.3, gapY: 4.4 });
  hill(ROCK, 46, 19, 17, -1e4, 1e4, 0.12);
}

function sutroTower() {
  const x = 336, ground = 47, waist = 86, high = 112;
  for (const s of [-1, 0, 1]) {
    line(x + s * 9, ground, x + s * 3.4, waist, [0.95, 0.5, 0.38], 0.8, 5);
    line(x + s * 3.4, waist, x + s * 6, high - (s ? 5 : 0), [0.95, 0.5, 0.38], 0.8, 5);
  }
  for (const [h, w] of [[62, 6.4], [waist, 4], [97, 4.6]]) line(x - w, h, x + w, h, [0.95, 0.6, 0.5], 0.7, 4);
  hill(x + 14, 110, 50, 23, -1e4, 1e4, 0.2);
}

/** Raises the skyline between two x's. Nearest first: what is laid down hides what comes after. */
export function raise(city: Sheet, x0: number, x1: number) {
  drawing = city;
  city.count = 0;
  const bayLights = bayBridge(x0);
  ferryBuilding();
  salesforceTower();
  transamericaPyramid();
  block(222, 15, 92, 5, { tone: COOL, lit: 0.55, bright: 0.42 }); // 181 Fremont
  line(222, 92, 225, 108, COOL, 0.6, 5);
  block(368, 31, 96, 7, { lit: 0.66, crest: true, gapX: 3.9, gapY: 4.4 }); // 555 California
  block(191, 15, 70, 9, { lit: 0.36, tone: COOL }); // One Rincon Hill
  block(208, 12, 55, 12);
  for (const [x, h] of [[286, 61], [303, 54], [334, 60], [349, 50]]) block(x, 13, h, x, { lit: 0.5, edge: 0.26 }); // Embarcadero Center
  coitTower();
  goldenGate();
  alcatraz();
  sutroTower();
  // the rest of downtown fills in behind, stepping down to Russian Hill and the Marina
  for (let x = 178; x < 600; x += 11) {
    const h = 24 + 34 * smooth((x - 170) / 60) * (1 - smooth((x - 400) / 90)) + 26 * rnd(Math.round(x), 41) * (x < 460 ? 1 : 0.6);
    block(x + 5 * rnd(Math.round(x), 42), 8 + 6 * rnd(Math.round(x), 43), h * (x > 560 ? 0.5 : 1), Math.round(x) + 200, { edge: 0.18, lit: 0.34, bright: 0.38 });
  }
  hill(566, 74, 32, 29, x0, x1, 0.4);
  hill(760, 120, 34, 31, x0, x1, 0.06); // the Marin headlands
  hill(980, 170, 52, 37, x0, x1, 0.05);
  hill(1240, 190, 60, 41, x0, x1, 0.05); // Angel Island
  for (let x = -920; x > x0 - 40; x -= 46) if (rnd(Math.round(-x), 51) < 0.75) crane(x);
  for (let x = Math.ceil(x0 / 5.2) * 5.2; x < x1; x += 5.2) { // lights along the water all the way
    const k = rnd(Math.round(x * 5) + 9000, 5), town = x > 150 && x < 600 ? 1 : 0.4;
    if (k < 0.7 * town + 0.12) mark(x, 1.5 + 3 * rnd(Math.round(x), 6), KIND.dot, 2, 0, k < 0.2 ? COOL : k < 0.3 ? [1, 0.6, 0.25] : WARM, 0.75 * town + 0.1);
  }
  drawing = undefined;
  hides.length = 0;
  return bayLights;
}
/** A crane at the Port of Oakland, off to the left. */
function crane(x: number) {
  for (const s of [-5, 5]) line(x + s, 0, x + s, 30, PALE, 0.42, 5);
  line(x - 5, 30, x + 5, 30, PALE, 0.42, 5);
  line(x + 5, 30, x + 22, 46, PALE, 0.42, 5);
  line(x - 5, 30, x + 3, 40, PALE, 0.42, 5);
}

/** Red lights on high places: x, height, and how they blink (0 steady). */
const beacons = [[CROWN.x, CROWN.high + 5, 0], [225, 110, 2.6], [368, 99, 3.1], [336, 113, 1.9], [330, 108, 2.3], [342, 108, 2.1], [640, 47, 2.8], [702, 47, 2.4], [191, 73, 3.4], ...TOWERS.map(x => [x, top(x) + 4, 0])];
/** The lights that never hold still: the Bay Lights, the crown of Salesforce Tower, beacons, Alcatraz's lamp. */
export function lights(on: Sheet, t: number, ms: number, shores: [number, number], bayLights: BayLight[]) {
  for (const { x, h } of bayLights) { // slow shapes pass through 48,000 LEDs' worth of cable
    const v = Math.sin(x * 0.034 - t * 0.9) + Math.sin(x * 0.013 + h * 0.09 + t * 0.55) + 0.8 * Math.sin(h * 0.16 - t * 1.3 + x * 0.05);
    put(on, x, SHORE - h, KIND.dot, 2.1, 0, [0.93, 0.95, 1], 0.1 + 0.85 * smooth((v + 0.4) / 2.2));
  }
  const frames = crown(nightOf(sfClock(ms)), CROWN.rows), cell = 4;
  for (const run of frames[Math.floor(ms / BEAT_MS) % frames.length]) {
    const n = parseInt(run.color.slice(1), 16), c: RGB = [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    for (let i = run.cell; i < run.cell + run.cells; i++) put(on, CROWN.x + (i - 2.5) * cell * 0.92, SHORE - CROWN.high + 3 + run.row * 4, KIND.bar, 3.6, Math.PI / 2, c, 0.95);
  }
  for (const [x, h, every] of beacons) if (x > shores[0] - 10 && x < shores[1] + 10) put(on, x, SHORE - h, KIND.star, 5, 0, RED, every ? 0.25 + 0.75 * smooth(Math.sin(TAU * t / every + x) * 2) : 0.8);
  const turn = t % 5 / 5 * TAU, facing = Math.max(0, Math.cos(turn)); // a flash every five seconds, as the real one
  put(on, ROCK - 12, SHORE - 36, KIND.star, 5 + 5 * facing ** 24, 0, [1, 0.97, 0.85], 0.45 + 0.6 * facing ** 24);
  for (const s of [-1, 1]) for (let i = 1; i < 9; i++) put(on, ROCK - 12 + s * i * 6 * Math.abs(Math.sin(turn)), SHORE - 36, KIND.bar, 4.5, 0, [1, 0.97, 0.85], 0.34 * (1 - i / 9) * Math.abs(Math.sin(turn)) * (Math.sin(turn) * s > 0 ? 1 : 0.25));
}

const HULL: RGB = [0.5, 0.6, 0.75];
/** A ferry crosses now and then, and small boats have come out to watch. */
export function boats(on: Sheet, t: number, [x0, x1]: [number, number]) {
  const long = (x1 - x0 + 160) / 15, wait = t % (long + 45) - 6; // it is away for 45 s between crossings
  if (wait > 0 && wait < long) {
    const x = x1 + 80 - 15 * wait, y = SHORE + 17 + 0.5 * Math.sin(t * 0.9);
    for (let i = -5; i <= 5; i++) put(on, x + i * 5.2, y + 3, KIND.bar, 4.8, 0, HULL, 0.9);
    put(on, x - 29, y + 0.5, KIND.bar, 5, -0.7, HULL, 0.9);
    put(on, x + 28, y + 0.5, KIND.bar, 4.4, Math.PI / 2, HULL, 0.9);
    for (let i = -5; i <= 5; i++) put(on, x + i * 4.6, y - 1.6, KIND.dot, 2.4, 0, WARM, 1);
    for (let i = -3; i <= 4; i++) put(on, x + i * 4.6, y - 6, KIND.dot, 2.2, 0, WARM, 0.85);
    put(on, x - 9, y - 12, KIND.plus, 4, 0, PALE, 0.9);
    put(on, x - 29, y - 3, KIND.dot, 2.4, 0, RED, 0.9);
  }
  for (let i = Math.floor(x0 / 118); i <= x1 / 118; i++) {
    if (rnd(i + 700, 1) > 0.72) continue;
    const x = (i + 0.2 + 0.6 * rnd(i + 700, 2)) * 118 + 2 * Math.sin(t * 0.13 + i), y = SHORE + 34 + 26 * rnd(i + 700, 3) + 0.7 * Math.sin(t * 1.1 + i * 2);
    for (const k of [-1, 0, 1]) put(on, x + k * 4.4, y, KIND.bar, 4.2, k * -0.5, HULL, 0.75);
    if (rnd(i + 700, 4) < 0.6) { // under sail
      put(on, x + 0.5, y - 6, KIND.bar, 11, Math.PI / 2, PALE, 0.5);
      put(on, x + 3.6, y - 5.5, KIND.bar, 10, 1.05, PALE, 0.34);
    }
    put(on, x, y - (rnd(i + 700, 4) < 0.6 ? 13 : 5), KIND.dot, 2.6, 0, i % 3 ? WARM : [0.4, 1, 0.6], 0.95);
  }
}
