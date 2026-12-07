import { iconUrl, type IconName, type WindowManager, type ShellActions } from './types';
import { messageBox } from './dialog';

export function mountDesktopIcons(root: HTMLElement, wm: WindowManager, actions: ShellActions): void {
  const shortcuts: Array<{ label: string; icon: IconName; key?: string; url?: string }> = [
    { label: 'About Me.doc', icon: 'doc', key: 'doc:about' },
    { label: 'My Computer', icon: 'computer', key: 'computer' },
    { label: 'Resume.doc', icon: 'doc', key: 'doc:resume' },
    { label: 'Work History.doc', icon: 'doc', key: 'doc:work' },
    { label: 'My Projects', icon: 'folder', key: 'folder:projects' },
    { label: 'Skills', icon: 'control-panel', key: 'skills' },
    { label: 'Education.doc', icon: 'doc', key: 'doc:school' },
    { label: 'FAIR Data Paper.pdf', icon: 'pdf', url: 'https://doi.org/10.3389/fimmu.2024.1439434' },
    { label: 'Hobbies', icon: 'folder', key: 'folder:fun' },
    { label: 'Winamp', icon: 'winamp', key: 'winamp' },
    { label: 'Contact', icon: 'outlook', key: 'contact' },
    { label: 'Internet Explorer', icon: 'ie', key: 'ie' },
    { label: 'Terminal', icon: 'terminal', key: 'terminal' },
    { label: 'Minesweeper', icon: 'minesweeper', key: 'minesweeper' },
    { label: 'ASCII Art Gallery', icon: 'notepad', key: 'gallery' },
    { label: 'Recycle Bin', icon: 'recycle-full', key: 'recycle' },
  ];
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Desktop');
  let selected = 0;
  let buttons: HTMLButtonElement[] = [];
  const select = (index: number, focus = false) => {
    selected = index;
    buttons.forEach((button, i) => {
      button.tabIndex = i === index ? 0 : -1;
      button.classList.toggle('selected', i === index);
    });
    if (focus) buttons[index]?.focus();
  };
  const open = (index: number) => {
    const shortcut = shortcuts[index]!;
    if (shortcut.key) wm.open(shortcut.key);
    else if (shortcut.url) actions.openExternal(shortcut.url);
  };
  const render = () => {
    root.replaceChildren();
    buttons = shortcuts.map((shortcut, index) => {
      const button = document.createElement('button');
      button.className = 'desktop-icon';
      button.type = 'button';
      const icon = document.createElement('img');
      icon.src = iconUrl(shortcut.icon);
      icon.alt = '';
      icon.draggable = false;
      const label = document.createElement('span');
      label.textContent = shortcut.label;
      button.append(icon, label);
      button.addEventListener('focus', () => select(index));
      button.addEventListener('click', event => {
        select(index);
        if (event instanceof PointerEvent && (event.pointerType === 'touch' || event.pointerType === 'pen')) open(index);
      });
      button.addEventListener('dblclick', () => open(index));
      root.append(button);
      return button;
    });
    select(selected);
  };
  render();
  root.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); open(selected); return; }
    let next = selected;
    const rows = Math.max(1, Math.floor(root.clientHeight / 75));
    if (event.key === 'ArrowUp') next -= wm.phone ? 4 : 1;
    else if (event.key === 'ArrowDown') next += wm.phone ? 4 : 1;
    else if (event.key === 'ArrowLeft') next -= wm.phone ? 1 : rows;
    else if (event.key === 'ArrowRight') next += wm.phone ? 1 : rows;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else return;
    event.preventDefault();
    select(Math.max(0, Math.min(buttons.length - 1, next)), true);
  });
  if (wm.phone) return;
  const area = root.closest('.desktop-area') ?? root;
  let popup: HTMLElement | null = null;
  let restoreFocus: Element | null = null;
  const close = () => {
    popup?.remove(); popup = null;
    if (restoreFocus instanceof HTMLElement && restoreFocus.isConnected) restoreFocus.focus();
    restoreFocus = null;
  };
  document.addEventListener('pointerdown', event => {
    if (popup && event.target instanceof Node && !popup.contains(event.target)) close();
  });
  area.addEventListener('contextmenu', event => {
    if (!(event instanceof MouseEvent) || !(event.target instanceof Element) || event.target.closest('.desktop-icon, .app-window')) return;
    event.preventDefault();
    close();
    actions.egg('context-menu');
    restoreFocus = document.activeElement;
    popup = document.createElement('div');
    popup.className = 'context-menu shell-menu';
    popup.setAttribute('role', 'menu');
    popup.setAttribute('aria-label', 'Desktop');
    const menu = popup;
    const add = (container: HTMLElement, text: string, run: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.tabIndex = -1;
      button.textContent = text;
      button.addEventListener('click', () => { close(); run(); });
      container.append(button);
      return button;
    };
    add(menu, 'Arrange Icons', () => { void messageBox({ title: 'Arrange Icons', text: 'Already arranged. This is the one grid I intend to leave alone.' }); });
    add(menu, 'Refresh', render);
    const separator = () => { const line = document.createElement('div'); line.className = 'menu-separator'; line.setAttribute('role', 'separator'); menu.append(line); };
    separator();
    const row = document.createElement('div');
    row.className = 'menu-row';
    const newButton = document.createElement('button');
    newButton.type = 'button';
    newButton.textContent = 'New ▸';
    newButton.tabIndex = -1;
    newButton.setAttribute('role', 'menuitem');
    newButton.setAttribute('aria-haspopup', 'menu');
    newButton.setAttribute('aria-expanded', 'false');
    const submenu = document.createElement('div');
    submenu.className = 'start-submenu shell-menu';
    submenu.setAttribute('role', 'menu');
    submenu.setAttribute('aria-label', 'New');
    submenu.hidden = true;
    const folder = add(submenu, 'Folder', () => { void messageBox({ title: 'New Folder', text: 'A new folder would imply a filing system. Let’s not make promises.' }); });
    row.append(newButton, submenu); menu.append(row);
    const openSubmenu = () => {
      submenu.hidden = false;
      newButton.setAttribute('aria-expanded', 'true');
      submenu.classList.remove('open-left');
      if (submenu.getBoundingClientRect().right > innerWidth) submenu.classList.add('open-left');
    };
    row.addEventListener('pointerenter', openSubmenu);
    row.addEventListener('pointerleave', () => { if (!row.contains(document.activeElement)) { submenu.hidden = true; newButton.setAttribute('aria-expanded', 'false'); } });
    newButton.addEventListener('click', () => { openSubmenu(); folder.focus(); });
    separator();
    add(menu, 'Properties', () => wm.open('display'));
    menu.addEventListener('keydown', key => {
      const target = key.target;
      if (!(target instanceof HTMLButtonElement)) return;
      const current = target.closest<HTMLElement>('[role="menu"]')!;
      const entries = [...current.querySelectorAll<HTMLButtonElement>(':scope > button, :scope > .menu-row > button')];
      const index = entries.indexOf(target);
      if (key.key === 'Escape' || key.key === 'Tab') { key.preventDefault(); key.stopPropagation(); close(); }
      else if (key.key === 'ArrowDown' || key.key === 'ArrowUp' || key.key === 'Home' || key.key === 'End') {
        key.preventDefault();
        const next = key.key === 'Home' ? 0 : key.key === 'End' ? entries.length - 1 : (index + (key.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length;
        entries[next]?.focus();
      } else if (key.key === 'ArrowRight' && target === newButton) { key.preventDefault(); openSubmenu(); folder.focus(); }
      else if (key.key === 'ArrowLeft' && current === submenu) { key.preventDefault(); submenu.hidden = true; newButton.setAttribute('aria-expanded', 'false'); newButton.focus(); }
    });
    document.body.append(menu);
    menu.style.left = `${Math.max(0, Math.min(event.clientX, innerWidth - menu.offsetWidth))}px`;
    menu.style.top = `${Math.max(0, Math.min(event.clientY, innerHeight - menu.offsetHeight))}px`;
    menu.querySelector<HTMLButtonElement>('button')?.focus();
  });
}
