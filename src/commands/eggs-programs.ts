import { HOME, type CommandSpec, type Ctx, type Line, type Program, type ProgramHost } from '../types';
import './eggs-programs.css';

const text = (line: Line): string => typeof line === 'string' ? line : line.map((part) => part.text).join('');
const years = (ctx: Ctx): number => {
  const now = ctx.now();
  return now.getFullYear() - 2019 - (now.getMonth() < 2 ? 1 : 0);
};
function el<K extends keyof HTMLElementTagNameMap>(tag: K, value = '', className = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}
function button(label: string, action: () => void): HTMLButtonElement {
  const node = el('button', label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function frame(root: HTMLElement, className = ''): { body: HTMLDivElement; footer: HTMLDivElement } {
  const box = el('div', '', `egg-program ${className}`);
  const body = el('div', '', 'egg-body');
  const footer = el('div', '', 'egg-footer');
  box.append(body, footer);
  root.append(box);
  return { body, footer };
}
interface MountedProgram { key(e: KeyboardEvent): void; cleanup?(): void; }
function program(name: string, setup: (root: HTMLElement, host: ProgramHost) => MountedProgram): Program {
  let mounted: MountedProgram | undefined;
  return {
    name,
    mount: (root, host) => { mounted = setup(root, host); },
    onKey: (e) => { mounted?.key(e); },
    unmount: () => { mounted?.cleanup?.(); mounted = undefined; },
  };
}

function vim(ctx: Ctx, file = ''): Program {
  return program('vim', (root, host) => {
    const { body, footer } = frame(root);
    body.classList.add('egg-vim');
    const path = file ? ctx.vfs.resolve(ctx.cwd(), file) : null;
    const node = path ? ctx.vfs.node(path) : null;
    const lines = path ? ctx.vfs.read(path) : null;
    body.append(el('pre', node?.innerText ?? node?.textContent ?? lines?.map(text).join('\n') ?? '', 'egg-vim-text'));
    body.append(el('pre', Array.from({ length: 40 }, () => '~').join('\n'), 'egg-tildes'));
    const error = el('div', '', 'egg-error');
    const hint = el('div', '', 'egg-dim');
    body.append(error, hint);
    footer.classList.add('egg-reverse');
    const status = el('span', file ? `"${file}" [readonly]` : '[No Name]');
    const exit = () => host.exit('You escaped vim. Put it on your resume.');
    footer.append(status, button('[:q]', exit));
    let command = '';
    let z = false;
    let others = 0;
    return { key(e) {
      if (e.key === 'Tab') return;
      if (e.key === 'Enter' && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return;
      e.preventDefault();
      if (e.key === ':' || command.startsWith(':')) {
        if (e.key === 'Escape') command = '';
        else if (e.key === 'Backspace') command = command.slice(0, -1);
        else if (e.key === 'Enter') {
          if ([':q', ':q!', ':wq', ':x'].includes(command)) { exit(); return; }
          error.textContent = `E492: Not an editor command: ${command.slice(1)}`;
          command = '';
        } else if (e.key.length === 1) command += e.key;
        status.textContent = command || (file ? `"${file}" [readonly]` : '[No Name]');
        return;
      }
      if (e.key === 'Z' && z) { exit(); return; }
      z = e.key === 'Z';
      error.textContent = "E21: Cannot make changes, 'modifiable' is off";
      if (++others >= 5) hint.textContent = '(hint: type :q then Enter)';
    } };
  });
}

const PROCESSES = [
  ['1337', '61.0', '54.3', '999:59', 'vllm serve qwen-27b'],
  ['2001', '12.4', '7.1', '312:07', 'omp (subagent 7 of 14)'],
  ['2002', '11.9', '6.8', '311:58', 'omp (subagent 8 of 14)'],
  ['2048', '6.2', '7.3', '120:44', 'calfog shadow-eval'],
  ['3141', '3.0', '21.0', '88:12', 'chrome (127 tabs)'],
  ['4242', '2.1', '0.4', '64:20', 'minecraft-server'],
  ['5000', '0.9', '0.1', '12:01', 'capstone --due=december'],
  ['6000', '0.3', '0.0', '4:10', 'boba-intake.service'],
  ['7000', '0.0', '0.0', '0:00', 'sleep.service (failed)'],
];
function htop(ctx: Ctx): Program {
  return program('htop', (root, host) => {
    const { body, footer } = frame(root);
    body.append(el('pre', `  CPU[||||||||||||||||||||||||||||||||||||||  97%]   Tasks: 42, 14 agents running
  Mem[||||||||||||||||||||||||||||||||  121G/128G]   Load average: 3.14 2.71 1.61
  Swp[                                      0K/0K]   Uptime: ${years(ctx)} years

  PID USER    CPU%  MEM%    TIME+  Command`));
    const rows = PROCESSES.map(([pid, cpu, mem, time, cmd]) => {
      const row = el('pre');
      const draw = (value: string) => { row.textContent = `${pid!.padStart(5)} jared  ${value.padStart(5)} ${mem!.padStart(5)} ${time!.padStart(9)}  ${cmd}`; };
      draw(cpu!);
      body.append(row);
      return () => draw(Math.max(0, Number(cpu) + ctx.random() * 4 - 2).toFixed(1));
    });
    const timer = ctx.reducedMotion ? undefined : window.setInterval(() => rows.forEach((draw) => draw()), 1000);
    footer.append(button('[F10 Quit]', () => host.exit()));
    return {
      key(e) { if (['q', 'F10', 'Escape'].includes(e.key)) { e.preventDefault(); host.exit(); } },
      cleanup() { window.clearInterval(timer); },
    };
  });
}

function man(): Program {
  return program('man', (root, host) => {
    const { body, footer } = frame(root);
    const degree = host.ctx.vfs.node(`${HOME}/about.md`)?.textContent
      ?.match(/\bI (?:also )?([^.!?]*master's[^.!?]*\.)/i)?.[1]
      ?? "Finished a master's in Data Science at UC Irvine in December 2026.";
    body.append(el('pre', `JARED(1)                      User Commands                      JARED(1)

NAME
       jared - ML/AI engineer; builds LLM agents and RAG systems

SYNOPSIS
       jared [--agents] [--rag] [--fine-tune] [--infra] <problem>

DESCRIPTION
       ML/AI Engineer at Neptune Ops.
       ${degree[0].toUpperCase() + degree.slice(1)}
       BS in Computer Science and Biology from Northeastern University.

OPTIONS
       --agents     Multi-stage LLM research agents with grounding gates.
       --rag        Agentic retrieval over documents and relationship graphs.
       --fine-tune  DPO preference pipelines for self-hosted writer models.
       --infra      FastAPI and Next.js on AWS; CI/CD with 100% coverage gates.

ENVIRONMENT
       DGX_SPARKS   waffle and boysen, 128 GB of unified memory each, at home.
       BOBA         hojicha milk tea, 10% sweet, 70% ice, honey boba.

FILES
       ~/resume.pdf     The short version.
       ~/projects/      The long version.

BUGS
       Does not sleep enough. Says "one more experiment" recursively.

SEE ALSO
       github(1), linkedin(1), hire(8)

jare-dev                        November 2026                    JARED(1)`));
    footer.classList.add('egg-reverse');
    footer.append(el('span', ' Manual page jared(1) (press q to quit)'), button('[q]', () => host.exit()));
    return { key(e) {
      if (['q', 'Escape'].includes(e.key)) { e.preventDefault(); host.exit(); return; }
      const amount = ({ ArrowDown: 25, ArrowUp: -25, PageDown: body.clientHeight * .9, PageUp: -body.clientHeight * .9, ' ': body.clientHeight * .9 })[e.key];
      if (amount !== undefined) { e.preventDefault(); body.scrollTop += amount; }
    } };
  });
}

function cmatrix(ctx: Ctx): Program {
  return program('cmatrix', (root, host) => {
    const { body, footer } = frame(root, 'egg-matrix');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'Falling terminal characters. Press any key or tap to exit.');
    body.append(canvas);
    footer.append(button('[quit]', () => host.exit()));
    const g = canvas.getContext('2d')!;
    const columns: number[] = [];
    let fg = '', bright = '', bg = '';
    const resize = () => {
      canvas.width = body.clientWidth;
      canvas.height = body.clientHeight;
      const style = getComputedStyle(root);
      fg = style.getPropertyValue('--fg').trim();
      bright = style.getPropertyValue('--bright').trim();
      bg = style.getPropertyValue('--bg').trim();
      g.fillStyle = bg;
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.font = `20px ${style.getPropertyValue('--font')}`;
      columns.length = Math.ceil(canvas.width / 12);
      for (let i = 0; i < columns.length; i++) columns[i] = -Math.floor(ctx.random() * canvas.height / 20);
    };
    resize();
    window.addEventListener('resize', resize);
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ@#$%&*';
    const glyph = () => chars[Math.floor(ctx.random() * chars.length)]!;
    const timer = window.setInterval(() => {
      g.globalAlpha = .08;
      g.fillStyle = bg;
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.globalAlpha = 1;
      for (let i = 0; i < columns.length; i++) {
        const y = columns[i]! * 20;
        g.fillStyle = fg;
        g.fillText(glyph(), i * 12, y - 20);
        g.fillStyle = bright;
        g.fillText(glyph(), i * 12, y);
        columns[i]!++;
        if (y > canvas.height && ctx.random() > .975) columns[i] = 0;
      }
    }, 50);
    const tap = () => host.exit();
    body.addEventListener('click', tap);
    return {
      key(e) { e.preventDefault(); host.exit(); },
      cleanup() { window.clearInterval(timer); window.removeEventListener('resize', resize); body.removeEventListener('click', tap); },
    };
  });
}

const TRAIN = String.raw`      ====        ________                ___________
  _D _|  |_______/        \__I_I_____===__|_________|
   |(_)---  |   H\________/ |   |        =|___ ___|
   /     |  |   H  |  |     |   |         ||_| |_||
  |      |  |   H  |__--------------------| [___] |
  | ________|___H__/__|_____/[][]~\_______|       |
  |/ |   |-----------I_____I [][] []  D   |=======|__
__/ =| o |=-~~\  /~~\  /~~\  /~~\ ____Y___________|__
 |/-=|___|=    ||    ||    ||    |_____/~\___/
  \_/      \O=====O=====O=====O_/      \_/`;
function train(): Program {
  return program('sl', (root, host) => {
    const { body, footer } = frame(root, 'egg-train');
    const art = el('pre', TRAIN);
    body.append(art);
    footer.append(button('[quit]', () => host.exit()));
    let start = 0, raf = 0;
    const step = (time: number) => {
      if (!start) start = time;
      const t = Math.min(1, (time - start) / 3000);
      art.style.transform = `translateX(${body.clientWidth - (body.clientWidth + art.clientWidth) * t}px)`;
      if (t === 1) host.exit(); else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return { key(e) { if (['q', 'Escape'].includes(e.key)) host.exit(); }, cleanup() { cancelAnimationFrame(raf); } };
  });
}

const PANIC = [
  'Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000009',
  'CPU: 0 PID: 1 Comm: systemd Not tainted 6.12.0-jare #1',
  'Hardware name: NVIDIA DGX Spark',
  '---[ end Kernel panic - not syncing: Attempted to kill init! ]---',
];
function removal(ctx: Ctx): Program {
  // The host routes stream output into this mounted root; keeping it mounted hides tmux until reboot.
  return program('rmrf', (root, host) => {
    root.classList.add('egg-program');
    host.setStatusBarVisible(false);
    let hurry = false;
    root.append(button('[reboot]', () => { hurry = true; }));
    let alive = true;
    void (async () => {
      await ctx.stream(ctx.vfs.paths().map((path) => `removed '${path}'`), 30);
      if (!alive) return;
      PANIC.forEach((line) => ctx.print(line, 'bright'));
      if (!hurry) await ctx.stream([''], 1500);
      if (!alive) return;
      if (!hurry) await ctx.stream(['Rebooting in 3...', 'Rebooting in 3... 2...', 'Rebooting in 3... 2... 1...'], 500);
      if (alive) host.exit();
    })();
    return {
      key(e) { if (e.key === 'Escape') hurry = true; },
      cleanup() { alive = false; root.classList.remove('egg-program'); host.setStatusBarVisible(true); },
    };
  });
}

const TRACKS = [
  'Andras, Oscar Key Sung - What They Say.mp3',
  'Intr0beatz - Fly Like Love.mp3',
  'Jesse Bru - Psychedelic Brain Paint.mp3',
  'Loure - Smooth Talk.mp3',
  "Magic In Threes, Fouk - Beatin' Tha Breaks - Fouk Remix.mp3",
  'Philip Budny - Eclipses.mp3',
  'Rhode & Brown - St. Hippolyte.mp3',
  'Sandboards - Nothing But A Freak.mp3',
  'Tell - I Remember.mp3',
].map((file) => {
  const split = file.indexOf(' - ');
  return { url: encodeURI('/' + file), artist: file.slice(0, split), title: file.slice(split + 3, -4) };
});
let audio: HTMLAudioElement | undefined;
let trackIndex = 0;
let musicSystem: Ctx['system'] | undefined;
let playbackError = '';
const musicListeners = new Set<() => void>();
const musicUpdate = () => {
  musicSystem?.setStatusNote(audio && !audio.paused ? `♪ ${TRACKS[trackIndex]!.title}` : null, 'music');
  musicListeners.forEach((render) => render());
};
function player(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    for (const event of ['play', 'pause', 'timeupdate', 'durationchange', 'volumechange']) audio.addEventListener(event, musicUpdate);
    audio.addEventListener('ended', () => { void playTrack(trackIndex + 1); });
  }
  return audio;
}
async function playTrack(index: number): Promise<void> {
  const a = player();
  playbackError = '';
  const next = (index + TRACKS.length) % TRACKS.length;
  if (!a.getAttribute('src') || next !== trackIndex) {
    trackIndex = next;
    a.src = TRACKS[trackIndex]!.url;
  }
  try { await a.play(); } catch { playbackError = 'music: playback blocked. Press play or select a track to try again.'; musicUpdate(); }
}
const time = (n: number): string => Number.isFinite(n) ? `${Math.floor(n / 60).toString().padStart(2, '0')}:${Math.floor(n % 60).toString().padStart(2, '0')}` : '00:00';
function music(ctx: Ctx): Program {
  return program('music', (root, host) => {
    musicSystem = ctx.system;
    const a = player();
    const { body, footer } = frame(root);
    body.append(el('div', 'music'));
    const list = el('div', '', 'egg-tracks');
    const rows = TRACKS.map((track, i) => {
      const row = button(`${i + 1}. ${track.title} — ${track.artist}`, () => { void playTrack(i); });
      list.append(row);
      return row;
    });
    body.append(list);
    const now = el('div');
    const error = el('div', '', 'egg-dim');
    body.append(now, error);
    const render = () => {
      now.textContent = `${a.paused ? 'paused' : '►'} ${TRACKS[trackIndex]!.title}  ${time(a.currentTime)} / ${time(a.duration)}  vol ${Math.round(a.volume * 100)}%`;
      error.textContent = playbackError;
      rows.forEach((row, i) => { row.classList.toggle('egg-reverse', i === trackIndex); row.setAttribute('aria-pressed', String(i === trackIndex && !a.paused)); });
    };
    const failed = () => { error.textContent = 'music: could not play this track. Select a track or press play to try again.'; };
    a.addEventListener('error', failed);
    musicListeners.add(render);
    render();
    if (!a.getAttribute('src')) void playTrack(trackIndex);
    const toggle = () => { if (a.paused) void playTrack(trackIndex); else a.pause(); };
    const volume = (delta: number) => { a.volume = Math.min(1, Math.max(0, a.volume + delta)); };
    footer.append(
      button('[space] play/pause', toggle),
      button('[n] next', () => { void playTrack(trackIndex + 1); }),
      button('[p] prev', () => { void playTrack(trackIndex - 1); }),
      button('[-] volume', () => volume(-.1)),
      button('[+] volume', () => volume(.1)),
      button('[q] quit', () => host.exit()),
    );
    return {
      key(e) {
        if (e.key === 'Tab' || e.key === 'Enter') return;
        const action = ({ ' ': toggle, n: () => { void playTrack(trackIndex + 1); }, p: () => { void playTrack(trackIndex - 1); }, '-': () => volume(-.1), '+': () => volume(.1), '=': () => volume(.1), q: () => host.exit(), Escape: () => host.exit() })[e.key];
        if (action) { e.preventDefault(); action(); }
      },
      cleanup() { musicListeners.delete(render); a.removeEventListener('error', failed); },
    };
  });
}

const openVim = async (ctx: Ctx, args: string[]) => { ctx.secret('vim'); await ctx.startProgram(vim(ctx, args[0])); };
export const commands: CommandSpec[] = [
  { name: 'vim', aliases: ['vi', 'nvim'], run: openVim },
  { name: 'nano', run: async (ctx, args) => { ctx.print('nano? in this house?'); await openVim(ctx, args); } },
  { name: 'emacs', run: (ctx) => { ctx.print('emacs: command not found (try vim)'); } },
  { name: 'htop', aliases: ['top'], run: async (ctx) => { ctx.secret('htop'); await ctx.startProgram(htop(ctx)); } },
  { name: 'man', run: async (ctx, args) => {
    if (args[0] !== 'jared') { ctx.print(`No manual entry for ${args[0] ?? ''}`); return; }
    ctx.secret('man'); await ctx.startProgram(man());
  } },
  { name: 'cmatrix', run: async (ctx) => {
    ctx.secret('cmatrix');
    if (ctx.reducedMotion) ctx.print('cmatrix: disabled (reduced motion)');
    else await ctx.startProgram(cmatrix(ctx));
  } },
  { name: 'sl', run: async (ctx) => {
    ctx.secret('sl');
    if (ctx.reducedMotion) ctx.print(TRAIN); else await ctx.startProgram(train());
  } },
  { name: 'rm', run: async (ctx, args) => {
    const targets = args.filter((arg) => !arg.startsWith('-'));
    if (!targets.length) { ctx.print('rm: missing operand'); return; }
    const flags = args.filter((arg) => arg.startsWith('-')).join('');
    if (flags.includes('r') && flags.includes('f') && targets.some((target) => ['/', '/*', '~', '~/', '.', '*'].includes(target))) {
      ctx.secret('rmrf');
      await ctx.startProgram(removal(ctx));
      ctx.system.reboot('[  OK  ] Restored /home/jared from backup (nice try).');
    } else targets.forEach((target) => ctx.print(`rm: cannot remove '${target}': Permission denied`));
  } },
  { name: 'exit', aliases: ['logout'], run: (ctx) => { ctx.secret('exit'); ctx.print('logout'); ctx.system.logout(); } },
  { name: 'reboot', run: (ctx) => { ctx.secret('reboot'); ctx.system.reboot(); } },
  { name: 'shutdown', aliases: ['poweroff', 'halt'], run: (ctx) => { ctx.secret('shutdown'); ctx.print('[  OK  ] Reached target Power-Off.', 'bright'); ctx.system.powerOff(); } },
  { name: 'music', run: async (ctx) => { ctx.secret('music'); await ctx.startProgram(music(ctx)); } },
];
