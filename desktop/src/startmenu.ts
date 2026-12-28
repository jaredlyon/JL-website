import { iconUrl, type IconName, type WindowManager, type ShellActions, type StartMenu, type Content } from './types';
import { FAVORITES } from './links';
import { PROJECTS } from './projects';

type MenuItem = { label: string; icon: IconName; run?: () => void; children?: MenuItem[] };

export function createStartMenu(root: HTMLElement, wm: WindowManager, actions: ShellActions, content: Content): StartMenu {
  const panel = document.createElement('div');
  panel.className = 'start-menu shell-menu';
  panel.hidden = true;
  const banner = document.createElement('div');
  banner.className = 'start-banner';
  banner.textContent = 'Waffle 98';
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Start');
  panel.append(banner, menu);
  root.append(panel);
  const submenus: Array<{ menu: HTMLElement; owner: HTMLButtonElement }> = [];
  let hoverTimer: number | undefined;
  const cancelHover = () => window.clearTimeout(hoverTimer);
  const hover = (depth: number, action: () => void) => {
    cancelHover();
    const shown = submenus[depth];
    if (!shown) { action(); return; }
    hoverTimer = window.setTimeout(() => {
      if (shown.menu.contains(document.activeElement)) shown.owner.focus({ preventScroll: true });
      action();
    }, 250);
  };
  const startButton = () => document.querySelector<HTMLButtonElement>('.start-button');
  const hideSubmenus = (depth = 0) => {
    cancelHover();
    for (const entry of submenus.splice(depth)) {
      entry.menu.hidden = true;
      entry.owner.setAttribute('aria-expanded', 'false');
    }
  };
  const close = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    hideSubmenus();
    startButton()?.setAttribute('aria-expanded', 'false');
    startButton()?.focus();
  };
  const add = (container: HTMLElement, { label, icon, run, children }: MenuItem, depth = 0) => {
    if (!label) {
      if (!container.childElementCount) return;
      const separator = document.createElement('div');
      separator.className = 'menu-separator';
      separator.setAttribute('role', 'separator');
      container.append(separator);
      return;
    }
    const row = document.createElement('div');
    row.className = 'menu-row';
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.tabIndex = -1;
    const image = document.createElement('img');
    image.src = iconUrl(icon);
    image.alt = '';
    const text = document.createElement('span');
    text.textContent = label;
    button.append(image, text);
    row.append(button);
    container.append(row);
    if (!wm.phone) row.addEventListener('pointerleave', cancelHover);
    if (children) {
      button.setAttribute('aria-haspopup', 'menu');
      button.setAttribute('aria-expanded', 'false');
      const submenu = document.createElement('div');
      submenu.className = 'start-submenu shell-menu';
      submenu.setAttribute('role', 'menu');
      submenu.setAttribute('aria-label', label.replace(' ▸', ''));
      submenu.hidden = true;
      row.append(submenu);
      for (const item of children) add(submenu, item, depth + 1);
      const open = (focus: boolean) => {
        hideSubmenus(depth);
        submenu.hidden = false;
        submenus.push({ menu: submenu, owner: button });
        button.setAttribute('aria-expanded', 'true');
        submenu.classList.remove('open-left');
        submenu.style.position = '';
        submenu.style.left = '';
        submenu.style.top = '';
        submenu.style.right = '';
        if (submenu.getBoundingClientRect().right > innerWidth) {
          if (row.getBoundingClientRect().left >= submenu.offsetWidth) submenu.classList.add('open-left');
          else {
            submenu.style.position = 'fixed';
            submenu.style.left = `${Math.max(2, innerWidth - submenu.offsetWidth - 2)}px`;
            submenu.style.top = `${Math.max(2, Math.min(row.getBoundingClientRect().top, innerHeight - submenu.offsetHeight - 2))}px`;
          }
        }
        const bounds = submenu.getBoundingClientRect();
        if (bounds.bottom > innerHeight || bounds.top < 2) {
          submenu.style.position = 'fixed';
          submenu.style.left = `${Math.max(2, Math.min(bounds.left, innerWidth - submenu.offsetWidth - 2))}px`;
          submenu.style.right = 'auto';
          submenu.style.top = `${Math.max(2, innerHeight - submenu.offsetHeight - 2)}px`;
        }
        if (focus) submenu.querySelector<HTMLButtonElement>('button')?.focus();
      };
      if (!wm.phone) {
        row.addEventListener('pointerenter', () => {
          if (submenu.hidden) hover(depth, () => open(false));
          else cancelHover();
        });
        submenu.addEventListener('pointerenter', cancelHover);
      }
      button.addEventListener('click', () => open(true));
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); event.stopPropagation(); open(true);
        }
      });
    } else {
      if (!wm.phone) row.addEventListener('pointerenter', () => hover(depth, () => hideSubmenus(depth)));
      button.addEventListener('click', () => { close(); run?.(); });
    }
  };
  const open = (key: string) => () => wm.open(key);
  const paper = () => actions.openExternal('https://doi.org/10.3389/fimmu.2024.1439434');
  const separator: MenuItem = { label: '', icon: 'programs' };
  const items: MenuItem[] = [
    { label: 'Programs ▸', icon: 'programs', children: [
      { label: 'Projects ▸', icon: 'programs', children: [
        ...PROJECTS.map(project => ({ label: project.label, icon: project.icon, run: open(`doc:${project.slug}`) })),
        separator,
        { label: 'All Projects…', icon: 'folder', run: open('folder:projects') },
      ] },
      { label: 'Games ▸', icon: 'programs', children: [
        { label: 'Minesweeper', icon: 'minesweeper', run: open('minesweeper') },
      ] },
      { label: 'Accessories ▸', icon: 'programs', children: [
        { label: 'System Tools ▸', icon: 'programs', children: [
          { label: 'Disk Defragmenter', icon: 'defrag', run: open('defrag') },
          { label: 'System Monitor', icon: 'sysmon', run: open('sysmon') },
        ] },
        { label: 'ASCII Art Gallery', icon: 'notepad', run: open('gallery') },
        { label: 'Media Player', icon: 'mediaplayer', run: open('films') },
        { label: 'Notepad', icon: 'notepad', run: open('notepad') },
        { label: 'Photos', icon: 'photos', run: open('photos') },
        { label: 'Terminal', icon: 'terminal', run: open('terminal') },
      ] },
      { label: 'Internet ▸', icon: 'programs', children: [
        { label: 'Internet Explorer', icon: 'ie', run: open('ie') },
        { label: 'Outlook Express', icon: 'outlook', run: open('contact') },
      ] },
      { label: 'Winamp', icon: 'winamp', run: open('winamp') },
    ] },
    { label: 'Favorites ▸', icon: 'favorites', children: FAVORITES.map(([label, href]) => ({ label, icon: 'link', run: () => actions.openExternal(href) })) },
    { label: 'Documents ▸', icon: 'documents', children: [
      { label: 'About Me.doc', icon: 'doc', run: open('doc:about') },
      { label: 'Resume.doc', icon: 'doc', run: open('doc:resume') },
      { label: 'Work History.doc', icon: 'doc', run: open('doc:work') },
      { label: 'Education.doc', icon: 'doc', run: open('doc:school') },
      { label: 'FAIR Data Paper.pdf', icon: 'pdf', run: paper },
    ] },
    { label: 'My Projects', icon: 'folder', run: open('folder:projects') },
    { label: 'Hobbies ▸', icon: 'folder', children: [
      ...[...content.docs.values()].filter(doc => doc.slug.startsWith('fun/')).map(doc => ({ label: `${doc.title}.doc`, icon: 'doc' as const, run: open(`doc:${doc.slug}`) })),
      separator,
      { label: 'Hobbies Folder…', icon: 'folder', run: open('folder:fun') },
    ] },
    { label: 'My Computer', icon: 'computer', run: open('computer') },
    { label: 'Settings ▸', icon: 'settings', children: [{ label: 'Display Properties', icon: 'display', run: open('display') }] },
    { label: 'Find ▸', icon: 'find', children: [{ label: 'Files or Folders…', icon: 'find', run: open('find') }] },
    { label: 'Help', icon: 'help', run: open('help') },
    { label: 'Run…', icon: 'run', run: open('run') },
    separator,
    { label: 'Shut Down...', icon: 'shutdown', run: () => actions.shutdown() },
  ];
  for (const item of items) add(menu, item);
  // Rows keep submenus adjacent; only buttons in this menu participate in arrow navigation.
  const menuButtons = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>(':scope > .menu-row > button')];
  panel.addEventListener('keydown', event => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const current = target.closest<HTMLElement>('[role="menu"]');
    if (!current) return;
    const buttons = menuButtons(current);
    const index = buttons.indexOf(target);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      hideSubmenus(current === menu ? 0 : submenus.findIndex(entry => entry.menu === current) + 1);
      buttons[next]?.focus();
    } else if (event.key === 'ArrowLeft' && current !== menu) {
      event.preventDefault(); event.stopPropagation();
      const owner = submenus.at(-1)?.owner;
      hideSubmenus(submenus.length - 1); owner?.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault(); event.stopPropagation(); close();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); event.stopPropagation(); target.click();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && event.target instanceof Node && !panel.contains(event.target) && !startButton()?.contains(event.target)) close();
  });
  return {
    close,
    isOpen: () => !panel.hidden,
    toggle() {
      if (!panel.hidden) { close(); return; }
      panel.hidden = false;
      startButton()?.setAttribute('aria-expanded', 'true');
      menuButtons(menu)[0]?.focus();
    },
  };
}
