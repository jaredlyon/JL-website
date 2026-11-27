import { HOME, type Line, type Vfs, type VfsNode } from '../types';

export interface FileEntry { path: string; date?: string; summary?: string; kind?: 'file' | 'dir'; lines?: Line[]; clone?: () => HTMLElement; }
export function normalize(cwd: string, path: string): string {
  const full = path === '~' || path.startsWith('~/') ? HOME + path.slice(1) : path.startsWith('/') ? path : `${cwd}/${path}`;
  const parts: string[] = [];
  for (const part of full.split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return '/' + parts.join('/');
}

export function vfsFromEntries(entries: FileEntry[]): Vfs {
  const files = new Map<string, FileEntry>();
  const add = (path: string, entry: FileEntry) => {
    if (path !== '/') add(path.slice(0, path.lastIndexOf('/')) || '/', { path: '', kind: 'dir' });
    if (!files.has(path) || entry.path) files.set(path, entry);
  };
  add(HOME, { path: HOME, kind: 'dir' });
  for (const entry of entries) add(normalize(HOME, entry.path), entry);
  const stat = (path: string): VfsNode | null => {
    const entry = files.get(path);
    const name = path.split('/').pop() || '/';
    return entry ? { name, kind: entry.kind ?? 'file', hidden: name.startsWith('.'), date: entry.date, summary: entry.summary } : null;
  };
  return {
    resolve(cwd, path) { const p = normalize(cwd, path); return files.has(p) ? p : null; },
    stat,
    list(dir, all) { return [...files.keys()].filter(p => p !== dir && (p.slice(0, p.lastIndexOf('/')) || '/') === dir).map(p => stat(p)!).filter(n => all || !n.hidden); },
    read: path => files.get(path)?.lines ?? null,
    node: path => files.get(path)?.clone?.() ?? null,
    paths: () => [...files.keys()],
    glob(cwd, pattern) {
      const p = normalize(cwd, pattern);
      if (!p.includes('*')) return files.has(p) ? [p] : [];
      const regex = new RegExp('^' + p.split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
      return [...files.keys()].filter(p => regex.test(p) && !stat(p)!.hidden);
    },
  };
}

export function createVfs(content: HTMLElement, extraFiles: Record<string, Line[]>): Vfs {
  const entries: FileEntry[] = [];
  for (const node of content.querySelectorAll<HTMLElement>('[data-path], [data-dir]')) {
    const path = node.dataset.path ?? node.dataset.dir!;
    const entry: FileEntry = { path, date: node.dataset.date, summary: node.dataset.summary, kind: node.dataset.dir ? 'dir' : 'file' };
    if (!node.dataset.dir) {
      entry.clone = () => node.cloneNode(true) as HTMLElement;
      if (path.endsWith('.txt')) {
        const rows = [...node.querySelectorAll('dl > div')];
        const width = Math.max(0, ...rows.map(row => row.querySelector('dt')!.textContent!.length));
        entry.lines = [...rows.map(row => row.querySelector('dt')!.textContent!.padEnd(width + 2) + row.querySelector('dd')!.textContent), ...[...node.querySelectorAll(':scope > p')].map(p => p.textContent ?? '')];
      }
    }
    entries.push(entry);
  }
  entries.push({ path: 'resume.pdf', summary: 'the short version' });
  for (const [path, lines] of Object.entries(extraFiles)) entries.push({ path, lines });
  return vfsFromEntries(entries);
}
