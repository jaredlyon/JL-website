import { describe, expect, it } from 'vitest';
import { monthGrid } from './calendar';

describe('monthGrid', () => {
  it('fits February 2026 into four Sunday-first weeks', () => {
    expect(monthGrid(2026, 1)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
  });

  it('starts December 2026 on Tuesday and pads the final week', () => {
    const grid = monthGrid(2026, 11);
    expect(grid).toHaveLength(35);
    expect(grid.slice(0, 7)).toEqual([null, null, 1, 2, 3, 4, 5]);
    expect(grid.slice(-7)).toEqual([27, 28, 29, 30, 31, null, null]);
  });

  it('handles leap days and months that span six weeks', () => {
    expect(monthGrid(2028, 1).filter(day => day !== null).at(-1)).toBe(29);
    const august = monthGrid(2026, 7);
    expect(august).toHaveLength(42);
    expect(august.slice(-7)).toEqual([30, 31, null, null, null, null, null]);
  });
});
