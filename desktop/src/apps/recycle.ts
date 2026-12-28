import type { AppFactory } from '../types';
import { messageBox } from '../dialog';
import { renderDetailsRows, type DetailsRow } from './explorer';
import './docs.css';

const SITE = 'jared-website-2025.png';
const RESTORED = 'waffle.restored';

export const recycleApp: AppFactory = key => {
  if (key !== 'recycle') return null;
  return {
    key, route: '/recycle', title: 'Recycle Bin', icon: 'recycle-full', width: 560, height: 360, resizable: true, fill: { width: 0.4, height: 0.5 },
    render(host) {
      host.egg('recycle');
      const root = document.createElement('div');
      root.className = 'doc-app recycle-app';
      root.innerHTML = '<div class="doc-toolbar"><button type="button" disabled>Open</button><button type="button" disabled>Restore</button><button type="button" hidden>Undo Restore</button></div><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Deleted files"><thead role="rowgroup"><tr><th scope="col">Name</th><th scope="col">Original Location</th><th scope="col">Date Deleted</th></tr></thead><tbody role="rowgroup"></tbody></table></div><div class="status-bar"><p class="status-bar-field"></p><p class="status-bar-field" role="status"></p></div>';
      const rows: Array<DetailsRow & { joke?: string; refusal?: string }> = [
        { name: SITE, detail: 'C:\\My Documents\\Old Website', date: '2025', icon: 'image' },
        { name: 'tabs-vs-spaces.txt', detail: 'C:\\Arguments', date: 'Not recently enough', icon: 'doc', joke: 'The debate has been moved to cold storage. The formatter won.', refusal: 'Restore refused. The formatter closed the case.' },
        { name: 'node_modules', detail: 'C:\\', date: 'After npm install', icon: 'folder', joke: 'The bin is now heavier than the computer.', refusal: 'Restore refused. Use npm install if you insist.' },
        { name: 'jquery-1.4.2.min.js', detail: 'C:\\Definitely Not Production', date: 'A while ago', icon: 'doc', joke: 'It has been replaced by a slightly larger dependency tree.', refusal: 'Restore refused. This version has retired.' },
        { name: 'final_final_v2.css', detail: 'C:\\My Documents\\Actually Final', date: 'One revision ago', icon: 'doc', joke: 'Superseded by final_final_v2_REAL.css, naturally.', refusal: 'Restore refused. It was not final.' },
      ];
      let restored = false;
      try { restored = localStorage.getItem(RESTORED) === '1'; } catch { /* The bin can still be browsed. */ }
      const [openButton, restoreButton, undoButton] = root.querySelectorAll('button');
      const [count, status] = root.querySelectorAll('.status-bar-field');
      const body = root.querySelector('tbody')!;
      let selected: typeof rows[number] | undefined;
      const open = (entry: typeof rows[number]) => {
        if (entry.joke) void messageBox({ title: entry.name, text: entry.joke });
        else host.open('image:jared-website-2025');
      };
      const draw = () => {
        selected = undefined;
        openButton.disabled = restoreButton.disabled = true;
        undoButton.hidden = !restored;
        const visible = restored ? rows.slice(1) : rows;
        count.textContent = `${visible.length} object(s)`;
        renderDetailsRows(body, visible, { open, select: entry => {
          selected = entry;
          openButton.disabled = restoreButton.disabled = false;
        } });
      };
      const setRestored = (next: boolean) => {
        try {
          if (next) localStorage.setItem(RESTORED, '1');
          else localStorage.removeItem(RESTORED);
        } catch {
          status.textContent = 'Cannot change the Recycle Bin while browser storage is blocked.';
          return;
        }
        restored = next;
        window.dispatchEvent(new Event('waffle:icons'));
        draw();
        status.textContent = next ? 'Restored to the desktop' : 'Returned to the Recycle Bin';
        if (next) undoButton.focus();
        else body.rows[0].focus();
      };
      openButton.hidden = !host.phone;
      openButton.addEventListener('click', () => { if (selected) open(selected); });
      restoreButton.addEventListener('click', () => {
        if (!selected) return;
        if (selected.refusal) status.textContent = selected.refusal;
        else setRestored(true);
      });
      undoButton.addEventListener('click', () => setRestored(false));
      draw();
      return root;
    },
  };
};
