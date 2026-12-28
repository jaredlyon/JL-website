// Shared contract for the Waffle 98 desktop. Every slice builds against these names; change them only here.

/** Original 32x32 pixel icons in /icons/<name>.svg (desktop/public/icons). */
export type IconName =
  | 'doc' | 'computer' | 'folder' | 'folder-open' | 'control-panel' | 'pdf' | 'winamp' | 'outlook' | 'ie'
  | 'terminal' | 'minesweeper' | 'notepad' | 'recycle' | 'recycle-full' | 'display' | 'waffle' | 'shutdown'
  | 'programs' | 'documents' | 'settings' | 'image' | 'link' | 'train'
  | 'photos' | 'mediaplayer' | 'defrag' | 'sysmon' | 'website'
  | 'calfog' | 'sfmta' | 'copd' | 'dynmap' | 'brain' | 'svi' | 'gracetop' | 'run' | 'find' | 'help' | 'favorites';

export const iconUrl = (name: IconName): string => `/icons/${name}.svg`;

/** Section ids, in the terminal's index.html order. */
export type SectionId = 'home' | 'work' | 'projects' | 'skills' | 'school' | 'fun' | 'contact';

/** One `[data-path]` article from the terminal's index.html. */
export interface DocEntry {
  path: string;      // data-path verbatim, e.g. "projects/calfog.md", "skills.txt", "about.md"
  slug: string;      // path without ".md"/".txt", e.g. "projects/calfog", "skills", "about"
  title: string;     // first <h3> text, else a title derived from the slug ("About", "Skills", "Contact")
  date?: string;     // data-date
  summary?: string;  // data-summary
  node: HTMLElement; // the original <article>; never mutate it, clone it with node.cloneNode(true)
}

export interface DirEntry { slug: string; date?: string; summary?: string } // a `[data-dir]` block, e.g. "projects/archive"

export interface Content {
  sections: Record<SectionId, HTMLElement>; // the original <section data-window=...> elements
  docs: Map<string, DocEntry>;              // keyed by slug, in document order
  dirs: Map<string, DirEntry>;              // keyed by slug
  facts: Array<[label: string, value: HTMLElement]>; // the home neofetch <dl> rows (<dd> elements, not cloned)
  credits: HTMLElement | null;              // footer.credits, if present
}

/** Desktop easter eggs; the counter in My Computer shows found/total. */
export type EggId = 'konami' | 'shutdown' | 'context-menu' | 'recycle' | 'minesweeper-win' | 'run';
export const EGG_IDS: readonly EggId[] = ['konami', 'shutdown', 'context-menu', 'recycle', 'minesweeper-win', 'run'];

/**
 * Window keys. A key names one window; opening an open key focuses it.
 *   'doc:<slug>'   WordPad on one DocEntry (e.g. 'doc:about', 'doc:projects/calfog', 'doc:fun/film')
 *   'doc:resume'   Resume.doc (composite)        'doc:work'   Work History.doc (all work/* docs)
 *   'doc:school'   Education.doc (all school/* docs)
 *   'folder:projects' | 'folder:projects/archive' | 'folder:fun'
 *   'photos' | 'films' | 'defrag' | 'sysmon' | 'notepad' (accessories)
 *   'computer' | 'skills' | 'contact' | 'ie' | 'recycle' | 'terminal' | 'winamp' | 'minesweeper' | 'gallery'
 *   'display'      Display Properties
 *   'image:<name>' image viewer on /recycle/<name>.webp; the address leaves out the extension, or Cloudflare would cache the page as a picture
 * A key passed to open() may end in '#<arg>' ('gallery#rose', 'photos#neowise', 'doc:work#mit-biomicro'): the part
 * before '#' names the window, and the arg goes to that window's show().
 */
export type WindowKey = string;

export interface AppHost {
  readonly key: WindowKey;
  readonly content: Content;
  readonly phone: boolean;            // true in the phone shell (full-screen windows)
  readonly reducedMotion: boolean;
  open(key: WindowKey): void;         // open or focus another window
  openExternal(url: string): void;    // window.open(url, '_blank', 'noopener')
  close(): void;                      // close this window
  setTitle(title: string): void;
  resize(width: number, height: number): void; // new body size in CSS px, for programs whose content changes size
  setRoute(route: string): void;      // change this window's address, e.g. '/gallery/rose' while that piece shows
  egg(id: EggId): void;               // record a discovered egg
}

export interface AppWindowSpec {
  key: WindowKey;
  route: string;          // URL path while focused, e.g. '/projects/calfog'; '/' for none
  title: string;          // title bar + taskbar text, e.g. 'calfog.doc - WordPad'
  icon: IconName;
  width: number;          // preferred desktop size in CSS px (content box of the window body)
  height: number;
  resizable: boolean;
  /** Grow to at least these fractions of the desktop area when opened on a desktop; aspect = body width / body height. */
  fill?: { width?: number; height?: number; aspect?: number };
  /** Builds the window body. Called once per open; the element is placed inside the window frame. */
  render(host: AppHost): HTMLElement;
  /** Called after render, and again when the open window is asked for with another '#arg'. */
  show?(arg: string): void;
  /** Called when the window closes (stop timers, keep audio alive if the app wants). */
  destroy?(): void;
}

/** Every app module exports one factory of this shape. Returns null for an unknown key. */
export type AppFactory = (key: WindowKey, content: Content) => AppWindowSpec | null;

export interface WindowInfo { key: WindowKey; route: string; title: string; icon: IconName; minimized: boolean; focused: boolean }

export interface Bounds { x: number; y: number; width: number; height: number }

export interface WindowManager {
  readonly phone: boolean;
  open(key: WindowKey, place?: Bounds): void; // focus if open, else resolve + open (pushes a history entry); place = frame bounds in desktop-area px
  close(key: WindowKey): void;
  focus(key: WindowKey): void;      // also restores a minimized window
  minimize(key: WindowKey): void;
  toggleMaximize(key: WindowKey): void;
  toggleDesktop(): void;            // Show Desktop: minimize everything; with nothing showing, bring the windows back
  cascade(): void;
  tile(direction: 'horizontal' | 'vertical'): void;
  list(): readonly WindowInfo[];    // in opening order
  onChange(fn: () => void): () => void; // open/close/focus/minimize/title; returns unsubscribe
}

/** Things the shell chrome (taskbar, Start menu, icons, eggs) asks of main.ts. */
export interface ShellActions {
  shutdown(): void;               // shows the "safe to turn off" screen
  openExternal(url: string): void;
  egg(id: EggId): void;
}

export interface Eggs {
  found(id: EggId): void;  // idempotent; persists in localStorage 'waffle.eggs' (JSON array of EggId)
  count(): number;
  readonly total: number;  // EGG_IDS.length
  onChange(fn: () => void): () => void;
}

export interface StartMenu { toggle(): void; close(): void; isOpen(): boolean }

/** Live-strip status, reported by the SFMTA strip to the Active Desktop window's status bar. */
export type StripState = 'demo' | 'connecting' | 'live' | 'stale' | 'offline';
export interface StripStatus { state: StripState; lastSeen: number | null } // lastSeen: epoch ms of the newest snapshot, if any

export interface StripHandle { destroy(): void }

/** Display Properties values, persisted in localStorage under the listed keys. */
export type SchemeId = 'standard' | 'high-contrast' | 'eggplant' | 'rainy-day';          // 'waffle.scheme'
// 'waffle.wallpaper' replaced 'waffle.background' when Baker Beach became the default (every earlier visitor had stored 'teal').
export type BackgroundId = 'baker' | 'neowise' | 'teal' | 'clouds' | 'waffle' | 'fog';               // 'waffle.wallpaper'
export type SaverId = 'pond' | 'fireworks' | 'beach' | 'rose' | 'jellyfish' | 'currents' | 'sakura' | 'off';
export interface DisplaySettings { scheme: SchemeId; background: BackgroundId; saver: SaverId; saverMinutes: 1 | 2 | 5 | 10 } // 'waffle.saver' (a SaverId; 'on' from before there was a choice), 'waffle.saverMinutes'
export const DEFAULT_DISPLAY: DisplaySettings = { scheme: 'standard', background: 'baker', saver: 'pond', saverMinutes: 2 };
