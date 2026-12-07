import type { Content, DocEntry, DirEntry, SectionId } from './types';

export function readContent(root: HTMLElement): Content {
  const ids: SectionId[] = ['home', 'work', 'projects', 'skills', 'school', 'fun', 'contact'];
  const sections = {} as Record<SectionId, HTMLElement>;
  const missing: SectionId[] = [];
  for (const id of ids) {
    const section = root.querySelector<HTMLElement>(`section[data-window="${id}"]`);
    if (section) sections[id] = section;
    else missing.push(id);
  }
  if (missing.length) throw new Error(`Missing content sections: ${missing.join(', ')}`);

  const titles: Record<string, string> = { about: 'About Me', skills: 'Skills', contact: 'Contact' };
  const docs = new Map<string, DocEntry>();
  for (const node of root.querySelectorAll<HTMLElement>('article[data-path]')) {
    const path = node.dataset.path!;
    const slug = path.replace(/\.(md|txt)$/, '');
    const basename = slug.slice(slug.lastIndexOf('/') + 1);
    const title = node.querySelector('h3')?.textContent?.trim()
      || titles[slug] || basename.charAt(0).toUpperCase() + basename.slice(1);
    docs.set(slug, { path, slug, title, date: node.dataset.date, summary: node.dataset.summary, node });
  }

  const dirs = new Map<string, DirEntry>();
  for (const node of root.querySelectorAll<HTMLElement>('[data-dir]')) {
    const slug = node.dataset.dir!;
    dirs.set(slug, { slug, date: node.dataset.date, summary: node.dataset.summary });
  }

  const facts: Content['facts'] = [];
  for (const row of sections.home.querySelectorAll('dl > div')) {
    const label = row.querySelector('dt');
    const value = row.querySelector<HTMLElement>('dd');
    if (label && value) facts.push([label.textContent?.trim() ?? '', value]);
  }
  return { sections, docs, dirs, facts, credits: root.querySelector<HTMLElement>('footer.credits') };
}
