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
  ['/work', 'doc:work'], ['/work/neptune', 'doc:work'], ['/work/anything/nested', 'doc:work'],
  ['/school', 'doc:school'], ['/school/uci', 'doc:school'], ['/school/anything/nested', 'doc:school'],
  ['/work/mit-biomicro', 'doc:work#mit-biomicro'], ['/school/paper', 'doc:school#paper'],
  ['/projects', 'folder:projects'], ['/projects/archive', 'folder:projects/archive'],
  ['/projects/calfog', 'doc:projects/calfog'], ['/projects/archive/cryptocompress', 'doc:projects/archive/cryptocompress'],
  ['/fun', 'folder:fun'], ['/fun/film', 'doc:fun/film'],
  ['/skills', 'skills'], ['/contact', 'contact'], ['/computer', 'computer'], ['/ie', 'ie'],
  ['/recycle', 'recycle'], ['/terminal', 'terminal'], ['/winamp', 'winamp'],
  ['/minesweeper', 'minesweeper'], ['/gallery', 'gallery'], ['/display', 'display'],
  ['/run', 'run'], ['/find', 'find'], ['/help', 'help'],
  ['/gallery/rose', 'gallery#rose'], ['/photos', 'photos'], ['/photos/neowise', 'photos#neowise'],
  ['/films', 'films'], ['/films/short', 'films#short'], ['/ie/friends', 'ie#friends'], ['/ie/unknown', 'ie#unknown'],
  ['/defrag', 'defrag'], ['/sysmon', 'sysmon'], ['/notepad', 'notepad'],
  ['/recycle/jared-website-2025.png', 'image:jared-website-2025.png'],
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
    '/recycle/one/two', '//about', '/projects//calfog', '/projects/calfog.md',
    '/gallery/rose/more', '/photos//neowise', '/films/short/more', '/ie/friends/more', '/defrag/extra',
  ])('rejects unknown route %s', path => {
    expect(keyForPath(path, content)).toBeNull();
  });
});

function setupRouter(path: string, phone = false) {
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
  });

  const entries = new Map<string, WindowInfo>();
  const changes = new Set<() => void>();
  let active: string | undefined;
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
    focus(key) { active = key; emit(); },
    close(key) {
      entries.delete(key);
      if (key === active) active = [...entries.keys()].at(-1);
      emit();
    },
    list: () => [...entries.values()].map(item => ({ ...item, focused: item.key === active })),
    onChange(listener) { changes.add(listener); return () => { changes.delete(listener); }; },
    minimize() {},
    toggleMaximize() {},
    toggleDesktop() {},
    cascade() {},
    tile() {},
  };
  const phoneBack = attachRouter(wm, content);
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

  it('uses the existing stop for phone title-bar Back', () => {
    const { wm, phoneBack, go } = setupRouter('/help', true);
    wm.open('run');
    phoneBack('run');
    expect(location.pathname).toBe('/help');
    expect(wm.list().map(item => item.key)).toEqual(['help']);
    go(-1);
    expect(location.origin).toBe('https://example.com');
  });
});
