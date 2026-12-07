import { mountStrip } from './sfmta/strip';
import { iconUrl, type StripStatus } from './types';

export function mountStripWindow(root: HTMLElement, opts: { mode: 'demo' | 'live'; feedUrl: string; reducedMotion: boolean }): void {
  root.classList.add('train-strip', 'window');
  const titleBar = document.createElement('div');
  titleBar.className = 'title-bar';
  const icon = document.createElement('img');
  icon.className = 'title-icon';
  icon.src = iconUrl('train');
  icon.alt = '';
  const title = document.createElement('div');
  title.className = 'title-bar-text';
  title.textContent = opts.mode === 'demo' ? 'Agent Transit: my AI coding agents (demo)' : 'Agent Transit: my AI coding agents, live from my home lab';
  const controls = document.createElement('div');
  controls.className = 'title-bar-controls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'strip-collapse';
  controls.append(toggle);
  titleBar.append(icon, title, controls);
  const body = document.createElement('div');
  body.className = 'window-body strip-body';
  body.id = 'waffle-strip-body';
  toggle.setAttribute('aria-controls', body.id);
  const statusBar = document.createElement('div');
  statusBar.className = 'status-bar';
  const statusText = document.createElement('p');
  statusText.className = 'status-bar-field strip-status';
  const credit = document.createElement('p');
  credit.className = 'status-bar-field strip-credit';
  const link = document.createElement('a');
  link.textContent = 'get this layout';
  link.href = 'https://github.com/jaredlyon/herdr-sfmta';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  credit.append('Art CC BY 4.0 · ', link);
  statusBar.append(statusText, credit);
  root.append(titleBar, body, statusBar);
  const phone = document.documentElement.classList.contains('phone');
  let collapsed = !phone && localStorage.getItem('waffle.stripCollapsed') === 'true';
  const applyCollapsed = () => {
    body.hidden = collapsed;
    root.classList.toggle('collapsed', collapsed);
    toggle.setAttribute('aria-label', collapsed ? 'Expand' : 'Collapse');
    toggle.title = collapsed ? 'Expand' : 'Collapse';
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  toggle.addEventListener('click', () => {
    collapsed = !collapsed;
    localStorage.setItem('waffle.stripCollapsed', String(collapsed));
    applyCollapsed();
  });
  applyCollapsed();
  let status: StripStatus = { state: opts.mode === 'demo' ? 'demo' : 'connecting', lastSeen: null };
  const pacificTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', hour12: true });
  const updateStatus = () => {
    switch (status.state) {
      case 'demo': statusText.textContent = 'Demo: scripted trains, not live'; break;
      case 'connecting': statusText.textContent = 'Connecting to waffle-spark…'; break;
      case 'live': statusText.textContent = `Live · updated ${Math.max(0, Math.floor((Date.now() - (status.lastSeen ?? Date.now())) / 1000))}s ago`; break;
      case 'stale': statusText.textContent = status.lastSeen === null ? "No service. Jared's agents are asleep." : `No service · last seen ${pacificTime.format(status.lastSeen)} PT`; break;
      case 'offline': statusText.textContent = "No service. Jared's agents are asleep."; break;
    }
  };
  updateStatus();
  const strip = mountStrip(body, { ...opts, onStatus(next) { status = next; updateStatus(); } });
  const clock = window.setInterval(updateStatus, 5000);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    window.clearInterval(clock);
    strip.destroy();
  });
}
