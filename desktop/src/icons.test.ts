import { describe, expect, it } from 'vitest';
import { layoutIcons } from './icons';

describe('layoutIcons', () => {
  it('anchors each group to its corner', () => {
    const cells = layoutIcons([['tl', 1, 2], ['tr', 0, 0], ['bl', 1, 0], ['br', 0, 1]], [], 10, 6);
    expect(cells).toEqual([[1, 2], [9, 0], [1, 5], [9, 4]]);
  });

  it('lets a saved place win and moves the icon it displaced to the nearest free cell', () => {
    const cells = layoutIcons([['tl', 0, 0], ['tr', 0, 0]], [undefined, [0, 0]], 5, 4);
    expect(cells[1]).toEqual([0, 0]);
    expect(Math.abs(cells[0]![0]) + Math.abs(cells[0]![1])).toBe(1);
  });

  it('never stacks icons while the grid has room, even when every home collides', () => {
    const homes = Array.from({ length: 12 }, () => ['tl', 0, 0] as const);
    const cells = layoutIcons(homes, [], 4, 3);
    expect(new Set(cells.map(cell => cell.join())).size).toBe(12);
    for (const [col, row] of cells) {
      expect(col).toBeGreaterThanOrEqual(0); expect(col).toBeLessThan(4);
      expect(row).toBeGreaterThanOrEqual(0); expect(row).toBeLessThan(3);
    }
  });

  it('snaps exact (at) homes to their nearest cell and keeps the half-cell stagger rows apart', () => {
    const cells = layoutIcons([['at', 4.02, 0.8], ['at', 5.02, 0.8], ['at', 4.52, 1.9], ['at', 5.52, 1.9], ['tl', 5, 1]], [], 10, 6);
    expect(cells.slice(0, 4)).toEqual([[4, 1], [5, 1], [5, 2], [6, 2]]);
    expect(cells[4]).not.toEqual([5, 1]); // a corner icon never lands on a cluster cell
  });
});
