import { beforeEach, describe, expect, it } from 'vitest';
import { dragonfly, nose, pond, pose, spine, view, COLS, LOOP, MARK, ROWS } from './scene';

const copy = (t: number) => { const f = pond(t); return { ink: f.ink.slice(), ground: f.ground.slice() }; };
const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; return n; };
/** Mean difference per colour channel. */
const drift = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let d = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) d += Math.abs(a[i] - b[i]); return d / (a.length * 0.75); };

describe('koi pond scene', () => {
  beforeEach(() => view(0, 0, COLS, ROWS));

  it('comes round exactly: the frame at the end of the loop is the first frame', () => {
    const first = copy(0);
    for (const t of [LOOP, 3 * LOOP]) expect(changed(first.ink, copy(t).ink)).toBe(0);
  });

  it('has no seam: the step across the loop is no bigger than the steps either side', () => {
    const at = (k: number) => copy(LOOP + k / 30).ground;
    const steps = [-3, -2, -1, 0, 1, 2].map(k => drift(at(k), at(k + 1)));
    expect(steps[2]).toBeLessThan(1.3 * Math.max(steps[0], steps[1], steps[3], steps[4], steps[5]));
  });

  // Koi A's keys as the reel's own code gives them: [t, x, y].
  it.each([[0, 0.4, 1.02], [1.6, 0.34, 0.9], [5.4, 0.35, 0.44], [6.2, 0.41, 0.415], [8.6, 0.655, 0.48], [9.4, 0.7, 0.4], [11.5, 0.45, 0.47], [12.6, 0.37, 0.66], [16.4, 0.55, 1.1], [17.8, 0.5, 1.13]])('swims koi A through the reel\'s own path at t=%s', (t, x, y) => {
    const [nx, ny] = nose(0, t);
    expect(nx).toBeCloseTo(x, 2);
    expect(ny).toBeCloseTo(y, 2);
  });

  it('passes koi A over koi B at 6.88 s', () => {
    expect(nose(0, 6.88)[2]).toBeLessThan(nose(1, 6.88)[2]);
    expect(Math.hypot(nose(0, 6.88)[0] - nose(1, 6.88)[0], nose(0, 6.88)[1] - nose(1, 6.88)[1])).toBeLessThan(0.06);
  });

  it('keeps every koi in one piece all the way round, through the end of the loop too', () => {
    for (let k = 0; k < 3; k++) {
      let before: number[][] | null = null;
      for (let f = 0; f <= LOOP * 30 + 3; f++) {
        pose(k, f / 30);
        const now = spine.map(p => p.slice());
        for (let m = 1; m < now.length; m++) expect(Math.hypot(now[m][0] - now[m - 1][0], now[m][1] - now[m - 1][1])).toBeLessThan(0.012);
        if (before) now.forEach((p, m) => expect(Math.hypot(p[0] - before![m][0], p[1] - before![m][1]), `koi ${k} jumped at frame ${f}`).toBeLessThan(0.025));
        before = now;
      }
    }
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

  it('keeps the same picture in the panel when the window is resized', () => {
    const small = copy(7);
    view(-60, 0, COLS + 120, ROWS + 50);
    const big = pond(7);
    let moved = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (let k = 0; k < 4; k++) if (big.ink[(r * big.cols + c + 60) * 4 + k] !== small.ink[(r * COLS + c) * 4 + k]) { moved++; break; }
    expect(moved / (COLS * ROWS)).toBeLessThan(0.01); // only shadows of what stands just outside may differ
  });
});
