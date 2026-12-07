import type { StripHandle, StripStatus } from '../types';
import { div, render, setReducedMotion } from './gpui-kit';
import { createWorld, step, type Agent, type AgentStatus, type WorldView } from './vendor/world.js';
import { scene, type SceneUI } from './vendor/draw.js';
import { lightAt, normalizeReading, fresh, CLEAR, type Reading } from './vendor/sky.js';
import { sfClock } from './vendor/sftime.js';
import { season } from './vendor/calendar.js';
import { nightOf } from './vendor/crown.js';
import { demoSnapshot, demoNextChange } from './vendor/demo.js';
import { assign, cleanPins, type Places, type Rule } from './vendor/placement.js';
import { LIVERIES } from './vendor/livery.js';
import { SCENE } from './vendor/art.gen.js';
import './strip.css';

const PLACES = 'herdr-sfmta.places';
const WEATHER = 'herdr-sfmta.weather';
const NWS = 'https://api.weather.gov/stations/KSFO/observations?limit=12';
const MAX_AGE = 120_000;
interface Snapshot { levels: Rule; pins: unknown[]; agents: Agent[] }
interface Feed { receivedAt: number | null; snapshot: Snapshot | null }

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function rule(value: unknown): value is Rule { return value === 'spread' || value === 'tab' || value === 'space' || value === 'program'; }

function parseFeed(value: unknown): Feed {
  if (!object(value) || !(value.receivedAt === null || finite(value.receivedAt))) throw new Error('Invalid feed timestamp');
  if (value.snapshot === null) return { receivedAt: value.receivedAt, snapshot: null };
  const snap = value.snapshot;
  if (!object(snap) || snap.v !== 1 || !finite(snap.at) || !rule(snap.levels)
    || !Array.isArray(snap.pins) || !Array.isArray(snap.agents) || value.receivedAt === null) throw new Error('Invalid feed snapshot');
  const addresses = new Set<string>();
  const agents = snap.agents.map((a: unknown): Agent => {
    if (!object(a) || typeof a.address !== 'string' || !a.address || addresses.has(a.address)
      || !finite(a.seat) || !Number.isInteger(a.seat) || a.seat < 0
      || !finite(a.tabIndex) || !Number.isInteger(a.tabIndex) || a.tabIndex < 1
      || !finite(a.spaceIndex) || !Number.isInteger(a.spaceIndex) || a.spaceIndex < 0
      || typeof a.tabName !== 'string' || typeof a.spaceName !== 'string'
      || typeof a.program !== 'string' || typeof a.programName !== 'string'
      || typeof a.name !== 'string' || typeof a.title !== 'string'
      || !(a.branch === null || typeof a.branch === 'string') || typeof a.seed !== 'string'
      || !finite(a.helpers) || !Number.isInteger(a.helpers) || a.helpers < 0
      || !(a.since === null || finite(a.since))) throw new Error('Invalid feed agent');
    addresses.add(a.address);
    const status: AgentStatus = a.status === 'working' || a.status === 'blocked' || a.status === 'done' ? a.status : 'idle';
    return {
      address: a.address, status, since: a.since, seat: a.seat, tabIndex: a.tabIndex,
      tabName: a.tabName, spaceIndex: a.spaceIndex, spaceName: a.spaceName,
      program: a.program, programName: a.programName, name: a.name, title: a.title,
      branch: a.branch, seed: a.seed, helpers: a.helpers, agent: null, pane: null, focused: false,
    };
  });
  return { receivedAt: value.receivedAt, snapshot: { levels: snap.levels, pins: snap.pins, agents } };
}

function readStorage(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown; }
  catch { return null; }
}
function store(key: string, value: string): void {
  try { localStorage.setItem(key, value); }
  catch { /* The scene still runs when storage is blocked or full. */ }
}
function savedPlaces(): Places {
  const saved = readStorage(PLACES);
  if (!object(saved)) return {};
  const places: Places = {};
  for (const [address, place] of Object.entries(saved)) {
    if (object(place) && typeof place.tag === 'string' && finite(place.line)
      && Number.isInteger(place.line) && place.line >= 0 && place.line < 3
      && finite(place.seat) && Number.isInteger(place.seat) && place.seat >= 0) {
      places[address] = { tag: place.tag, line: place.line, seat: place.seat };
    }
  }
  return places;
}
function savedWeather(): Reading | null {
  const saved = readStorage(WEATHER);
  if (!object(saved) || !finite(saved.observedAt) || typeof saved.text !== 'string'
    || !(saved.kind === 'rain' || saved.kind === 'drizzle')) return null;
  const { cloud, low, fog, haze, smoke, rain, thunder } = saved;
  if (!finite(cloud) || !finite(low) || !finite(fog) || !finite(haze) || !finite(smoke) || !finite(rain) || !finite(thunder)
    || [cloud, low, fog, haze, smoke, rain, thunder].some(n => n < 0 || n > 1)) return null;
  return { observedAt: saved.observedAt, text: saved.text, kind: saved.kind, cloud, low, fog, haze, smoke, rain, thunder };
}

export function mountStrip(host: HTMLElement, opts: {
  mode: 'demo' | 'live'; feedUrl: string; reducedMotion: boolean; onStatus(s: StripStatus): void;
}): StripHandle {
  const demo = opts.mode === 'demo';
  const t0 = Date.now();
  let world = createWorld(demo ? { gap: [2000, 5000] } : {});
  let drawn = new Set<string>();
  let demoPlaces: Places = {};
  let places = savedPlaces();
  let placesText = JSON.stringify(places);
  let weather = savedWeather();
  let latest: Feed = { receivedAt: null, snapshot: null };
  let responded = false;
  let lastStatus = '';
  let view: WorldView | null = null;
  let hover: string | null = null;
  let tapped: string | null = null;
  let destroyed = false;
  let wakeAt: number | null = null;
  let wakeTimer: number | undefined;
  let enteringTimer: number | undefined;
  let pollTimer: number | undefined;
  let feedTimeout: number | undefined;
  let weatherTimeout: number | undefined;
  let feedRequest: AbortController | null = null;
  let weatherRequest: AbortController | null = null;
  let weatherFetchedAt = -Infinity;
  let P = 1;
  let width = 0;
  let frozenAt = t0;
  let reducedWidth = -1;
  let reducedInput = '';
  let currentStatus: StripStatus = { state: demo ? 'demo' : 'connecting', lastSeen: null };
  const previousHeight = host.style.height;
  host.classList.add('sfmta-strip');
  setReducedMotion(opts.reducedMotion);

  const ui: SceneUI = {
    onHover(id, hovered, cx) {
      const next = hovered ? id : hover === id ? tapped : hover;
      if (next !== hover) { hover = next; cx.notify(); }
    },
    onClick(address) {
      const id = view?.trains.find(train => train.address === address)?.id ?? null;
      tapped = tapped === id ? null : id;
      hover = tapped;
      notify();
    },
    onCoconut() {
      const id = view?.trains.find(train => train.address === view?.needs[0])?.id;
      if (id) { hover = id; tapped = id; notify(); }
    },
  };

  function status(now: number): StripStatus {
    if (demo) return { state: 'demo', lastSeen: null };
    if (!responded) return { state: 'connecting', lastSeen: null };
    if (!latest.snapshot || latest.receivedAt === null) return { state: 'offline', lastSeen: null };
    return { state: now - latest.receivedAt > MAX_AGE ? 'stale' : 'live', lastSeen: latest.receivedAt };
  }

  function notify(): void {
    if (destroyed) return;
    const now = Date.now();
    currentStatus = status(now);
    const statusText = JSON.stringify(currentStatus);
    if (statusText !== lastStatus) { lastStatus = statusText; opts.onStatus(currentStatus); }
    if (!width) { drawn.clear(); render(host, []); return; }
    let levels: Rule = 'spread';
    let agents: Agent[];
    const snap = demo ? demoSnapshot(now - t0, t0, true) : null;
    if (snap) {
      const { placed, memory } = assign(snap.agents, { levels: 'spread', pins: [] }, demoPlaces);
      demoPlaces = memory;
      agents = snap.agents.map((agent, i) => ({ ...agent, ...placed[i], livery: agent.livery }));
    } else if (latest.snapshot) {
      levels = latest.snapshot.levels;
      const list = currentStatus.state === 'stale'
        ? latest.snapshot.agents.map(agent => ({ ...agent, status: 'idle' as const, since: null }))
        : latest.snapshot.agents;
      const alive = new Set(list.map(agent => agent.address));
      const { placed, memory } = assign(list, { levels, pins: cleanPins(latest.snapshot.pins, LIVERIES).pins }, places, alive);
      const text = JSON.stringify(memory);
      if (text !== placesText) { places = memory; placesText = text; store(PLACES, text); }
      agents = list.map((agent, i) => ({ ...agent, ...placed[i], seed: agent.seed, helpers: agent.helpers }));
    } else {
      agents = [];
      // A confirmed empty feed must not leave departing trains claiming to be live.
      if (world.trains.size) { world = createWorld(); drawn.clear(); }
    }
    const W = Math.floor(width / P);
    // Freeze simulation time between input changes as well as disabling native motion.
    if (opts.reducedMotion) {
      const input = JSON.stringify([levels, agents]);
      if (input !== reducedInput || W !== reducedWidth) {
        world = createWorld(demo ? { gap: [2000, 5000] } : {});
        reducedInput = input; reducedWidth = W; frozenAt = now;
      }
    }
    const viewNow = opts.reducedMotion ? frozenAt : now;
    view = step(world, { width: W, levels, agents }, viewNow);
    const entering = new Set(view.trains.filter(train => (opts.reducedMotion || !drawn.has(train.id))
      && train.seg.from !== train.seg.to && viewNow < train.seg.t0 + train.seg.dur).map(train => train.id));
    drawn = new Set(view.trains.map(train => train.id));
    if (hover && !drawn.has(hover)) hover = null;
    if (tapped && !drawn.has(tapped)) tapped = null;
    if (entering.size && !opts.reducedMotion) {
      clearTimeout(enteringTimer);
      enteringTimer = window.setTimeout(notify, 16);
    }
    const clock = sfClock(now);
    const light = lightAt(clock);
    const phase = snap?.phase ?? light.phase;
    const sky = snap?.weather ?? fresh(weather, now) ?? CLEAR;
    const root = div().id('sfmta').size_full().relative().overflow_hidden().bg(SCENE.sky.bands[phase][0]);
    root.children(scene(view, {
      P, W, H: 125, now, phase, light, weather: sky, season: season(clock), night: nightOf(clock),
      clock: { h: clock.hours, m: clock.minutes }, hover, ui, entering,
    }));
    if (currentStatus.state === 'offline' || currentStatus.state === 'stale') {
      const mid = Math.floor(W / 2);
      root.children(SCENE.center.boards.map((board, i) => div().id(`no-service:${i}`).absolute()
        .left((mid + board.x) * P).top(board.y * P).w(board.w * P).h(board.h * P)
        .bg('#0d0f14').text_color('#6b7280').text_size(9).flex().items_center().justify_center().child('NO SERVICE')));
    }
    render(host, [root]);
    const wake = Math.min(
      opts.reducedMotion ? Infinity : view.nextWake ?? Infinity,
      demo ? t0 + demoNextChange(now - t0) : Infinity,
      currentStatus.state === 'live' && latest.receivedAt !== null ? latest.receivedAt + MAX_AGE + 1 : Infinity,
    );
    if (wake !== wakeAt) {
      clearTimeout(wakeTimer);
      wakeAt = Number.isFinite(wake) ? wake : null;
      if (wakeAt !== null) wakeTimer = window.setTimeout(() => { wakeAt = null; notify(); }, Math.max(16, wake - now + 5));
    }
  }

  function resize(): void {
    const ds = window.devicePixelRatio || 1;
    const target = Math.min(250, Math.max(125, 0.26 * window.innerHeight));
    // Boards rows are 6 art px and their text is 9 css px: below 1.5 css px per art px the rows overlap.
    const k = Math.max(Math.ceil(1.5 * ds), Math.round(target * ds / 125));
    P = k / ds;
    const height = `${125 * P}px`;
    if (host.style.height !== height) host.style.height = height;
    width = host.getBoundingClientRect().width;
    notify();
  }

  async function poll(): Promise<void> {
    if (destroyed || demo || document.hidden || feedRequest) return;
    clearTimeout(pollTimer);
    pollTimer = window.setTimeout(() => { pollTimer = undefined; void poll(); }, 10_000);
    const request = new AbortController();
    feedRequest = request;
    feedTimeout = window.setTimeout(() => request.abort(), 9000);
    try {
      // no-store: Cloudflare's zone Browser Cache TTL rewrote max-age=5 to 14400, freezing the strip for hours.
      const response = await fetch(opts.feedUrl, { cache: 'no-store', signal: request.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Feed HTTP ${response.status}`);
      const data = parseFeed(await response.json());
      if (!destroyed && !request.signal.aborted) { latest = data; responded = true; }
    } catch {
      if (!destroyed) responded = true;
    } finally {
      clearTimeout(feedTimeout);
      feedTimeout = undefined;
      if (feedRequest === request) feedRequest = null;
      if (!destroyed) {
        notify();
        if (!document.hidden && pollTimer === undefined) void poll();
      }
    }
  }

  async function refreshWeather(): Promise<void> {
    if (destroyed || demo || document.hidden || weatherRequest || Date.now() - weatherFetchedAt < 600_000) return;
    const request = new AbortController();
    weatherRequest = request;
    weatherFetchedAt = Date.now();
    weatherTimeout = window.setTimeout(() => request.abort(), 9000);
    try {
      const response = await fetch(NWS, { signal: request.signal, headers: { Accept: 'application/geo+json' } });
      if (!response.ok) throw new Error(`Weather HTTP ${response.status}`);
      const data: unknown = await response.json();
      if (!object(data) || !Array.isArray(data.features)) throw new Error('Invalid weather observations');
      const reading = data.features.map(normalizeReading).find((candidate): candidate is Reading => candidate !== null);
      if (reading && !destroyed && !request.signal.aborted) {
        weather = reading; store(WEATHER, JSON.stringify(reading)); notify();
      }
    } catch {
      // Cached observations remain usable until fresh() expires them.
    } finally {
      clearTimeout(weatherTimeout);
      weatherTimeout = undefined;
      if (weatherRequest === request) weatherRequest = null;
    }
  }

  function visibility(): void {
    if (document.hidden) {
      clearTimeout(pollTimer);
      pollTimer = undefined;
      feedRequest?.abort();
      weatherRequest?.abort();
      if (weatherRequest) weatherFetchedAt = -Infinity;
    } else { notify(); void poll(); void refreshWeather(); }
  }
  function clearHover(event: Event): void {
    if (event.type === 'keydown' && (event as KeyboardEvent).key !== 'Escape') return;
    if (hover !== null || tapped !== null) { hover = null; tapped = null; notify(); }
  }
  function outside(event: PointerEvent): void {
    if (event.target instanceof Node && !host.contains(event.target)) clearHover(event);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('pointerdown', outside);
  host.addEventListener('click', clearHover);
  host.addEventListener('keydown', clearHover);
  host.addEventListener('sfmta:notify', notify);
  const periodic = window.setInterval(notify, 30_000);
  const weatherTimer = demo ? undefined : window.setInterval(() => { void refreshWeather(); }, 600_000);
  resize();
  if (!demo) { void poll(); void refreshWeather(); }

  return {
    destroy() {
      destroyed = true;
      clearTimeout(wakeTimer); clearTimeout(enteringTimer); clearTimeout(pollTimer);
      clearTimeout(feedTimeout); clearTimeout(weatherTimeout);
      clearInterval(periodic); clearInterval(weatherTimer);
      feedRequest?.abort(); weatherRequest?.abort();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerdown', outside);
      host.removeEventListener('click', clearHover);
      host.removeEventListener('keydown', clearHover);
      host.removeEventListener('sfmta:notify', notify);
      render(host, []);
      host.classList.remove('sfmta-strip');
      host.style.height = previousHeight;
    },
  };
}
