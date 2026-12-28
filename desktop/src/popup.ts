export type MenuItem = 'separator' | {
  label: string;
  run?: () => void;
  disabled?: boolean;
  children?: readonly MenuItem[];
  checked?: boolean;
};

export function menuPoint(event: MouseEvent | KeyboardEvent, anchor: HTMLElement): { x: number; y: number } | null {
  if (event.defaultPrevented) return null;
  if (event instanceof KeyboardEvent) {
    if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return null;
    const { left, bottom } = anchor.getBoundingClientRect();
    return { x: left, y: bottom };
  }
  return { x: event.clientX, y: event.clientY };
}

let closeMenu: ((restore?: boolean) => void) | undefined;

export function closeContextMenu(): void { closeMenu?.(false); }

export function openMenu(items: readonly MenuItem[], opts: { x: number; y: number; label: string; returnFocus: HTMLElement | null }): void {
  closeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'context-menu shell-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', opts.label);
  const listeners = new AbortController();
  const close = (restore = true) => {
    listeners.abort();
    menu.remove();
    closeMenu = undefined;
    if (restore && opts.returnFocus?.isConnected) opts.returnFocus.focus({ preventScroll: true });
  };
  closeMenu = close;

  let submenu: { panel: HTMLElement; owner: HTMLButtonElement } | undefined;
  const hideSubmenu = () => {
    if (!submenu) return;
    const { panel, owner } = submenu;
    submenu = undefined;
    owner.setAttribute('aria-expanded', 'false');
    if (panel.contains(document.activeElement)) owner.focus();
    panel.remove();
  };
  const entries = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>(':scope > button:not(:disabled)')];
  const place = (panel: HTMLElement, x: number, y: number) => {
    panel.style.left = `${Math.max(0, Math.min(x, innerWidth - panel.offsetWidth))}px`;
    panel.style.top = `${Math.max(0, Math.min(y, innerHeight - panel.offsetHeight))}px`;
  };
  const add = (panel: HTMLElement, item: MenuItem) => {
    if (item === 'separator') {
      const line = document.createElement('div');
      line.className = 'menu-separator';
      line.setAttribute('role', 'separator');
      panel.append(line);
      return;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.disabled = item.disabled ?? false;
    button.setAttribute('role', item.checked === undefined ? 'menuitem' : 'menuitemcheckbox');
    if (item.checked !== undefined) button.setAttribute('aria-checked', String(item.checked));
    const label = document.createElement('span');
    label.textContent = item.label;
    button.append(label);
    panel.append(button);
    const children = panel === menu ? item.children : undefined;
    if (children) {
      button.setAttribute('aria-haspopup', 'menu');
      button.setAttribute('aria-expanded', 'false');
      const arrow = document.createElement('span');
      arrow.className = 'context-arrow';
      arrow.textContent = '▸';
      arrow.setAttribute('aria-hidden', 'true');
      button.append(arrow);
      const show = (focus: boolean) => {
        if (button.disabled) return;
        if (submenu?.owner !== button) {
          hideSubmenu();
          const child = document.createElement('div');
          child.className = 'context-menu context-submenu shell-menu';
          child.setAttribute('role', 'menu');
          child.setAttribute('aria-label', item.label);
          children.forEach(entry => add(child, entry));
          menu.append(child);
          submenu = { panel: child, owner: button };
          button.setAttribute('aria-expanded', 'true');
          const { left, right, top } = button.getBoundingClientRect();
          place(child, right + child.offsetWidth <= innerWidth ? right - 2 : left - child.offsetWidth + 2, top - 3);
        }
        if (focus && submenu) entries(submenu.panel)[0]?.focus();
      };
      button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') show(false); });
      button.addEventListener('click', () => show(true));
    } else {
      if (panel === menu) button.addEventListener('pointerenter', hideSubmenu);
      button.addEventListener('click', () => { close(); item.run?.(); });
    }
  };
  items.forEach(item => add(menu, item));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }, { capture: true, signal: listeners.signal });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      event.stopPropagation();
      close();
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const current = target.closest<HTMLElement>('[role="menu"]')!;
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (current === menu) hideSubmenu();
      const buttons = entries(current);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (buttons.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    } else if (event.key === 'ArrowRight' && target.hasAttribute('aria-expanded')) {
      event.preventDefault();
      event.stopPropagation();
      target.click();
    } else if (event.key === 'ArrowLeft' && current !== menu) {
      event.preventDefault();
      event.stopPropagation();
      hideSubmenu();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (event.target instanceof Node && !menu.contains(event.target)) close();
  }, { capture: true, signal: listeners.signal });
  window.addEventListener('resize', () => close(), { signal: listeners.signal });
  document.body.append(menu);
  place(menu, opts.x, opts.y + menu.offsetHeight <= innerHeight ? opts.y : opts.y - menu.offsetHeight);
  const first = entries(menu)[0];
  if (first) first.focus();
  else { menu.tabIndex = -1; menu.focus(); }
}
