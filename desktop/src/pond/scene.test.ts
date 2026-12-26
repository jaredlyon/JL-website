import { beforeEach, describe, expect, it } from 'vitest';
import { empty, swim } from './koi';
import { heights, smoothOver, splash, spread } from './ripples';
import { advance, dragonfly, koiAt, pond, setSky, view, COLS, LOOP, MARK, ROWS } from './scene';

const NOON = Date.UTC(2026, 11, 26, 20), MIDNIGHT = Date.UTC(2026, 11, 26, 8); // in San Francisco
const copy = (t: number) => { const f = pond(t); return { ink: f.ink.slice(), ground: f.ground.slice() }; };
const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
const drift = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; };

describe('koi pond scene', () => {
  beforeEach(() => { setSky(NOON); empty(3); view(0, 0, COLS, ROWS); });

  it('brings the water, pads and willow round exactly every loop', () => {
    const first = copy(LOOP); // the second loop, when neither petal nor dragonfly calls
    expect(changed(first.ink, copy(2 * LOOP).ink)).toBe(0);
  });

  it('has no seam, whether or not the dragonfly is due', () => {
    for (const end of [LOOP, 2 * LOOP, 3 * LOOP]) {
      const at = (k: number) => copy(end + k / 30).ground;
      const steps = [-3, -2, -1, 0, 1, 2].map(k => drift(at(k), at(k + 1)));
      expect(steps[2]).toBeLessThan(1.3 * Math.max(steps[0], steps[1], steps[3], steps[4], steps[5]));
    }
  });

  it('follows the sun over San Francisco', () => {
    const at = (h: number, m = 0) => setSky(Date.UTC(2026, 11, 26, h + 8, m)); // December: sunrise about 7:20, sunset about 16:55
    expect(at(0).night).toBeCloseTo(1);
    expect(at(23, 59).night).toBeCloseTo(1);
    expect(at(8, 30).night).toBeCloseTo(0);
    expect(at(8, 30).gold).toBeLessThan(0.2);
    expect(at(14).gold).toBeCloseTo(1);
    expect(at(7, 20).rose).toBeGreaterThan(0.6);
    expect(at(16, 50).rose).toBeGreaterThan(0.6);
    expect(at(12).rose).toBeLessThan(0.01);
    let before = at(0);
    for (let m = 1; m < 24 * 60; m++) { // no minute of the day jumps
      const now = at(0, m);
      for (const k of ['gold', 'night', 'rose'] as const) expect(Math.abs(now[k] - before[k])).toBeLessThan(k === 'gold' && now.night > 0.95 ? 1.01 : 0.06);
      before = now;
    }
  });

  it('looks different by night, with the middle lotus shut', () => {
    const day = copy(LOOP);
    setSky(MIDNIGHT);
    expect(drift(day.ground, copy(LOOP).ground)).toBeGreaterThan(3);
  });

  it('brings the dragonfly in and out over the top edge, never out of thin air', () => {
    expect(dragonfly(10)).toBeNull();
    expect(dragonfly(10.31)!.y).toBeLessThan(-0.1);
    expect(dragonfly(14)!.flying).toBe(false);
    expect(dragonfly(18.89)!.y).toBeLessThan(-0.1);
    expect(dragonfly(19)).toBeNull();
  });

  it('fills a window of any shape with pond, and grows more pads out there', () => {
    const [col, cols, rows] = [-COLS * 2, COLS * 5, ROWS * 3];
    view(col, 0, cols, rows);
    const f = pond(7);
    let bare = 0, left = 0, right = 0, below = 0;
    for (let i = 0; i < cols * rows; i++) {
      if (f.ground[i * 4 + 1] === 0) bare++;
      const mark = f.ink[i * 4 + 3] >> 4, x = i % cols + col, y = Math.floor(i / cols);
      if (mark !== MARK.tile) continue;
      if (x < -20) left++; else if (x > COLS + 20) right++; else if (y > ROWS + 14) below++;
    }
    expect(bare).toBe(0);
    for (const pads of [left, right, below]) expect(pads).toBeGreaterThan(200);
  });

  it('draws the koi where they swim', () => {
    const scales = () => { const f = pond(LOOP); let n = 0; for (let i = 3; i < f.ink.length; i += 4) if (f.ink[i] >> 4 === MARK.scale) n++; return n; };
    let most = 0;
    for (let i = 0; i < 300; i++) { swim(1 / 30, null); if (i % 30 === 0) most = Math.max(most, scales()); }
    expect(most).toBeGreaterThan(150);
  });

  it('changes with the seasons, a little each day', () => {
    const on = (month: number, day: number) => setSky(Date.UTC(2026, month - 1, day, 20));
    expect(on(4, 1)).toMatchObject({ spring: 1, autumn: 0, winter: 0 });
    expect(on(7, 15)).toMatchObject({ spring: 0, autumn: 0, winter: 0 });
    expect(on(11, 5)).toMatchObject({ spring: 0, autumn: 1, winter: 0 });
    expect(on(1, 10)).toMatchObject({ spring: 0, autumn: 0, winter: 1 });
    let was = on(1, 1);
    for (let d = 2; d <= 366; d++) {
      const now = on(1, d);
      for (const k of ['spring', 'autumn', 'winter'] as const) expect(Math.abs(now[k] - was[k])).toBeLessThan(0.15);
      was = now;
    }
  });

  it('floats petals in spring and keeps fewer lotuses in winter', () => {
    const count = (month: number, is: (r: number, g: number, b: number, mark: number) => boolean) => {
      setSky(Date.UTC(2026, month - 1, 10, 20));
      const { ink } = pond(LOOP);
      let n = 0;
      for (let i = 0; i < ink.length; i += 4) if (is(ink[i], ink[i + 1], ink[i + 2], ink[i + 3] >> 4)) n++;
      return n;
    };
    empty(3); // no koi, whose scales share the petals' mark
    const pink = (r: number, g: number, b: number, mark: number) => mark === MARK.scale && r > 190 && b > 120 && r - g > 30;
    expect(count(4, pink) - count(7, pink)).toBeGreaterThan(60);
    const lotus = (_r: number, _g: number, _b: number, mark: number) => mark === MARK.petal;
    expect(count(1, lotus)).toBeLessThan(0.8 * count(7, lotus));
    expect(count(1, lotus)).toBeGreaterThan(50);
  });

  it('shows the moon by its phase, on the side it is lit from, and only at night', () => {
    empty(3);
    const face = (ms: number) => { // how many cells the moon lights, and where their middle is
      setSky(ms);
      const { ink } = pond(LOOP);
      let n = 0, x = 0;
      for (let c = 0; c < COLS * ROWS; c++) if (ink[c * 4 + 3] >> 4 === MARK.dot && ink[c * 4] > 150 && ink[c * 4 + 2] > 130 && c > 75 * COLS && c < 105 * COLS) { n++; x += c % COLS; }
      return { n, x: x / n };
    };
    const at = (day: number, month = 12) => Date.UTC(2026, month - 1, day + 1, 7); // eleven at night
    const full = face(at(24)), quarter = face(at(17)), waning = face(at(1));
    expect(full.n).toBeGreaterThan(90);
    expect(quarter.n).toBeGreaterThan(0.3 * full.n);
    expect(quarter.n).toBeLessThan(0.75 * full.n);
    expect(quarter.x).toBeGreaterThan(full.x + 1);
    expect(waning.x).toBeLessThan(full.x - 1);
    expect(face(at(9)).n).toBeLessThan(10); // new
    expect(face(NOON).n).toBeLessThan(10);
  });

  it('spreads a ring from a splash, which dies away', () => {
    smoothOver(0, 0, COLS, ROWS);
    const strength = () => heights.reduce((a, h) => a + h * h, 0), far = () => Math.abs(heights[71 * (COLS + 2) + 55 + 12]);
    splash(0.5, 0.65, 0.3);
    expect(Math.abs(heights.reduce((a, h) => a + h, 0))).toBeLessThan(0.05); // no water made or lost
    let reached = 0, peak = 0;
    for (let i = 0; i < 300; i++) { spread(1 / 30); reached = Math.max(reached, far()); peak = Math.max(peak, strength()); }
    expect(reached).toBeGreaterThan(0.01);
    expect(strength()).toBeLessThan(0.02 * peak);
    for (let i = 0; i < 600; i++) spread(0.1);
    expect(strength()).toBeLessThan(1e-6);
  });

  it('leaves the water still when no time passes, and rings it when the petal lands', () => {
    empty(3);
    view(0, 0, COLS, ROWS);
    const patch = () => { let m = 0; for (let j = 28; j < 36; j++) for (let i = 58; i < 68; i++) m = Math.max(m, Math.abs(heights[j * (COLS + 2) + i])); return m; };
    advance(9.5, 0, null);
    const before = patch();
    advance(9.5, 0, null);
    expect(patch()).toBe(before);
    advance(9.52, 1 / 30, null);
    expect(patch()).toBeGreaterThan(before + 0.05);
  });

  it('does not name a koi through a lily pad', () => {
    pond(LOOP);
    expect(koiAt(0.8, 0.52)).toBeUndefined(); // the middle of the biggest sunlit pad
    expect(koiAt(5, 5)).toBeUndefined();
  });
});
