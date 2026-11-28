import { describe, expect, it } from 'vitest';
import { createState, describeClient, sanitizeUser } from './state';

describe('sanitizeUser', () => {
  it('normalizes valid names and rejects unsafe or long names', () => {
    expect(sanitizeUser(' Lucas ')).toBe('lucas');
    for (const value of ['a b', '1abc', 'abcdefghijklmnopq', '<script>']) expect(sanitizeUser(value)).toBeNull();
  });
});
describe('describeClient', () => {
  it('identifies Chrome on Windows', () => expect(describeClient('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')).toBe('Chrome on Windows'));
  it('identifies Safari on iOS before macOS', () => expect(describeClient('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iOS'));
  it('identifies Firefox on Linux', () => expect(describeClient('Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0')).toBe('Firefox on Linux'));
  it('recognizes Edge and Opera ahead of Chrome', () => {
    expect(describeClient('Windows Chrome/131 Safari/537 Edg/131')).toBe('Edge on Windows');
    expect(describeClient('Linux Chrome/131 OPR/115')).toBe('Opera on Linux');
  });
});
it('defaults to the omp skin until one is chosen, then remembers it', () => {
  const state = createState();
  expect(state.skin()).toBe('omp'); expect(state.skinChosen()).toBe(false);
  state.setSkin('classic');
  expect(createState().skin()).toBe('classic'); expect(createState().skinChosen()).toBe(true);
});
it('keeps state usable without browser storage and deduplicates secrets', () => {
  const state = createState(); state.setUser('lucas'); state.setRoot(true);
  expect(state.user()).toBe('root'); state.setRoot(false); expect(state.user()).toBe('lucas');
  expect(state.find('tmux')).toBe(true); expect(state.find('tmux')).toBe(false);
  state.setTheme('light'); state.setSkin('crt');
  expect(createState().theme()).toBe('light'); expect(createState().skin()).toBe('crt');
});
