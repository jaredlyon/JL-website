import type { AppFactory, Content } from '../types';
import { keyForPath } from '../router';
import { FILMS } from '../data/films';
import { PHOTOS } from '../data/photos';
import { PIECES } from '../data/pieces';
import { PROJECT_MEDIA } from '../data/project-media';
import { EXPLORER_FOLDERS, renderDetailsRows, type DetailsRow } from './explorer';
import { appendProfile, DOC_NAMES } from './wordpad';
import './docs.css';

function searchEntries(content: Content) {
  const entries: Array<DetailsRow & { key: string; terms: string; text: string }> = [];
  const add = (name: string, icon: DetailsRow['icon'], key: string, detail: string, date: string, terms: string, text: string) => {
    entries.push({ name, icon, key, detail, date, terms: `${name}\n${terms}`.toLowerCase(), text: text.toLowerCase() });
  };
  const docs = [...content.docs.values()];
  const location = 'C:\\My Documents';
  const folderNames: Readonly<Record<string, string>> = { work: DOC_NAMES.work, school: DOC_NAMES.school };
  for (const [key, { title, address }] of Object.entries(EXPLORER_FOLDERS)) {
    const slug = key.slice(7);
    add(title, 'folder', key, address.slice(0, address.lastIndexOf('\\')), content.dirs.get(slug)?.date ?? '', slug, '');
  }
  for (const [slug, title] of Object.entries(DOC_NAMES)) {
    let text: string;
    if (slug === 'about' || slug === 'resume') {
      const page = document.createElement('div');
      appendProfile(page, content, slug);
      text = Array.from(page.children, node => node.textContent).join('\n');
    } else {
      text = docs.filter(doc => doc.slug.startsWith(`${slug}/`)).map(doc => doc.node.textContent).join('\n');
    }
    add(`${title}.doc`, 'doc', `doc:${slug}`, location, '', slug, text);
  }
  for (const doc of docs) {
    if (Object.hasOwn(DOC_NAMES, doc.slug)) continue;
    const key = keyForPath(`/${doc.slug}`, content);
    if (!key) continue;
    const parts = doc.slug.split('/');
    const file = `${parts.pop()}.doc`;
    const address = EXPLORER_FOLDERS[`folder:${parts.join('/')}`]?.address ?? [location, ...parts.map(part => folderNames[part] ?? part)].join('\\');
    add(file, 'doc', key, address, doc.date ?? '', `${doc.title}\n${doc.path}`,
      `${doc.node.textContent ?? ''}\n${PROJECT_MEDIA[doc.slug]?.caption ?? ''}`);
  }
  for (const photo of PHOTOS) add(photo.title, 'photos', `photos#${photo.slug}`, 'Photos', photo.when, photo.slug, photo.alt);
  for (const film of FILMS) add(film.title, 'mediaplayer', `films#${film.slug}`, 'Media Player', String(film.year), film.slug, `${film.about}\n${film.roles.join('\n')}`);
  for (const piece of PIECES) add(piece.title, 'image', `gallery#${piece.slug}`, 'ASCII Art Gallery', '', piece.slug, piece.about);
  return entries;
}

export const findApp: AppFactory = (key, content) => {
  if (key !== 'find') return null;
  return {
    key, route: '/find', title: 'Find: All Files', icon: 'find', width: 620, height: 420, resizable: true, fill: { width: 0.4, height: 0.55 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app find-app';
      root.innerHTML = '<form class="find-form"><div class="find-fields"><label>Named: <input name="named" type="text"></label><label>Containing text: <input name="containing" type="text"></label></div><div class="find-buttons"><button type="submit">Find Now</button><button type="reset">New Search</button></div></form><div class="details-scroll"><table class="doc-details" role="grid" aria-label="Search results"><thead role="rowgroup"><tr><th scope="col">Name</th><th scope="col">In Folder</th><th scope="col">Date</th></tr></thead><tbody role="rowgroup"></tbody></table></div><div class="status-bar"><p class="status-bar-field" role="status">Enter a name or text to search for.</p></div>';
      const form = root.querySelector('form')!;
      const named = root.querySelector<HTMLInputElement>('[name="named"]')!;
      const containing = root.querySelector<HTMLInputElement>('[name="containing"]')!;
      const body = root.querySelector('tbody')!;
      const status = root.querySelector('.status-bar-field')!;
      const entries = searchEntries(content);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const name = named.value.trim().toLowerCase();
        const text = containing.value.trim().toLowerCase();
        if (!name && !text) {
          body.replaceChildren();
          status.textContent = 'Enter a name or text to search for.';
          return;
        }
        const matches = entries.filter(entry => (!name || entry.terms.includes(name)) && (!text || entry.text.includes(text)));
        status.textContent = `${matches.length} item(s) found`;
        renderDetailsRows(body, matches, { singleClick: host.phone, open: entry => host.open(entry.key) });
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
