/*
 * What the reel's beach does not have: a person and a dog out for a walk, sandpipers, things the waves
 * leave behind, and whatever a visitor draws in the sand. The water has the last word on all of it.
 */
import { smooth } from '../jellyfish/scene';
import { type Beach, GLYPHS, HIGH, HIGH_AT, type RGB, rnd, SECONDS } from './surf';

const TAU = Math.PI * 2;
export const HUE = {
  print: [226, 196, 146], pale: [255, 250, 236], coat: [236, 92, 78], dog: [246, 190, 112], bird: [236, 226, 208], wing: [186, 158, 126], bill: [206, 196, 178],
  shell: [255, 188, 172], cream: [255, 240, 206], green: [112, 236, 168], blue: [120, 190, 255], amber: [255, 186, 84], groove: [255, 224, 160], shade: [96, 62, 36],
} satisfies Record<string, RGB>;
const FADE = 45; // seconds until the wind has filled in a footprint
const PACE = 34; // the walk, in the reel's pixels a second
const STRIDE = 21;
const CLEAR = 28; // from the middle of the person or the dog to their furthest hand, boot or nose, and a little over
const APART = 52; // and between the two of them

export function createLife(beach: Beach) {
  let drawn: { d: number; s: number; way: number }[] = []; // where a visitor has dragged a finger through the sand

  const g = (c: string) => GLYPHS.indexOf(c);
  /** Puts a letter on dry sand. Space clears the grains from under it. */
  function mark(d: number, s: number, c: string, tone: RGB, a = 1, dx = 0, dy = 0) {
    const i = beach.cellAt(d, s), { cols, rows } = beach;
    if (i < 0) return;
    const x = i % cols + dx, y = Math.floor(i / cols) + dy, j = y * cols + x;
    if (x < 0 || y < 0 || x >= cols || y >= rows || beach.wetAt(j)) return;
    beach.ink(j, g(c), tone, c === ' ' ? 0 : a);
  }
  /** A little picture centred on a place, right in among the grains; backticks are see-through. */
  function stamp(d: number, s: number, picture: string[], tones: RGB[], a = 1) {
    const h = picture.length, w = picture[0].length;
    picture.forEach((line, y) => [...line].forEach((c, x) => { if (c !== '`') mark(d, s, c, tones[(x + y) % tones.length], a, x - (w >> 1), y - (h >> 1)); }));
  }
  /** An oval of one letter lying along (ud, us), `a` long and `b` wide either way. */
  function oval(d: number, s: number, ud: number, us: number, a: number, b: number, c: string, tone: RGB, light = 1) {
    const i = beach.cellAt(d, s), { cols, rows } = beach, across = Math.ceil(Math.max(a, b) / 5) + 1;
    if (i < 0) return;
    for (let y = Math.max(0, Math.floor(i / cols) - across); y <= Math.min(rows - 1, Math.floor(i / cols) + across); y++) for (let x = Math.max(0, i % cols - across); x <= Math.min(cols - 1, i % cols + across); x++) {
      const j = y * cols + x, [cd, cs] = beach.middle(j), along = (cd - d) * ud + (cs - s) * us, off = (cs - s) * ud - (cd - d) * us;
      if ((along / a) ** 2 + (off / b) ** 2 <= 1 && !beach.wetAt(j)) beach.ink(j, g(c), tone, c === ' ' ? 0 : light);
    }
  }
  /** The letter that best draws a stroke in this direction on the sand. */
  function slope(dd: number, ds: number) {
    const [x0, y0] = beach.spot(0, 0), [x1, y1] = beach.spot(dd, ds), a = ((Math.atan2(y1 - y0, x1 - x0) / Math.PI) % 1 + 1) % 1;
    return a < 0.1 || a > 0.9 ? '-' : a < 0.38 ? '\\' : a < 0.62 ? '|' : '/';
  }

  // ---- things the big wave leaves, and a later one takes ---------------------------------------
  const TREASURE: [string[], RGB[]][] = [
    [['\\|/', '`v`'], [HUE.shell, HUE.cream]], // a scallop
    [['/^\\', '\\*/'], [HUE.cream]], // a sand dollar
    [['(@', '`>'], [HUE.shell, HUE.cream]], // a whelk
    [['<>'], [HUE.green]], [['<>'], [HUE.blue]], [['()'], [HUE.amber]], // sea glass
  ];
  const TILE = 170;
  /** Everything lying on the sand between two points of the shore, during the n-th big wave's stay. */
  function treasures(n: number, s0: number, s1: number) {
    const found: { d: number; s: number; kind: number; key: number }[] = [];
    for (let j = Math.floor(s0 / TILE); j <= s1 / TILE; j++) {
      const key = j + 3000, turn = Math.floor((n + Math.floor(3 * rnd(key, 1))) / 3); // each stays for three big waves
      if (rnd(key, 50 + turn) > 0.72) continue;
      found.push({ s: (j + 0.15 + 0.7 * rnd(key, 90 + turn)) * TILE, d: HIGH - 215 + 150 * rnd(key, 130 + turn), kind: Math.floor(6 * rnd(key, 170 + turn)), key: key * 1000 + turn });
    }
    return found;
  }
  function showTreasures(t: number) {
    for (const { d, s, kind } of treasures(Math.floor((t - HIGH_AT) / SECONDS), ...beach.shore)) {
      const [picture, tones] = TREASURE[kind], glass = kind > 2;
      stamp(d, s, picture, tones, glass ? 0.8 + 0.2 * Math.sin(t * 1.7 + s) : 0.95);
    }
  }

  // ---- the walk --------------------------------------------------------------------------------
  /** The furthest the water comes along the whole width of someone standing at s. */
  function front(t: number, s: number) {
    let top = -Infinity;
    for (let e = -CLEAR; e <= CLEAR; e += 8) top = Math.max(top, beach.waterline(t, s + e));
    return top;
  }
  /** Where the walkers go: along the firm sand, stepping up out of the way before a wave arrives. */
  function firm(t: number, s: number, base: number, room: number) {
    let sum = 0;
    for (let k = -1; k < 5; k++) sum += Math.max(base, front(t + k * 0.6, s) + room);
    return Math.max(sum / 6, front(t, s) + CLEAR, front(t + 0.4, s) + CLEAR);
  }
  const long = () => beach.shore[1] - beach.shore[0] + 120; // from just out of sight to just out of sight
  const every = () => Math.ceil((long() / PACE + 38) / 2) * 2; // one walk at a time, and the beach empty for a while after
  const start = (n: number) => 3 + n * every();
  const along = (n: number, t: number) => (n % 2 ? beach.shore[1] + 60 - PACE * (t - start(n)) : beach.shore[0] - 60 + PACE * (t - start(n)));
  const lane = (n: number, s: number) => 640 + 26 * Math.sin(s / 90 + n) + 14 * Math.sin(s / 37);
  /** The dog keeps up in its own way: ahead, behind, and down to look at the water, always on the sea side. */
  function dog(n: number, t: number) {
    const q = t - start(n), s = along(n, t) + 46 * Math.sin(q * 0.62) + 16 * Math.sin(q * 1.7);
    return { s, d: firm(t, s, lane(n, s) - 74 + 22 * Math.sin(q * 0.83 + 1), 34) };
  }
  /** The person makes room for the dog when a wave drives it up the beach. */
  function walker(n: number, t: number) {
    const s = along(n, t), q = dog(n, t);
    return { s, d: Math.max(firm(t, s, lane(n, s), 42), q.d + APART - 140 * smooth((Math.abs(q.s - s) - 40) / 60)) };
  }
  /** Whoever is out walking now. */
  function walk(t: number) {
    const n = Math.floor((t - 3) / every());
    return n < 0 || t - start(n) > long() / PACE ? -1 : n;
  }
  function footprints(t: number) {
    const all = every(), last = Math.floor((t - 3) / all);
    for (let n = Math.max(0, last - 1); n <= last; n++) {
      const t0 = start(n), end = long() / PACE, step = STRIDE / PACE;
      for (let i = Math.max(0, Math.floor((t - t0 - FADE) / step)); i * step < Math.min(end, t - t0); i++) {
        const then = t0 + i * step, age = t - then, a = 1 - smooth(age / FADE);
        const p = walker(n, then), ahead = walker(n, then + 0.1), side = i % 2 ? 7 : -7;
        if (beach.sinceWet(p.d, p.s) > age) { // a wave has not been here since
          const l = Math.hypot(ahead.d - p.d, ahead.s - p.s) || 1, ud = (ahead.d - p.d) / l, us = (ahead.s - p.s) / l, d = p.d + side * us, s = p.s - side * ud;
          if (a > 0.3) oval(d, s, ud, us, 11, 7, ' ', HUE.shade); // a hollow in the grains, with the heel and the ball of the foot
          mark(d + 3.5 * ud, s + 3.5 * us, '0', HUE.print, 0.85 * a);
          mark(d - 4.5 * ud, s - 4.5 * us, 'o', HUE.print, 0.7 * a);
        }
        for (const half of [0, 0.5]) {
          const w = then + half * step, q = dog(n, w);
          if (w < t && beach.sinceWet(q.d, q.s) > t - w) mark(q.d + (half ? 3.5 : -3.5), q.s, half ? '*' : ':', HUE.print, 0.8 * a);
        }
      }
    }
  }
  /** Seen from above, with the moon behind them: a hat, a coat with its arms swinging, and the dog. */
  function walkers(t: number) {
    const n = walk(t);
    if (n < 0) return;
    const p = walker(n, t), f = walker(n, t + 0.12), swing = Math.sin((t - start(n)) * TAU * PACE / STRIDE / 2), l = Math.hypot(f.d - p.d, f.s - p.s) || 1, ud = (f.d - p.d) / l, us = (f.s - p.s) / l;
    const q = dog(n, t), h = dog(n, t + 0.15), m = Math.hypot(h.d - q.d, h.s - q.s) || 1, vd = (h.d - q.d) / m, vs = (h.s - q.s) / m, wag = 6 * Math.sin(t * 17);
    oval(p.d, p.s, ud, us, 21, 27, ' ', HUE.shade);
    oval(q.d, q.s, vd, vs, 24, 13, ' ', HUE.shade);
    for (const e of [-1, 1]) {
      mark(p.d + 12 * e * swing * ud + 4 * e * us, p.s + 12 * e * swing * us - 4 * e * ud, '0', HUE.bill, 0.8); // boots
      mark(p.d + 17 * e * us - 10 * e * swing * ud, p.s - 17 * e * ud - 10 * e * swing * us, 'o', HUE.pale, 0.7); // hands
    }
    oval(p.d, p.s, ud, us, 7, 15, '#', HUE.coat);
    oval(p.d + 1.5 * ud, p.s + 1.5 * us, ud, us, 5.5, 5.5, '@', HUE.pale);
    mark(q.d - 17 * vd + wag * vs, q.s - 17 * vs - wag * vd, '~', HUE.dog, 0.8);
    oval(q.d - 2 * vd, q.s - 2 * vs, vd, vs, 12, 5.5, '8', HUE.dog, 0.95);
    mark(q.d + 14 * vd, q.s + 14 * vs, 'O', HUE.dog, 1.2);
    mark(q.d + 19 * vd, q.s + 19 * vs, '*', HUE.bill, 0.8);
  }

  // ---- the sandpipers --------------------------------------------------------------------------
  const FLOCK = 7;
  /** They follow the water out, stop to probe, and run from it when it turns. */
  function piper(i: number, t: number) {
    const [a, b] = beach.shore, half = (b - a) / 2, dash = (x: number) => Math.floor(x) + smooth((x % 1) * 1.8); // run, stop, run, stop
    const own = 1.15 + 0.35 * rnd(i, 401), beat = dash(t * own + 7 * rnd(i, 402)) / own - 7 * rnd(i, 402) / own;
    const roam = (x: number) => (a + b) / 2 + 0.62 * half * Math.sin(x / 41 + 2.4) + 0.2 * half * Math.sin(x / 13.7);
    const s = roam(beat - 0.9 * rnd(i, 403)) + 230 * ((i + 0.6 * rnd(i, 404)) / FLOCK - 0.5) + 10 * Math.sin(beat * 0.9 + i * 2);
    const gap = 26 + 34 * rnd(i, 405) + 7 * Math.sin(beat * 1.3 + i);
    let sum = 0; // they read the whole edge ahead of them, not each ripple of it
    for (const [dt, ds] of [[0.1, -24], [0.3, 0], [0.5, 24], [0.7, 0]]) sum += beach.waterline(0.7 * t + 0.3 * beat + dt, s + ds);
    return { s, d: Math.max(sum / 4 + gap, beach.waterline(t, s) + 14) };
  }
  function pipers(t: number) {
    const n = walk(t), near = n < 0 ? [] : [walker(n, t), dog(n, t)];
    for (let i = 0; i < FLOCK; i++) {
      const p = piper(i, t), a = near.reduce((a, q) => Math.min(a, smooth((Math.hypot(p.d - q.d, p.s - q.s) - 42) / 22)), 1);
      if (a < 0.05) continue; // it slips off as they come by, and is back once they have passed
      const was = piper(i, t - 0.22), dd = p.d - was.d, ds = p.s - was.s, l = Math.hypot(dd, ds), run = l > 2.2;
      const face = run ? [dd / l, ds / l] : [-0.8, i % 2 ? 0.6 : -0.6]; // at rest they face the sea
      const peck = !run && Math.sin(t * 9 + i * 1.9) > 0.2 ? 4 : 0, [fd, fs] = face;
      if (a > 0.5) oval(p.d, p.s, fd, fs, 19, 12, ' ', HUE.shade);
      for (const e of [-1, 1]) if (run) mark(p.d - 3 * fd + 7 * e * fs, p.s - 3 * fs - 7 * e * fd, Math.floor(t * 14 + i + e / 2) % 2 ? '\'' : ',', HUE.bill, 0.9 * a); // legs, a blur
      oval(p.d - 3 * fd, p.s - 3 * fs, fd, fs, 8.5, 4.6, '8', HUE.wing, a);
      mark(p.d + 5.5 * fd, p.s + 5.5 * fs, '0', HUE.bird, a);
      mark(p.d + (13 + peck) * fd, p.s + (13 + peck) * fs, slope(fd, fs), HUE.bill, a);
    }
  }

  // ---- drawing ---------------------------------------------------------------------------------
  /** Drags a groove through the sand from one place to another. Nothing marks the water. */
  function draw(from: [number, number], to: [number, number], t: number) {
    const dd = to[0] - from[0], ds = to[1] - from[1], n = Math.max(1, Math.ceil(Math.hypot(dd, ds) / 3)), stroke = slope(dd, ds), way = g(stroke === '-' ? '=' : stroke);
    for (let k = 1; k <= n; k++) {
      const d = from[0] + dd * k / n, s = from[1] + ds * k / n;
      if (d > beach.waterline(t, s)) drawn.push({ d, s, way });
    }
    if (drawn.length > 9000) drawn = drawn.slice(-9000);
  }
  function drawing(t: number) {
    drawn = drawn.filter(p => p.d > beach.waterline(t, p.s)); // the wave takes it
    for (const p of drawn) for (const [dx, dy] of [[1, 1], [0, 1], [1, 0]]) mark(p.d, p.s, '.', HUE.shade, 0.8, dx, dy); // the far side is in shadow
    for (const p of drawn) mark(p.d, p.s, GLYPHS[p.way], HUE.groove, 1);
  }

  return {
    draw, treasures, walker, dog, piper, start,
    get drawn() { return drawn; },
    /** Everything on the sand, in the order it lies there. */
    show(t: number) {
      showTreasures(t);
      footprints(t);
      drawing(t);
      pipers(t);
      walkers(t);
    },
  };
}
