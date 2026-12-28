import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachRouter, keyForPath } from './router';
import type { Content, WindowInfo, WindowManager } from './types';

const node = {} as HTMLElement;
const content: Content = {
  sections: { home: node, work: node, projects: node, skills: node, school: node, fun: node, contact: node },
  docs: new Map(['projects/calfog', 'projects/archive/cryptocompress', 'fun/film', 'work/mit-biomicro', 'school/paper'].map(slug => [slug, { slug, path: `${slug}.md`, title: slug, node }])),
  dirs: new Map(), facts: [], credits: null,
};
const mappings = [
  ['/about', 'doc:about'], ['/resume', 'doc:resume'],
  ['/work', 'doc:work'], ['/school', 'doc:school'],
  ['/work/mit-biomicro', 'doc:work#mit-biomicro'], ['/school/paper', 'doc:school#paper'],
  ['/projects', 'folder:projects'], ['/projects/archive', 'folder:projects/archive'],
  ['/projects/calfog', 'doc:projects/calfog'], ['/projects/archive/cryptocompress', 'doc:projects/archive/cryptocompress'],
  ['/fun', 'folder:fun'], ['/fun/film', 'doc:fun/film'],
  ['/skills', 'skills'], ['/contact', 'contact'], ['/computer', 'computer'], ['/ie', 'ie'],
  ['/recycle', 'recycle'], ['/terminal', 'terminal'], ['/winamp', 'winamp'],
  ['/minesweeper', 'minesweeper'], ['/gallery', 'gallery'], ['/display', 'display'],
  ['/run', 'run'], ['/find', 'find'], ['/help', 'help'],
  ['/gallery/rose', 'gallery#rose'], ['/photos', 'photos'], ['/photos/neowise', 'photos#neowise'],
  ['/films', 'films'], ['/films/underwater', 'films#underwater'], ['/ie/friends', 'ie#friends'], ['/ie/unknown', 'ie#unknown'],
  ['/defrag', 'defrag'], ['/sysmon', 'sysmon'], ['/notepad', 'notepad'],
  ['/recycle/jared-website-2025', 'image:jared-website-2025'],
  ['/recycle/jared-website-2025.png', 'image:jared-website-2025'],
] as const;

describe('desktop routes', () => {
  it.each(mappings)('maps %s to %s', (path, key) => {
    expect(keyForPath(path, content)).toBe(key);
  });
  it.each(mappings)('ignores trailing slashes on %s', (path, key) => {
    expect(keyForPath(`${path}/`, content)).toBe(key);
    expect(keyForPath(`${path}///`, content)).toBe(key);
  });
  it.each([
    '', '/', '///', 'about', 'skills', '/unknown', '/About', '/about/more',
    '/projects/missing', '/projects/archive/missing', '/fun/missing', '/fun/film/more',
    '/skills/more', '/contact/more', '/computer/more', '/terminal/more',
    '/work/nope', '/work/anything/nested', '/school/nope', '/school/anything/nested',
    '/recycle/nope', '/recycle/one/two', '//about', '/projects//calfog', '/projects/calfog.md',
    '/gallery/nope', '/photos/nope', '/films/nope',
    '/gallery/rose/more', '/photos//neowise', '/films/underwater/more', '/ie/friends/more', '/defrag/extra',
  ])('rejects unknown route %s', path => {
    expect(keyForPath(path, content)).toBeNull();
  });
});

function setupRouter(path: string, { phone = false, landing = [], onMissing }: {
  phone?: boolean; landing?: string[]; onMissing?: (path: string) => void;
} = {}) {
  const origin = 'https://jaredalyon.dev';
  const stack = [{ url: new URL('https://example.com/'), state: null as unknown }, { url: new URL(path, origin), state: null as unknown }];
  let at = 1;
  const browser = new EventTarget();
  const go = (step: number) => {
    const entry = stack[at + step];
    if (!entry) return;
    at += step;
    vi.stubGlobal('location', entry.url);
    if (entry.url.origin === origin) browser.dispatchEvent(Object.assign(new Event('popstate'), { state: entry.state }));
  };
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', { title: '' });
  vi.stubGlobal('location', stack[at]!.url);
  vi.stubGlobal('history', {
    get state() { return stack[at]!.state; },
    pushState(state: unknown, _title: string, url: string) {
      const entry = { state, url: new URL(url, origin) };
      stack.splice(++at, stack.length, entry);
      vi.stubGlobal('location', entry.url);
    },
    replaceState(state: unknown, _title: string, url?: string) {
      const entry = { state, url: url === undefined ? stack[at]!.url : new URL(url, origin) };
      stack[at] = entry;
      vi.stubGlobal('location', entry.url);
    },
    back: () => go(-1),
    forward: () => go(1),
  });

  const entries = new Map<string, WindowInfo>();
  const changes = new Set<() => void>();
  let active: string | undefined;
  const topVisible = () => [...entries.values()].filter(item => !item.minimized).at(-1)?.key;
  const emit = () => { for (const listener of changes) listener(); };
  const wm: WindowManager = {
    phone,
    open(request) {
      const [key, arg] = request.split('#', 2);
      if (!key) return;
      if (!entries.has(key) || arg) {
        const route = `/${key.replace(/^doc:/, '')}${arg ? `/${arg}` : ''}`;
        entries.set(key, { key, route, title: key, icon: 'help', minimized: false, focused: false });
      }
      wm.focus(key);
    },
    focus(key) {
      const item = entries.get(key);
      if (!item) return;
      item.minimized = false;
      active = key;
      emit();
    },
    close(key) {
      entries.delete(key);
      if (key === active) active = topVisible();
      emit();
    },
    list: () => [...entries.values()].map(item => ({ ...item, focused: item.key === active })),
    onChange(listener) { changes.add(listener); return () => { changes.delete(listener); }; },
    minimize(key) {
      const item = entries.get(key);
      if (!item || phone) return;
      item.minimized = true;
      if (key === active) active = topVisible();
      emit();
    },
    toggleMaximize() {},
    toggleDesktop() {
      if (phone) return;
      const minimize = topVisible() !== undefined;
      for (const item of entries.values()) item.minimized = minimize;
      active = topVisible();
      emit();
    },
    cascade() {},
    tile() {},
  };
  for (const key of landing) wm.open(key);
  const phoneBack = attachRouter(wm, content, onMissing);
  return { wm, phoneBack, go };
}

describe('window history', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('starts at the deep link with the original query and fragment, and Back leaves', () => {
    const { go } = setupRouter('/resume?user=x#y');
    expect(location.href).toBe('https://jaredalyon.dev/resume?user=x#y');
    go(-1);
    expect(location.origin).toBe('https://example.com');
  });

  it('keeps the second window in history even after refocusing the first', () => {
    const { wm, go } = setupRouter('/help');
    wm.open('run');
    wm.focus('help');
    go(-1);
    expect(location.pathname).toBe('/run');
    expect(wm.list().find(item => item.focused)?.key).toBe('run');
    go(1);
    expect(location.pathname).toBe('/help');
    expect(wm.list().find(item => item.focused)?.key).toBe('help');
  });

  it('replaces the current entry on a route change within a window', () => {
    const { wm, go } = setupRouter('/gallery/rose');
    wm.open('gallery#currents');
    expect(location.pathname).toBe('/gallery/currents');
    go(-1);
    expect(location.origin).toBe('https://example.com');
  });

  it('returns to an empty desktop without closing the windows after Show Desktop', () => {
    const { wm, go } = setupRouter('/help');
    wm.open('run');
    wm.toggleDesktop();
    wm.toggleDesktop();
    go(-1);
    expect(location.pathname).toBe('/');
    expect(wm.list()).toMatchObject([
      { key: 'help', focused: false, minimized: true },
      { key: 'run', focused: false, minimized: true },
    ]);
  });

  it('reports a missing address on Back without hiding the landing window', () => {
    const onMissing = vi.fn();
    const { wm, go } = setupRouter('/photos/nope?from=bookmark#top', { landing: ['help'], onMissing });
    wm.open('run');
    go(-1);
    expect(onMissing).toHaveBeenCalledTimes(1);
    expect(onMissing).toHaveBeenCalledWith('/photos/nope');
    expect(wm.list()).toMatchObject([{ key: 'help', focused: true, minimized: false }]);
  });

  it('skips a Back stop that would leave the same address and window', () => {
    const { wm, go } = setupRouter('/help');
    wm.open('run');
    wm.open('contact');
    wm.close('contact');
    expect(location.pathname).toBe('/run');
    go(-1);
    expect(location.pathname).toBe('/help');
    expect(wm.list().find(item => item.focused)?.key).toBe('help');
  });

  it('does not skip the first stop even when it shows the same address and window', () => {
    const { wm, go } = setupRouter('/help');
    wm.open('run');
    wm.close('run');
    go(-1);
    expect(location.href).toBe('https://jaredalyon.dev/help');
  });

  it('skips a Forward stop that would leave the same address and window', () => {
    const { wm, go } = setupRouter('/help');
    wm.open('run');
    wm.open('contact');
    wm.close('contact');
    wm.open('photos');
    go(-3);
    go(1);
    expect(location.pathname).toBe('/run');
    go(1);
    expect(location.pathname).toBe('/photos');
    expect(wm.list().find(item => item.focused)?.key).toBe('photos');
  });

  it('closes one window per phone title-bar Back', () => {
    const { wm, phoneBack, go } = setupRouter('/help', { phone: true });
    wm.open('run');
    wm.open('contact');
    phoneBack('contact');
    expect(location.pathname).toBe('/run');
    expect(wm.list().map(item => item.key)).toEqual(['help', 'run']);
    phoneBack('run');
    expect(location.pathname).toBe('/help');
    expect(wm.list().map(item => item.key)).toEqual(['help']);
    go(-1);
    expect(location.origin).toBe('https://example.com');
  });
});
