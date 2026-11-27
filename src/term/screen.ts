import { HOME, HOST, WINDOWS, type Ctx, type Line, type Program, type State, type Style, type System, type Vfs, type WindowId } from '../types';
import { allCommands } from '../commands';
import { histories, routeFor } from '../commands/core';
import { sanitizeUser } from '../state';
import { boot, screenResume } from './boot';
import { complete, dispatch } from './shell';

interface TerminalWindow {
  id: WindowId; root: HTMLElement; output: HTMLElement; prompt: HTMLElement; label: HTMLElement; mirror: HTMLElement; input: HTMLInputElement;
  cwd: string; history: string[]; historyIndex: number; initialized: boolean; pending: Promise<void>; busy: boolean; ctx: Ctx;
}

export function mountTerminal(viewport: HTMLElement, nav: HTMLElement, state: State, vfs: Vfs): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const windows = new Map<WindowId, TerminalWindow>();
  const clock = nav.querySelector<HTMLElement>('.clock')!;
  const note = nav.querySelector<HTMLElement>('.note')!;
  const windowLinks = [...nav.querySelectorAll<HTMLAnchorElement>('[data-window]')];
  let active: TerminalWindow;
  let previous: WindowId | null = 'projects';
  let mode: 'tmux' | 'boot' | 'login' | 'off' | 'detached' = 'boot';
  let mounted: { program: Program; root: HTMLElement; finish: (message?: Line) => void } | null = null;
  let finishStream: (() => void) | null = null;
  let prefixUntil = 0, konamiIndex = 0, generation = 0;
  const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  const special = document.createElement('div'); special.className = 'special-screen'; special.hidden = true; viewport.append(special);
  const cleanup = (root: HTMLElement) => root.querySelectorAll('#neofetch').forEach(node => node.dispatchEvent(new Event('dispose')));
  const promptText = (win: TerminalWindow) => `${state.user()}@${HOST}:${win.cwd === HOME ? '~' : win.cwd.startsWith(HOME + '/') ? '~' + win.cwd.slice(HOME.length) : win.cwd}${state.isRoot() ? '#' : '$'} `;
  const refreshPrompt = () => {
    for (const win of windows.values()) { win.label.textContent = promptText(win); win.mirror.textContent = win.input.value; }
    if (active) document.title = `${state.user()}@${HOST}: ${active.cwd === HOME ? '~' : active.cwd}`;
  };
  const updateNav = () => {
    windowLinks.forEach((link, index) => {
      const id = link.dataset.window as WindowId;
      link.textContent = `${index}:${id}${id === active?.id ? '*' : id === previous ? '-' : ''}`;
      if (id === active?.id) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    nav.hidden = mode !== 'tmux';
  };
  const appendLine = (target: HTMLElement, line: Line = '', style: Style | 'command-line' = 'normal') => {
    const row = document.createElement('div'); row.className = `term-line ${style}`;
    if (typeof line === 'string') row.textContent = line || '\u00a0';
    else for (const span of line) {
      const element = document.createElement(span.cmd || span.href ? 'a' : 'span');
      element.textContent = span.text; element.className = span.style ?? 'normal';
      if (span.href) (element as HTMLAnchorElement).href = span.href;
      if (span.cmd) { element.dataset.cmd = span.cmd; (element as HTMLAnchorElement).href ||= '#'; }
      else if (span.href) { (element as HTMLAnchorElement).target = '_blank'; (element as HTMLAnchorElement).rel = 'noopener'; }
      row.append(element);
    }
    target.append(row); return row;
  };
  const destination = (win: TerminalWindow) => mounted?.root ?? (mode === 'detached' ? special : win.output);
  const scrollAfter = (marker: HTMLElement) => {
    if (!marker.isConnected) return;
    const top = marker.offsetTop;
    viewport.scrollTop = marker.parentElement!.offsetHeight - marker.offsetTop > viewport.clientHeight ? top : viewport.scrollHeight;
  };
  const show = (next: typeof mode) => {
    mode = next;
    for (const win of windows.values()) win.root.hidden = next !== 'tmux' || win !== active;
    special.hidden = next === 'tmux';
    updateNav();
  };
  const select = (id: WindowId, push = false) => {
    if (mounted || mode === 'boot' || mode === 'off' || mode === 'login') return;
    if (active?.id !== id) previous = active?.id ?? previous;
    active = windows.get(id)!;
    show('tmux'); refreshPrompt();
    if (push) history.pushState({}, '', id === 'home' ? '/' : '/' + id);
    viewport.focus({ preventScroll: true });
    if (!active.initialized) {
      active.initialized = true;
      const win = active;
      const defaults = id === 'home' ? ['neofetch', 'cat about.md'] : id === 'projects' ? ['ls -lt projects/'] : [id === 'skills' ? 'cat skills.txt' : id === 'contact' ? 'cat contact.txt' : `cat ${id}/*.md`];
      defaults.forEach(line => enqueue(win, line, true));
      win.pending = win.pending.then(() => {
        if (id === 'home') win.ctx.print('tip: click the bar below, press 0-6, or type help', 'dim');
        if (id === 'projects') win.ctx.print([{ text: 'open one: click a name', cmd: 'ls -lt projects/', style: 'dim' }, { text: ' · ', style: 'dim' }, { text: 'everything: cat projects/*.md', cmd: 'cat projects/*.md', style: 'dim' }]);
        if (win === active) viewport.scrollTop = 0;
      });
    }
  };
  const route = () => {
    const path = decodePath(location.pathname);
    const [name, ...rest] = path.split('/').filter(Boolean);
    const id: WindowId = !name ? 'home' : WINDOWS.includes(name as WindowId) ? name as WindowId : 'home';
    select(id);
    if (name && !WINDOWS.includes(name as WindowId)) {
      const win = active;
      history.replaceState({}, '', '/' + location.search);
      win.pending = win.pending.then(() => win.ctx.print(`bash: cd: ${path}: No such file or directory`));
    }
    else if (rest.length) {
      const win = active, relative = `${name}/${rest.join('/')}`;
      const directory = vfs.resolve(HOME, relative);
      const file = `${relative}.md`, resolved = vfs.resolve(HOME, file);
      if (directory && vfs.stat(directory)?.kind === 'dir') enqueue(win, `ls -lt ${relative}/`, true, true);
      else if (resolved) enqueue(win, `cat ${file}`, true, true);
      else win.pending = win.pending.then(() => win.ctx.print(`bash: cd: ${path}: No such file or directory`));
    }
  };
  const reset = (extra?: string) => {
    generation++;
    finishStream?.(); mounted?.finish();
    for (const win of windows.values()) { cleanup(win.output); win.output.replaceChildren(); win.initialized = false; win.cwd = HOME; win.input.value = ''; win.pending = Promise.resolve(); win.busy = false; }
    show('boot');
    boot(special, state, reduced, () => { mode = 'tmux'; route(); }, true, extra);
  };
  const system: System = {
    reboot: reset,
    logout() {
      show('login'); special.replaceChildren();
      const form = document.createElement('form'); const label = document.createElement('label'); label.textContent = 'jare-dev login: ';
      const input = document.createElement('input'); input.name = 'user'; input.autocomplete = 'off'; input.maxLength = 16; input.setAttribute('aria-label', 'User name');
      const button = document.createElement('button'); button.type = 'button'; button.textContent = '[guest]';
      label.append(input); form.append(label, button); special.append(form, screenResume());
      const login = (raw: string) => {
        const name = sanitizeUser(raw || 'guest');
        if (!name || name === 'root' || name === 'jared') { const error = document.createElement('p'); error.textContent = 'login: invalid user name (try guest)'; form.append(error); return; }
        state.setUser(name); special.replaceChildren(); show('tmux'); refreshPrompt(); viewport.focus();
      };
      form.addEventListener('submit', e => { e.preventDefault(); login(input.value); }); button.addEventListener('click', () => login('guest')); input.focus();
    },
    powerOff() {
      show('off'); special.replaceChildren();
      const button = document.createElement('button'); button.className = 'power-on dim'; button.textContent = 'press any key to power on'; button.addEventListener('click', () => reset()); special.append(button, screenResume()); button.focus();
    },
    detach() {
      show('detached'); special.replaceChildren();
      appendLine(special, '[detached (from session portfolio)]');
      appendLine(special, [{ text: `${state.user()}@jare-dev:~$ ` }, { text: 'tmux attach', cmd: 'tmux attach' }]);
      const form = document.createElement('form'); const input = document.createElement('input'); input.setAttribute('aria-label', 'Detached shell command'); input.autocomplete = 'off'; form.append(input); special.append(form, screenResume());
      form.addEventListener('submit', e => { e.preventDefault(); const line = input.value; input.value = ''; void enqueue(active, line); });
    },
    attach() { special.replaceChildren(); show('tmux'); refreshPrompt(); },
    selectWindow(id) { select(id, true); },
    openUrl(href) { if (href.startsWith('mailto:')) location.href = href; else window.open(href, '_blank', 'noopener'); },
    async copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } },
    setStatusNote(text, cmd) {
      note.replaceChildren(); note.hidden = !text;
      if (text) { const link = document.createElement('a'); link.textContent = text; link.href = '#'; link.dataset.cmd = cmd ?? ''; note.append(link); }
    },
  };

  async function enqueue(win: TerminalWindow, line: string, typed = false, top = false): Promise<void> {
    const token = generation;
    win.pending = win.pending.then(async () => {
      if (token !== generation) return;
      win.busy = true; win.prompt.hidden = true; win.root.style.paddingBottom = '';
      win.history.push(line); win.historyIndex = win.history.length;
      const marker = appendLine(destination(win), promptText(win), 'command-line');
      if (typed && !reduced && line.length) {
        const start = performance.now();
        await new Promise<void>(resolve => {
          const step = () => {
            if (token !== generation) { resolve(); return; }
            const t = Math.min(1, (performance.now() - start) / 200);
            marker.textContent = promptText(win) + line.slice(0, Math.floor(t * line.length));
            if (t < 1) requestAnimationFrame(step); else resolve();
          }; step();
        });
      } else marker.textContent = promptText(win) + line;
      if (token !== generation) return;
      await dispatch(win.ctx, allCommands, line);
      if (token !== generation) return;
      refreshPrompt(); win.busy = false; win.prompt.hidden = false;
      if (mode === 'tmux' && win === active) {
        if (top) {
          // Room below the output so the command can sit at the top even when its output is short.
          win.root.style.paddingBottom = `${Math.max(0, viewport.clientHeight - (win.root.offsetHeight - marker.offsetTop))}px`;
          viewport.scrollTop = marker.offsetTop;
        } else scrollAfter(marker);
      }
    }).catch(error => { win.ctx.print(`shell: ${error instanceof Error ? error.message : 'command failed'}`); win.busy = false; win.prompt.hidden = false; });
    return win.pending;
  }

  for (const id of WINDOWS) {
    const root = document.createElement('section'); root.className = 'terminal-window'; root.dataset.terminalWindow = id; root.hidden = true;
    const output = document.createElement('div'); output.className = 'buffer';
    const prompt = document.createElement('form'); prompt.className = 'prompt';
    const label = document.createElement('span'); const mirror = document.createElement('span'); mirror.className = 'input-mirror';
    const cursor = document.createElement('span'); cursor.className = 'cursor'; cursor.textContent = '█'; cursor.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input'); input.className = 'shell-input'; input.autocomplete = 'off'; input.setAttribute('autocapitalize', 'off'); input.spellcheck = false; input.setAttribute('aria-label', 'Shell command');
    prompt.append(label, mirror, cursor, input); root.append(output, prompt); viewport.append(root);
    const win = { id, root, output, prompt, label, mirror, input, cwd: HOME, history: [], historyIndex: 0, initialized: false, pending: Promise.resolve(), busy: false } as unknown as TerminalWindow;
    win.ctx = {
      print: (line, style) => { appendLine(destination(win), line, style); },
      printNode: node => { destination(win).append(node); },
      clear() { const target = destination(win); cleanup(target); target.replaceChildren(); },
      async stream(lines, ms) {
        if (reduced) { lines.forEach(line => win.ctx.print(line)); return; }
        await new Promise<void>(resolve => {
          let index = 0; let timer: number | undefined;
          const finish = () => { clearTimeout(timer); while (index < lines.length) win.ctx.print(lines[index++]); finishStream = null; resolve(); };
          finishStream = finish;
          const step = () => { if (index < lines.length) { win.ctx.print(lines[index++]); timer = window.setTimeout(step, ms); } else finish(); };
          step();
        });
      },
      run: line => dispatch(win.ctx, allCommands, line),
      async startProgram(program) {
        if (mounted) return;
        const programRoot = document.createElement('div'); programRoot.className = 'program-root'; viewport.append(programRoot); win.root.hidden = true;
        await new Promise<void>(resolve => {
          let exited = false;
          const finish = (message?: Line) => {
            if (exited) return; exited = true; program.unmount(); programRoot.remove(); mounted = null;
            win.root.hidden = mode !== 'tmux' || win !== active; nav.hidden = mode !== 'tmux';
            if (message) win.ctx.print(message); viewport.focus({ preventScroll: true }); resolve();
          };
          mounted = { program, root: programRoot, finish };
          program.mount(programRoot, { ctx: win.ctx, exit: finish, setStatusBarVisible: visible => { nav.hidden = !visible || mode !== 'tmux'; } });
        });
      },
      secret(id) { if (state.find(id)) win.ctx.print(`[secret ${state.found().length}/26: ${id}]`, 'dim'); },
      cwd: () => win.cwd,
      setCwd(path) { win.cwd = path; refreshPrompt(); },
      state, vfs, system, reducedMotion: reduced, now: () => new Date(), random: () => Math.random(),
    };
    histories.set(win.ctx, win.history); windows.set(id, win);
    prompt.addEventListener('submit', event => {
      event.preventDefault(); if (win.busy) return;
      const line = input.value; input.value = ''; mirror.textContent = ''; void enqueue(win, line);
    });
    prompt.addEventListener('click', () => input.focus());
    input.addEventListener('input', refreshPrompt);
    input.addEventListener('keydown', event => {
      if (mounted || finishStream) return;
      if (event.key === 'Tab') {
        event.preventDefault(); const result = complete(input.value, win.cwd, vfs, allCommands.filter(c => c.summary).map(c => c.name)); input.value = result.completed;
        if (result.options.length > 1) win.ctx.print(result.options.join('  ')); refreshPrompt();
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault(); win.historyIndex = Math.max(0, Math.min(win.history.length, win.historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
        input.value = win.history[win.historyIndex] ?? ''; refreshPrompt();
      }
    });
  }
  active = windows.get('home')!;
  nav.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-window]');
    if (link) { event.preventDefault(); select(link.dataset.window as WindowId, true); }
  });
  document.addEventListener('click', event => {
    const element = (event.target as Element).closest<HTMLElement>('[data-cmd], [data-copy]');
    if (!element || element.closest('#content')) return;
    if (element.dataset.cmd) {
      event.preventDefault();
      if (mounted) return;
      const cmd = element.dataset.cmd;
      if (cmd.startsWith('cat ') || cmd.startsWith('ls -lt ')) {
        const file = cmd.slice(cmd.startsWith('cat ') ? 4 : 7).trim();
        const path = vfs.resolve(active.cwd, file);
        if (path) history.pushState({}, '', routeFor(path));
      }
      void enqueue(active, cmd, true, cmd.startsWith('cat '));
    } else if (element.dataset.copy) {
      void system.copy(element.dataset.copy).then(copied => { element.textContent = copied ? '[copied]' : '[copy failed]'; setTimeout(() => { element.textContent = '[copy]'; }, 2000); });
    }
  });
  window.addEventListener('popstate', () => { if (mode === 'tmux') route(); });
  document.addEventListener('keydown', event => {
    if (mode === 'boot') return;
    if (mode === 'off') { event.preventDefault(); reset(); return; }
    if (mode === 'login') return;
    if (event.key === konami[konamiIndex]) { if (konamiIndex >= 8) event.preventDefault(); konamiIndex++; } else konamiIndex = event.key === konami[0] ? 1 : 0;
    if (konamiIndex === konami.length) { state.setRoot(true); active.input.value = ''; active.ctx.print('sudo: access granted. Welcome, root.'); active.ctx.secret('konami'); refreshPrompt(); konamiIndex = 0; return; }
    if (finishStream) { event.preventDefault(); event.stopPropagation(); finishStream(); return; }
    if (mounted) { mounted.program.onKey(event); return; }
    if (event.ctrlKey && event.key.toLowerCase() === 'b') { event.preventDefault(); prefixUntil = Date.now() + 2000; active.ctx.secret('tmux'); return; }
    if (Date.now() < prefixUntil) {
      prefixUntil = 0; event.preventDefault();
      if (/^[0-6]$/.test(event.key)) select(WINDOWS[Number(event.key)], true);
      else if (event.key === 'n' || event.key === 'p') select(WINDOWS[(WINDOWS.indexOf(active.id) + (event.key === 'n' ? 1 : 6)) % 7], true);
      else if (event.key === 'd') system.detach();
      else if (event.key === 'c') active.ctx.print('create window failed: guest quota is 7 windows');
      else if (event.key === '?') active.ctx.print('Ctrl+b then 0-6: window · n: next · p: previous · d: detach · c: create · ?: keys');
      return;
    }
    if (mode === 'detached') return;
    if (event.ctrlKey && ['c', 'l', 'u'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      if (event.key.toLowerCase() === 'c') active.ctx.print(promptText(active) + active.input.value + '^C');
      if (event.key.toLowerCase() === 'l') active.ctx.clear();
      active.input.value = ''; refreshPrompt(); return;
    }
    const target = event.target as HTMLElement;
    if (/^[0-6]$/.test(event.key) && !active.input.value && !active.busy && (target === active.input || !target.closest('input, textarea'))) { event.preventDefault(); select(WINDOWS[Number(event.key)], true); return; }
    if (!touch && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !target.closest('input, textarea') && !active.busy) active.input.focus();
  }, true);
  const tick = () => {
    const now = new Date();
    clock.textContent = `${now.toTimeString().slice(0, 5)} ${String(now.getDate()).padStart(2, '0')}-${now.toLocaleDateString('en', { month: 'short' })}-${String(now.getFullYear()).slice(2)}`;
  };
  tick(); setInterval(tick, 1000);
  show('boot'); refreshPrompt();
  boot(special, state, reduced, () => { mode = 'tmux'; route(); });
}

function decodePath(path: string): string {
  try { return decodeURIComponent(path); } catch { return path; }
}
