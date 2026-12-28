import { mountStrip } from './sfmta/strip';
import type { FeedView } from './feed';
import { iconUrl } from './types';

export function mountStripWindow(root: HTMLElement, opts: { mode: 'demo' | 'live'; reducedMotion: boolean }): void {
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
  let collapsed = !phone && window.innerHeight < 620;
  try {
    const saved = localStorage.getItem('waffle.stripCollapsed');
    if (saved !== null) collapsed = !phone && saved === 'true';
  } catch { /* The strip still works without storage. */ }
  const applyCollapsed = () => {
    body.hidden = collapsed;
    root.classList.toggle('collapsed', collapsed);
    toggle.setAttribute('aria-label', collapsed ? 'Expand' : 'Collapse');
    toggle.title = collapsed ? 'Expand' : 'Collapse';
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  toggle.addEventListener('click', () => {
    collapsed = !collapsed;
    try { localStorage.setItem('waffle.stripCollapsed', String(collapsed)); }
    catch { /* The strip still works without storage. */ }
    applyCollapsed();
  });
  applyCollapsed();
  let view: FeedView | undefined;
  const pacificTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', hour12: true });
  const updateStatus = () => {
    if (document.hidden) return;
    if (opts.mode === 'demo') { statusText.textContent = 'Demo: scripted trains, not live'; return; }
    switch (view?.state) {
      case 'live': {
        let working = 0, waiting = 0, parked = 0;
        for (const agent of view.agents) {
          if (agent.status === 'working') working++;
          else if (agent.status === 'blocked') waiting++;
          else parked++;
        }
        const counts = [working && `${working} working`, waiting && `${waiting} waiting`, parked && `${parked} parked`].filter(Boolean).join(', ');
        const seconds = Math.max(0, Math.floor((Date.now() - (view.receivedAt ?? Date.now())) / 1000));
        const summary = counts || 'No agents running right now';
        statusText.textContent = phone ? summary
          : `${counts ? `Each train is one of my AI coding agents · ${counts}` : summary} · updated ${seconds}s ago`;
        break;
      }
      case 'stale': statusText.textContent = `Last update ${pacificTime.format(view.receivedAt ?? undefined)} PT · trains may be out of date`; break;
      case 'empty': statusText.textContent = 'No agents have reported yet'; break;
      case 'unreachable': statusText.textContent = 'The live feed is unreachable right now'; break;
      default: statusText.textContent = 'Connecting to waffle-spark…'; break;
    }
  };
  updateStatus();
  const strip = mountStrip(body, { ...opts, slow: () => collapsed, onStatus(next) { view = next; updateStatus(); } });
  const clock = window.setInterval(updateStatus, 5000);
  document.addEventListener('visibilitychange', updateStatus);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    window.clearInterval(clock);
    document.removeEventListener('visibilitychange', updateStatus);
    strip.destroy();
  });
}
