import { describe, expect, it } from 'vitest';
import { render, seaJellies, COLS, ROWS } from './scene';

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

  it('never replays the opening: the whole animal stays where the old loop restarted', () => {
    for (const t of [20.1, 20.5, 36.1, 100.2]) expect(render(t).glyph.filter(g => g !== 0).length).toBeGreaterThan(1200);
  });

  it('cycles the colours back through the opening blue and on round again', () => {
    expect([20.37, 22.37, 34.37, 38.37].map(t => render(t).colours)).toEqual([0, 1, 7, 1]);
  });

  it('never draws two small jellies on the same cell, across a wide, tall window', () => {
    for (let t = 0; t < 300; t += 1.7) {
      const seen = new Set<string>();
      seaJellies(t, -200, 300, -150, 220, (c, r) => {
        const key = `${c},${r}`;
        expect(seen.has(key), `overlap at ${key}, t=${t}`).toBe(false);
        seen.add(key);
      });
    }
  });

  it('fills extra width beside the panel with jellies, but keeps them out from behind the big one', () => {
    const cols = new Set<number>();
    seaJellies(10, -180, 270, 0, ROWS, c => cols.add(Math.floor(c / 23)));
    for (const band of [-7, -4, -1, 5, 8, 10]) expect(cols.has(band), `no jelly in columns ${band * 23}..${band * 23 + 22}`).toBe(true);
    let behind = 0;
    seaJellies(10, 20, 70, 0, ROWS, (c, r) => { if (c >= 20 && c < 70 && r >= 0 && r < ROWS) behind++; });
    expect(behind).toBe(0);
  });

  it('throws the fireworks again on the same beats of every colour cycle', () => {
    for (const t of [32.65, 34.65, 48.65]) expect(render(t).sparks).toBeGreaterThanOrEqual(80);
    expect(render(32.2).sparks).toBeLessThan(20);
    expect(render(26.65).sparks).toBeLessThan(20);
  });
});
