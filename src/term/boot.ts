import { RESUME_URL, type State } from '../types';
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
export function screenResume(): HTMLAnchorElement {
  const link = document.createElement('a'); link.className = 'screen-resume'; link.href = RESUME_URL;
  link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'resume.pdf'; return link;
}

export function boot(root: HTMLElement, state: State, reduced: boolean, done: () => void, force = false, extra?: string): () => void {
  let finished = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
  const finish = () => {
    if (finished) return;
    finished = true; timers.forEach(clearTimeout);
    document.removeEventListener('keydown', skip); root.removeEventListener('click', skip);
    store('jare.booted', '1', true); document.documentElement.classList.remove('booting');
    root.replaceChildren(); done();
  };
  const skip = (event: Event) => {
    if ((event.target as Element)?.closest?.('a')) return;
    event.preventDefault(); finish();
  };
  if (reduced || (!force && (stored('jare.booted', true) || new URLSearchParams(location.search).get('boot') === '0'))) { finish(); return () => {}; }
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
  KERNEL.forEach((text, i) => later(i * 80, () => line(text)));
  SERVICES.forEach((text, i) => later(800 + i * 170, () => line(text, true)));
  if (extra) later(2340, () => line(extra));
  const type = (row: HTMLElement, text: string, ms: number) => {
    [...text].forEach((char, index) => later(index * ms, () => { row.textContent += char; }));
  };
  later(2400, () => type(line('jare-dev login: '), state.user(), 60));
  later(2800, () => line('Password:'));
  later(3150, () => {
    const now = new Date(); line(`Last login: ${now.toDateString().slice(0, 10)} ${now.toTimeString().slice(0, 8)} ${now.getFullYear()} from ${describeClient(navigator.userAgent)}`);
    if (state.user() !== 'guest') line(`Welcome, ${state.user()}.`);
    if (now.getHours() < 5) line(`It's ${now.getHours() || 12}:${String(now.getMinutes()).padStart(2, '0')}am. Why are you reviewing portfolios? (Respect.)`);
  });
  later(3250, () => type(line(`${state.user()}@jare-dev:~$ `), 'tmux attach -t portfolio', 25));
  later(4000, finish);
  document.addEventListener('keydown', skip); root.addEventListener('click', skip);
  return finish;
}
