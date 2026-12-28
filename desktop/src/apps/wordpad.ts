import { iconUrl, type AppFactory, type AppHost, type Content } from '../types';
import { messageBox } from '../dialog';
import { keyForPath } from '../router';
import { PROJECT_MEDIA } from '../data/project-media';
import './docs.css';

export const DOC_NAMES = { about: 'About Me', resume: 'Resume', work: 'Work History', school: 'Education' } as const;

function appendDoc(page: HTMLElement, content: Content, slug: string) {
  const doc = content.docs.get(slug);
  if (!doc) return;
  const article = doc.node.cloneNode(true) as HTMLElement;
  page.append(article);
  return article;
}

export function appendProfile(page: HTMLElement, content: Content, slug: 'about' | 'resume'): void {
  if (slug === 'about') {
    const h1 = content.sections.home.querySelector('h1');
    if (h1) page.append(h1.cloneNode(true));
    appendDoc(page, content, 'about');
    return;
  }
  const heading = (text: string, level = 1) => {
    const h = document.createElement(level === 1 ? 'h1' : 'h2');
    h.textContent = text;
    page.append(h);
  };
  heading('Jared Lyon');
  const contact = document.createElement('p');
  contact.className = 'resume-contact';
  for (const label of ['Role', 'School', 'Location']) {
    const fact = content.facts.find(([key]) => key === label);
    if (fact) {
      const line = document.createElement('span');
      line.textContent = fact[1].textContent;
      contact.append(line, document.createElement('br'));
    }
  }
  for (const [label, href] of [
    ['Email', 'mailto:jaredalyon@gmail.com'], ['GitHub', 'https://github.com/jaredlyon'],
    ['LinkedIn', 'https://www.linkedin.com/in/jaredalyon/'],
  ]) {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = href;
    link.target = '_blank';
    contact.append(link, document.createTextNode(' '));
  }
  page.append(contact);
  heading('Experience', 2);
  for (const doc of content.docs.values()) if (doc.slug.startsWith('work/')) appendDoc(page, content, doc.slug);
  heading('Education', 2);
  appendDoc(page, content, 'school/uci');
  appendDoc(page, content, 'school/northeastern');
  heading('Publications', 2);
  appendDoc(page, content, 'school/paper')?.querySelector(':scope > h3')?.remove(); // the article's own "Publication" title would repeat the section heading
  heading('Skills', 2);
  appendDoc(page, content, 'skills');
  heading('Projects', 2);
  const projects = document.createElement('p');
  projects.innerHTML = 'See <a href="/projects">My Projects</a> for current work and the archive.';
  page.append(projects);
}

export function wireContent(root: HTMLElement, host: AppHost): void {
  root.querySelectorAll<HTMLButtonElement>('button[data-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy ?? '');
        button.textContent = 'Copied';
      } catch {
        void messageBox({ title: 'Copy', text: 'Clipboard access is unavailable. Select the address and copy it manually.', icon: 'warning' });
      }
    });
  });
  root.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(link => {
    if (link.target === '_blank') link.rel = 'noopener noreferrer';
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      const key = keyForPath(url.pathname, host.content);
      if (!key) return;
      event.preventDefault();
      host.open(key);
    });
  });
}

export const wordpadApp: AppFactory = (key, content) => {
  if (!key.startsWith('doc:')) return null;
  const slug = key.slice(4);
  if (slug === 'skills' || slug === 'contact') return null;
  const special = Object.hasOwn(DOC_NAMES, slug);
  if (!special && !content.docs.has(slug)) return null;
  const name = special ? DOC_NAMES[slug as keyof typeof DOC_NAMES] : slug.split('/').pop()!;
  const media = slug.startsWith('projects/') ? PROJECT_MEDIA[slug] : undefined;
  let show: ((arg: string) => void) | undefined;
  let cleanup = () => {};
  return {
    key, route: `/${slug}`, title: `${name}.doc - WordPad`, icon: 'doc',
    width: slug === 'resume' ? 680 : 640, height: slug === 'resume' ? 620 : 560, resizable: true,
    fill: slug === 'resume' ? { width: 0.56, height: 0.86 } : { width: 0.5, height: 0.78 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app wordpad-app';
      root.innerHTML = `<nav class="doc-menu" aria-label="WordPad menus"></nav><div class="wordpad-ruler" aria-hidden="true"></div><div class="wordpad-desk"><div class="wordpad-page"></div></div><div class="status-bar"><p class="status-bar-field">For Help, press F1</p></div>`;
      const page = root.querySelector<HTMLElement>('.wordpad-page')!;
      const desk = page.parentElement!;
      const jumps = document.createElement('nav');
      jumps.className = 'doc-toolbar wordpad-jumps';
      jumps.setAttribute('aria-label', 'Jump to section');
      const addJump = (label: string, target: HTMLElement, route?: string) => {
        target.tabIndex = -1;
        const jump = () => {
          desk.scrollTop += target.getBoundingClientRect().top - desk.getBoundingClientRect().top - desk.clientTop;
          if (root.scrollHeight > root.clientHeight) desk.scrollIntoView({ block: 'nearest' });
          target.focus({ preventScroll: true });
          if (route) host.setRoute(route);
        };
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', jump);
        jumps.append(button);
        return jump;
      };
      const download = () => host.openExternal('/resume_jared_lyon.pdf');
      if (slug === 'about') {
        appendProfile(page, content, slug);
        const portrait = document.createElement('img');
        portrait.src = '/portrait-photo.jpg';
        portrait.alt = 'Portrait of Jared Lyon';
        portrait.className = 'wordpad-portrait';
        portrait.width = 160;
        page.insertBefore(portrait, page.querySelector('article'));
      } else if (slug === 'work' || slug === 'school') {
        const heading = document.createElement('h1');
        heading.textContent = name;
        page.append(heading);
        const sections = new Map<string, () => void>();
        for (const doc of content.docs.values()) {
          if (!doc.slug.startsWith(`${slug}/`)) continue;
          const h = appendDoc(page, content, doc.slug)?.querySelector<HTMLElement>('h3');
          if (h) sections.set(doc.slug.slice(slug.length + 1), addJump(doc.title.split('|', 1)[0].trim(), h, `/${doc.slug}`));
        }
        show = arg => sections.get(arg)?.();
      } else if (slug === 'resume') {
        const bar = document.createElement('div');
        bar.className = 'resume-download';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Download PDF (resume_jared_lyon.pdf)';
        button.addEventListener('click', download);
        bar.append(button);
        page.append(bar);
        appendProfile(page, content, slug);
        for (const heading of page.querySelectorAll<HTMLElement>(':scope > h2')) addJump(heading.textContent!, heading);
      } else appendDoc(page, content, slug);
      wireContent(page, host);
      if (media) {
        const figure = document.createElement('figure');
        figure.className = 'doc-figure';
        const image = document.createElement('img');
        image.loading = 'lazy';
        image.width = media.width;
        image.height = media.height;
        image.alt = media.alt;
        image.src = media.src;
        const caption = document.createElement('figcaption');
        caption.textContent = media.caption;
        const motion = media.motion;
        if (motion) {
          const play = document.createElement('button');
          play.type = 'button';
          play.textContent = 'Play';
          play.addEventListener('click', () => {
            const playing = play.textContent === 'Play';
            image.src = playing ? motion : media.src;
            play.textContent = playing ? 'Stop' : 'Play';
          });
          caption.append(' ', play);
        }
        figure.append(image, caption);
        page.prepend(figure);
      }
      const menuBar = root.querySelector<HTMLElement>('.doc-menu')!;
      if (jumps.childElementCount) menuBar.after(jumps);
      const repo = slug.startsWith('projects/') ? page.querySelector<HTMLAnchorElement>('a[href^="https://github.com/"]')?.href : undefined;
      const links = [...(repo ? [{ label: 'View on GitHub', href: repo }] : []), ...(media?.link ? [media.link] : [])];
      if (links.length) {
        const toolbar = document.createElement('div');
        toolbar.className = 'doc-toolbar wordpad-toolbar';
        for (const { label, href } of links) {
          const button = document.createElement('button');
          button.type = 'button';
          const globe = document.createElement('img');
          globe.src = iconUrl('link');
          globe.alt = '';
          button.append(globe, label);
          button.addEventListener('click', () => host.openExternal(href));
          toolbar.append(button);
        }
        menuBar.after(toolbar);
      }
      const closeMenus = () => {
        menuBar.querySelectorAll<HTMLElement>('[role="menu"]').forEach(menu => { menu.hidden = true; });
        menuBar.querySelectorAll('[aria-expanded]').forEach(button => button.setAttribute('aria-expanded', 'false'));
      };
      const finishPrint = () => {
        document.documentElement.classList.remove('print-doc');
        root.closest('.app-window')?.classList.remove('printing-document');
      };
      const print = () => {
        closeMenus();
        document.documentElement.classList.add('print-doc');
        root.closest('.app-window')?.classList.add('printing-document');
        window.print();
        finishPrint();
      };
      for (const [label, items] of [
        ['File', [...(slug === 'resume' ? [['Download PDF', download] as const] : []), ['Print', print], ['Close', () => host.close()]]],
        ['Help', [['About WordPad', (returnFocus: HTMLButtonElement) => messageBox({ title: 'About WordPad', text: 'WordPad: now with fewer features than a text editor, and considerably more bevels.', returnFocus })]]],
      ] as Array<[string, Array<readonly [string, (trigger: HTMLButtonElement) => void]>]>) {
        const wrapper = document.createElement('div');
        wrapper.className = 'doc-menu-group';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = label;
        toggle.setAttribute('aria-haspopup', 'menu');
        toggle.setAttribute('aria-expanded', 'false');
        const menu = document.createElement('div');
        menu.className = 'doc-popup';
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', label);
        menu.hidden = true;
        for (const [text, action] of items) {
          const item = document.createElement('button');
          item.type = 'button';
          item.setAttribute('role', 'menuitem');
          item.textContent = text;
          item.addEventListener('click', () => { closeMenus(); action(toggle); });
          menu.append(item);
        }
        const open = () => {
          const wasOpen = !menu.hidden;
          closeMenus();
          if (!wasOpen) {
            menu.hidden = false;
            toggle.setAttribute('aria-expanded', 'true');
            menu.querySelector('button')?.focus();
          }
        };
        toggle.addEventListener('click', open);
        toggle.addEventListener('keydown', event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); if (menu.hidden) open(); }
        });
        menu.addEventListener('keydown', event => {
          const buttons = Array.from(menu.querySelectorAll('button'));
          const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
          } else if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation(); closeMenus(); toggle.focus();
          }
        });
        wrapper.addEventListener('focusout', event => {
          if (!menu.hidden && !wrapper.contains(event.relatedTarget as Node | null)) closeMenus();
        });
        wrapper.append(toggle, menu);
        menuBar.append(wrapper);
      }
      const outside = (event: PointerEvent) => { if (!menuBar.contains(event.target as Node)) closeMenus(); };
      const help = (event: KeyboardEvent) => {
        if (event.key !== 'F1') return;
        event.preventDefault();
        const group = event.target instanceof Element ? event.target.closest('.doc-menu-group') : null;
        const returnFocus = group?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]') ?? undefined;
        if (returnFocus) closeMenus();
        const file = slug === 'resume' ? 'opens the PDF, prints this document, or' : 'prints this document or';
        void messageBox({ title: 'WordPad Help', text: `File ${file} closes the window. The rest is reading.`, returnFocus });
      };
      root.addEventListener('keydown', help);
      document.addEventListener('pointerdown', outside);
      window.addEventListener('afterprint', finishPrint);
      cleanup = () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('afterprint', finishPrint); finishPrint(); };
      return root;
    },
    show(arg) { show?.(arg); },
    destroy() { cleanup(); },
  };
};
