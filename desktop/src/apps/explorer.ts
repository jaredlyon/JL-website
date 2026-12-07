import { iconUrl, type AppFactory, type IconName } from '../types';
import './docs.css';

export const explorerApp: AppFactory = (key, content) => {
  const folders: Record<string, { title: string; address: string }> = {
    'folder:projects': { title: 'My Projects', address: 'C:\\My Documents\\My Projects' },
    'folder:projects/archive': { title: 'Archive', address: 'C:\\My Documents\\My Projects\\Archive' },
    'folder:fun': { title: 'Hobbies', address: 'C:\\My Documents\\Hobbies' },
  };
  if (!Object.hasOwn(folders, key)) return null;
  const folder = key.slice(7);
  const info = folders[key];
  const rows: Array<{ name: string; date: string; summary: string; key: string; icon: IconName }> = [];
  for (const dir of content.dirs.values()) {
    if (dir.slug.slice(0, dir.slug.lastIndexOf('/')) === folder) {
      rows.push({ name: dir.slug.split('/').pop() === 'archive' ? 'Archive' : dir.slug.split('/').pop()!, date: dir.date ?? '', summary: dir.summary ?? '', key: `folder:${dir.slug}`, icon: 'folder' });
    }
  }
  for (const doc of content.docs.values()) {
    if (doc.slug.slice(0, doc.slug.lastIndexOf('/')) === folder) {
      rows.push({ name: `${doc.slug.split('/').pop()}.doc`, date: doc.date ?? '', summary: doc.summary ?? '', key: `doc:${doc.slug}`, icon: 'doc' });
    }
  }
  return {
    key, route: `/${folder}`, title: info.title, icon: 'folder', width: 620, height: 420, resizable: true, fill: { width: 0.42, height: 0.58 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app explorer-app';
      root.innerHTML = '<div class="doc-toolbar"><button type="button">Up</button><span>Details</span></div><label class="doc-address">Address <input readonly></label><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Folder contents"><thead><tr><th scope="col">Name</th><th scope="col">Modified</th><th scope="col">Description</th></tr></thead><tbody></tbody></table></div><div class="status-bar"><p class="status-bar-field"></p></div>';
      const up = root.querySelector('button')!;
      up.disabled = folder !== 'projects/archive';
      up.addEventListener('click', () => host.open('folder:projects'));
      root.querySelector('input')!.value = info.address;
      root.querySelector('.status-bar-field')!.textContent = `${rows.length} object(s)`;
      const body = root.querySelector('tbody')!;
      rows.forEach((entry, index) => {
        const row = document.createElement('tr');
        row.tabIndex = index === 0 ? 0 : -1;
        row.setAttribute('aria-selected', 'false');
        const cell = document.createElement('td');
        const icon = document.createElement('img');
        icon.src = iconUrl(entry.icon);
        icon.alt = '';
        icon.width = icon.height = 16;
        cell.append(icon, document.createTextNode(entry.name));
        row.append(cell);
        for (const text of [entry.date, entry.summary]) {
          const detail = document.createElement('td');
          detail.textContent = text;
          row.append(detail);
        }
        const select = () => {
          body.querySelectorAll('tr').forEach(other => { other.setAttribute('aria-selected', String(other === row)); other.tabIndex = other === row ? 0 : -1; });
          row.focus();
        };
        row.addEventListener('click', select);
        row.addEventListener('dblclick', () => host.open(entry.key));
        row.addEventListener('pointerup', event => { if (event.pointerType === 'touch' || event.pointerType === 'pen') { select(); host.open(entry.key); } });
        row.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); host.open(entry.key); }
          else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            const target = event.key === 'Home' ? 0 : event.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
            const next = body.rows[target];
            next?.click();
          } else if (event.key === ' ') { event.preventDefault(); select(); }
        });
        body.append(row);
      });
      return root;
    },
  };
};
