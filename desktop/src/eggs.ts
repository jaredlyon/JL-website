import { EGG_IDS, type EggId, type Eggs } from './types';

const found = new Set<EggId>();
try {
  const stored: unknown = JSON.parse(localStorage.getItem('waffle.eggs') ?? '[]');
  if (Array.isArray(stored)) {
    for (const id of EGG_IDS) if (stored.includes(id)) found.add(id);
  }
} catch { /* Storage can be unavailable in private or embedded sessions. */ }
const listeners = new Set<() => void>();

export const eggs: Eggs = {
  total: EGG_IDS.length,
  count: () => found.size,
  found(id) {
    if (found.has(id)) return;
    found.add(id);
    try { localStorage.setItem('waffle.eggs', JSON.stringify([...found])); } catch { /* Keep this session's discoveries. */ }
    for (const listener of listeners) listener();
  },
  onChange(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
};
