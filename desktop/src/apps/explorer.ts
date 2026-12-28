import { iconUrl, type AppFactory, type IconName } from '../types';
import './docs.css';

export interface DetailsRow {
  name: string;
  date: string;
  detail: string;
  icon: IconName;
}

export function renderDetailsRows<T extends DetailsRow>(
  body: HTMLTableSectionElement,
  entries: readonly T[],
  actions: { open(entry: T): void; select?(entry: T): void; singleClick?: boolean },
): void {
  body.replaceChildren();
  let active = 0;
  const select = (index: number) => {
    const previous = body.rows[active];
    previous.tabIndex = -1;
    previous.setAttribute('aria-selected', 'false');
    active = index;
    const row = body.rows[index];
    row.tabIndex = 0;
    row.setAttribute('aria-selected', 'true');
    row.focus();
    actions.select?.(entries[index]);
  };
  entries.forEach((entry, index) => {
    const row = document.createElement('tr');
    row.tabIndex = index === 0 ? 0 : -1;
    row.setAttribute('role', 'row');
    row.setAttribute('aria-selected', 'false');
    const name = row.insertCell();
    name.setAttribute('role', 'gridcell');
    const icon = document.createElement('img');
    icon.src = iconUrl(entry.icon);
    icon.alt = '';
    icon.width = icon.height = 16;
    name.append(icon, entry.name);
    for (const value of [entry.detail, entry.date]) {
      const cell = row.insertCell();
      cell.setAttribute('role', 'gridcell');
      cell.textContent = value;
    }
    row.addEventListener('click', () => {
      select(index);
      if (actions.singleClick) actions.open(entry);
    });
    if (!actions.singleClick) row.addEventListener('dblclick', () => actions.open(entry));
    row.addEventListener('keydown', event => {
      switch (event.key) {
        case 'Enter': actions.open(entry); break;
        case ' ': actions.singleClick ? actions.open(entry) : select(index); break;
        case 'ArrowDown': select(Math.min(entries.length - 1, index + 1)); break;
        case 'ArrowUp': select(Math.max(0, index - 1)); break;
        case 'Home': select(0); break;
        case 'End': select(entries.length - 1); break;
        default: return;
      }
      event.preventDefault();
    });
    body.append(row);
  });
}

export const EXPLORER_FOLDERS: Readonly<Record<string, { title: string; address: string }>> = {
  'folder:projects': { title: 'My Projects', address: 'C:\\My Documents\\My Projects' },
  'folder:projects/archive': { title: 'Archive', address: 'C:\\My Documents\\My Projects\\Archive' },
  'folder:fun': { title: 'Hobbies', address: 'C:\\My Documents\\Hobbies' },
};

export const explorerApp: AppFactory = (key, content) => {
  if (!Object.hasOwn(EXPLORER_FOLDERS, key)) return null;
  const folder = key.slice(7);
  const info = EXPLORER_FOLDERS[key];
  const rows: Array<DetailsRow & { key: string }> = [];
  for (const dir of content.dirs.values()) {
    if (dir.slug.slice(0, dir.slug.lastIndexOf('/')) === folder) {
      const child = `folder:${dir.slug}`;
      rows.push({ name: EXPLORER_FOLDERS[child]?.title ?? dir.slug.split('/').pop()!, date: dir.date ?? '', detail: dir.summary ?? '', key: child, icon: 'folder' });
    }
  }
  for (const doc of content.docs.values()) {
    if (doc.slug.slice(0, doc.slug.lastIndexOf('/')) === folder) {
      rows.push({ name: `${doc.slug.split('/').pop()}.doc`, date: doc.date ?? '', detail: doc.summary ?? '', key: `doc:${doc.slug}`, icon: 'doc' });
    }
  }
  return {
    key, route: `/${folder}`, title: info.title, icon: 'folder', width: 620, height: 420, resizable: true, fill: { width: 0.42, height: 0.58 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app explorer-app';
      root.innerHTML = '<div class="doc-toolbar"><button type="button">Up</button><button type="button" disabled>Open</button><span>Details</span></div><label class="doc-address">Address <input readonly></label><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Folder contents"><thead role="rowgroup"><tr><th scope="col">Name</th><th scope="col">Description</th><th scope="col">Date</th></tr></thead><tbody role="rowgroup"></tbody></table></div><div class="status-bar"><p class="status-bar-field"></p></div>';
      const [up, open] = root.querySelectorAll('button');
      up.disabled = folder !== 'projects/archive';
      up.addEventListener('click', () => host.open('folder:projects'));
      open.hidden = host.phone;
      let selected: string | undefined;
      open.addEventListener('click', () => { if (selected) host.open(selected); });
      root.querySelector('input')!.value = info.address;
      root.querySelector('.status-bar-field')!.textContent = `${rows.length} object(s)${host.phone ? '' : ' · Double-click to open'}`;
      renderDetailsRows(root.querySelector('tbody')!, rows, {
        singleClick: host.phone,
        open: row => host.open(row.key),
        select: row => { selected = row.key; open.disabled = false; },
      });
      return root;
    },
  };
};
