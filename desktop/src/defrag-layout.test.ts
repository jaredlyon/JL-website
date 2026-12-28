import { describe, expect, it } from 'vitest';
import { activityLevel, contributionStats, orderSteps, shuffledDays } from './defrag-layout';

const original = Array.from({ length: 365 }, (_, day) => day);

describe('Defragmenter layout', () => {
  it('scrambles the year deterministically without losing a day', () => {
    const fragmented = shuffledDays(original.length);
    expect(fragmented).not.toEqual(original);
    expect(shuffledDays(original.length)).toEqual(fragmented);
    expect(fragmented.slice().sort((a, b) => a - b)).toEqual(original);
  });

  it('restores each day to its original position using only swaps', () => {
    const fragmented = shuffledDays(original.length);
    const ordered = fragmented.slice();
    const swaps = orderSteps(fragmented);
    expect(fragmented).toEqual(ordered);
    for (const [a, b] of swaps) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeGreaterThan(a);
      expect(b).toBeLessThan(ordered.length);
      expect(ordered[b]).toBe(a);
      [ordered[a], ordered[b]] = [ordered[b], ordered[a]];
    }
    expect(ordered).toEqual(original);
  });

  it('assigns exact activity boundaries and resets a streak at zero', () => {
    expect([0, 1, 9, 10, 29, 30, 99, 100].map(activityLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
    expect(contributionStats([5, 10, 2, 0, 10, 3])).toEqual({
      total: 30, busiestDay: 1, longestStreak: 3, currentStreak: 2,
    });
  });
});
