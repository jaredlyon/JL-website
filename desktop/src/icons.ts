import { iconUrl, type IconName, type WindowManager, type ShellActions } from './types';
import { messageBox } from './dialog';
import { PROJECT_CLUSTER, PROJECTS } from './projects';

const CELL_W = 80;
const CELL_H = 84;
const PAD = 8;
const PLACES = 'waffle.iconPlaces'; // { [label]: [x, y] } as fractions of the free grid, so positions survive resizes

type Corner = 'tl' | 'tr' | 'bl' | 'br';
/** A corner group slot, or 'at' = an exact grid position (fractional cells allowed). */
export type Home = readonly [Corner, number, number] | readonly ['at', number, number];

/** Grid cells for each icon, nearest-free-cell first; pure so the layout can be tested. */
export function layoutIcons(
  homes: ReadonlyArray<Home>,
  saved: ReadonlyArray<readonly [number, number] | undefined>,
  cols: number,
  rows: number,
): Array<[number, number]> {
  const taken = new Set<string>();
  const cells: Array<[number, number]> = [];
  const free = (col: number, row: number) => col >= 0 && row >= 0 && col < cols && row < rows && !taken.has(`${col},${row}`);
  const order = homes.map((_, i) => i).sort((a, b) => Number(!saved[a]) - Number(!saved[b])); // saved places win ties
  for (const i of order) {
    const [corner, c, r] = homes[i]!;
    const want = saved[i];
    let col = want ? Math.round(want[0] * (cols - 1)) : corner === 'at' ? Math.round(c) : corner.endsWith('r') ? cols - 1 - c : c;
    let row = want ? Math.round(want[1] * (rows - 1)) : corner === 'at' ? Math.round(r) : corner.startsWith('b') ? rows - 1 - r : r;
    col = Math.max(0, Math.min(cols - 1, col));
    row = Math.max(0, Math.min(rows - 1, row));
    let best: [number, number] | null = free(col, row) ? [col, row] : null;
    for (let radius = 1; !best && radius < cols + rows; radius++) {
      let bestDistance = Infinity;
      for (let dc = -radius; dc <= radius; dc++) {
        for (let dr = -radius; dr <= radius; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius || !free(col + dc, row + dr)) continue;
          const distance = dc * dc + dr * dr;
          if (distance < bestDistance) { bestDistance = distance; best = [col + dc, row + dr]; }
        }
      }
    }
    if (!best) best = [col, row]; // more icons than cells: stack rather than vanish
    taken.add(`${best[0]},${best[1]}`);
    cells[i] = best;
  }
  return cells;
}

export function mountDesktopIcons(root: HTMLElement, wm: WindowManager, actions: ShellActions): void {
  // Grouped like a lived-in desktop: resume material top left, work tools top right, fun bottom left.
  type Shortcut = { label: string; icon: IconName; key?: string; url?: string } & ({ home: Home } | { offset: readonly [number, number] });
  const projects: Shortcut[] = PROJECTS.map(project => ({ label: project.label, icon: project.icon, key: `doc:${project.slug}`, offset: project.offset }));
  const shortcuts: Shortcut[] = [
    { label: 'My Computer', icon: 'computer', key: 'computer', home: ['tl', 0, 0] },
    { label: 'About Me.doc', icon: 'doc', key: 'doc:about', home: ['tl', 0, 1] },
    { label: 'Resume.doc', icon: 'doc', key: 'doc:resume', home: ['tl', 1, 1] },
    { label: 'Work History.doc', icon: 'doc', key: 'doc:work', home: ['tl', 0, 2] },
    { label: 'Education.doc', icon: 'doc', key: 'doc:school', home: ['tl', 1, 2] },
    { label: 'FAIR Data Paper.pdf', icon: 'pdf', url: 'https://doi.org/10.3389/fimmu.2024.1439434', home: ['tl', 0, 3] },
    { label: 'My Projects', icon: 'folder', key: 'folder:projects', home: ['tr', 1, 0] },
    ...projects, // after My Projects, so the phone grid lists them there
    { label: 'Skills', icon: 'control-panel', key: 'skills', home: ['tr', 0, 0] },
    { label: 'Terminal', icon: 'terminal', key: 'terminal', home: ['tr', 1, 1] },
    { label: 'Internet Explorer', icon: 'ie', key: 'ie', home: ['tr', 0, 1] },
    { label: 'Contact', icon: 'outlook', key: 'contact', home: ['tr', 0, 2] },
    { label: 'Hobbies', icon: 'folder', key: 'folder:fun', home: ['bl', 0, 1] },
    { label: 'Winamp', icon: 'winamp', key: 'winamp', home: ['bl', 1, 1] },
    { label: 'Minesweeper', icon: 'minesweeper', key: 'minesweeper', home: ['bl', 0, 0] },
    { label: 'ASCII Art Gallery', icon: 'notepad', key: 'gallery', home: ['bl', 1, 0] },
    { label: 'Recycle Bin', icon: 'recycle-full', key: 'recycle', home: ['br', 0, 0] },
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
  const readPlaces = (): Record<string, [number, number]> => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(PLACES) ?? '{}');
      if (!value || typeof value !== 'object') return {};
      const out: Record<string, [number, number]> = {};
      for (const [label, place] of Object.entries(value)) {
        if (Array.isArray(place) && place.length === 2 && place.every(n => typeof n === 'number' && n >= 0 && n <= 1)) out[label] = [place[0], place[1]];
      }
      return out;
    } catch { return {}; }
  };
  let places = readPlaces();
  const grid = () => ({
    cols: Math.max(1, Math.floor((root.clientWidth - 2 * PAD) / CELL_W)),
    rows: Math.max(1, Math.floor((root.clientHeight - 2 * PAD) / CELL_H)),
  });
  // A small fixed nudge per icon so the grid reads as hand-arranged.
  const nudge = (label: string) => {
    let hash = 0;
    for (const char of label) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    return [((hash & 7) - 3.5) * 1.4, (((hash >> 3) & 7) - 3.5) * 1.1] as const;
  };
  const arrange = () => {
    if (wm.phone) return;
    const { cols, rows } = grid();
    const homes = shortcuts.map((s): Home => 'home' in s ? s.home : ['at', PROJECT_CLUSTER[0] * (cols - 1) + s.offset[0], PROJECT_CLUSTER[1] * (rows - 1) + s.offset[1]]);
    const cells = layoutIcons(homes, shortcuts.map(s => places[s.label]), cols, rows);
    const spareX = (root.clientWidth - 2 * PAD - cols * CELL_W) / Math.max(1, cols - 1);
    const spareY = (root.clientHeight - 2 * PAD - rows * CELL_H) / Math.max(1, rows - 1);
    buttons.forEach((button, i) => {
      let [col, row] = cells[i]!;
      const home = homes[i]!;
      // An 'at' icon that got its own cell keeps its exact, off-grid spot (the cluster's half-cell stagger).
      if (home[0] === 'at' && !places[shortcuts[i]!.label] && col === Math.round(home[1]) && row === Math.round(home[2])) [col, row] = [home[1], home[2]];
      const [dx, dy] = nudge(shortcuts[i]!.label);
      button.style.left = `${Math.round(PAD + col * (CELL_W + spareX) + dx)}px`;
      button.style.top = `${Math.round(PAD + row * (CELL_H + spareY) + dy)}px`;
    });
  };
  const savePlace = (index: number, clientX: number, clientY: number) => {
    const { cols, rows } = grid();
    const box = root.getBoundingClientRect();
    const col = Math.max(0, Math.min(cols - 1, Math.floor((clientX - box.left - PAD) / ((box.width - 2 * PAD) / cols))));
    const row = Math.max(0, Math.min(rows - 1, Math.floor((clientY - box.top - PAD) / ((box.height - 2 * PAD) / rows))));
    // The dropped icon claims the cell; whoever sat there moves to the nearest free one.
    const label = shortcuts[index]!.label;
    const others = { ...places };
    delete others[label];
    places = { [label]: [cols > 1 ? col / (cols - 1) : 0, rows > 1 ? row / (rows - 1) : 0], ...others };
    try { localStorage.setItem(PLACES, JSON.stringify(places)); } catch { /* The new place still applies until reload. */ }
    arrange();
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
      let drag: { id: number; x: number; y: number; left: number; top: number; moved: boolean } | null = null;
      let dragged = false;
      button.addEventListener('pointerdown', event => {
        if (wm.phone || event.button !== 0) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: button.offsetLeft, top: button.offsetTop, moved: false };
      });
      button.addEventListener('pointermove', event => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        if (!drag.moved) { drag.moved = true; button.setPointerCapture(event.pointerId); button.classList.add('dragging'); select(index); }
        button.style.left = `${drag.left + dx}px`;
        button.style.top = `${drag.top + dy}px`;
      });
      const end = (event: PointerEvent) => {
        if (!drag || event.pointerId !== drag.id) return;
        const moved = drag.moved;
        drag = null;
        button.classList.remove('dragging');
        if (!moved) return;
        dragged = true; // swallow the click that ends a drag
        if (event.type === 'pointerup') savePlace(index, event.clientX, event.clientY); else arrange();
      };
      button.addEventListener('pointerup', end);
      button.addEventListener('pointercancel', end);
      button.addEventListener('focus', () => select(index));
      button.addEventListener('click', event => {
        if (dragged) { dragged = false; return; }
        select(index);
        if (event instanceof PointerEvent && (event.pointerType === 'touch' || event.pointerType === 'pen')) open(index);
      });
      button.addEventListener('dblclick', () => open(index));
      root.append(button);
      return button;
    });
    select(selected);
    arrange();
  };
  render();
  new ResizeObserver(arrange).observe(root);
  root.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); open(selected); return; }
    let next = selected;
    if (wm.phone) {
      if (event.key === 'ArrowUp') next -= 4;
      else if (event.key === 'ArrowDown') next += 4;
      else if (event.key === 'ArrowLeft') next -= 1;
      else if (event.key === 'ArrowRight') next += 1;
    } else if (event.key.startsWith('Arrow')) {
      // Nearest icon in the pressed direction, favouring ones straight ahead.
      const [ax, ay] = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[event.key] ?? [0, 0];
      const from = buttons[selected]!;
      let best = Infinity;
      buttons.forEach((button, i) => {
        const dx = button.offsetLeft - from.offsetLeft;
        const dy = button.offsetTop - from.offsetTop;
        const ahead = dx * ax + dy * ay;
        if (i === selected || ahead <= 0) return;
        const score = ahead + 2 * Math.abs(dx * ay - dy * ax);
        if (score < best) { best = score; next = i; }
      });
    }
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else if (!event.key.startsWith('Arrow')) return;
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
    add(menu, 'Arrange Icons', () => {
      places = {};
      try { localStorage.removeItem(PLACES); } catch { /* Nothing saved to clear. */ }
      arrange();
    });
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
