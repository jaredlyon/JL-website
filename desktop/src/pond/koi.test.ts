import { beforeEach, describe, expect, it } from 'vitest';
import { CAST, CQ, CS, empty, feed, koiUnder, NS, pellets, pose, room, show, spine, swim, swimmers, type Swimmer } from './koi';

const PANEL = { x0: 0, y0: 0, x1: 1, y1: 1.296 };
const PADS = [{ x: 0.717, y: 0.258, r: 0.065 }, { x: 0.213, y: 1.176, r: 0.055 }, { x: 0.775, y: 0.525, r: 0.087 }];
const inside = (s: Swimmer, r = PANEL) => s.x > r.x0 && s.x < r.x1 && s.y > r.y0 && s.y < r.y1;
const run = (seconds: number, each: (t: number) => void = () => {}, cursor: { x: number; y: number } | null = null) => {
  for (let i = 0; i < seconds * 30; i++) { swim(1 / 30, cursor); each(i / 30); }
};

describe('the koi themselves', () => {
  it('gives no two koi the same size', () => {
    expect(new Set(CAST.map(k => k.len)).size).toBe(CAST.length);
    expect(Math.max(...CAST.map(k => k.len)) / Math.min(...CAST.map(k => k.len))).toBeGreaterThan(2);
  });

  it('gives no two koi the same pattern, even two of one variety', () => {
    for (const a of CAST) for (const b of CAST) {
      if (a.seed >= b.seed) continue;
      let differ = 0;
      const n = (CS + 1) * (CQ + 1);
      for (let i = 0; i < n; i++) if (Math.abs(a.coat[i * 3] - b.coat[i * 3]) + Math.abs(a.coat[i * 3 + 1] - b.coat[i * 3 + 1]) + Math.abs(a.coat[i * 3 + 2] - b.coat[i * 3 + 2]) > 40) differ++;
      expect(differ / n, `${a.variety} ${a.seed} and ${b.variety} ${b.seed}`).toBeGreaterThan(0.12);
    }
  });

  it('paints each variety by its own rules', () => {
    const share = (k: (typeof CAST)[number], is: (r: number, g: number, b: number) => boolean, from = 0, to = 1) => {
      let n = 0, of = 0;
      for (let i = Math.ceil(from * CS); i <= to * CS; i++) for (let j = 0; j <= CQ; j++) { const o = (i * (CQ + 1) + j) * 3; of++; if (is(k.coat[o], k.coat[o + 1], k.coat[o + 2])) n++; }
      return n / of;
    };
    const red = (r: number, g: number, b: number) => r > 200 && g < 110 && b < 80, black = (r: number) => r < 60, white = (r: number, _g: number, b: number) => r > 220 && b > 200;
    for (const k of CAST) {
      const label = `${k.variety} ${k.seed}`;
      if (k.variety === 'tancho') { expect(share(k, red, 0.05, 0.22), label).toBeGreaterThan(0.2); expect(share(k, red, 0.25), label).toBe(0); }
      if (k.variety === 'kohaku') { expect(share(k, red), label).toBeGreaterThan(0.25); expect(share(k, red), label).toBeLessThan(0.75); expect(share(k, black), label).toBe(0); }
      if (k.variety === 'sanke') { expect(share(k, red), label).toBeGreaterThan(0.2); expect(share(k, black), label).toBeGreaterThan(0.05); expect(share(k, black, 0, 0.15), label).toBe(0); }
      if (k.variety === 'showa') { expect(share(k, black), label).toBeGreaterThan(0.18); expect(share(k, red), label).toBeGreaterThan(0.12); expect(share(k, black, 0, 0.25), label).toBeGreaterThan(0.05); }
      if (k.variety === 'shiro utsuri') { expect(share(k, red), label).toBe(0); expect(share(k, black), label).toBeGreaterThan(0.2); expect(share(k, white), label).toBeGreaterThan(0.25); }
    }
  });
});

describe('swimming', () => {
  beforeEach(() => { empty(5); show(PANEL, PADS); });

  it.each([1, 2, 3, 4, 5, 6])('brings every koi through an ordinary window within three minutes (seed %i)', seed => {
    empty(seed);
    show(PANEL, PADS);
    const met = new Set<number>();
    let total = 0, most = 0, frames = 0;
    run(180, () => {
      const here = swimmers.filter(s => inside(s));
      here.forEach(s => met.add(s.id));
      total += here.length;
      most = Math.max(most, here.length);
      frames++;
    });
    expect(met.size).toBe(CAST.length);
    expect(total / frames).toBeGreaterThan(2);
    expect(total / frames).toBeLessThan(4.2);
    expect(most).toBeLessThanOrEqual(5);
  });

  it('never shows the same koi twice at once, and keeps them all in the water', () => {
    run(120, () => {
      expect(new Set(swimmers.map(s => s.id)).size).toBe(swimmers.length);
      for (const s of swimmers) expect(s.y).toBeGreaterThan(0); // the bank is along the top
    });
  });

  it('moves every koi smoothly: no jumps, no folded bodies', () => {
    const before = new Map<number, number[][]>();
    run(90, t => {
      for (const s of swimmers) {
        pose(s);
        const now = spine.map(p => p.slice()), then = before.get(s.id);
        let length = 0;
        for (let m = 1; m <= NS; m++) length += Math.hypot(now[m][0] - now[m - 1][0], now[m][1] - now[m - 1][1]);
        expect(length / s.koi.len).toBeGreaterThan(0.93);
        expect(length / s.koi.len).toBeLessThan(1.15);
        expect(Math.hypot(now[0][0] - now[NS][0], now[0][1] - now[NS][1]) / s.koi.len, `koi ${s.id} folded at ${t}`).toBeGreaterThan(0.45);
        if (then) for (let m = 0; m <= NS; m += 8) expect(Math.hypot(now[m][0] - then[m][0], now[m][1] - then[m][1]), `koi ${s.id} jumped at ${t}`).toBeLessThan(0.02);
        before.set(s.id, now);
      }
      for (const id of before.keys()) if (!swimmers.some(s => s.id === id)) before.delete(id);
    });
  });

  it('holds more koi in a bigger window, as soon as it is widened', () => {
    const had = swimmers.map(s => s.id), wide = { x0: -1, y0: 0, x1: 2, y1: 1.296 };
    expect(room(wide)).toBeGreaterThan(room(PANEL));
    show(wide, PADS);
    expect(swimmers.filter(s => !had.includes(s.id)).length).toBeGreaterThan(1);
    for (const s of swimmers) if (!had.includes(s.id)) expect(s.x < 0 || s.x > 1, 'a koi appeared in water already on show').toBe(true);
  });

  it('comes to look at the cursor, then loses interest', () => {
    const at = { x: 0.5, y: 0.7 }, away = () => swimmers.filter(s => inside(s)).map(s => Math.hypot(s.x - at.x, s.y - at.y));
    const start = Math.min(...away());
    let nearest = Infinity, bored = false;
    run(25, () => { nearest = Math.min(nearest, ...away()); bored ||= swimmers.some(s => s.bored > 0); }, at);
    expect(nearest).toBeLessThan(Math.max(0.25, start));
    expect(bored).toBe(true);
  });

  it.each([1, 2, 3, 4, 5, 6])('races for food, eats all of it, and swims on (seed %i)', seed => {
    empty(seed);
    show(PANEL, PADS);
    const cruise = Math.max(...swimmers.map(s => s.speed));
    let fastest = 0;
    feed(0.5, 0.75);
    expect(pellets.length).toBe(6);
    run(24, () => { fastest = Math.max(fastest, ...swimmers.map(s => s.speed)); });
    expect(pellets.length).toBe(0);
    expect(fastest).toBeGreaterThan(1.5 * cruise);
    let company = 0;
    run(60, () => { if (swimmers.some(s => inside(s))) company++; });
    expect(company / 1800).toBeGreaterThan(0.95);
  });

  it('stays smooth and unfolded in a feeding frenzy', () => {
    const before = new Map<number, number[]>();
    for (let pinch = 0; pinch < 12; pinch++) {
      feed(0.2 + 0.06 * pinch, 0.3 + 0.07 * pinch);
      run(3, () => {
        for (const s of swimmers) {
          pose(s);
          expect(Math.hypot(spine[0][0] - spine[NS][0], spine[0][1] - spine[NS][1]) / s.koi.len).toBeGreaterThan(0.4);
          const was = before.get(s.id);
          if (was) expect(Math.hypot(s.x - was[0], s.y - was[1])).toBeLessThan(0.015);
          before.set(s.id, [s.x, s.y]);
        }
        for (const id of before.keys()) if (!swimmers.some(s => s.id === id)) before.delete(id);
      });
    }
  });

  it('keeps food off the lily pads, and lets what nobody eats sink', () => {
    feed(0.775, 0.525);
    for (const p of pellets) expect(Math.hypot(p.x - 0.775, p.y - 0.525)).toBeGreaterThan(0.087);
    feed(8, 0.7); // out where no koi is
    run(26);
    expect(pellets.length).toBe(0);
    for (let i = 0; i < 30; i++) feed(0.5, 0.7);
    expect(pellets.length).toBeLessThanOrEqual(36);
  });

  it('knows which koi is under a point', () => {
    const s = swimmers[0];
    pose(s);
    const [x, y] = spine[20];
    expect(swimmers.map(o => o.koi)).toContain(koiUnder(x, y));
    expect(koiUnder(9, 9)).toBeUndefined();
  });
});
