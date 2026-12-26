import { beforeEach, describe, expect, it } from 'vitest';
import { spring, view, COLS, ROWS, INKS } from './scene';

const isPink = (ink: number) => ink >= INKS.indexOf('#94304f') && ink < INKS.indexOf('#3a3a3d');
/** Blossom cells in the crown, rows 0-91 of the panel. */
function crown(t: number) {
  const f = spring(t);
  let n = 0;
  for (let i = 0; i < 92 * COLS; i++) if (f.letters[i] && isPink(f.rgb[i])) n++;
  return n;
}
/** Petal cells in the air under the crown, clear of the trunk. */
function falling(t: number) {
  const f = spring(t);
  let n = 0;
  for (let r = 94; r < 117; r++) for (let c = 0; c < COLS; c++) if ((c < 74 || c > 100) && f.letters[r * COLS + c] && isPink(f.rgb[r * COLS + c])) n++;
  return n;
}

describe('cherry blossom scene', () => {
  beforeEach(() => view(0, 0, COLS, ROWS));

  // Pink cells counted in the reel's own frames, one row per moment.
  it.each([[4, 2008], [5, 3327], [6, 4585], [7, 5838], [8, 6904], [12, 7493]])('blooms on the reel\'s schedule at t=%s', (t, reel) => {
    expect(crown(t)).toBeGreaterThan(reel * 0.75);
    expect(crown(t)).toBeLessThan(reel * 1.25);
  });

  it('starts as bare ground, and drops no petals before the crown fills', () => {
    expect(crown(1)).toBe(0);
    expect(falling(7)).toBe(0);
  });

  it('never restarts: the crown stays whole and petals keep falling, across the reel\'s 20 s cut and for an hour', () => {
    for (const t of [19.9, 20, 20.1, 40, 60.03, 600, 3600]) {
      expect(crown(t), `crown at ${t}`).toBeGreaterThan(6000);
      expect(falling(t), `petals at ${t}`).toBeGreaterThan(50);
    }
  });

  it('has no seam: no frame changes much more than any other', () => {
    const changes: number[] = [];
    let before = spring(19).letters.slice();
    for (let k = 1; k <= 30 * 30; k++) {
      const after = spring(19 + k / 30).letters;
      let n = 0;
      for (let i = 0; i < after.length; i++) if (after[i] !== before[i]) n++;
      changes.push(n);
      before = after.slice();
    }
    const cycle = 4 * 30; // the wind comes round every 4 s, so each cycle should look like the last
    const peaks = Array.from({ length: changes.length / cycle | 0 }, (_, i) => Math.max(...changes.slice(i * cycle, (i + 1) * cycle)));
    expect(Math.max(...peaks) / Math.min(...peaks)).toBeLessThan(1.15);
  });

  it('fills a window of any shape with sky, right to its edges', () => {
    const [col, row, cols, rows] = [-300, -200, 780, ROWS + 200];
    view(col, row, cols, rows);
    const f = spring(30);
    for (let r = 0; r + 20 <= rows; r += 20) {
      for (let c = 0; c + 30 <= cols; c += 30) {
        let n = 0;
        for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) if (f.letters[(r + y) * cols + c + x]) n++;
        expect(n, `bare block at ${c + col},${r + row}`).toBeGreaterThan(20);
      }
    }
  });

  it('keeps the same picture in the panel when the window is resized', () => {
    const small = spring(25).letters.slice(), ink = spring(25).rgb.slice();
    view(-90, -40, COLS + 180, ROWS + 40);
    const big = spring(25);
    let moved = 0;
    for (let r = 1; r < ROWS; r++) for (let c = 1; c < COLS - 1; c++) {
      const i = (r + 40) * big.cols + c + 90;
      if (big.letters[i] !== small[r * COLS + c] || big.rgb[i] !== ink[r * COLS + c]) moved++;
    }
    expect(moved).toBe(0);
  });
});
