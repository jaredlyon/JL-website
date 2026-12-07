import { iconUrl, type AppFactory } from '../types';
import { keyForPath } from '../router';
import './docs.css';

export const findApp: AppFactory = (key, content) => {
  if (key !== 'find') return null;
  return {
    key, route: '/find', title: 'Find: All Files', icon: 'find', width: 620, height: 420, resizable: true, fill: { width: 0.4, height: 0.55 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app find-app';
      root.innerHTML = '<form class="find-form"><div class="find-fields"><label>Named: <input name="named" type="text"></label><label>Containing text: <input name="containing" type="text"></label></div><div class="find-buttons"><button type="submit">Find Now</button><button type="reset">New Search</button></div></form><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Search results"><thead><tr><th scope="col">Name</th><th scope="col">In Folder</th><th scope="col">Modified</th></tr></thead><tbody></tbody></table></div><div class="status-bar"><p class="status-bar-field" role="status">Enter a name or text to search for.</p></div>';
      const form = root.querySelector('form')!;
      const named = root.querySelector<HTMLInputElement>('[name="named"]')!;
      const containing = root.querySelector<HTMLInputElement>('[name="containing"]')!;
      const body = root.querySelector('tbody')!;
      const status = root.querySelector('.status-bar-field')!;
      const entries = [...content.docs.values()].map(doc => ({ doc, name: `${doc.title}\n${doc.path}`.toLowerCase(), text: (doc.node.textContent ?? '').toLowerCase() }));
      form.addEventListener('submit', event => {
        event.preventDefault();
        body.replaceChildren();
        const name = named.value.trim().toLowerCase();
        const text = containing.value.trim().toLowerCase();
        if (!name && !text) {
          status.textContent = 'Enter a name or text to search for.';
          return;
        }
        const matches = entries.filter(entry => (!name || entry.name.includes(name)) && (!text || entry.text.includes(text)));
        status.textContent = `${matches.length} file(s) found`;
        for (const [index, { doc }] of matches.entries()) {
          const row = document.createElement('tr');
          row.tabIndex = index === 0 ? 0 : -1;
          row.setAttribute('aria-selected', 'false');
          const cell = document.createElement('td');
          const icon = document.createElement('img');
          icon.src = iconUrl('doc');
          icon.alt = '';
          icon.width = icon.height = 16;
          cell.append(icon, document.createTextNode(`${doc.slug.split('/').pop()}.doc`));
          row.append(cell);
          const folders = doc.slug.split('/').slice(0, -1).map(part => part === 'projects' ? 'My Projects' : part === 'fun' ? 'Hobbies' : part === 'archive' ? 'Archive' : part === 'work' ? 'Work History' : part === 'school' ? 'Education' : part);
          for (const value of [['C:', 'My Documents', ...folders].join('\\'), doc.date ?? '']) {
            const detail = document.createElement('td');
            detail.textContent = value;
            row.append(detail);
          }
          const select = () => {
            for (const other of body.rows) {
              other.setAttribute('aria-selected', String(other === row));
              other.tabIndex = other === row ? 0 : -1;
            }
            row.focus();
          };
          const open = () => {
            const target = keyForPath(`/${doc.slug}`, content);
            if (target) host.open(target);
          };
          row.addEventListener('click', select);
          row.addEventListener('dblclick', open);
          row.addEventListener('pointerup', event => {
            if (event.pointerType === 'touch' || event.pointerType === 'pen') { select(); open(); }
          });
          row.addEventListener('keydown', event => {
            if (event.key === 'Enter') { event.preventDefault(); open(); }
            else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              event.preventDefault();
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? matches.length - 1 : Math.max(0, Math.min(matches.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)));
              body.rows[next]?.click();
            } else if (event.key === ' ') { event.preventDefault(); select(); }
          });
          body.append(row);
        }
      });
      form.addEventListener('reset', () => {
        body.replaceChildren();
        status.textContent = 'Enter a name or text to search for.';
        named.focus();
      });
      return root;
    },
  };
};
