import { HOME, HOST, SKINS, WINDOWS, type Ctx, type Line, type Program, type State, type Style, type System, type Vfs, type WindowId } from '../types';
import { allCommands } from '../commands';
import { fromHome, histories, routeFor, sectionCommands, zulu } from '../commands/core';
import { sanitizeUser } from '../state';
import { boot, screenResume } from './boot';
import { complete, dispatch } from './shell';
import { reveal } from './reveal';

interface TerminalWindow {
  root: HTMLElement; output: HTMLElement; prompt: HTMLElement; label: HTMLElement; mirror: HTMLElement; input: HTMLInputElement;
  // live: the running command's output already arrives over time (stream, programs) and is not printed again.
  cwd: string; history: string[]; historyIndex: number; pending: Promise<void>; busy: boolean; ctx: Ctx; block: HTMLElement | null; live: boolean;
}

export function mountTerminal(viewport: HTMLElement, nav: HTMLElement, state: State, vfs: Vfs): void {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const clock = nav.querySelector<HTMLElement>('.clock')!;
  const note = nav.querySelector<HTMLElement>('.note')!;
  const windowLinks = [...nav.querySelectorAll<HTMLAnchorElement>('[data-window]')];
  const session = nav.querySelector<HTMLElement>('.session')!, pathSeg = nav.querySelector<HTMLElement>('.seg-path')!;
  const secretsSeg = nav.querySelector<HTMLElement>('.seg-secrets')!, themeSwitch = nav.querySelector<HTMLAnchorElement>('.theme-switch')!;
  let current: WindowId = 'home';
  let previous: WindowId | null = 'projects';
  // fresh: the first print after boot stays at the top; everything after lands at the end.
  let fresh = false, tipShown = false;
  let mode: 'tmux' | 'boot' | 'login' | 'off' | 'detached' = 'boot';
  let mounted: { program: Program; root: HTMLElement; finish: (message?: Line) => void } | null = null;
  let finishStream: (() => void) | null = null;
  let prefixUntil = 0, konamiIndex = 0, generation = 0;
  const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  const special = document.createElement('div'); special.className = 'special-screen'; special.hidden = true; viewport.append(special);
  const cleanup = (root: HTMLElement) => root.querySelectorAll('#neofetch').forEach(node => node.dispatchEvent(new Event('dispose')));
  const shortCwd = (cwd: string) => cwd === HOME ? '~' : cwd.startsWith(HOME + '/') ? '~' + cwd.slice(HOME.length) : cwd;
  const promptText = () => `${state.user()}@${HOST}:${shortCwd(win.cwd)}${state.isRoot() ? '#' : '$'} `;
  const toEnd = () => { viewport.scrollTop = viewport.scrollHeight; };
  const refreshPrompt = () => {
    win.label.textContent = promptText(); win.mirror.textContent = win.input.value;
    document.title = `${state.user()}@${HOST}: ${win.cwd === HOME ? '~' : win.cwd}`; pathSeg.textContent = `▪ ${shortCwd(win.cwd)}`;
  };
  const tick = () => {
    const now = new Date();
    clock.textContent = state.skin() === 'crt' ? zulu(now)
      : `${now.toTimeString().slice(0, 5)} ${String(now.getDate()).padStart(2, '0')}-${now.toLocaleDateString('en', { month: 'short' })}-${String(now.getFullYear()).slice(2)}`;
  };
  const updateNav = () => {
    const skin = state.skin(), classic = skin === 'classic', next = SKINS[(SKINS.indexOf(skin) + 1) % SKINS.length];
    if (skin === 'omp') document.querySelectorAll<HTMLImageElement>('img.portrait-photo:not([src])').forEach(img => { img.src = img.dataset.src ?? ''; });
    session.textContent = classic ? `[${HOST}]` : HOST;
    secretsSeg.textContent = `◫ ${state.found().length}/26 secrets`;
    themeSwitch.textContent = `theme:${skin}`; themeSwitch.dataset.cmd = `theme ${next}`; themeSwitch.title = `Switch to the ${next} look`;
    windowLinks.forEach((link, index) => {
      const id = link.dataset.window as WindowId;
      link.textContent = classic ? `${index}:${id}${id === current ? '*' : id === previous ? '-' : ''}` : `${index} ${id}`;
      if (id === current) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    nav.hidden = mode !== 'tmux';
    tick();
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
  const destination = () => mounted?.root ?? (mode === 'detached' ? special : win.block ?? win.output);
  const show = (next: typeof mode) => {
    mode = next;
    document.documentElement.classList.toggle('console', next !== 'tmux');
    win.root.hidden = next !== 'tmux';
    special.hidden = next === 'tmux';
    updateNav();
  };
  /** Types the section's command at the bottom of the one terminal and prints it under what is there. */
  const go = (id: WindowId, push = false) => {
    if (mounted || mode === 'boot' || mode === 'off' || mode === 'login') return;
    if (current !== id) previous = current;
    current = id;
    show('tmux'); refreshPrompt();
    const url = id === 'home' ? '/' : '/' + id;
    if (push && location.pathname !== url) history.pushState({}, '', url);
    viewport.focus({ preventScroll: true });
    sectionCommands(id, win.cwd).forEach(line => enqueue(line, true));
    const token = generation;
    win.pending = win.pending.then(() => {
      if (token !== generation) return;
      if (id === 'home' && !tipShown) { tipShown = true; win.ctx.print('tip: click the bar below, press 0-6, or type help', 'dim'); }
      if (id === 'projects') {
        const list = 'ls -lt ' + fromHome(win.cwd, 'projects/'), all = 'cat ' + fromHome(win.cwd, 'projects/*.md');
        win.ctx.print([{ text: 'open one: click a name', cmd: list, style: 'dim' }, { text: ' · ', style: 'dim' }, { text: `everything: ${all}`, cmd: all, style: 'dim' }]);
      }
      if (fresh) { fresh = false; viewport.scrollTop = 0; } else toEnd();
    });
  };
  const route = () => {
    const path = decodePath(location.pathname);
    const [name, ...rest] = path.split('/').filter(Boolean);
    const id: WindowId = !name ? 'home' : WINDOWS.includes(name as WindowId) ? name as WindowId : 'home';
    if (rest.length) fresh = false;   // a deep link lands at the end, with the entry in view
    go(id);
    if (name && !WINDOWS.includes(name as WindowId)) {
      history.replaceState({}, '', '/' + location.search);
      win.pending = win.pending.then(() => win.ctx.print(`bash: cd: ${path}: No such file or directory`));
    }
    else if (rest.length) {
      const relative = `${name}/${rest.join('/')}`;
      const directory = vfs.resolve(HOME, relative);
      const file = `${relative}.md`, resolved = vfs.resolve(HOME, file);
      if (directory && vfs.stat(directory)?.kind === 'dir') enqueue(`ls -lt ${fromHome(win.cwd, relative)}/`, true);
      else if (resolved) enqueue(`cat ${fromHome(win.cwd, file)}`, true);
      else win.pending = win.pending.then(() => win.ctx.print(`bash: cd: ${path}: No such file or directory`));
    }
  };
  const reset = (extra?: string) => {
    generation++;
    finishStream?.(); mounted?.finish();
    cleanup(win.output); win.output.replaceChildren(); win.cwd = HOME; win.input.value = ''; win.pending = Promise.resolve();
    win.busy = false; win.block = null; win.root.classList.remove('busy'); tipShown = false;
    show('boot');
    boot(special, state, reduced, () => { mode = 'tmux'; fresh = true; route(); }, true, extra);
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
      form.addEventListener('submit', e => { e.preventDefault(); const line = input.value; input.value = ''; void enqueue(line); });
    },
    attach() { special.replaceChildren(); show('tmux'); refreshPrompt(); },
    selectWindow(id) { go(id, true); },
    openUrl(href) { if (href.startsWith('mailto:')) location.href = href; else window.open(href, '_blank', 'noopener'); },
    async copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } },
    setStatusNote(text, cmd) {
      note.replaceChildren(); note.hidden = !text;
      if (text) { const link = document.createElement('a'); link.textContent = text; link.href = '#'; link.dataset.cmd = cmd ?? ''; note.append(link); }
    },
  };

  async function enqueue(line: string, typed = false): Promise<void> {
    const token = generation;
    const setBusy = (on: boolean) => { win.busy = on; win.root.classList.toggle('busy', on); };
    win.pending = win.pending.then(async () => {
      if (token !== generation) return;
      setBusy(true);
      win.history.push(line); win.historyIndex = win.history.length;
      const target = destination();
      if (line.trim()) {
        const block = document.createElement('div'); block.className = 'cmd-block running';
        const title = document.createElement('div'); title.className = 'term-line command-line';
        const ps1 = document.createElement('span'); ps1.className = 'ps1'; ps1.textContent = promptText();
        const cmd = document.createElement('span'); cmd.className = 'cmd';
        const output = document.createElement('div'); output.className = 'cmd-output';
        title.append(ps1, cmd); block.append(title, output); target.append(block);
        win.block = output; win.live = false;
        let spin = 0; title.dataset.spin = '-';
        const spinner = setInterval(() => { title.dataset.spin = '-\\|/'[++spin % 4]; }, 80);
        try {
          if (mode === 'tmux' && !fresh) toEnd();
          if (typed && !reduced) {
            const start = performance.now();
            await new Promise<void>(resolve => {
              const step = () => {
                if (token !== generation) { resolve(); return; }
                const t = Math.min(1, (performance.now() - start) / 200);
                cmd.textContent = line.slice(0, Math.floor(t * line.length));
                if (t < 1) requestAnimationFrame(step); else resolve();
              }; step();
            });
          } else cmd.textContent = line;
          if (token !== generation) return;
          const ok = await dispatch(win.ctx, allCommands, line);
          if (token !== generation) return;
          win.block = null;
          if (!reduced && !win.live && mode === 'tmux' && !mounted && block.isConnected && output.hasChildNodes()) {
            const printing = reveal(output, state.skin(), () => { if (!fresh) toEnd(); });
            finishStream = printing.finish;
            await printing.done;
            finishStream = null;
            if (token !== generation) return;
          }
          block.classList.replace('running', ok ? 'done' : 'failed');
        } finally { clearInterval(spinner); }
      } else {
        appendLine(target, promptText(), 'command-line').classList.add('blank');
      }
      refreshPrompt(); updateNav(); setBusy(false);
      if (mode === 'tmux' && !fresh) toEnd();
    }).catch(error => {
      win.ctx.print(`shell: ${error instanceof Error ? error.message : 'command failed'}`);
      win.block?.parentElement?.classList.replace('running', 'failed'); win.block = null; setBusy(false);
    });
    return win.pending;
  }

  const root = document.createElement('section'); root.className = 'terminal-window'; root.hidden = true;
  const output = document.createElement('div'); output.className = 'buffer';
  const prompt = document.createElement('form'); prompt.className = 'prompt';
  const label = document.createElement('span'); label.className = 'ps1'; const mirror = document.createElement('span'); mirror.className = 'input-mirror';
  const cursor = document.createElement('span'); cursor.className = 'cursor'; cursor.textContent = '█'; cursor.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input'); input.className = 'shell-input'; input.autocomplete = 'off'; input.setAttribute('autocapitalize', 'off'); input.spellcheck = false; input.setAttribute('aria-label', 'Shell command');
  prompt.append(label, mirror, cursor, input); root.append(output, prompt); viewport.append(root);
  const win = { root, output, prompt, label, mirror, input, cwd: HOME, history: [], historyIndex: 0, pending: Promise.resolve(), busy: false, block: null, live: false } as unknown as TerminalWindow;
  win.ctx = {
    print: (line, style) => { appendLine(destination(), line, style); },
    printNode: node => { destination().append(node); },
    clear() { const target = mounted?.root ?? (mode === 'detached' ? special : win.output); cleanup(target); target.replaceChildren(); },
    async stream(lines, ms) {
      win.live = true;
      if (reduced) { lines.forEach(line => win.ctx.print(line)); return; }
      await new Promise<void>(resolve => {
        let index = 0; let timer: number | undefined;
        const finish = () => { clearTimeout(timer); while (index < lines.length) win.ctx.print(lines[index++]); finishStream = null; resolve(); };
        finishStream = finish;
        const step = () => { if (index < lines.length) { win.ctx.print(lines[index++]); timer = window.setTimeout(step, ms); } else finish(); };
        step();
      });
    },
    run: async line => { await dispatch(win.ctx, allCommands, line); },
    async startProgram(program) {
      win.live = true;
      if (mounted) return;
      const programRoot = document.createElement('div'); programRoot.className = 'program-root'; viewport.append(programRoot); win.root.hidden = true;
      await new Promise<void>(resolve => {
        let exited = false;
        const finish = (message?: Line) => {
          if (exited) return; exited = true; program.unmount(); programRoot.remove(); mounted = null;
          win.root.hidden = mode !== 'tmux'; nav.hidden = mode !== 'tmux';
          if (message) win.ctx.print(message); viewport.focus({ preventScroll: true }); resolve();
        };
        mounted = { program, root: programRoot, finish };
        program.mount(programRoot, { ctx: win.ctx, exit: finish, setStatusBarVisible: visible => { nav.hidden = !visible || mode !== 'tmux'; } });
      });
    },
    secret(id) { if (state.find(id)) { win.ctx.print(`[secret ${state.found().length}/26: ${id}]`, 'dim'); updateNav(); } },
    cwd: () => win.cwd,
    setCwd(path) { win.cwd = path; refreshPrompt(); },
    state, vfs, system, reducedMotion: reduced, now: () => new Date(), random: () => Math.random(),
  };
  histories.set(win.ctx, win.history);
  prompt.addEventListener('submit', event => {
    event.preventDefault(); if (win.busy) return;
    const line = input.value; input.value = ''; mirror.textContent = ''; void enqueue(line);
  });
  prompt.addEventListener('click', () => input.focus());
  input.addEventListener('input', refreshPrompt);
  input.addEventListener('keydown', event => {
    if (mounted || finishStream) return;
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault(); const result = complete(input.value, win.cwd, vfs, allCommands.filter(c => c.summary).map(c => c.name)); input.value = result.completed;
      if (result.options.length > 1) win.ctx.print(result.options.join('  ')); refreshPrompt();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault(); win.historyIndex = Math.max(0, Math.min(win.history.length, win.historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = win.history[win.historyIndex] ?? ''; refreshPrompt();
    }
  });
  nav.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-window]');
    if (link) { event.preventDefault(); go(link.dataset.window as WindowId, true); }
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
        const path = vfs.resolve(win.cwd, file);
        const node = path && vfs.stat(path);
        const route = path && node && routeFor(path, node.kind);
        if (route) history.pushState({}, '', route);
      }
      void enqueue(cmd, true);
    } else if (element.dataset.copy) {
      void system.copy(element.dataset.copy).then(copied => { element.textContent = copied ? '[copied]' : '[copy failed]'; setTimeout(() => { element.textContent = '[copy]'; }, 2000); });
    }
  });
  window.addEventListener('popstate', () => { if (mode === 'tmux') route(); });
  document.addEventListener('keydown', event => {
    if (mode === 'boot') return;
    if (mode === 'off') { event.preventDefault(); reset(); return; }
    if (mode === 'login') return;
    if (event.key === 'Tab' && event.shiftKey && event.target === input) return;
    if (!mounted && event.ctrlKey && event.key.toLowerCase() === 'c') {
      const selection = document.getSelection();
      if ((selection && !selection.isCollapsed) || (event.target === input && input.selectionStart !== input.selectionEnd)) return;
    }
    if (event.key === konami[konamiIndex]) { if (konamiIndex >= 8) event.preventDefault(); konamiIndex++; } else konamiIndex = event.key === konami[0] ? 1 : 0;
    if (konamiIndex === konami.length) { state.setRoot(true); win.input.value = ''; win.ctx.print('sudo: access granted. Welcome, root.'); win.ctx.secret('konami'); refreshPrompt(); konamiIndex = 0; return; }
    if (finishStream) { event.preventDefault(); event.stopPropagation(); finishStream(); return; }
    if (mounted) { mounted.program.onKey(event); return; }
    if (event.ctrlKey && event.key.toLowerCase() === 'b') { event.preventDefault(); prefixUntil = Date.now() + 2000; win.ctx.secret('tmux'); return; }
    if (Date.now() < prefixUntil) {
      prefixUntil = 0; event.preventDefault();
      if (/^[0-6]$/.test(event.key)) go(WINDOWS[Number(event.key)], true);
      else if (event.key === 'n' || event.key === 'p') go(WINDOWS[(WINDOWS.indexOf(current) + (event.key === 'n' ? 1 : 6)) % 7], true);
      else if (event.key === 'd') system.detach();
      else if (event.key === 'c') win.ctx.print('create window failed: guest quota is 7 windows');
      else if (event.key === '?') win.ctx.print('Ctrl+b then 0-6: window · n: next · p: previous · d: detach · c: create · ?: keys');
      return;
    }
    if (mode === 'detached') return;
    if (event.key === 'PageUp' || event.key === 'PageDown') { event.preventDefault(); viewport.scrollBy(0, (event.key === 'PageUp' ? -0.9 : 0.9) * viewport.clientHeight); return; }
    if (event.ctrlKey && ['c', 'l', 'u'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      if (event.key.toLowerCase() === 'c') win.ctx.print(promptText() + win.input.value + '^C');
      if (event.key.toLowerCase() === 'l') win.ctx.clear();
      win.input.value = ''; refreshPrompt(); return;
    }
    const target = event.target as HTMLElement;
    if (/^[0-6]$/.test(event.key) && !win.input.value && !win.busy && (target === win.input || !target.closest('input, textarea'))) { event.preventDefault(); go(WINDOWS[Number(event.key)], true); return; }
    if (!touch && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !target.closest('input, textarea') && !win.busy) win.input.focus();
  }, true);
  tick(); setInterval(tick, 1000);
  show('boot'); refreshPrompt();
  boot(special, state, reduced, () => { mode = 'tmux'; fresh = true; route(); });
}

function decodePath(path: string): string {
  try { return decodeURIComponent(path); } catch { return path; }
}
