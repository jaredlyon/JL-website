import { describe, expect, it } from 'vitest';
import { FLOATS, KIND, sheet } from './marks';
import { show, stage, TALL, WIDE } from './scene';
import { fire, layout, LIFE, OPENING_SIZE, PROGRAM, SHOW, type Kind } from './shells';
import { deck, ISLE, isle, raise, SHORE } from './skyline';

const NIGHT = Date.UTC(2026, 11, 28, 5), PANEL: [number, number] = [0, WIDE];
const city = sheet(4096), live = sheet(16384);
const at = (t: number, edge = PANEL) => { const s = sheet(64); fire(s, t, edge); return s; };
const each = (s: { data: Float32Array; count: number }, f: (x: number, y: number, kind: number, light: number) => void) => {
  for (let o = 0; o < s.count * FLOATS; o += FLOATS) f(s.data[o], s.data[o + 1], s.data[o + 7], s.data[o + 4] + s.data[o + 5] + s.data[o + 6]);
};
/** How far the bright marks reach from the shell's centre, at the reel's size. */
const reach = (t: number) => { const d: number[] = []; each(at(t), (x, y, k) => { if (k === KIND.star) d.push(Math.hypot(x - 360, y - PROGRAM[0].y) / OPENING_SIZE); }); return d.sort((a, b) => a - b)[Math.floor(d.length * 0.95)]; };

describe("the reel's shell", () => {
  it('climbs until BREAK at 3.5 s, then opens as fast as in the video', () => {
    let low = 0, high = SHORE;
    each(at(1), (_x, y) => { low = Math.max(low, y); });
    each(at(3.4), (_x, y) => { high = Math.min(high, y); });
    expect(low).toBeGreaterThan(480);
    expect(high).toBeLessThan(350);
    for (const [t, r] of [[3.8, 127], [4.3, 179], [4.8, 212]]) expect(Math.abs(reach(t) - r) / r, `at ${t} s`).toBeLessThan(0.16);
  });
  it('stays above the Transamerica Pyramid from first to last', () => {
    for (let t = 3.5; t < 17.85; t += 0.1) each(at(t), (_x, y, _k, light) => {
      if (light > 0.05 && y > SHORE - 128) throw new Error(`a spark at ${y} at ${t} s`); // the tip's star is at 123
    });
  });
  it('sinks as a willow and is gone by the end of the reel', () => {
    const middle = (t: number) => { let sum = 0, all = 0; each(at(t), (_x, y, _k, l) => { sum += y * l; all += l; }); return sum / all; };
    expect(middle(14)).toBeGreaterThan(middle(8) + 40);
    expect(at(17.85).count).toBe(0); // the next shell leaves the water at 17.9
  });
});

describe('the show', () => {
  const up = (t: number) => PROGRAM.filter(f => t >= f.at && t < f.at + LIFE[f.kind]).length;

  it('uses every kind of firework, and builds: one or two, then three or four, then ten', () => {
    expect(new Set(PROGRAM.map(f => f.kind))).toEqual(new Set(Object.keys(LIFE) as Kind[]));
    const most = (a: number, b: number) => { let m = 0; for (let t = a; t < b; t += 0.1) m = Math.max(m, up(t)); return m; };
    expect(most(18, 36)).toBeLessThanOrEqual(3);
    expect(most(52, 65)).toBeLessThanOrEqual(5);
    expect(most(66, 76)).toBeGreaterThanOrEqual(10);
  });

  it('ends in darkness and starts again without a seam', () => {
    for (let t = 85; t < SHOW; t += 0.25) expect(at(t).count, `at ${t} s`).toBe(0);
    const view = stage(city, 0, WIDE, 0);
    const night = (t: number) => { const { lit } = show(view, live, t, NIGHT); return Array.from(live.data.subarray(0, lit * FLOATS)); };
    expect(night(6 + SHOW)).toEqual(night(6));
    expect(night(72 + 3 * SHOW).length).toBe(night(72).length);
  });

  it('keeps every spark above the water, and every number a number', () => {
    for (const edge of [PANEL, [-740, 1460] as [number, number]]) for (let t = 0; t < SHOW; t += 0.7) {
      const s = at(t, edge);
      for (let i = 0; i < s.count * FLOATS; i++) if (!Number.isFinite(s.data[i])) throw new Error(`not a number at ${t}`);
      each(s, (_x, y) => { if (y > SHORE + 1.5) throw new Error(`a spark under water at ${t}`); });
    }
  });

  it('pours the waterfall off the Bay Bridge and nowhere else', () => {
    const f = PROGRAM.find(p => p.kind === 'waterfall')!, before = at(f.at + 0.5);
    expect(before.count).toBeGreaterThan(0);
    const s = sheet(64);
    fire(s, 80, [-300, 1020]); // only the willows are left with it
    let pouring = 0;
    each(s, (x, y) => { if (x < 160 && y > SHORE - deck(x) && y < SHORE) pouring++; });
    expect(pouring).toBeGreaterThan(300);
  });

  it('ends on willows that burn out above the rooftops', () => {
    for (let t = 77.3; t < 85; t += 0.1) each(at(t), (_x, y, _k, light) => {
      if (light > 0.15 && y > SHORE - 122 && y < SHORE - 62) throw new Error(`a spark in the city at ${t}`); // the waterfall is lower still
    });
  });

  it('fires further out in a wide window, all of it on show', () => {
    expect(layout(0, WIDE).echo).toBe(0);
    const wide: [number, number] = [-740, 1460], { echo } = layout(...wide);
    expect(echo).toBeGreaterThan(0);
    let left = 0, right = 0;
    each(at(73, wide), x => { if (x < -200) left++; if (x > 920) right++; });
    expect(left).toBeGreaterThan(100);
    expect(right).toBeGreaterThan(100);
    for (const f of PROGRAM) if (f.kind !== 'waterfall') expect(360 + echo + Math.abs(f.u) * 180 + f.r).toBeLessThan(wide[1] + 40);
  });

});

describe('San Francisco', () => {
  const lightNear = (x: number, wide: number) => { let n = 0; each(city, mx => { if (Math.abs(mx - x) < wide) n++; }); return n; };

  it('stands complete in a square window, from the Bay Bridge to the Golden Gate', () => {
    raise(city, 0, WIDE);
    for (const [name, x] of [['the bridge tower', 70], ['Salesforce Tower', 253], ['the Ferry Building', 316], ['the pyramid', 414], ['Coit Tower', 508], ['the Golden Gate', 671]] as const) expect(lightNear(x, 12), name).toBeGreaterThan(12);
    let bridge = 0;
    each(city, x => { if (x > 598 && x < 744) bridge++; });
    expect(bridge).toBeGreaterThan(80);
  });

  it('runs the Bay Bridge into the island, and the waterfall down to its shore', () => {
    expect(isle(-640)).toBeGreaterThan(deck(-640) + 12); // the road goes in below the treetops
    raise(city, -1000, WIDE);
    let trees = 0;
    each(city, (x, y) => {
      if (x < -645 && x > -760 && SHORE - y > deck(-640) + 12) trees++;
      if (x > ISLE + 3 && x < -520 && SHORE - y > 6 && SHORE - y < deck(x) - 8) throw new Error(`something hangs under the bridge at ${x}`);
    });
    expect(trees).toBeGreaterThan(40);
    let left = 0;
    each(at(80, [-1000, WIDE]), (x, y) => { if (y > SHORE - 50) left = Math.min(left, x); });
    expect(left).toBeGreaterThan(ISLE - 3);
    expect(left).toBeLessThan(ISLE + 6);
  });

  it('goes on past the panel in windows of any width, with water under all of it', () => {
    for (const [x0, x1] of [[-300, 1020], [-1300, 2000]]) {
      const view = stage(city, x0, x1, -200);
      show(view, live, 20, NIGHT);
      const cols = Math.ceil((x1 - x0) / 60), land = new Array(cols).fill(0), sea = new Array(cols).fill(0), sky = new Array(cols).fill(0);
      each(city, x => { const c = Math.floor((x - x0) / 60); if (c >= 0 && c < cols) land[c]++; });
      each(live, (x, y) => { const c = Math.floor((x - x0) / 60); if (c >= 0 && c < cols) { if (y > SHORE && y < TALL) sea[c]++; else if (y < 400) sky[c]++; } });
      for (let c = 0; c < cols - 1; c++) { expect(sea[c]).toBeGreaterThan(40); expect(land[c]).toBeGreaterThan(0); expect(sky[c]).toBeGreaterThan(0); }
    }
  });

  it('lights the water in the colour of what is above it', () => {
    const view = stage(city, 0, WIDE, 0);
    const water = (t: number, x0: number, x1: number) => { show(view, live, t, NIGHT); let r = 0, b = 0; for (let o = 0; o < live.count * FLOATS; o += FLOATS) if (live.data[o + 1] > SHORE + 4 && live.data[o] > x0 && live.data[o] < x1) { r += live.data[o + 4]; b += live.data[o + 6]; } return r / b; };
    expect(water(20.2, 200, 340)).toBeGreaterThan(1.6 * water(18.5, 200, 340)); // under the red peony
  });

  it('keeps the gallery skyline and reflections when a wider saver draws', () => {
    const gallery = stage(city, 0, WIDE, 0);
    show(gallery, live, 20, NIGHT);
    const expectedCity = city.data.slice(0, city.count * FLOATS);
    const expectedLive = live.data.slice(0, live.count * FLOATS);
    const saver = stage(sheet(4096), -300, 1020, -200);
    show(saver, sheet(16384), 24, NIGHT);
    show(gallery, live, 20, NIGHT);
    expect(city.data.subarray(0, city.count * FLOATS)).toEqual(expectedCity);
    expect(live.data.subarray(0, live.count * FLOATS)).toEqual(expectedLive);
  });
});
