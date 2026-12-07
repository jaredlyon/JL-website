import { iconUrl, type IconName, type WindowManager, type ShellActions, type StartMenu } from './types';

export function createStartMenu(root: HTMLElement, wm: WindowManager, actions: ShellActions): StartMenu {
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
  let activeSubmenu: HTMLElement | null = null;
  let submenuOwner: HTMLButtonElement | null = null;
  const startButton = () => document.querySelector<HTMLButtonElement>('.start-button');
  const hideSubmenu = () => {
    if (activeSubmenu) activeSubmenu.hidden = true;
    submenuOwner?.setAttribute('aria-expanded', 'false');
    activeSubmenu = null;
    submenuOwner = null;
  };
  const close = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    hideSubmenu();
    startButton()?.setAttribute('aria-expanded', 'false');
    startButton()?.focus();
  };
  const add = (container: HTMLElement, label: string, icon: IconName, action?: () => void, children?: Array<[string, IconName, () => void]>) => {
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
    if (children) {
      button.setAttribute('aria-haspopup', 'menu');
      button.setAttribute('aria-expanded', 'false');
      const submenu = document.createElement('div');
      submenu.className = 'start-submenu shell-menu';
      submenu.setAttribute('role', 'menu');
      submenu.setAttribute('aria-label', label.replace(' ▸', ''));
      submenu.hidden = true;
      row.append(submenu);
      for (const [name, itemIcon, run] of children) add(submenu, name, itemIcon, run);
      const open = (focus: boolean) => {
        hideSubmenu();
        submenu.hidden = false;
        activeSubmenu = submenu;
        submenuOwner = button;
        button.setAttribute('aria-expanded', 'true');
        submenu.classList.remove('open-left');
        submenu.style.position = '';
        submenu.style.left = '';
        submenu.style.top = '';
        if (submenu.getBoundingClientRect().right > innerWidth) {
          if (row.getBoundingClientRect().left >= submenu.offsetWidth) submenu.classList.add('open-left');
          else {
            submenu.style.position = 'fixed';
            submenu.style.left = `${Math.max(2, innerWidth - submenu.offsetWidth - 2)}px`;
            submenu.style.top = `${Math.max(2, Math.min(row.getBoundingClientRect().top, innerHeight - submenu.offsetHeight - 2))}px`;
          }
        }
        if (focus) submenu.querySelector<HTMLButtonElement>('button')?.focus();
      };
      row.addEventListener('pointerenter', () => open(false));
      button.addEventListener('click', () => open(true));
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); event.stopPropagation(); open(true);
        }
      });
    } else {
      row.addEventListener('pointerenter', () => { if (container === menu) hideSubmenu(); });
      button.addEventListener('click', () => { close(); action?.(); });
    }
  };
  const open = (key: string) => () => wm.open(key);
  const paper = () => actions.openExternal('https://doi.org/10.3389/fimmu.2024.1439434');
  add(menu, 'Programs ▸', 'programs', undefined, [
    ['Internet Explorer', 'ie', open('ie')], ['Winamp', 'winamp', open('winamp')],
    ['Terminal', 'terminal', open('terminal')], ['Minesweeper', 'minesweeper', open('minesweeper')],
    ['ASCII Art Gallery', 'notepad', open('gallery')], ['Outlook Express', 'outlook', open('contact')],
  ]);
  add(menu, 'Documents ▸', 'documents', undefined, [
    ['About Me.doc', 'doc', open('doc:about')], ['Resume.doc', 'doc', open('doc:resume')],
    ['Work History.doc', 'doc', open('doc:work')], ['Education.doc', 'doc', open('doc:school')],
    ['FAIR Data Paper.pdf', 'pdf', paper],
  ]);
  add(menu, 'My Projects', 'folder', open('folder:projects'));
  add(menu, 'Hobbies', 'folder', open('folder:fun'));
  add(menu, 'My Computer', 'computer', open('computer'));
  add(menu, 'Settings ▸', 'settings', undefined, [['Display Properties', 'display', open('display')]]);
  const separator = document.createElement('div');
  separator.className = 'menu-separator';
  separator.setAttribute('role', 'separator');
  menu.append(separator);
  add(menu, 'Shut Down...', 'shutdown', () => actions.shutdown());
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
      if (current === menu) hideSubmenu();
      buttons[next]?.focus();
    } else if (event.key === 'ArrowLeft' && current !== menu) {
      event.preventDefault(); event.stopPropagation();
      const owner = submenuOwner;
      hideSubmenu(); owner?.focus();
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
