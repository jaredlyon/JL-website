import { iconUrl, type WindowManager, type StartMenu } from './types';
import { readDisplay } from './display';

const WALLPAPER_PHOTO = 'https://www.flickr.com/photos/186022573@N06/55030317274/';

export function mountTaskbar(root: HTMLElement, wm: WindowManager, start: StartMenu): void {
  const button = document.createElement('button');
  button.className = 'start-button';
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
  const clock = document.createElement('time');
  clock.className = 'tray-clock';
  const updateClock = () => {
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    clock.title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
  };
  updateClock();
  window.setTimeout(() => { updateClock(); window.setInterval(updateClock, 60_000); }, 60_000 - Date.now() % 60_000);
  // Tray credit for the default wallpaper, shown only while it is the wallpaper.
  const credit = document.createElement('a');
  credit.className = 'tray-credit';
  credit.href = WALLPAPER_PHOTO;
  credit.target = '_blank';
  credit.rel = 'noopener';
  credit.title = "The wallpaper is pixel art of my photo 'golden gate @ baker beach' (Flickr)";
  const creditIcon = document.createElement('img');
  creditIcon.src = iconUrl('image');
  creditIcon.alt = '';
  const creditText = document.createElement('span');
  creditText.textContent = 'Wallpaper is by me!';
  credit.append(creditIcon, creditText);
  if (wm.phone) credit.setAttribute('aria-label', 'Wallpaper is by me! (photo on Flickr)');
  const showCredit = () => { credit.hidden = readDisplay().background !== 'baker'; };
  showCredit();
  window.addEventListener('waffle:display', showCredit);
  const tray = document.createElement('div');
  tray.className = 'tray';
  tray.append(credit, clock);
  root.append(button, tasks, tray);
  if (wm.phone) return;
  const buttons = new Map<string, HTMLButtonElement>();
  const render = () => {
    const windows = wm.list();
    for (const [key, task] of buttons) {
      if (!windows.some(win => win.key === key)) { task.remove(); buttons.delete(key); }
    }
    for (const win of windows) {
      let task = buttons.get(win.key);
      if (!task) {
        task = document.createElement('button');
        task.className = 'task-button';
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
        tasks.append(task);
      }
      (task.children[0] as HTMLImageElement).src = iconUrl(win.icon);
      task.children[1]!.textContent = win.title;
      task.title = win.title;
      task.setAttribute('aria-pressed', String(win.focused && !win.minimized));
    }
  };
  wm.onChange(render);
  render();
}
