import { describe, expect, it } from 'vitest';
import { nextTrack } from './winamp-order';

describe('Winamp playlist order', () => {
  it('advances in playlist order, stopping or wrapping at the end', () => {
    expect(nextTrack(4, 1, null, false, 0)).toBe(2);
    expect(nextTrack(4, 3, null, false, 0)).toBeNull();
    expect(nextTrack(4, 3, null, true, 0)).toBe(0);
  });

  it('shuffles each track once before stopping, even with repeated random draws', () => {
    const seen = new Set([2]);
    let current = 2;
    for (const expected of [1, 3, 0]) {
      const next = nextTrack(4, current, seen, false, 0.5);
      expect(next).toBe(expected);
      seen.add(expected);
      current = expected;
    }
    expect(nextTrack(4, current, seen, false, 0.5)).toBeNull();
  });

  it('avoids repeating the final shuffled track immediately on restart', () => {
    const seen = new Set([0, 1, 2, 3]);
    expect(nextTrack(4, 0, seen, true, 0)).toBe(1);
    expect(nextTrack(4, 3, seen, true, 0.99)).toBe(2);
  });
});
