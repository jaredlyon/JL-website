// In-memory Ctx for unit tests and the dev harness. No timers, no DOM required.
import { HOME, type Ctx, type Line, type Program, type SecretId, type Skin, type State, type System, type Vfs, type VfsNode } from '../types';

export const lineText = (line: Line = ''): string => (typeof line === 'string' ? line : line.map((s) => s.text).join(''));

function memoryState(): State {
  let user = 'guest';
  let root = false;
  let theme: 'dark' | 'light' = 'dark';
  let crt = false;
  let skin: Skin = 'classic';
  let chosen = false;
  const found: SecretId[] = [];
  return {
    user: () => (root ? 'root' : user),
    setUser: (n) => { user = n; },
    isRoot: () => root,
    setRoot: (on) => { root = on; },
    found: () => found,
    find: (id) => (found.includes(id) ? false : (found.push(id), true)),
    theme: () => theme,
    setTheme: (t) => { theme = t; },
    crt: () => crt,
    setCrt: (on) => { crt = on; },
    skin: () => skin,
    skinChosen: () => chosen,
    setSkin: (s) => { skin = s; chosen = true; },
  };
}

const FILES: Record<string, { node: VfsNode; text: Line[] }> = {
  [`${HOME}/about.md`]: { node: { name: 'about.md', kind: 'file', hidden: false }, text: ["Hey there! I'm Jared."] },
  [`${HOME}/projects/calfog.md`]: {
    node: { name: 'calfog.md', kind: 'file', hidden: false, date: 'now', summary: 'ML forecasting for California tule fog' },
    text: ['CalFog: ML Forecasting for California Tule Fog'],
  },
  [`${HOME}/.bash_history`]: { node: { name: '.bash_history', kind: 'file', hidden: true }, text: ['git push --force'] },
};
const DIRS: Record<string, VfsNode> = {
  [HOME]: { name: 'jared', kind: 'dir', hidden: false },
  [`${HOME}/projects`]: { name: 'projects', kind: 'dir', hidden: false },
};

function normalise(cwd: string, path: string): string {
  const full = path === '~' || path.startsWith('~/') ? HOME + path.slice(1) : path.startsWith('/') ? path : `${cwd}/${path}`;
  const out: string[] = [];
  for (const part of full.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

function memoryVfs(): Vfs {
  const all = () => [...Object.keys(DIRS), ...Object.keys(FILES)];
  const stat = (p: string) => DIRS[p] ?? FILES[p]?.node ?? null;
  return {
    resolve: (cwd, path) => { const p = normalise(cwd, path); return stat(p) ? p : null; },
    list: (dir, showAll) =>
      all().filter((p) => p !== dir && p.slice(0, p.lastIndexOf('/')) === dir).map((p) => stat(p)!).filter((n) => showAll || !n.hidden),
    stat,
    read: (p) => (p.endsWith('.txt') || FILES[p]?.node.hidden ? FILES[p]?.text ?? null : null),
    node: (p) => {
      if (!FILES[p] || typeof document === 'undefined') return null;
      const el = document.createElement('article');
      el.textContent = FILES[p].text.map((l) => lineText(l)).join('\n');
      return el;
    },
    glob: (cwd, pattern) => {
      const re = new RegExp('^' + normalise(cwd, pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
      return all().filter((p) => re.test(p));
    },
    paths: all,
  };
}

/**
 * `lines` receives the plain text of everything printed. `calls` receives `run:<line>`,
 * `startProgram:<name>`, `clear`, and `<systemMethod>:<args joined by space>`.
 */
export function createFakeCtx(overrides: Partial<Ctx> = {}): { ctx: Ctx; lines: string[]; calls: string[] } {
  const lines: string[] = [];
  const calls: string[] = [];
  let cwd = HOME;
  let seed = 42;
  const record = (name: string) => (...args: unknown[]) => { calls.push([name, ...args.map(String)].join(':')); };
  const system: System = {
    reboot: record('reboot'),
    logout: record('logout'),
    powerOff: record('powerOff'),
    detach: record('detach'),
    attach: record('attach'),
    selectWindow: record('selectWindow'),
    openUrl: record('openUrl'),
    copy: async (text) => { calls.push(`copy:${text}`); return true; },
    setStatusNote: record('setStatusNote'),
  };
  const state = memoryState();
  const ctx: Ctx = {
    print: (line) => { lines.push(lineText(line)); },
    stream: async (ls) => { for (const l of ls) ctx.print(l); },
    printNode: (node) => { lines.push(node.textContent ?? ''); },
    clear: () => { calls.push('clear'); },
    run: async (line) => { calls.push(`run:${line}`); },
    startProgram: async (program: Program) => { calls.push(`startProgram:${program.name}`); },
    secret: (id) => { if (state.find(id)) ctx.print(`[secret ${state.found().length}/26: ${id}]`, 'dim'); },
    cwd: () => cwd,
    setCwd: (p) => { cwd = p; },
    state,
    vfs: memoryVfs(),
    system,
    reducedMotion: false,
    now: () => new Date(2026, 10, 27, 2, 14, 7),
    random: () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; },
    ...overrides,
  };
  return { ctx, lines, calls };
}
