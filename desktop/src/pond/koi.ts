/*
 * The pond's koi: sixteen individuals, and how they swim. Each one's pattern is grown from its own
 * seed by the rules of its variety (after the winners of the 2025 BKKS National Koi Show), so no two
 * share a coat or a size. They wander in from the edges, a few at a time, until all have been through.
 */
import { hash, rng, smooth } from '../jellyfish/scene';
import { splash } from './ripples';

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hash2 = (a: number, b: number) => hash(a, b) / 4294967296;
export type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---- the cast ------------------------------------------------------------------------------
type Variety = 'tancho' | 'sanke' | 'kohaku' | 'showa' | 'shiro utsuri' | 'benigoi' | 'karashigoi' | 'yamabuki ogon' | 'platinum ogon' | 'ki matsuba' | 'asagi';
export interface Koi { variety: Variety; seed: number; len: number; wid: number; taper: number; tail: number; coat: Float32Array; fin: RGB; finBase: RGB }
// variety, length in panel widths (a young one is 0.17, the jumbo 0.41), seed
const ROLL: [Variety, number, number][] = [
  ['tancho', 0.36, 3], ['sanke', 0.39, 11], ['kohaku', 0.3, 5], ['kohaku', 0.19, 23], ['shiro utsuri', 0.27, 7], ['ki matsuba', 0.32, 2],
  ['showa', 0.34, 19], ['yamabuki ogon', 0.22, 8], ['platinum ogon', 0.29, 4], ['karashigoi', 0.41, 6], ['sanke', 0.21, 31], ['shiro utsuri', 0.17, 42],
  ['benigoi', 0.25, 9], ['asagi', 0.31, 10], ['kohaku', 0.35, 57], ['showa', 0.24, 64],
];
/** Who swims with whom, in the order they first come by: most alone, some in a loose pair or three. */
const SHOALS = [[0], [1], [2, 3], [6], [9], [13], [4], [7, 8], [14], [5], [10, 11, 12], [15]];

// ---- coats ---------------------------------------------------------------------------------
export const CS = 64, CQ = 24; // a coat is painted on a grid: nose to tail, flank to flank
const WHITE: RGB = [246, 236, 224], HI: RGB = [246, 66, 34], SUMI: RGB = [38, 40, 50];

/** Smooth noise, about -1 to 1. */
function noise(seed: number, x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  const at = (a: number, b: number) => hash2(a + seed * 131, b + seed * 17);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
  return (top + (low - top) * v) * 2 - 1;
}
type Patch = [s: number, q: number, ds: number, dq: number];
/** Patches spread from nose to tail with ragged, noise-eaten edges, as real ones are. */
function patches(r: () => number, n: number, from: number, to: number, ds: [number, number], dq: [number, number], stray: number): Patch[] {
  return Array.from({ length: n }, (_, i) => [
    from + (to - from) * (i + 0.5 + (r() - 0.5) * 0.7) / n, (r() - 0.5) * 2 * stray,
    ds[0] + (ds[1] - ds[0]) * r(), dq[0] + (dq[1] - dq[0]) * r(),
  ]);
}
function covered(list: Patch[], seed: number, s: number, q: number) {
  const rag = 0.65 * noise(seed, s * 15, q * 2.6) + 0.35 * noise(seed + 1, s * 34, q * 5);
  return list.some(([ps, pq, ds, dq]) => ((s - ps) / ds) ** 2 + ((q - pq) / dq) ** 2 < 1 + 0.75 * rag);
}

function paint(variety: Variety, seed: number, len: number, wid: number): Pick<Koi, 'coat' | 'fin' | 'finBase'> {
  const r = rng(seed * 7919), size = 1 + 0.25 * (r() - 0.5);
  let fin: RGB = [222, 214, 204], finBase = fin;
  let at: (s: number, q: number) => RGB;
  /** A pinecone net: every other scale is dark. */
  const net = (s: number, q: number) => ((Math.floor(s * len / 0.0145) + Math.floor((q + 1) * wid / 0.026)) & 1 ? 1 : 0);
  if (variety === 'tancho') {
    at = (s, q) => (((s - 0.135) / 0.07) ** 2 + (q / 0.62) ** 2 < 1 + 0.12 * noise(seed, s * 40, q * 4) ? HI : WHITE);
  } else if (variety === 'kohaku' || variety === 'sanke' || variety === 'showa') {
    const n = 2 + Math.floor(r() * 3), full = variety === 'kohaku' ? 1 : 1.2;
    const hi = patches(r, n, 0.07, 0.92, [0.3 / n * size * full, 0.44 / n * size * full], [0.75, 1.35], 0.42);
    const sumi = variety === 'sanke' ? patches(r, 7 + Math.floor(r() * 3), 0.24, 0.94, [0.025, 0.06], [0.28, 0.62], 0.7)
      : variety === 'showa' ? patches(r, 5, 0.04, 0.95, [0.045, 0.085], [0.55, 1.1], 0.55) : [];
    if (variety === 'showa') finBase = SUMI;
    at = (s, q) => (covered(sumi, seed + 50, s, q) ? SUMI : s > 0.05 && s < 0.94 && covered(hi, seed, s, q) ? HI : WHITE);
  } else if (variety === 'shiro utsuri') {
    const sumi = patches(r, 5 + Math.floor(r() * 2), 0.0, 0.96, [0.04, 0.085], [0.6, 1.2], 0.55);
    finBase = SUMI;
    at = (s, q) => (covered(sumi, seed + 50, s, q) ? SUMI : WHITE);
  } else if (variety === 'asagi') {
    fin = [214, 130, 96];
    at = (s, q) => (Math.abs(q) > 0.66 + 0.16 * noise(seed, s * 12, q) && s > 0.07 && s < 0.86 ? [214, 92, 54]
      : s < 0.13 ? [204, 212, 216] : net(s, q) ? [58, 82, 116] : [146, 172, 196]);
  } else {
    const [base, edge, scales] = ({
      benigoi: [[234, 66, 30], [196, 42, 22], 0.12], karashigoi: [[238, 178, 66], [204, 132, 42], 0.35],
      'yamabuki ogon': [[255, 214, 92], [240, 168, 52], 0.12], 'platinum ogon': [[236, 240, 238], [176, 184, 190], 0.2], 'ki matsuba': [[238, 206, 96], [196, 158, 58], 0.85],
    } as Record<string, [RGB, RGB, number]>)[variety];
    fin = mix(base, [230, 220, 200], 0.25);
    finBase = fin;
    at = (s, q) => { // a bright back, deeper flanks, and as much of a net as the variety shows
      const flesh = mix(base, edge, smooth((Math.abs(q) - 0.15) / 0.85));
      return s > 0.16 && net(s, q) ? mix(flesh, variety === 'ki matsuba' ? [72, 60, 34] : edge, scales) : flesh;
    };
  }
  const coat = new Float32Array((CS + 1) * (CQ + 1) * 3);
  for (let i = 0; i <= CS; i++) for (let j = 0; j <= CQ; j++) coat.set(at(i / CS, j / CQ * 2 - 1), (i * (CQ + 1) + j) * 3);
  return { coat, fin, finBase };
}
export const CAST: Koi[] = ROLL.map(([variety, len, seed]) => {
  const wid = len * (0.27 + 0.055 * hash2(seed, 77)) + 0.004; // some are slim, some stout
  return { variety, seed, len, wid, taper: 0.95 + 0.35 * hash2(seed, 78), tail: 0.28 + 0.1 * hash2(seed, 79), ...paint(variety, seed, len, wid) };
});
/** How wide a koi is, nose to tail, as a share of its widest. */
export const girth = (k: Koi, s: number) => 0.9 * (s < 0.3 ? (1 - (1 - s / 0.3) ** 2) ** 0.62 : 1 - 0.85 * ((s - 0.3) / 0.7) ** k.taper);

// ---- swimming ------------------------------------------------------------------------------
interface Stop { x: number; y: number; depth: number; rest: number }
export interface Swimmer {
  id: number; koi: Koi; x: number; y: number; heading: number; turn: number; speed: number; cruise: number; depth: number;
  phase: number; // of the tail's beat
  stops: Stop[]; rest: number; // seconds left to linger here
  look: number; bored: number; // seconds spent on the cursor, and until it is interesting again
  under: boolean; // deep enough down to break the surface when it comes up
  trail: [number, number][]; // where the nose has been, latest first
}
interface Rect { x0: number; y0: number; x1: number; y1: number }
const PANEL = 1.296; // the reel's panel, which about three koi share
const BANK = 0.13; // they keep out from under the bank

interface Shade { x: number; y: number; r: number }
let water: Rect = { x0: 0, y0: 0, x1: 1, y1: PANEL }, floating: Shade[] = [], shelter: Shade[] = [], waiting: number[][] = [], since = 0;
let random = rng(1);
export let swimmers: Swimmer[] = [];
/** Food on the water. `fall` is the seconds until it lands; what is not eaten sinks after a while. */
export let pellets: { x: number; y: number; fall: number; age: number }[] = [];
const SMELL = 0.9; // how far off a koi notices food

/** How many koi a window this size holds. A few are always left over to come in next. */
export const room = (r: Rect) => clamp(Math.round(1.3 * (r.x1 - r.x0) * (r.y1 - r.y0) / PANEL), 2, 12);

/** Empties the pond; it fills again when next told its shape. */
export function empty(seed: number) {
  random = rng(seed);
  swimmers = [];
  pellets = [];
  waiting = SHOALS.map(s => s);
}
/** Tells the koi what water is on show, and where the pads are. New water comes with koi in it. */
export function show(rect: Rect, pads: Shade[]) {
  const old = water, fresh = !swimmers.length;
  water = rect;
  floating = pads;
  shelter = pads.filter(p => p.x > rect.x0 + 0.1 && p.x < rect.x1 - 0.1 && p.y > 0.2 && p.y < rect.y1 - 0.1);
  for (let tries = 0; tries < 80 && swimmers.length < room(rect); tries++) {
    const x = rect.x0 + (0.12 + 0.76 * random()) * (rect.x1 - rect.x0), y = BANK + 0.1 + random() * (rect.y1 - BANK - 0.25);
    const wasOnShow = !fresh && x > old.x0 - 0.1 && x < old.x1 + 0.1 && y < old.y1 + 0.1;
    if (wasOnShow || swimmers.some(s => Math.hypot(s.x - x, s.y - y) < 0.3)) continue;
    enter({ x, y });
  }
  if (fresh) for (let i = 0; i < 90; i++) swim(1 / 30, null); // so they are mid-stroke when first seen
}

/** The next shoal in line swims in from an edge, or is already at `here`. */
function enter(here?: { x: number; y: number }) {
  const next = waiting.findIndex(shoal => !shoal.some(id => swimmers.some(s => s.id === id)));
  if (next < 0 || swimmers.length + waiting[next].length > room(water) + 3) return; // it waits for room, and nobody jumps the queue
  const [shoal] = waiting.splice(next, 1);
  waiting.push(shoal);
  const { x0, x1, y1 } = water, w = x1 - x0, between = (a: number, b: number) => a + (b - a) * random();
  // the bank runs along the top, so they come and go by the other three sides
  const gate = (side: number, out: number) => (side === 0 ? { x: x0 - out, y: between(0.25, y1 * 0.9) } : side === 1 ? { x: x1 + out, y: between(0.25, y1 * 0.9) } : { x: x0 + w * between(0.15, 0.85), y: y1 + out });
  const inSide = Math.floor(random() * 3), outSide = (inSide + 1 + Math.floor(random() * 2)) % 3;
  const start = here ?? gate(inSide, 0.02), far = gate(outSide, 0.75);
  const rises = random() < 0.45, cruise = between(0.075, 0.105);
  const stops: Stop[] = [0.3, 0.7].map(k => ({
    x: clamp(start.x + (far.x - start.x) * k + between(-0.3, 0.3), x0 + 0.18, x1 - 0.18), y: between(BANK + 0.12, y1 - 0.18), depth: between(0.08, 0.26), rest: 0,
  }));
  if (random() < 0.3 && shelter.length) { // sometimes it stops for a while in the shade of a pad
    const pad = shelter[Math.floor(random() * shelter.length)];
    stops[1] = { x: pad.x, y: pad.y, depth: 0.36, rest: between(3, 6) };
  }
  stops.push({ ...far, depth: between(0.25, 0.5), rest: 0 });
  shoal.forEach((id, i) => {
    const koi = CAST[id], apart = i ? 0.09 + 0.05 * random() : 0, a = i * 2.4 + random(); // companions keep a loose station
    const dx = apart * Math.cos(a), dy = apart * Math.sin(a), first = stops[0], heading = Math.atan2(first.y - start.y, first.x - start.x);
    const back = here ? i * 0.12 : i * 0.16, x = start.x + (here ? dx : inSide === 2 ? dx : 0) - Math.cos(heading) * back, y = Math.max(BANK + 0.05, start.y + (here ? dy : inSide === 2 ? 0 : dy) - Math.sin(heading) * back);
    swimmers.push({
      id, koi, x, y, heading, turn: 0, speed: cruise, cruise: cruise * (1 + 0.06 * i), depth: rises ? 0.55 : stops[0].depth, phase: random(),
      stops: stops.map(s => ({ ...s, x: s.x + dx, y: Math.max(BANK + 0.1, s.y + dy) })), rest: 0, look: 0, bored: 0, under: rises,
      trail: [[x, y], [x - Math.cos(heading) * koi.len * 1.5, y - Math.sin(heading) * koi.len * 1.5]],
    });
  });
  since = 0;
}

/** Scatters a pinch of food where the visitor clicked. */
export function feed(x: number, y: number) {
  for (let i = 0; i < 6; i++) {
    const a = random() * TAU, off = 0.06 * Math.sqrt(random());
    const p = { x: x + Math.cos(a) * off, y: Math.max(BANK + 0.03, y + Math.sin(a) * off), fall: 0.15 + 0.07 * i, age: 0 };
    for (const pad of floating) { // it rolls off the lily pads
      const dx = p.x - pad.x, dy = p.y - pad.y, d = Math.hypot(dx, dy), rim = pad.r + 0.02;
      if (d < rim) { p.x = pad.x + (d ? dx / d : 1) * rim; p.y = pad.y + (d ? dy / d : 0) * rim; }
    }
    pellets.push(p);
  }
  pellets = pellets.slice(-36);
}

/** Lets `dt` seconds pass. `cursor` is where the visitor is pointing, if anywhere. */
export function swim(dt: number, cursor: { x: number; y: number } | null) {
  since += dt;
  for (const p of pellets) {
    if (p.fall <= 0) p.age += dt;
    else if ((p.fall -= dt) <= 0) splash(p.x, p.y, 0.16, 1.4);
  }
  pellets = pellets.filter(p => p.age < 25);
  for (const s of swimmers) {
    const { koi } = s, stop = s.stops[0], tight = 0.05 + 0.42 * koi.len; // the closest it can turn
    let ax = stop ? stop.x - s.x : Math.cos(s.heading), ay = stop ? stop.y - s.y : Math.sin(s.heading), depth = stop?.depth ?? s.depth, pace = s.cruise;
    s.bored = Math.max(0, s.bored - dt);
    let food: (typeof pellets)[number] | undefined, far = SMELL;
    for (const p of pellets) {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (p.fall <= 0 && d < far) { food = p; far = d; }
    }
    if (food && far < 0.028) { // gulp
      splash(food.x, food.y, 0.2);
      pellets.splice(pellets.indexOf(food), 1);
      food = undefined;
    }
    const near = cursor && Math.hypot(cursor.x - s.x, cursor.y - s.y) < 0.6;
    if (food) { // it races for the nearest, slowing to take it
      ax = food.x - s.x;
      ay = food.y - s.y;
      depth = 0.04;
      pace *= far > 0.12 ? 2.2 : 1.3;
    } else if (cursor && near && !s.bored) { // it comes up for a look and circles, until it loses interest
      const a = Math.atan2(s.y - cursor.y, s.x - cursor.x) + (s.id % 2 ? 1 : -1), reach = 0.05 + 0.42 * koi.len;
      ax = cursor.x + Math.cos(a) * reach - s.x;
      ay = Math.max(BANK, cursor.y + Math.sin(a) * reach) - s.y;
      depth = 0.1;
      pace *= 1.3;
      if ((s.look += dt) > 9) { s.look = 0; s.bored = 12; }
    } else if (stop) {
      if (Math.hypot(ax, ay) < (stop.rest ? 0.05 : 0) + tight * (s.stops.length > 1 ? 1 : 0.5)) {
        if (stop.rest > 0) { stop.rest -= dt; pace = 0.022; } else s.stops.shift();
      }
    }
    const l = Math.hypot(ax, ay) || 1;
    ax /= l;
    ay /= l;
    for (const o of swimmers) { // room for one another, unless one is passing well below
      const dx = s.x - o.x, dy = s.y - o.y, d = Math.hypot(dx, dy), space = 0.06 + 0.25 * (koi.len + o.koi.len) / 2;
      const shy = food ? 0.7 * (o.koi.len / koi.len) ** 2 : 1.4; // over food they jostle, and the small give way
      if (o !== s && d < space && Math.abs(s.depth - o.depth) < 0.12) { ax += dx / (d || 1) * (1 - d / space) * shy; ay += dy / (d || 1) * (1 - d / space) * shy; }
    }
    // it turns from the bank while its turning circle still clears it, whatever else it is after
    const bank = Math.sin(s.heading) < 0 && s.y - BANK < tight * (1 - Math.abs(Math.cos(s.heading)));
    if (bank) { ax = Math.sign(Math.cos(s.heading)); ay = 0.4; }
    else ay += 2 * clamp((BANK + 0.05 - s.y) / 0.1, 0, 1);
    const off = Math.atan2(ay, ax) - s.heading, diff = Math.atan2(Math.sin(off), Math.cos(off)), most = s.speed / tight;
    // food inside its turning circle cannot be reached by turning: it swims on a little and comes round
    const past = food && !bank && far < 2 * tight * Math.abs(Math.sin(diff)) + (Math.cos(diff) < 0 ? 0.04 : 0);
    s.speed += (pace * (1 + 0.18 * Math.sin(s.phase * 1.3)) - s.speed) * Math.min(1, dt * 1.6);
    s.turn += (clamp(past ? 0 : diff * 1.5, -most, most) - s.turn) * Math.min(1, dt * 3);
    s.heading += s.turn * dt;
    s.x += Math.cos(s.heading) * s.speed * dt;
    s.y += Math.sin(s.heading) * s.speed * dt;
    s.depth += (depth - s.depth) * Math.min(1, dt * (food ? 1.2 : 0.45));
    // the nearer the surface and the harder it swims, the more of a wake it leaves
    if (s.depth < 0.3) splash(s.x, s.y, 1.1 * dt * (1 - s.depth / 0.3) * (s.speed / 0.09 + 0.5 * Math.abs(s.turn)), 1.5 + 4 * koi.wid);
    if (s.depth > 0.32) s.under = true;
    else if (s.under && s.depth < 0.2) { s.under = false; splash(s.x, s.y, 0.3, 2.2); }
    s.phase += TAU * dt * (0.25 + 4.6 * s.speed * Math.sqrt(0.3 / koi.len));
    const [px, py] = s.trail[1];
    s.trail[0] = [s.x, s.y];
    if (Math.hypot(s.x - px, s.y - py) > 0.006) s.trail.unshift([s.x, s.y]);
    if (s.trail.length > 24 + koi.len * 220) s.trail.pop();
  }
  // gone once the whole fish is well outside
  swimmers = swimmers.filter(s => {
    const out = Math.max(water.x0 - s.x, s.x - water.x1, s.y - water.y1);
    return out < s.koi.len * 1.5 + 0.03;
  });
  if (since > 1.2 && swimmers.filter(s => s.stops.length > 1).length < room(water)) enter(); // those on their way out do not count
}

export const NS = 64; // points down a spine
/** The koi posed last, nose to tail: x, y and the unit tangent. */
export const spine = Array.from({ length: NS + 1 }, () => [0, 0, 0, 0]);
/** Lays a koi's spine along the way its nose came, with a wave that grows toward the tail. */
export function pose(s: Swimmer) {
  const { len } = s.koi, { trail } = s;
  let i = 0, gone = 0, step = Math.hypot(trail[1][0] - trail[0][0], trail[1][1] - trail[0][1]);
  for (let m = 0; m <= NS; m++) {
    const want = len * m / NS;
    while (gone + step < want && i < trail.length - 2) {
      gone += step;
      i++;
      step = Math.hypot(trail[i + 1][0] - trail[i][0], trail[i + 1][1] - trail[i][1]);
    }
    const u = step ? (want - gone) / step : 0;
    spine[m][0] = trail[i][0] + (trail[i + 1][0] - trail[i][0]) * u;
    spine[m][1] = trail[i][1] + (trail[i + 1][1] - trail[i][1]) * u;
  }
  const tangent = () => {
    for (let m = 0; m <= NS; m++) {
      const a = spine[Math.max(0, m - 3)], b = spine[Math.min(NS, m + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      spine[m][2] = (b[0] - a[0]) / l;
      spine[m][3] = (b[1] - a[1]) / l;
    }
  };
  tangent();
  for (let m = 0; m <= NS; m++) {
    const k = m / NS, sway = 0.06 * len * (0.12 + k ** 1.7) * Math.sin(s.phase - TAU * 0.9 * k), p = spine[m];
    p[0] -= p[3] * sway;
    p[1] += p[2] * sway;
  }
  tangent();
}

/** The koi at a point, if any; the one nearest the surface when they overlap. */
export function koiUnder(x: number, y: number): Koi | undefined {
  return [...swimmers].sort((a, b) => a.depth - b.depth).find(s => {
    pose(s);
    return spine.some((p, m) => Math.hypot(p[0] - x, p[1] - y) < s.koi.wid / 2 * girth(s.koi, m / NS) + 0.006);
  })?.koi;
}
