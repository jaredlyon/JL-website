import type { StripHandle } from '../types';
import { watchFeed, type FeedView } from '../feed';
import { div, render, setReducedMotion } from './gpui-kit';
import { createWorld, step, wait, type Agent, type WorldView } from './vendor/world.js';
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

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }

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
  mode: 'demo' | 'live'; reducedMotion: boolean; slow(): boolean; onStatus(view: FeedView): void;
}): StripHandle {
  const demo = opts.mode === 'demo';
  const t0 = Date.now();
  let world = createWorld(demo ? { gap: [2000, 5000] } : {});
  let drawn = new Set<string>();
  let demoPlaces: Places = {};
  let places = savedPlaces();
  let placesText = JSON.stringify(places);
  let weather = savedWeather();
  let latest: FeedView | undefined, shownStatus: FeedView | undefined;
  let view: WorldView | null = null;
  let hover: string | null = null;
  let tapped: string | null = null;
  let destroyed = false;
  let wakeAt: number | null = null;
  let wakeTimer: number | undefined;
  let enteringTimer: number | undefined;
  let weatherTimeout: number | undefined;
  let weatherRequest: AbortController | null = null;
  let weatherFetchedAt = -Infinity;
  let P = 1;
  let width = 0;
  let compact = false;
  let offset = 0;
  let frozenAt = t0;
  let reducedWidth = -1;
  let reducedInput = '';
  const previousHeight = host.style.height;
  const clip = document.createElement('div');
  clip.className = 'sfmta-clip';
  const card = document.createElement('div');
  card.className = 'sfmta-card';
  card.id = 'waffle-train-card';
  card.setAttribute('role', 'tooltip');
  card.hidden = true;
  const cardName = document.createElement('div');
  const cardTitle = document.createElement('div');
  const cardBranch = document.createElement('div');
  card.append(cardName, cardTitle, cardBranch);
  let cardTrain: HTMLElement | null = null;
  host.append(clip, card);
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
      const address = compact ? view?.needs.find(id => view?.trains.some(t => t.line === 1 && t.address === id)) : view?.needs[0];
      const id = view?.trains.find(train => train.address === address)?.id;
      if (id) { hover = id; tapped = id; notify(); }
    },
  };

  function notify(): void {
    if (destroyed || document.hidden) return;
    if (latest && latest !== shownStatus) {
      shownStatus = latest;
      opts.onStatus(latest);
    }
    const now = Date.now();
    if (!width) {
      hover = tapped = null;
      card.hidden = true;
      cardTrain = null;
      drawn.clear();
      if (clip.hasChildNodes()) render(clip, []);
      return;
    }
    let levels: Rule = 'spread';
    let agents: Agent[];
    const snap = demo ? demoSnapshot(now - t0, t0, true) : null;
    if (snap) {
      const { placed, memory } = assign(snap.agents, { levels: 'spread', pins: [] }, demoPlaces);
      demoPlaces = memory;
      agents = snap.agents.map((agent, i) => ({ ...agent, ...placed[i], livery: agent.livery }));
    } else if (latest?.snapshot) {
      levels = latest.snapshot.levels;
      const list = latest.state !== 'live'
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
    const trains = compact ? view.trains.filter(train => train.line === 1) : view.trains;
    const entering = new Set(trains.filter(train => (opts.reducedMotion || !drawn.has(train.id))
      && train.seg.from !== train.seg.to && viewNow < train.seg.t0 + train.seg.dur).map(train => train.id));
    drawn = new Set(trains.map(train => train.id));
    if (hover && !view.trains.some(t => t.id === hover)) hover = null;
    if (tapped && !view.trains.some(t => t.id === tapped)) tapped = null;
    if (entering.size && !opts.reducedMotion) {
      clearTimeout(enteringTimer);
      enteringTimer = window.setTimeout(notify, 16);
    }
    const clock = sfClock(now);
    const light = lightAt(clock);
    const phase = snap?.phase ?? light.phase;
    const sky = snap?.weather ?? fresh(weather, now) ?? CLEAR;
    const root = div().id('sfmta').absolute().left(0).top(-offset).w_full().h(SCENE.h * P)
      .overflow_hidden().bg(SCENE.sky.bands[phase][0]);
    const noService = latest && latest.state !== 'connecting' && latest.state !== 'live';
    const shown = noService ? { ...view, trains, board: { west: [], east: [] } } : compact ? { ...view, trains } : view;
    root.children(scene(shown, {
      P, W, H: SCENE.h, now, phase, light, weather: sky, season: season(clock), night: nightOf(clock),
      clock: { h: clock.hours, m: clock.minutes }, hover: null, ui, entering,
    }));
    if (noService) {
      const mid = Math.floor(W / 2);
      root.children(SCENE.center.boards.map((board, i) => div().id(`no-service:${i}`).absolute()
        .left((mid + board.x) * P).top(board.y * P).w(board.w * P).h(board.h * P)
        .flex().items_center().justify_center().child('NO SERVICE')));
    }
    render(clip, [root]);
    const train = hover === null ? undefined : view.trains.find(t => t.id === hover);
    let trigger = train ? clip.querySelector<HTMLElement>(`[data-sfmta-id="${CSS.escape(train.id)}"]`) : null;
    if (train && compact && !trigger && !noService) {
      const west = view.board.west.findIndex(cell => cell?.focus === train.address);
      const east = view.board.east.findIndex(cell => cell?.focus === train.address);
      trigger = clip.querySelector<HTMLElement>(`[data-sfmta-id="row:${west >= 0 ? `0:${west}` : `1:${east}`}"]`);
    }
    if (cardTrain !== trigger) {
      cardTrain?.removeAttribute('aria-describedby');
      trigger?.setAttribute('aria-describedby', card.id);
      cardTrain = trigger;
    }
    card.hidden = !train || !trigger;
    if (train && trigger) {
      const { name, status, since, title, branch } = train.info;
      cardName.textContent = `${name} · ${status}${since === null ? '' : ` ${wait(now - since)}`}`;
      cardTitle.textContent = title;
      cardBranch.textContent = branch ? `⎇ ${branch}` : '';
      const x = trigger.getBoundingClientRect().left - clip.getBoundingClientRect().left;
      card.style.left = `${Math.max(0, Math.min(x, width - card.offsetWidth))}px`;
      card.style.top = `${(compact ? host.clientHeight : trigger.offsetTop + trigger.offsetHeight) + 3}px`;
    }
    const wake = Math.min(
      opts.reducedMotion ? Infinity : view.nextWake ?? Infinity,
      demo ? t0 + demoNextChange(now - t0) : Infinity,
    );
    if (wake !== wakeAt) {
      clearTimeout(wakeTimer);
      wakeAt = Number.isFinite(wake) ? wake : null;
      if (wakeAt !== null) wakeTimer = window.setTimeout(() => { wakeAt = null; notify(); }, Math.max(16, wake - now + 5));
    }
  }

  function resize(): void {
    if (destroyed || document.hidden) return;
    const ds = window.devicePixelRatio || 1;
    const short = window.innerHeight < 520;
    compact = short || document.documentElement.classList.contains('phone');
    const target = Math.min(250, Math.max(125, 0.26 * window.innerHeight));
    width = host.getBoundingClientRect().width;
    const normal = Math.max(Math.ceil(1.5 * ds), Math.round(target * ds / SCENE.h)) / ds;
    // Both boards fit inside 270 art px; y44–87 spans the boards and the street rail.
    P = compact && width ? Math.min(1.5, width / 270) : normal;
    offset = compact ? 44 * P : 0;
    const height = `${compact ? Math.min(short ? 64 : 96, 43 * P) : SCENE.h * P}px`;
    if (host.style.height !== height) host.style.height = height;
    host.style.setProperty('--sfmta-board-font', `${Math.min(9, 6 * P)}px`);
    notify();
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
      weatherRequest?.abort();
      if (weatherRequest) weatherFetchedAt = -Infinity;
      clearTimeout(wakeTimer);
      clearTimeout(enteringTimer);
      wakeAt = null;
    } else { resize(); void refreshWeather(); }
  }
  function clearHover(): void {
    if (hover !== null || tapped !== null) { hover = null; tapped = null; notify(); }
  }
  function escape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || card.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    cardTrain?.focus({ preventScroll: true });
    clearHover();
  }
  function outside(event: PointerEvent): void {
    if (event.target instanceof Node && !host.contains(event.target)) clearHover();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('pointerdown', outside);
  host.addEventListener('click', clearHover);
  document.addEventListener('keydown', escape, true);
  clip.addEventListener('sfmta:notify', notify);
  const periodic = window.setInterval(notify, 30_000);
  const weatherTimer = demo ? undefined : window.setInterval(() => { void refreshWeather(); }, 600_000);
  resize();
  const unwatch = demo ? undefined : watchFeed(next => { latest = next; notify(); }, { slow: opts.slow });
  if (!demo) void refreshWeather();

  return {
    destroy() {
      destroyed = true;
      clearTimeout(wakeTimer); clearTimeout(enteringTimer); clearTimeout(weatherTimeout);
      clearInterval(periodic); clearInterval(weatherTimer);
      unwatch?.(); weatherRequest?.abort();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('pointerdown', outside);
      host.removeEventListener('click', clearHover);
      document.removeEventListener('keydown', escape, true);
      clip.removeEventListener('sfmta:notify', notify);
      render(clip, []);
      clip.remove(); card.remove();
      host.classList.remove('sfmta-strip');
      host.style.removeProperty('--sfmta-board-font');
      host.style.height = previousHeight;
    },
  };
}
