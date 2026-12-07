import { iconUrl, type AppFactory, type IconName } from '../types';
import { messageBox } from '../dialog';
import './docs.css';

export const recycleApp: AppFactory = key => {
  if (key !== 'recycle') return null;
  return {
    key, route: '/recycle', title: 'Recycle Bin', icon: 'recycle-full', width: 560, height: 360, resizable: true, fill: { width: 0.4, height: 0.5 },
    render(host) {
      host.egg('recycle');
      const root = document.createElement('div');
      root.className = 'doc-app recycle-app';
      root.innerHTML = '<div class="doc-toolbar"><span>Recycle Bin</span></div><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Deleted files"><thead><tr><th scope="col">Name</th><th scope="col">Original Location</th><th scope="col">Date Deleted</th></tr></thead><tbody></tbody></table></div><div class="status-bar"><p class="status-bar-field">5 object(s)</p></div>';
      const rows: Array<{ name: string; location: string; date: string; icon: IconName; joke?: string }> = [
        { name: 'jared-website-2025.png', location: 'C:\\My Documents\\Old Website', date: '2025', icon: 'image' },
        { name: 'tabs-vs-spaces.txt', location: 'C:\\Arguments', date: 'Not recently enough', icon: 'doc', joke: 'The debate has been moved to cold storage. The formatter won.' },
        { name: 'node_modules', location: 'C:\\', date: 'After npm install', icon: 'folder', joke: 'The bin is now heavier than the computer.' },
        { name: 'jquery-1.4.2.min.js', location: 'C:\\Definitely Not Production', date: 'A while ago', icon: 'doc', joke: 'It has been replaced by a slightly larger dependency tree.' },
        { name: 'final_final_v2.css', location: 'C:\\My Documents\\Actually Final', date: 'One revision ago', icon: 'doc', joke: 'Superseded by final_final_v2_REAL.css, naturally.' },
      ];
      const body = root.querySelector('tbody')!;
      rows.forEach((entry, index) => {
        const row = document.createElement('tr');
        row.tabIndex = index === 0 ? 0 : -1;
        row.setAttribute('aria-selected', 'false');
        const name = document.createElement('td');
        const icon = document.createElement('img');
        icon.src = iconUrl(entry.icon);
        icon.alt = '';
        icon.width = icon.height = 16;
        name.append(icon, document.createTextNode(entry.name));
        row.append(name);
        for (const text of [entry.location, entry.date]) {
          const cell = document.createElement('td');
          cell.textContent = text;
          row.append(cell);
        }
        const open = () => {
          if (entry.joke) void messageBox({ title: entry.name, text: entry.joke });
          else host.open('image:jared-website-2025.png');
        };
        row.addEventListener('click', () => {
          body.querySelectorAll('tr').forEach(other => { other.setAttribute('aria-selected', String(other === row)); other.tabIndex = other === row ? 0 : -1; });
          row.focus();
        });
        row.addEventListener('dblclick', open);
        row.addEventListener('pointerup', event => { if (event.pointerType === 'touch' || event.pointerType === 'pen') open(); });
        row.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); open(); }
          else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            const target = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
            body.rows[target]?.click();
          } else if (event.key === ' ') { event.preventDefault(); row.click(); }
        });
        body.append(row);
      });
      return root;
    },
  };
};
