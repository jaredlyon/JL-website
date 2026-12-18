import { describe, expect, it } from 'vitest';
import { render, COLS, ROWS } from './scene';

// The reel's own HUD, read off its frames: [t, beats, tentacles, colours].
const HUD: [number, number, number, number][] = [
  [0.1, 1, 0, 0], [2.37, 2, 0, 0], [3.1, 2, 1, 0], [3.6, 2, 5, 0], [4.87, 3, 14, 0],
  [6.1, 3, 14, 0], [6.37, 4, 14, 1], [8.37, 5, 14, 2], [12.37, 7, 14, 4], [16.37, 9, 14, 6], [18.37, 10, 14, 7],
];

describe('jellyfish scene', () => {
  it.each(HUD)('matches the reel HUD at t=%s', (t, beats, tentacles, colours) => {
    const f = render(t);
    expect([f.beats, f.tentacles, f.colours]).toEqual([beats, tentacles, colours]);
  });

  it('throws the finale sparks on the reel\'s beats and lets them die out', () => {
    expect(render(16.5).sparks).toBeLessThan(20);
    expect(render(16.65).sparks).toBeGreaterThanOrEqual(80);
    expect(render(18.65).sparks).toBeGreaterThanOrEqual(80);
    expect(render(18.2).sparks).toBeLessThan(20);
  });

  it('draws the whole animal inside the panel once it has formed', () => {
    const f = render(8);
    expect(f.glyph.filter(g => g !== 0).length).toBeGreaterThan(1200);
    let top = ROWS, bottom = 0;
    for (let i = 0; i < COLS * ROWS; i++) if (f.glyph[i] === '_'.charCodeAt(0)) { const r = Math.floor(i / COLS); top = Math.min(top, r); bottom = Math.max(bottom, r); }
    expect(top).toBeGreaterThan(10); // the rim sits below the crown, nowhere near the edges
    expect(bottom).toBeLessThan(ROWS - 10);
  });

  it('is the same frame for the same time, loop after loop', () => {
    const a = Array.from(render(13.3).glyph);
    expect(Array.from(render(33.3).glyph)).toEqual(a);
  });
});
