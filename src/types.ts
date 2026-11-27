// Frozen contract shared by every slice. Only Main edits this file.

export const HOST = 'jare-dev';
export const SESSION = 'portfolio';
export const HOME = '/home/jared';
export const EMAIL = 'jaredalyon@gmail.com';
export const RESUME_URL = '/resume_jared_lyon.pdf';
export const LINKS = {
  github: 'https://github.com/jaredlyon',
  linkedin: 'https://www.linkedin.com/in/jaredalyon/',
  repo: 'https://github.com/jaredlyon/JL-website',
} as const;

export const WINDOWS = ['home', 'work', 'projects', 'skills', 'school', 'fun', 'contact'] as const;
export type WindowId = (typeof WINDOWS)[number];

export const SECRETS = [
  'sudo', 'boba', 'fortune', 'cowsay', 'gitlog', 'calfog', 'nvidia-smi', 'omp', 'hire', 'theme', 'crt',   // EggsText
  'vim', 'htop', 'man', 'cmatrix', 'sl', 'rmrf', 'exit', 'reboot', 'shutdown', 'music',                  // EggsPrograms
  'minesweeper',                                                                                         // Minesweeper
  'dotfiles', 'tmux', 'konami', 'shades',                                                                // Core
] as const;
export type SecretId = (typeof SECRETS)[number];

export type Style = 'normal' | 'dim' | 'bright' | 'err';
/** `cmd`: clicking the span runs that command line in the active window. */
export interface Span { text: string; style?: Style; href?: string; cmd?: string; }
export type Line = string | Span[];

export const SKINS = ['omp', 'classic'] as const;
export type Skin = (typeof SKINS)[number];

export interface State {
  user(): string;                       // 'guest' by default; 'root' while root
  setUser(name: string): void;
  isRoot(): boolean;
  setRoot(on: boolean): void;
  found(): readonly SecretId[];
  find(id: SecretId): boolean;          // true when newly found
  theme(): 'dark' | 'light';
  setTheme(theme: 'dark' | 'light'): void;
  crt(): boolean;
  setCrt(on: boolean): void;
  skin(): Skin;                         // 'omp' until the visitor chooses
  skinChosen(): boolean;
  setSkin(skin: Skin): void;
}

export interface VfsNode { name: string; kind: 'file' | 'dir'; hidden: boolean; date?: string; summary?: string; }
export interface Vfs {
  resolve(cwd: string, path: string): string | null;   // absolute normalised path; null when missing
  list(dir: string, all: boolean): VfsNode[];
  stat(path: string): VfsNode | null;
  read(path: string): Line[] | null;                    // text files (hidden files, .txt)
  node(path: string): HTMLElement | null;               // a fresh clone of an entry's content node
  glob(cwd: string, pattern: string): string[];
  paths(): string[];                                    // every absolute path, files and dirs
}

export interface System {
  reboot(extraBootLine?: string): void;
  logout(): void;
  powerOff(): void;
  detach(): void;
  attach(): void;
  selectWindow(id: WindowId): void;
  openUrl(href: string): void;
  copy(text: string): Promise<boolean>;
  setStatusNote(text: string | null, cmd?: string): void;
}

export interface Ctx {
  print(line?: Line, style?: Style): void;
  /** Prints lines one at a time. Resolves early, with every line printed, when the visitor presses a key or under reduced motion. */
  stream(lines: Line[], msPerLine: number): Promise<void>;
  printNode(node: Node): void;
  clear(): void;
  run(commandLine: string): Promise<void>;
  startProgram(program: Program): Promise<void>;       // resolves when the program exits
  secret(id: SecretId): void;                          // records it and prints `[secret n/26: id]` when new
  cwd(): string;
  setCwd(path: string): void;
  readonly state: State;
  readonly vfs: Vfs;
  readonly system: System;
  readonly reducedMotion: boolean;
  now(): Date;
  random(): number;
}

export type CommandFn = (ctx: Ctx, args: string[], raw: string) => void | Promise<void>;
/** `summary` present means `help` and tab-completion show it. */
export interface CommandSpec { name: string; aliases?: string[]; summary?: string; run: CommandFn; }

export interface ProgramHost {
  exit(message?: Line): void;
  setStatusBarVisible(visible: boolean): void;
  readonly ctx: Ctx;
}
export interface Program {
  name: string;
  mount(root: HTMLElement, host: ProgramHost): void;
  onKey(e: KeyboardEvent): void;        // every keydown while mounted
  unmount(): void;
}
