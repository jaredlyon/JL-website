import type { Content, WindowInfo, WindowKey, WindowManager } from './types';

export function keyForPath(path: string, content: Content): WindowKey | null {
  const clean = path.replace(/\/+$/, '');
  if (clean === '/about' || clean === '/resume') return `doc:${clean.slice(1)}`;
  for (const section of ['work', 'school']) {
    if (clean === `/${section}`) return `doc:${section}`;
    if (clean.startsWith(`/${section}/`)) {
      return content.docs.has(clean.slice(1)) ? `doc:${section}#${clean.slice(section.length + 2)}` : `doc:${section}`;
    }
  }
  if (clean === '/projects' || clean === '/projects/archive' || clean === '/fun') return `folder:${clean.slice(1)}`;
  if ((clean.startsWith('/projects/') || clean.startsWith('/fun/')) && content.docs.has(clean.slice(1))) return `doc:${clean.slice(1)}`;
  const detail = /^\/(gallery|photos|films|ie)\/([^/]+)$/.exec(clean);
  if (detail) return `${detail[1]}#${detail[2]}`;
  const app = clean.slice(1);
  if (clean.startsWith('/') && ['skills', 'contact', 'computer', 'ie', 'recycle', 'terminal', 'winamp', 'minesweeper', 'gallery', 'display', 'run', 'find', 'help', 'photos', 'films', 'defrag', 'sysmon', 'notepad'].includes(app)) return app;
  if (/^\/recycle\/[^/]+$/.test(clean)) return `image:${clean.slice('/recycle/'.length)}`;
  return null;
}

const focusedWindow = (windows: readonly WindowInfo[]) => windows.find(item => item.focused);
type RouteState = { waffleDepth: number; key: WindowKey | null };
function readState(state: Partial<RouteState> | null): RouteState {
  const depth = state?.waffleDepth;
  return {
    waffleDepth: typeof depth === 'number' && Number.isSafeInteger(depth) && depth >= 0 ? depth : 0,
    key: typeof state?.key === 'string' ? state.key : null,
  };
}

export function attachRouter(wm: WindowManager, content: Content): (key: WindowKey) => void {
  let state = readState(history.state);
  let routing = false;
  let opening = false;
  let closingOnBack: WindowKey | null = null;
  let previous = wm.list();
  const openedAt = new Map<WindowKey, number>();
  const home = new Map(previous.map(item => [item.key, item.route]));
  const address = (item?: WindowInfo) => item && home.get(item.key) !== item.route ? item.route : '/';
  const title = (item?: WindowInfo) => {
    document.title = item ? `${item.title} · Jared Lyon` : 'Jared Lyon - ML/AI Engineer';
  };

  const update = () => {
    if (routing || opening) return;
    const current = wm.list();
    const focused = focusedWindow(current);
    const old = focusedWindow(previous);
    const path = address(focused);
    const oldPath = address(old);
    title(focused);

    if (old?.key !== focused?.key || oldPath !== path) {
      const oldStillVisible = !old || current.some(item => item.key === old.key && !item.minimized);
      if (focused && old?.key !== focused.key && oldStillVisible && location.pathname !== path) {
        state = { waffleDepth: state.waffleDepth + 1, key: focused.key };
        history.pushState(state, '', path);
      } else {
        state = { ...state, key: focused?.key ?? null };
        history.replaceState(state, '', path + location.search + location.hash);
      }
    }
    for (const item of current) if (!openedAt.has(item.key)) openedAt.set(item.key, state.waffleDepth);
    for (const item of previous) {
      if (current.some(next => next.key === item.key)) continue;
      openedAt.delete(item.key);
      home.delete(item.key);
    }
    previous = current;
  };

  const initial = keyForPath(location.pathname, content);
  if (initial) wm.open(initial);
  previous = wm.list();
  for (const item of previous) openedAt.set(item.key, state.waffleDepth);
  const first = focusedWindow(previous);
  state = { ...state, key: first?.key ?? null };
  history.replaceState(state, '');
  title(first);

  wm.onChange(update);
  const open = wm.open.bind(wm);
  wm.open = (key, place) => {
    // Focus and show() can both emit for one open.
    const outer = opening;
    opening = true;
    try { open(key, place); }
    finally {
      opening = outer;
      if (!outer) update();
    }
  };

  window.addEventListener('popstate', event => {
    const next = readState(event.state);
    const target = keyForPath(location.pathname, content) ?? (location.pathname === '/' ? next.key : null);
    routing = true;
    try {
      if (closingOnBack) wm.close(closingOnBack);
      closingOnBack = null;
      if (next.waffleDepth < state.waffleDepth) {
        for (const item of [...wm.list()].reverse()) {
          if ((openedAt.get(item.key) ?? 0) > next.waffleDepth) wm.close(item.key);
        }
      }
      if (target) {
        const key = target.split('#', 1)[0];
        const existing = wm.list().find(item => item.key === key);
        if (existing && !target.includes('#') && keyForPath(existing.route, content)?.includes('#')) {
          wm.close(existing.key);
          wm.open(target);
        } else if (!existing?.focused || existing.route !== location.pathname) {
          wm.open(target);
        }
      }
    } finally {
      state = next;
      previous = wm.list();
      for (const key of openedAt.keys()) {
        if (previous.some(item => item.key === key)) continue;
        openedAt.delete(key);
        home.delete(key);
      }
      for (const item of previous) if (!openedAt.has(item.key)) openedAt.set(item.key, state.waffleDepth);
      routing = false;
      title(focusedWindow(previous));
    }
  });

  return key => {
    if (closingOnBack) return;
    if (state.waffleDepth === 0) wm.close(key);
    else {
      closingOnBack = key;
      history.back();
    }
  };
}
