import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendFile, mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { isAssistantRequest, pacificMidnight, parseHardware, requestsToday } from './lab.mjs';

const home = vi.hoisted(() => ({ path: '' }));
vi.mock('node:os', async importOriginal => ({ ...await importOriginal(), homedir: () => home.path }));
afterEach(async () => { if (home.path) { await rm(home.path, { recursive: true, force: true }); home.path = ''; } });

const hour = 3600_000;
const now = Date.parse('2026-07-25T18:00:00Z');
const line = (role, timestamp) => JSON.stringify({ type: 'message', timestamp: new Date(now).toISOString(), message: { role, timestamp } });

describe('publisher lab readings', () => {
  it('reports used memory rather than free memory and drops fractional uptime days', () => {
    const memory = 'MemTotal: 125000000 kB\nMemFree: 1000 kB\nMemAvailable: 87500000 kB\n';
    expect(parseHardware('24, 62\n', memory, '177100.32 871.11\n'))
      .toEqual({ gpu: 24, gpuTemp: 62, ramUsed: 35.8, ramTotal: 119.2, uptimeDays: 2 });
    expect(parseHardware('[N/A], 62\n', memory, '177100.32 871.11\n')).toBeNull();
    expect(parseHardware('24, 62\n', 'MemTotal: 125000000 kB\n', '177100.32 871.11\n')).toBeNull();
  });

  it.each([
    ['2026-03-08T15:00:00Z', '2026-03-08T08:00:00Z'],
    ['2026-07-25T18:00:00Z', '2026-07-25T07:00:00Z'],
    ['2026-11-01T17:00:00Z', '2026-11-01T07:00:00Z'],
    ['2026-12-01T07:59:59Z', '2026-11-30T08:00:00Z'],
  ])('finds Pacific midnight at %s', (instant, midnight) => {
    expect(pacificMidnight(Date.parse(instant))).toBe(Date.parse(midnight));
  });

  it('uses the assistant message timestamp, not the outer log timestamp', () => {
    const midnight = pacificMidnight(now);
    expect(isAssistantRequest(line('assistant', midnight), midnight)).toBe(true);
    expect(isAssistantRequest(line('assistant', midnight - 1), midnight)).toBe(false);
    expect(isAssistantRequest(line('user', now), midnight)).toBe(false);
    expect(isAssistantRequest(line('assistant', null), midnight)).toBe(false);
  });

  it('counts only today’s files, resumes partial append records, and caches for five minutes', async () => {
    home.path = await mkdtemp(join(tmpdir(), 'waffle-feed-test-'));
    const dir = join(home.path, '.omp/agent/sessions/example');
    await mkdir(dir, { recursive: true });
    const file = join(dir, 'test.jsonl');
    const old = join(dir, 'old.jsonl');
    const assistant = line('assistant', now);
    const split = assistant.length - 12;
    await writeFile(file, `${`${assistant}\n`.repeat(9)}${assistant.slice(0, split)}`);
    await writeFile(old, `not a current JSON record\n`);
    await utimes(file, now / 1000, now / 1000);
    await utimes(old, (now - 24 * hour) / 1000, (now - 24 * hour) / 1000);
    expect(await requestsToday(now)).toBe(0);
    await appendFile(file, `${assistant.slice(split)}\n`);
    await utimes(file, (now + 1000) / 1000, (now + 1000) / 1000);
    expect(await requestsToday(now + 299_999)).toBe(0);
    expect(await requestsToday(now + 300_000)).toBe(10);
    await appendFile(file, 'not valid JSON\n');
    await utimes(file, (now + 301_000) / 1000, (now + 301_000) / 1000);
    expect(await requestsToday(now + 600_000)).toBeNull();
  });
});
