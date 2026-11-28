import { SECRETS, SKINS, type SecretId, type Skin, type State } from './types';

export function sanitizeUser(raw: string): string | null {
  const name = raw.trim().toLowerCase();
  return /^[a-z][a-z0-9_-]{0,15}$/.test(name) ? name : null;
}

export function describeClient(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Macintosh|Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'somewhere';
  return `${browser} on ${os}`;
}

const memory = new Map<string, string>();
export function stored(key: string, session = false): string | null {
  try { return (session ? sessionStorage : localStorage).getItem(key) ?? memory.get(key) ?? null; }
  catch { return memory.get(key) ?? null; }
}
export function store(key: string, value: string, session = false): void {
  memory.set(key, value);
  try { (session ? sessionStorage : localStorage).setItem(key, value); } catch { /* Private browsing still works in memory. */ }
}

export function createState(): State {
  let user = sanitizeUser(stored('jare.user') ?? '') ?? 'guest';
  if (user === 'root' || user === 'jared') user = 'guest';
  let root = stored('jare.root', true) === '1';
  let theme: 'light' | 'dark' = stored('jare.theme') === 'light' ? 'light' : 'dark';
  const storedSkin = stored('jare.skin');
  let chosen = SKINS.includes(storedSkin as Skin);
  let skin: Skin = chosen ? storedSkin as Skin : 'omp';
  let found: SecretId[] = [];
  try {
    const value: unknown = JSON.parse(stored('jare.secrets') ?? '[]');
    if (Array.isArray(value)) found = SECRETS.filter(id => value.includes(id));
  } catch { /* Ignore invalid persisted data. */ }
  const apply = () => {
    if (typeof document === 'undefined') return;
    const classes = document.documentElement.classList;
    classes.toggle('skin-omp', skin === 'omp');
    classes.toggle('skin-crt', skin === 'crt');
    classes.toggle('light', skin === 'classic' && theme === 'light');
  };
  apply();
  return {
    user: () => root ? 'root' : user,
    setUser(name) { user = name; root = false; store('jare.user', name); store('jare.root', '0', true); },
    isRoot: () => root,
    setRoot(on) { root = on; store('jare.root', on ? '1' : '0', true); },
    found: () => [...found],
    find(id) { if (found.includes(id)) return false; found.push(id); store('jare.secrets', JSON.stringify(found)); return true; },
    theme: () => theme,
    setTheme(value) { theme = value; store('jare.theme', theme); apply(); },
    skin: () => skin,
    skinChosen: () => chosen,
    setSkin(value) {
      const leavingCrt = skin === 'crt' && value !== 'crt';
      skin = value; chosen = true; store('jare.skin', value);
      // The tube collapses to a line before the next skin appears.
      if (leavingCrt && typeof document !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('console')) {
        document.documentElement.classList.add('crt-off');
        setTimeout(() => { document.documentElement.classList.remove('crt-off'); apply(); }, 250);
      } else apply();
    },
  };
}
