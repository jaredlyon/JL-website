import type { Content, WindowInfo, WindowKey, WindowManager } from './types';

export function keyForPath(path: string, content: Content): WindowKey | null {
  const clean = path.replace(/\/+$/, '');
  if (clean === '/about' || clean === '/resume') return `doc:${clean.slice(1)}`;
  if (clean === '/work' || clean.startsWith('/work/')) return 'doc:work';
  if (clean === '/school' || clean.startsWith('/school/')) return 'doc:school';
  if (clean === '/projects' || clean === '/projects/archive' || clean === '/fun') return `folder:${clean.slice(1)}`;
  if ((clean.startsWith('/projects/') || clean.startsWith('/fun/')) && content.docs.has(clean.slice(1))) return `doc:${clean.slice(1)}`;
  const app = clean.slice(1);
  if (clean.startsWith('/') && ['skills', 'contact', 'computer', 'ie', 'recycle', 'terminal', 'winamp', 'minesweeper', 'gallery', 'display', 'run', 'find', 'help'].includes(app)) return app;
  if (/^\/recycle\/[^/]+$/.test(clean)) return `image:${clean.slice('/recycle/'.length)}`;
  return null;
}

const routeForKey = (key: WindowKey): string => {
  if (key.startsWith('doc:')) return `/${key.slice(4)}`;
  if (key.startsWith('folder:')) return `/${key.slice(7)}`;
  if (key.startsWith('image:')) return `/recycle/${key.slice(6)}`;
  return `/${key}`;
};

export function attachRouter(wm: WindowManager, content: Content): void {
  let depth = 0;
  let routing = true;
  let opening = false;
  let previous: readonly WindowInfo[] = wm.list();
  const openedAt = new Map<WindowKey, number>(previous.map(item => [item.key, 0]));
  // Windows the homepage opened itself: while one is focused the address stays "/".
  const home = new Set(previous.map(item => item.key));
  const update = () => {
    const current = wm.list();
    const focused = current.find(item => item.focused);
    document.title = focused ? `${focused.title} · Jared Lyon` : 'Jared Lyon - ML/AI Engineer';
    for (const key of home) if (!current.some(item => item.key === key)) home.delete(key);
    if (!routing && !opening) {
      const newWindows = current.filter(item => !previous.some(old => old.key === item.key));
      const route = focused && !home.has(focused.key) ? routeForKey(focused.key) : '/';
      if (newWindows.length) {
        depth += 1;
        for (const item of newWindows) openedAt.set(item.key, depth);
        history.pushState({ waffleDepth: depth }, '', route);
      } else {
        history.replaceState({ waffleDepth: depth }, '', route);
      }
      for (const item of previous) if (!current.some(next => next.key === item.key)) openedAt.delete(item.key);
      previous = current;
    }
  };
  wm.onChange(update);
  const open = wm.open.bind(wm);
  wm.open = (key, place) => {
    // Batch the render/focus notifications into one route change per open.
    const outer = opening;
    opening = true;
    try { open(key, place); }
    finally {
      opening = outer;
      if (!outer) update();
    }
  };
  const initial = keyForPath(location.pathname, content);
  history.replaceState({ waffleDepth: 0 }, '', '/');
  routing = false;
  if (initial) wm.open(initial);
  else update();

  window.addEventListener('popstate', event => {
    const state = event.state as { waffleDepth?: unknown } | null;
    const nextDepth = typeof state?.waffleDepth === 'number' && Number.isInteger(state.waffleDepth) && state.waffleDepth >= 0 ? state.waffleDepth : 0;
    const target = keyForPath(location.pathname, content);
    routing = true;
    try {
      if (nextDepth < depth) {
        for (const item of [...wm.list()].reverse()) {
          if ((openedAt.get(item.key) ?? 0) > nextDepth) wm.close(item.key);
        }
      }
      depth = nextDepth;
      if (target) {
        const exists = wm.list().some(item => item.key === target);
        wm.open(target);
        if (!exists && wm.list().some(item => item.key === target)) openedAt.set(target, depth);
      }
    } finally {
      previous = wm.list();
      for (const key of openedAt.keys()) if (!previous.some(item => item.key === key)) openedAt.delete(key);
      routing = false;
      update();
    }
  });
}
