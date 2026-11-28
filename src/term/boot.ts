import { RESUME_URL, type Skin, type State } from '../types';
import { describeClient, store, stored } from '../state';

const KERNEL = [
  '[    0.000000] Linux version 6.12.0-jare (jared@jare-dev) #1 SMP PREEMPT_DYNAMIC',
  '[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.12.0-jare root=/dev/portfolio ro',
  '[    0.004211] Memory: 128G unified, 127G reserved for Chrome tabs',
  '[    0.013370] CPU: 20 cores online, 19 waiting on an LLM response',
  '[    0.058102] GPU: NVIDIA GB10 (DGX Spark) detected, fans at library volume',
  '[    0.141592] usb 1-1: mechanical keyboard connected (neighbours notified)',
  '[    0.271828] EXT4-fs (portfolio): mounted filesystem, 0 errors (that we know of)',
  '[    0.314159] systemd[1]: Welcome to jare-dev!',
];
const SERVICES = [
  'Mounted /home/jared/projects.',
  'Started LLM Agent Supervisor (agents mostly behaving).',
  'Reached target Grounded Claims Only.',
  'Started Tule Fog Forecaster (visibility: low, as predicted).',
  'Started Boba Intake Service.',
  'Failed to start sleep.service: grad school and a full-time job.',
  'Finished Resume Formatting (2 pages, barely).',
  'Started 100% Test Coverage Gate (it is watching).',
  'Reached target Graphical Interface (sort of).',
];
const LAUNCH: Record<Skin, string> = { omp: 'omp --continue', classic: 'tmux attach -t portfolio', crt: 'screen /dev/ttyS0 9600' };
const OPTIONS: [Skin, string][] = [
  ['omp', '  [1] omp      colour, boxed output'], ['classic', '  [2] classic  black-and-white tmux'], ['crt', '  [3] crt      green phosphor, 1983'],
];
export function screenResume(): HTMLAnchorElement {
  const link = document.createElement('a'); link.className = 'screen-resume'; link.href = RESUME_URL;
  link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'resume.pdf'; return link;
}

export function boot(root: HTMLElement, state: State, reduced: boolean, done: () => void, force = false, extra?: string): () => void {
  let finished = false, picker: HTMLElement | null = null;
  const params = new URLSearchParams(location.search);
  const sessionBooted = stored('jare.booted', true) !== null;
  // Every new tab or session gets the picker; reloads, ?boot=0 and in-session reboots skip it once a skin is chosen.
  const pickerDue = params.get('boot') !== '0' && (!state.skinChosen() || (!force && !sessionBooted));
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };
  const finish = () => {
    if (finished) return;
    finished = true; clearTimers();
    document.removeEventListener('keydown', skip); root.removeEventListener('click', skip);
    store('jare.booted', '1', true); document.documentElement.classList.remove('booting');
    root.replaceChildren(); done();
  };
  const skip = (event: Event) => {
    if (picker || (event.target as Element)?.closest?.('a')) return;
    event.preventDefault();
    if (pickerDue) showPicker(false); else finish();
  };
  const skipped = reduced || (!force && (sessionBooted || params.get('boot') === '0'));
  if (skipped && !pickerDue) { finish(); return () => {}; }
  document.documentElement.classList.add('booting');
  root.replaceChildren();
  const output = document.createElement('div'); output.className = 'boot-output';
  const footer = document.createElement('div'); footer.className = 'boot-footer dim'; footer.textContent = 'press any key to skip'; footer.append(screenResume());
  root.append(output, footer);
  const line = (text: string, service = false) => {
    const row = document.createElement('div'); row.className = 'boot-line';
    if (service) {
      const mark = document.createElement('strong'); mark.textContent = text.startsWith('Failed') ? '[FAILED]' : '[  OK  ]';
      row.append(mark, document.createTextNode(' ' + text));
    } else row.textContent = text;
    output.append(row); return row;
  };
  const type = (row: HTMLElement, text: string, ms: number) => {
    [...text].forEach((char, index) => later(index * ms, () => { row.textContent += char; }));
  };
  function showPicker(quiet: boolean): void {
    clearTimers(); footer.replaceChildren(screenResume());
    picker = document.createElement('div'); picker.className = 'picker';
    const intro = document.createElement('p'); intro.textContent = 'Choose how to view the portfolio (click, tap, or press 1, 2 or 3):';
    const note = document.createElement('p'); note.className = 'dim picker-note';
    let current = 0, chosen = false;
    const buttons = OPTIONS.map(([skin, label]) => {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.skin = skin; button.textContent = label;
      button.addEventListener('click', () => choose(skin)); return button;
    });
    const highlight = (index: number) => {
      current = index; buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index))); buttons[index].focus();
    };
    const waiting = () => { note.textContent = `Press Enter to open ${OPTIONS[current][0]}. You can switch any time from the bottom bar.`; };
    const onKey = (event: KeyboardEvent) => {
      if (/^[1-3]$/.test(event.key)) { event.preventDefault(); choose(OPTIONS[Number(event.key) - 1][0]); }
      else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); highlight(Math.max(0, Math.min(OPTIONS.length - 1, current + (event.key === 'ArrowUp' ? -1 : 1)))); waiting(); }
      // The highlighted button normally has focus and handles Enter itself.
      else if (event.key === 'Enter' && !(event.target as Element)?.closest?.('button')) { event.preventDefault(); choose(OPTIONS[current][0]); }
    };
    function choose(skin: Skin): void {
      if (chosen) return;
      chosen = true; clearTimers(); document.removeEventListener('keydown', onKey);
      highlight(OPTIONS.findIndex(([id]) => id === skin)); state.setSkin(skin);
      if (reduced || quiet) { finish(); return; }
      type(line(`${state.user()}@jare-dev:~$ `), LAUNCH[skin], 25);
      later((LAUNCH[skin].length - 1) * 25 + 150, finish);
    }
    picker.append(intro, ...buttons, note); output.append(picker);
    document.addEventListener('keydown', onKey);
    highlight(Math.max(0, OPTIONS.findIndex(([id]) => id === state.skin()))); waiting();
  }
  if (skipped) { showPicker(true); return finish; }
  KERNEL.forEach((text, i) => later(i * 80, () => line(text)));
  SERVICES.forEach((text, i) => later(800 + i * 170, () => line(text, true)));
  if (extra) later(2340, () => line(extra));
  later(2400, () => type(line('jare-dev login: '), state.user(), 60));
  later(2800, () => line('Password:'));
  later(3150, () => {
    const now = new Date(); line(`Last login: ${now.toDateString().slice(0, 10)} ${now.toTimeString().slice(0, 8)} ${now.getFullYear()} from ${describeClient(navigator.userAgent)}`);
    if (state.user() !== 'guest') line(`Welcome, ${state.user()}.`);
    if (now.getHours() < 5) line(`It's ${now.getHours() || 12}:${String(now.getMinutes()).padStart(2, '0')}am. Why are you reviewing portfolios? (Respect.)`);
  });
  if (pickerDue) later(3250, () => showPicker(false));
  else {
    later(3250, () => type(line(`${state.user()}@jare-dev:~$ `), LAUNCH[state.skin()], 25));
    later(4000, finish);
  }
  document.addEventListener('keydown', skip); root.addEventListener('click', skip);
  return finish;
}
