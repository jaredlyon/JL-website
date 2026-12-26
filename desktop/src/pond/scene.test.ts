import { beforeEach, describe, expect, it } from 'vitest';
import { empty, swim } from './koi';
import { dragonfly, pond, setSky, view, COLS, LOOP, MARK, ROWS } from './scene';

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
});
