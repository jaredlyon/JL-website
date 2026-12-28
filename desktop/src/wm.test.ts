import { describe, expect, it } from 'vitest';
import { tileBounds } from './wm';

const width = 1440;
const height = 574;
const directions = ['vertical', 'horizontal'] as const;

describe('desktop tiling', () => {
  it.each(directions)('fills the desktop with one %s tile', direction => {
    expect(tileBounds(1, width, height, direction)).toEqual([{ x: 0, y: 0, width, height }]);
  });

  it('keeps three windows in full-length strips', () => {
    expect(tileBounds(3, width, height, 'vertical')).toEqual([
      { x: 0, y: 0, width: 480, height },
      { x: 480, y: 0, width: 480, height },
      { x: 960, y: 0, width: 480, height },
    ]);
    expect(tileBounds(3, width, height, 'horizontal')).toEqual([
      { x: 0, y: 0, width, height: 191 },
      { x: 0, y: 191, width, height: 192 },
      { x: 0, y: 383, width, height: 191 },
    ]);
  });

  it.each(directions)('keeps all 22 %s tiles usable and inside the desktop', direction => {
    const bounds = tileBounds(22, width, height, direction);
    expect(bounds).toHaveLength(22);
    for (const tile of bounds) {
      expect(tile.width).toBeGreaterThanOrEqual(240);
      expect(tile.height).toBeGreaterThanOrEqual(140);
      expect(tile.x).toBeGreaterThanOrEqual(0);
      expect(tile.y).toBeGreaterThanOrEqual(0);
      expect(tile.x + tile.width).toBeLessThanOrEqual(width);
      expect(tile.y + tile.height).toBeLessThanOrEqual(height);
    }
    expect(bounds.reduce((area, tile) => area + tile.width * tile.height, 0)).toBe(width * height);
  });

  it('stretches the last row or column instead of leaving empty cells', () => {
    expect(tileBounds(22, width, height, 'vertical').slice(18)).toEqual([
      { x: 0, y: 431, width: 360, height: 143 },
      { x: 360, y: 431, width: 360, height: 143 },
      { x: 720, y: 431, width: 360, height: 143 },
      { x: 1080, y: 431, width: 360, height: 143 },
    ]);
    expect(tileBounds(22, width, height, 'horizontal').slice(20)).toEqual([
      { x: 1200, y: 0, width: 240, height: 287 },
      { x: 1200, y: 287, width: 240, height: 287 },
    ]);
  });

  it('overlaps rows that cannot fit without going below the minimum height', () => {
    const rows = tileBounds(25, width, height, 'vertical').filter(tile => tile.x === 0);
    expect(rows.map(tile => tile.y)).toEqual([0, 109, 217, 326, 434]);
    expect(rows.map(tile => tile.height)).toEqual([140, 140, 140, 140, 140]);
  });
});
