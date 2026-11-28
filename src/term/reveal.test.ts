import { expect, it } from 'vitest';
import { revealMs } from './reveal';

it('prints each skin at its own pace, capped', () => {
  expect(revealMs('omp', 10, 0)).toBe(200);
  expect(revealMs('omp', 100, 0)).toBe(500);
  expect(revealMs('classic', 10, 0)).toBe(80);
  expect(revealMs('classic', 500, 0)).toBe(300);
  expect(revealMs('crt', 0, 480)).toBe(500);
  expect(revealMs('crt', 0, 5000)).toBe(2000);
});
