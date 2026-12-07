import { describe, expect, it } from 'vitest';
import { opacityKeyframes } from './gpui-kit';

describe('opacityKeyframes', () => {
  it('holds a blink layer off and on instead of interpolating between clamped endpoints', () => {
    expect(opacityKeyframes(-39, 42)).toEqual([
      { offset: 0, opacity: 0 }, { offset: 39 / 81, opacity: 0 },
      { offset: 40 / 81, opacity: 1 }, { offset: 1, opacity: 1 },
    ]);
  });

  it('reverses the blink without a transparent gap between stacked layers', () => {
    expect(opacityKeyframes(42, -39)).toEqual([
      { offset: 0, opacity: 1 }, { offset: 41 / 81, opacity: 1 },
      { offset: 42 / 81, opacity: 0 }, { offset: 1, opacity: 0 },
    ]);
  });

  it('preserves an in-range pulse', () => {
    expect(opacityKeyframes(0.15, 1)).toEqual([
      { offset: 0, opacity: 0.15 }, { offset: 1, opacity: 1 },
    ]);
  });

  it('needs no intermediate clamping for the ease-in lightning endpoints', () => {
    expect(opacityKeyframes(0, 0.45)).toEqual([
      { offset: 0, opacity: 0 }, { offset: 1, opacity: 0.45 },
    ]);
  });

  it('handles a constant opacity without dividing by zero', () => {
    expect(opacityKeyframes(2, 2)).toEqual([
      { offset: 0, opacity: 1 }, { offset: 1, opacity: 1 },
    ]);
  });
});
