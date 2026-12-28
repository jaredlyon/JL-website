import type { Agent, AgentStatus } from './sfmta/vendor/world.js';
import type { Rule } from './sfmta/vendor/placement.js';

export interface Lab {
  at: number;
  gpu: number;
  gpuTemp: number;
  ramUsed: number;
  ramTotal: number;
  uptimeDays: number;
  requestsToday: number | null;
  history: ReadonlyArray<readonly [gpu: number, ram: number]>;
}
export interface Snapshot { v: 1; at: number; levels: Rule; pins: unknown[]; agents: Agent[]; lab: Lab | null }
export type FeedState = 'connecting' | 'live' | 'stale' | 'empty' | 'unreachable';
export interface FeedView { state: FeedState; receivedAt: number | null; agents: readonly Agent[]; snapshot: Snapshot | null; lab: Lab | null }

type Feed = Pick<FeedView, 'receivedAt' | 'snapshot'>;
const MAX_AGE = 120_000;
const FAST = 10_000;
const SLOW = 60_000;
const endpoint = import.meta.env.VITE_SFMTA_FEED ?? 'https://feed.jaredalyon.dev/v1/snapshot';

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function whole(value: unknown, min = 0): value is number { return finite(value) && Number.isSafeInteger(value) && value >= min; }
function pct(value: unknown): value is number { return finite(value) && value >= 0 && value <= 100; }
function pair(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && pct(value[0]) && pct(value[1]);
}
function parseLab(value: unknown): Lab | null {
  if (!object(value)) return null;
  const { at, gpu, gpuTemp, ramUsed, ramTotal, uptimeDays, requestsToday, history } = value;
  if (!whole(at, 1) || !pct(gpu) || !finite(gpuTemp) || !finite(ramTotal) || ramTotal <= 0
    || !finite(ramUsed) || ramUsed < 0 || ramUsed > ramTotal || !whole(uptimeDays)
    || !(requestsToday === null || (whole(requestsToday) && requestsToday % 10 === 0))
    || !Array.isArray(history) || history.length > 60 || !history.every(pair)) return null;
  return { at, gpu, gpuTemp, ramUsed, ramTotal, uptimeDays, requestsToday, history };
}

export function parseFeed(value: unknown): Feed {
  if (!object(value) || !(value.receivedAt === null || finite(value.receivedAt))) throw new Error('Invalid feed timestamp');
  if (value.snapshot === null) return { receivedAt: value.receivedAt, snapshot: null };
  const snap = value.snapshot;
  if (!object(snap) || snap.v !== 1 || !finite(snap.at) || value.receivedAt === null
    || !(snap.levels === 'spread' || snap.levels === 'tab' || snap.levels === 'space' || snap.levels === 'program')
    || !Array.isArray(snap.pins) || !Array.isArray(snap.agents)) throw new Error('Invalid feed snapshot');
  const addresses = new Set<string>();
  const agents = snap.agents.map((a: unknown): Agent => {
    if (!object(a) || typeof a.address !== 'string' || !a.address || addresses.has(a.address)
      || !whole(a.seat) || !whole(a.tabIndex, 1) || !whole(a.spaceIndex)
      || typeof a.tabName !== 'string' || typeof a.spaceName !== 'string'
      || typeof a.program !== 'string' || typeof a.programName !== 'string'
      || typeof a.name !== 'string' || typeof a.title !== 'string'
      || !(a.branch === null || typeof a.branch === 'string') || typeof a.seed !== 'string'
      || !whole(a.helpers) || !(a.since === null || finite(a.since))) throw new Error('Invalid feed agent');
    addresses.add(a.address);
    const status: AgentStatus = a.status === 'working' || a.status === 'blocked' || a.status === 'done' ? a.status : 'idle';
    return {
      address: a.address, status, since: a.since, seat: a.seat, tabIndex: a.tabIndex,
      tabName: a.tabName, spaceIndex: a.spaceIndex, spaceName: a.spaceName,
      program: a.program, programName: a.programName, name: a.name, title: a.title,
      branch: a.branch, seed: a.seed, helpers: a.helpers, agent: null, pane: null, focused: false,
    };
  });
  return { receivedAt: value.receivedAt, snapshot: { v: 1, at: snap.at, levels: snap.levels, pins: snap.pins, agents, lab: parseLab(snap.lab) } };
}

const noAgents: Agent[] = [];
let current: FeedView = { state: 'connecting', receivedAt: null, agents: noAgents, snapshot: null, lab: null };
let latest: Feed = current;
let answered = false;
let failures = 0;
let lastAttempt = -Infinity;
let timer: number | undefined;
let request: AbortController | undefined;
const subscribers = new Set<{ onChange: (view: FeedView) => void; slow?: () => boolean }>();

function publish(now: number): void {
  const { receivedAt, snapshot } = latest;
  const expired = receivedAt !== null && now - receivedAt > MAX_AGE;
  const state = !answered ? 'connecting' : failures && (!snapshot || expired) ? 'unreachable'
    : !snapshot ? 'empty' : expired ? 'stale' : 'live';
  if (state === current.state && receivedAt === current.receivedAt && snapshot === current.snapshot) return;
  current = { state, receivedAt, snapshot, agents: snapshot?.agents ?? noAgents, lab: snapshot?.lab ?? null };
  for (const { onChange } of subscribers) onChange(current);
}

async function poll(): Promise<void> {
  lastAttempt = Date.now();
  const controller = new AbortController();
  request = controller;
  const timeout = window.setTimeout(() => controller.abort(), 9000);
  try {
    // The zone's browser cache TTL can otherwise freeze the strip for hours.
    const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Feed HTTP ${response.status}`);
    const feed = parseFeed(await response.json());
    if (request !== controller) return;
    if (controller.signal.aborted) throw new Error('Feed timed out');
    if (feed.receivedAt !== latest.receivedAt || feed.snapshot?.at !== latest.snapshot?.at) latest = feed;
    failures = 0;
  } catch {
    if (request !== controller) return;
    failures++;
  } finally { clearTimeout(timeout); }
  request = undefined;
  answered = true;
  tick();
}

function tick(): void {
  clearTimeout(timer);
  if (!subscribers.size || document.hidden) return;
  const now = Date.now();
  publish(now);
  if (!subscribers.size || document.hidden) return;
  let slow = true;
  if (failures < 3) {
    for (const subscriber of subscribers) {
      if (!subscriber.slow?.()) { slow = false; break; }
    }
  }
  const due = lastAttempt + (slow ? SLOW : FAST) - now;
  if (!request && due <= 0) void poll();
  const expiry = current.state === 'live' && current.receivedAt !== null ? current.receivedAt + MAX_AGE + 1 - now : FAST;
  // Check collapsed state between slow requests so expanding never waits a full minute.
  timer = window.setTimeout(tick, Math.min(FAST, expiry, due > 0 && !request ? due : FAST));
}

function stop(): void {
  clearTimeout(timer);
  request?.abort();
  request = undefined;
}
function visibility(): void {
  if (document.hidden) stop();
  else tick();
}

/** Calls back at once with the current view and again on every change; polls only with visible subscribers. */
export function watchFeed(onChange: (view: FeedView) => void, opts?: { slow?: () => boolean }): () => void {
  if (import.meta.env.VITE_SFMTA_MODE === 'demo') {
    onChange({ ...current, state: 'empty' });
    return () => {};
  }
  publish(Date.now());
  onChange(current);
  const subscriber = { onChange, slow: opts?.slow };
  subscribers.add(subscriber);
  if (subscribers.size === 1) document.addEventListener('visibilitychange', visibility);
  tick();
  return () => {
    subscribers.delete(subscriber);
    if (!subscribers.size) {
      stop();
      document.removeEventListener('visibilitychange', visibility);
    }
  };
}
