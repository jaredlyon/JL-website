import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FeedView } from '../desktop/src/feed';

const start = 1_700_000_000_000;
const empty = { receivedAt: null, snapshot: null };
const snapshot = { v: 1, at: start, levels: 'spread', pins: [], agents: [] };
const lab = { at: start, gpu: 24, gpuTemp: 55, ramUsed: 38.4, ramTotal: 128, uptimeDays: 5, requestsToday: 100, history: [[24, 30]] };

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function fixture(answer = () => Response.json(empty)) {
  vi.useFakeTimers();
  vi.setSystemTime(start);
  vi.stubEnv('VITE_SFMTA_MODE', 'live');
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const fetch = vi.fn(async () => answer());
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', { setTimeout });
  vi.stubGlobal('fetch', fetch);
  // Each test needs a fresh poller singleton under its own fake clock.
  const module = await import('../desktop/src/feed');
  return { ...module, doc, fetch };
}

describe('shared desktop feed', () => {
  it('discards invalid lab readings without losing the snapshot', async () => {
    const { parseFeed } = await fixture();
    const parse = (value: unknown) => parseFeed({ receivedAt: start, snapshot: { ...snapshot, lab: value } }).snapshot?.lab;
    expect(parse(lab)).toEqual(lab);
    expect(parse({ ...lab, history: [[24, 101]] })).toBeNull();
    expect(parse({ ...lab, requestsToday: 104 })).toBeNull();
  });

  it('polls slowly when collapsed, shares one fast refresh while System Monitor is open, and stops offscreen', async () => {
    const { watchFeed, fetch, doc } = await fixture();
    const strip = vi.fn<(view: FeedView) => void>();
    const collapse = watchFeed(strip, { slow: () => true });
    expect(strip.mock.calls[0][0].state).toBe('connecting');
    await vi.advanceTimersByTimeAsync(0);
    expect(strip.mock.calls.at(-1)?.[0].state).toBe('empty');
    await vi.advanceTimersByTimeAsync(59_999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    const closeMonitor = watchFeed(() => {});
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetch).toHaveBeenCalledTimes(3);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetch).toHaveBeenCalledTimes(3);
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(4);
    closeMonitor();
    collapse();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('backs off after three failures and resumes the fast cadence on success', async () => {
    let failing = true;
    const { watchFeed, fetch } = await fixture(() => failing ? new Response(null, { status: 502 }) : Response.json(empty));
    const listener = vi.fn<(view: FeedView) => void>();
    const unsubscribe = watchFeed(listener);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(listener.mock.calls.at(-1)?.[0].state).toBe('unreachable');
    failing = false;
    await vi.advanceTimersByTimeAsync(59_999);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    expect(listener.mock.calls.at(-1)?.[0].state).toBe('empty');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetch).toHaveBeenCalledTimes(5);
    unsubscribe();
  });

  it('preserves a fresh snapshot on failure, then marks it unreachable on expiry', async () => {
    let failing = false;
    const { watchFeed } = await fixture(() => failing ? new Response(null, { status: 502 }) : Response.json({ receivedAt: start, snapshot }));
    const listener = vi.fn<(view: FeedView) => void>();
    const unsubscribe = watchFeed(listener);
    await vi.advanceTimersByTimeAsync(0);
    expect(listener.mock.calls.at(-1)?.[0].state).toBe('live');
    failing = true;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(listener.mock.calls.at(-1)?.[0].state).toBe('live');
    await vi.advanceTimersByTimeAsync(1);
    expect(listener.mock.calls.at(-1)?.[0]).toMatchObject({ state: 'unreachable', receivedAt: start, snapshot });
    unsubscribe();
  });
});
