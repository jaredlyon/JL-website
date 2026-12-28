import { iconUrl, type WindowManager, type StartMenu, type WindowInfo } from './types';
import { mountCalendar } from './calendar';
import { menuPoint, openMenu } from './popup';

const WALLPAPER_CREDITS = {
  baker: ['https://www.flickr.com/photos/186022573@N06/55030317274/', 'golden gate @ baker beach'],
  neowise: ['https://www.flickr.com/photos/186022573@N06/50665012948/', 'neowise'],
} as const;

export function mountTaskbar(root: HTMLElement, wm: WindowManager, start: StartMenu): void {
  const button = document.createElement('button');
  button.className = 'start-button';
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', String(start.isOpen()));
  const logo = document.createElement('img');
  logo.src = iconUrl('waffle');
  logo.alt = '';
  const text = document.createElement('b');
  text.textContent = 'Start';
  button.append(logo, text);
  button.addEventListener('click', () => start.toggle());
  const tasks = document.createElement('div');
  tasks.className = 'task-buttons';
  const clockButton = document.createElement('button');
  clockButton.className = 'tray-clock';
  clockButton.type = 'button';
  const clock = document.createElement('time');
  clockButton.append(clock);
  mountCalendar(clockButton);
  const updateClock = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    clockButton.title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
  };
  updateClock();
  window.setTimeout(() => { updateClock(); window.setInterval(updateClock, 60_000); }, 60_000 - Date.now() % 60_000);
  const credit = document.createElement('a');
  credit.className = 'tray-credit';
  credit.target = '_blank';
  credit.rel = 'noopener';
  const creditIcon = document.createElement('img');
  creditIcon.src = iconUrl('image');
  creditIcon.alt = '';
  const creditText = document.createElement('span');
  creditText.textContent = 'Wallpaper is by me!';
  credit.append(creditIcon, creditText);
  if (wm.phone) credit.setAttribute('aria-label', 'Wallpaper is by me! (photo on Flickr)');
  const showCredit = () => {
    const classes = document.documentElement.classList;
    const photo = classes.contains('bg-neowise') ? WALLPAPER_CREDITS.neowise
      : classes.contains('bg-baker') ? WALLPAPER_CREDITS.baker : null;
    credit.hidden = !photo;
    if (photo) {
      credit.href = photo[0];
      credit.title = `The wallpaper is pixel art of my photo '${photo[1]}' (Flickr)`;
    }
  };
  showCredit();
  window.addEventListener('waffle:display', showCredit);
  const tray = document.createElement('div');
  tray.className = 'tray';
  tray.append(credit, clockButton);
  root.append(button, tasks, tray);
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Taskbar');

  let undoDesktop = false;
  const toggleDesktop = () => {
    const hadVisibleWindows = wm.list().some(win => !win.minimized);
    wm.toggleDesktop();
    undoDesktop = hadVisibleWindows;
  };
  const layer = root.parentElement?.querySelector<HTMLElement>('.window-layer');
  const showWindowMenu = (win: WindowInfo, frame: HTMLElement, point: { x: number; y: number }, returnFocus: HTMLElement | null) => {
    start.close();
    const maximized = frame.classList.contains('maximized');
    const control = frame.querySelector<HTMLButtonElement>(':scope > .title-bar button:is([aria-label="Maximize"], [aria-label="Restore"])');
    const canMaximize = !!control && !control.disabled;
    openMenu([
      { label: 'Restore', disabled: !win.minimized && !(maximized && canMaximize),
        run: () => { if (win.minimized) wm.focus(win.key); else wm.toggleMaximize(win.key); } },
      { label: 'Minimize', disabled: wm.phone || win.minimized, run: () => wm.minimize(win.key) },
      { label: 'Maximize', disabled: !canMaximize || maximized, run: () => wm.toggleMaximize(win.key) },
      'separator',
      { label: 'Close', run: () => wm.close(win.key) },
    ], { ...point, label: win.title, returnFocus });
  };
  const onTitleMenu = (event: MouseEvent | KeyboardEvent) => {
    if (!(event.target instanceof Element)) return;
    const frame = event.target.closest<HTMLElement>('.app-window[data-key]');
    if (!frame) return;
    const bar = event.target.closest<HTMLElement>('.app-window[data-key] > .title-bar')
      ?? (event instanceof KeyboardEvent && event.target === frame ? frame.querySelector<HTMLElement>(':scope > .title-bar') : null);
    if (!bar) return;
    const point = menuPoint(event, bar);
    if (!point) return;
    const win = wm.list().find(item => item.key === frame.dataset.key);
    if (!win) return;
    event.preventDefault();
    const active = document.activeElement;
    showWindowMenu(win, frame, point, active instanceof HTMLElement && active !== document.body ? active : frame);
  };
  layer?.addEventListener('contextmenu', onTitleMenu);
  layer?.addEventListener('keydown', onTitleMenu);

  const onTaskMenu = (event: MouseEvent | KeyboardEvent) => {
    if (!(event.target instanceof Element)) return;
    const task = event.target.closest<HTMLButtonElement>('.task-button');
    if (task) {
      const point = menuPoint(event, task);
      if (!point) return;
      const win = wm.list().find(item => item.key === task.dataset.key);
      if (!win) return;
      const frame = layer?.querySelector<HTMLElement>(`.app-window[data-key="${CSS.escape(win.key)}"]`);
      if (!frame) return;
      event.preventDefault();
      showWindowMenu(win, frame, point, task);
    } else if (event.target === root || event.target === tasks) {
      const point = menuPoint(event, root);
      if (!point) return;
      event.preventDefault();
      start.close();
      const windows = wm.list();
      const canArrange = !wm.phone && windows.some(win => !win.minimized);
      openMenu([
        { label: 'Cascade Windows', disabled: !canArrange, run: () => wm.cascade() },
        { label: 'Tile Windows Horizontally', disabled: !canArrange, run: () => wm.tile('horizontal') },
        { label: 'Tile Windows Vertically', disabled: !canArrange, run: () => wm.tile('vertical') },
        'separator',
        { label: undoDesktop ? 'Undo Minimize All' : 'Minimize All Windows', disabled: !canArrange && !undoDesktop, run: toggleDesktop },
        'separator',
        { label: 'Properties', run: () => wm.open('display') },
      ], { ...point, label: 'Taskbar', returnFocus: root });
    }
  };
  root.addEventListener('contextmenu', onTaskMenu);
  root.addEventListener('keydown', onTaskMenu);
  if (wm.phone) return;

  const desktop = document.createElement('button');
  desktop.className = 'show-desktop';
  desktop.type = 'button';
  desktop.setAttribute('aria-label', 'Show Desktop');
  desktop.title = 'Show Desktop';
  const desktopIcon = document.createElement('img');
  desktopIcon.src = iconUrl('display');
  desktopIcon.alt = '';
  desktop.append(desktopIcon);
  desktop.addEventListener('click', toggleDesktop);
  button.after(desktop);

  const overflow = document.createElement('button');
  overflow.className = 'task-overflow';
  overflow.type = 'button';
  overflow.textContent = '»';
  overflow.title = 'More windows';
  overflow.setAttribute('aria-label', 'More windows');
  overflow.setAttribute('aria-haspopup', 'menu');
  overflow.hidden = true;
  tasks.append(overflow);
  const buttons = new Map<string, HTMLButtonElement>();
  overflow.addEventListener('click', () => {
    const { left, top } = overflow.getBoundingClientRect();
    openMenu(wm.list().filter(win => buttons.get(win.key)?.hidden).map(win => ({
      label: win.title, checked: win.focused, run: () => wm.focus(win.key),
    })), { x: left, y: top, label: 'More windows', returnFocus: overflow });
  });

  const styles = getComputedStyle(tasks);
  const minWidth = Number.parseFloat(styles.getPropertyValue('--task-min'));
  const gap = Number.parseFloat(styles.columnGap);
  const overflowWidth = Number.parseFloat(styles.getPropertyValue('--task-more'));
  const render = () => {
    const windows = wm.list();
    const previous = document.activeElement;
    const taskHadFocus = previous instanceof HTMLButtonElement && tasks.contains(previous);
    if (windows.length === 0 || windows.some(win => !win.minimized)) undoDesktop = false;
    for (const [key, task] of buttons) {
      if (!windows.some(win => win.key === key)) { task.remove(); buttons.delete(key); }
    }

    const width = tasks.clientWidth;
    const enoughRoom = windows.length * (minWidth + gap) <= width + gap;
    const limit = enoughRoom ? windows.length : Math.max(1, Math.floor((width - overflowWidth) / (minWidth + gap)));
    const focused = windows.findIndex(win => win.focused);
    const first = focused >= limit ? limit - 1 : limit;
    overflow.hidden = enoughRoom;
    for (const [index, win] of windows.entries()) {
      let task = buttons.get(win.key);
      if (!task) {
        task = document.createElement('button');
        task.type = 'button';
        task.className = 'task-button';
        task.dataset.key = win.key;
        const icon = document.createElement('img');
        icon.alt = '';
        const label = document.createElement('span');
        task.append(icon, label);
        task.addEventListener('click', () => {
          const current = wm.list().find(item => item.key === win.key);
          if (current?.focused && !current.minimized) wm.minimize(win.key);
          else wm.focus(win.key);
        });
        buttons.set(win.key, task);
        tasks.insertBefore(task, overflow);
      }
      const url = iconUrl(win.icon);
      if (task.firstElementChild?.getAttribute('src') !== url) task.firstElementChild?.setAttribute('src', url);
      if (task.title !== win.title) { task.children[1]!.textContent = win.title; task.title = win.title; }
      task.setAttribute('aria-pressed', String(win.focused && !win.minimized));
      task.hidden = index >= first && index !== focused;
    }
    if (taskHadFocus && (!previous.isConnected || previous.hidden)) {
      const fallback = enoughRoom ? buttons.get(windows[focused]?.key ?? windows.at(-1)?.key ?? '') : overflow;
      (fallback ?? desktop).focus();
    }
  };
  wm.onChange(render);
  new ResizeObserver(render).observe(tasks);
  render();
}
