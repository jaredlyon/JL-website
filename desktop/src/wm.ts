import { iconUrl, type AppHost, type AppWindowSpec, type Bounds, type Content, type ShellActions, type WindowInfo, type WindowKey, type WindowManager } from './types';

const resizeEdges = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
type ResizeEdge = typeof resizeEdges[number];

type ManagedWindow = {
  spec: AppWindowSpec;
  route: string;
  frame: HTMLDivElement;
  titleBar: HTMLDivElement;
  title: HTMLDivElement;
  maximize: HTMLButtonElement | null;
  bounds: Bounds;
  maximized: boolean;
  minimized: boolean;
  z: number;
  opener: HTMLElement | null;
  cancelGesture?: (area?: Pick<Bounds, 'width' | 'height'>) => boolean;
};

export function tileBounds(count: number, width: number, height: number, direction: Parameters<WindowManager['tile']>[0]): Bounds[] {
  if (!count) return [];
  const vertical = direction === 'vertical';
  const length = vertical ? width : height;
  const crossLength = vertical ? height : width;
  const perGroup = Math.min(count, Math.max(1, Math.floor(length / (vertical ? 240 : 140))));
  const groups = Math.ceil(count / perGroup);
  const minimum = Math.min(crossLength, vertical ? 140 : 240);
  const overlap = groups * minimum > crossLength;
  return Array.from({ length: count }, (_, i) => {
    const group = Math.floor(i / perGroup);
    const slot = i % perGroup;
    const slots = Math.min(perGroup, count - group * perGroup);
    const start = Math.round(slot * length / slots);
    const size = Math.round((slot + 1) * length / slots) - start;
    const crossStart = overlap
      ? Math.round(group * (crossLength - minimum) / (groups - 1))
      : Math.round(group * crossLength / groups);
    const crossSize = overlap ? minimum : Math.round((group + 1) * crossLength / groups) - crossStart;
    return vertical ? { x: start, y: crossStart, width: size, height: crossSize }
      : { x: crossStart, y: start, width: crossSize, height: size };
  });
}

export function createWindowManager(opts: {
  layer: HTMLElement;
  area: HTMLElement;
  content: Content;
  phone: boolean;
  reducedMotion: boolean;
  resolve: (key: WindowKey) => AppWindowSpec | null;
  actions: ShellActions;
  phoneBack?: (key: WindowKey) => void;
}): WindowManager {
  const windows = new Map<WindowKey, ManagedWindow>();
  const listeners = new Set<() => void>();
  const icons = opts.phone ? opts.area.querySelector<HTMLElement>('.icon-layer') : null;
  let focused: WindowKey | null = null;
  const desktopHidden: WindowKey[] = [];
  let z = 0;
  let openOffset = 0;
  const emit = () => { for (const listener of listeners) listener(); };
  const areaSize = () => ({ width: opts.area.clientWidth, height: opts.area.clientHeight });
  const firstFocus = (entry: ManagedWindow) => {
    const target = entry.frame.querySelector<HTMLElement>('.app-body :is(button, a[href], input, select, textarea, [tabindex]):not([disabled]):not([tabindex="-1"]):not([hidden])');
    target?.focus({ preventScroll: true });
    if (!entry.frame.contains(document.activeElement)) entry.frame.focus({ preventScroll: true });
  };
  const paint = (entry: ManagedWindow) => {
    const { width, height } = areaSize();
    const full = opts.phone || entry.maximized;
    entry.frame.classList.toggle('maximized', full);
    entry.titleBar.style.setProperty('--title-left-clip', `${full ? 0 : Math.max(0, -entry.bounds.x)}px`);
    Object.assign(entry.frame.style, {
      left: `${full ? 0 : entry.bounds.x}px`, top: `${full ? 0 : entry.bounds.y}px`,
      width: `${full ? width : entry.bounds.width}px`, height: `${full ? height : entry.bounds.height}px`,
    });
    entry.maximize?.setAttribute('aria-label', entry.maximized ? 'Restore' : 'Maximize');
    entry.maximize?.setAttribute('title', entry.maximized ? 'Restore' : 'Maximize');
  };
  const clamp = (entry: ManagedWindow, fullyInside = false) => {
    if (entry.maximized) { paint(entry); return; }
    const area = areaSize();
    const b = entry.bounds;
    if (b.width > area.width) b.width = Math.max(0, area.width - 16);
    if (b.height > area.height) b.height = Math.max(0, area.height - 16);
    b.x = Math.max(Math.min(120, b.width) - b.width, Math.min(b.x, area.width - (fullyInside ? b.width : 48)));
    b.y = Math.max(0, Math.min(b.y, Math.max(0, area.height - (fullyInside ? b.height : 24))));
    paint(entry);
  };
  const refreshFocus = () => {
    if (icons) icons.inert = focused !== null;
    for (const [key, entry] of windows) {
      entry.titleBar.classList.toggle('inactive', key !== focused);
      if (opts.phone) entry.frame.inert = key !== focused;
    }
  };
  const nextFocus = (preferred?: HTMLElement | null) => {
    let next: ManagedWindow | undefined;
    focused = null;
    for (const [key, entry] of windows) {
      if (entry.minimized) continue;
      if (preferred && entry.frame.contains(preferred)) {
        focused = key;
        next = entry;
        entry.z = ++z;
        entry.frame.style.zIndex = String(entry.z);
        break;
      }
      if (!next || entry.z > next.z) { focused = key; next = entry; }
    }
    refreshFocus();
    return next;
  };
  const activate = (key: WindowKey, entry: ManagedWindow, moveFocus: boolean) => {
    desktopHidden.length = 0;
    if (entry.minimized || focused !== key) {
      entry.minimized = false;
      entry.frame.hidden = false;
      focused = key;
      entry.z = ++z;
      entry.frame.style.zIndex = String(entry.z);
      refreshFocus();
      if (moveFocus) firstFocus(entry);
      emit();
    } else if (moveFocus && !entry.frame.contains(document.activeElement)) {
      firstFocus(entry);
    }
  };
  const button = (label: string, action: () => void) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.setAttribute('aria-label', label);
    element.title = label;
    element.addEventListener('click', action);
    return element;
  };

  const wm: WindowManager = {
    phone: opts.phone,
    open(request, place) {
      desktopHidden.length = 0;
      const separator = request.indexOf('#');
      const key = separator === -1 ? request : request.slice(0, separator);
      const arg = separator === -1 ? undefined : request.slice(separator + 1);
      const existing = windows.get(key);
      if (existing) {
        activate(key, existing, true);
        if (arg !== undefined) existing.spec.show?.(arg);
        return;
      }
      const spec = opts.resolve(key);
      if (!spec) return;
      const frame = document.createElement('div');
      frame.className = 'window app-window';
      frame.dataset.key = key;
      frame.tabIndex = -1;
      frame.setAttribute('role', 'region');
      frame.setAttribute('aria-label', spec.title);
      const titleBar = document.createElement('div');
      titleBar.className = 'title-bar';
      const icon = document.createElement('img');
      icon.className = 'title-icon';
      icon.src = iconUrl(spec.icon);
      icon.alt = '';
      const title = document.createElement('div');
      title.className = 'title-bar-text';
      title.textContent = spec.title;
      const controls = document.createElement('div');
      controls.className = 'title-bar-controls';
      let maximize: HTMLButtonElement | null = null;
      if (opts.phone) {
        const back = button('Back', () => (opts.phoneBack ?? wm.close)(key));
        back.className = 'back-button';
        back.textContent = 'Back';
        controls.append(back);
      } else {
        maximize = button('Maximize', () => wm.toggleMaximize(key));
        maximize.disabled = !spec.resizable;
        controls.append(button('Minimize', () => wm.minimize(key)), maximize, button('Close', () => wm.close(key)));
      }
      titleBar.append(icon, title, controls);
      const body = document.createElement('div');
      body.className = 'window-body app-body';
      frame.append(titleBar, body);
      const area = areaSize();
      let bodyWidth = spec.width;
      let bodyHeight = spec.height;
      if (spec.fill && !opts.phone) {
        if (spec.fill.height) bodyHeight = Math.max(bodyHeight, spec.fill.height * area.height - 32);
        if (spec.fill.aspect) bodyWidth = Math.max(bodyWidth, bodyHeight * spec.fill.aspect);
        else if (spec.fill.width) bodyWidth = Math.max(bodyWidth, spec.fill.width * area.width - 8);
      }
      const width = Math.round(Math.min(bodyWidth + 8, Math.max(0, area.width - 16)));
      const height = Math.round(Math.min(bodyHeight + 32, Math.max(0, area.height - 16)));
      let originX = 24;
      if (!opts.phone) {
        // Cascade beside the icon groups on the left half of the desktop.
        const left = opts.area.getBoundingClientRect().left;
        let right = 0;
        for (const icon of opts.area.querySelectorAll<HTMLElement>('.icon-layer .desktop-icon')) {
          const box = icon.getBoundingClientRect();
          if (box.left - left < area.width / 2) right = Math.max(right, box.right - left);
        }
        if (right && right + 16 + width <= area.width) originX = right + 16;
      }
      const offset = 24 * openOffset;
      if (originX + offset + width > area.width || 24 + offset + height > area.height) openOffset = 0;
      const opener = document.activeElement;
      const entry: ManagedWindow = {
        spec, route: spec.route, frame, titleBar, title, maximize,
        bounds: place && !opts.phone ? { ...place } : { x: Math.min(originX + 24 * openOffset, Math.max(0, area.width - width - 8)), y: Math.min(24 * (openOffset + 1), Math.max(0, area.height - height - 8)), width, height },
        maximized: false, minimized: false, z: 0,
        opener: opener instanceof HTMLElement && opener !== document.body ? opener : null,
      };
      if (!place) openOffset += 1;
      const host: AppHost = {
        key, content: opts.content, phone: opts.phone, reducedMotion: opts.reducedMotion,
        open: next => wm.open(next),
        openExternal: url => { window.open(url, '_blank', 'noopener'); },
        close: () => wm.close(key),
        setTitle(text) {
          entry.title.textContent = text;
          entry.frame.setAttribute('aria-label', text);
          if (windows.get(key) === entry) emit();
        },
        setRoute(route) {
          if (entry.route === route) return;
          entry.route = route;
          if (windows.get(key) === entry) emit();
        },
        resize(width, height) {
          if (opts.phone) return;
          entry.bounds.width = width + 8;
          entry.bounds.height = height + 32;
          clamp(entry, true);
        },
        egg: id => opts.actions.egg(id),
      };
      body.append(spec.render(host));
      windows.set(key, entry);
      opts.layer.append(frame);
      if (place && !opts.phone) clamp(entry, true); else paint(entry);
      frame.addEventListener('pointerdown', () => {
        if (focused !== key) activate(key, entry, true);
      });
      frame.addEventListener('focusin', () => {
        if (focused !== key) activate(key, entry, false);
      });
      if (!opts.phone) {
        titleBar.addEventListener('dblclick', event => {
          if (!(event.target instanceof Element && event.target.closest('button'))) wm.toggleMaximize(key);
        });
        const gesture = (handle: HTMLElement, edge?: ResizeEdge) => {
          handle.addEventListener('pointerdown', event => {
            if (event.button !== 0 || entry.maximized || entry.cancelGesture || (event.target instanceof Element && event.target.closest('button'))) return;
            event.preventDefault();
            wm.focus(key);
            const start = { ...entry.bounds };
            const startArea = areaSize();
            handle.setPointerCapture(event.pointerId);
            const move = (next: PointerEvent) => {
              if (next.pointerId !== event.pointerId) return;
              const area = areaSize();
              if (cancel(area)) return;
              const dx = next.clientX - event.clientX;
              const dy = next.clientY - event.clientY;
              if (!edge) {
                entry.bounds.x = start.x + dx;
                entry.bounds.y = start.y + dy;
                clamp(entry);
                return;
              }
              const west = edge.includes('w'), north = edge.includes('n');
              if (west || edge.includes('e')) {
                const min = Math.min(240, area.width);
                const room = west ? start.x + start.width : area.width - start.x;
                entry.bounds.width = Math.min(Math.max(min, room, start.width), Math.max(min, start.width + (west ? -dx : dx)));
                if (west) entry.bounds.x = start.x + start.width - entry.bounds.width;
              }
              if (north || edge.includes('s')) {
                const min = Math.min(140, area.height);
                const room = north ? start.y + start.height : area.height - start.y;
                entry.bounds.height = Math.min(Math.max(min, room, start.height), Math.max(min, start.height + (north ? -dy : dy)));
                if (north) entry.bounds.y = start.y + start.height - entry.bounds.height;
              }
              paint(entry);
            };
            const cancel = (area?: typeof startArea) => {
              if (area && area.width === startArea.width && area.height === startArea.height) return false;
              entry.cancelGesture = undefined;
              handle.removeEventListener('pointermove', move);
              handle.removeEventListener('pointerup', end);
              handle.removeEventListener('pointercancel', end);
              handle.removeEventListener('lostpointercapture', end);
              if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
              return true;
            };
            const end = (next: PointerEvent) => { if (next.pointerId === event.pointerId) cancel(); };
            entry.cancelGesture = cancel;
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', end);
            handle.addEventListener('pointercancel', end);
            handle.addEventListener('lostpointercapture', end);
          });
        };
        gesture(titleBar);
        if (spec.resizable) {
          for (const edge of resizeEdges) {
            const handle = document.createElement('div');
            handle.className = `resize-handle resize-${edge}`;
            if (edge === 'se') handle.classList.add('resize-grip');
            handle.setAttribute('aria-hidden', 'true');
            frame.append(handle);
            gesture(handle, edge);
          }
        }
      }
      activate(key, entry, true);
      if (arg !== undefined) spec.show?.(arg);
    },
    close(key) {
      const entry = windows.get(key);
      if (!entry) return;
      windows.delete(key);
      const hidden = desktopHidden.indexOf(key);
      if (hidden !== -1) desktopHidden.splice(hidden, 1);
      entry.cancelGesture?.();
      entry.frame.remove();
      try { entry.spec.destroy?.(); }
      finally {
        if (focused === key) {
          const opener = entry.opener?.isConnected ? entry.opener : null;
          const next = nextFocus(opts.phone ? opener : null);
          let restored = false;
          if (opener && (opts.phone || !next || next.frame.contains(opener)) && opener.getClientRects().length) {
            opener.focus({ preventScroll: true });
            restored = document.activeElement === opener;
          }
          if (!restored) {
            if (next) firstFocus(next);
            else opts.area.focus({ preventScroll: true });
          }
        }
        emit();
      }
    },
    focus(key) {
      const entry = windows.get(key);
      if (entry) activate(key, entry, true);
    },
    minimize(key) {
      const entry = windows.get(key);
      if (!entry || opts.phone) return;
      entry.minimized = true;
      entry.frame.hidden = true;
      if (focused === key) {
        const next = nextFocus();
        if (next) firstFocus(next);
        else opts.area.focus({ preventScroll: true });
      }
      emit();
    },
    toggleMaximize(key) {
      const entry = windows.get(key);
      if (!entry?.spec.resizable || opts.phone) return;
      entry.maximized = !entry.maximized;
      if (entry.maximized) paint(entry); else clamp(entry, true);
      if (focused === key) emit();
      wm.focus(key);
    },
    toggleDesktop() {
      if (opts.phone) return;
      if ([...windows.values()].every(entry => entry.minimized)) {
        // Nothing left to hide: bring back what the button hid or, if that is forgotten, every window.
        for (const key of desktopHidden.length ? desktopHidden : windows.keys()) {
          const entry = windows.get(key)!;
          entry.frame.hidden = entry.minimized = false;
        }
        desktopHidden.length = 0;
        const next = nextFocus();
        if (next) firstFocus(next);
        emit();
        return;
      }
      for (const [key, entry] of windows) {
        if (entry.minimized) continue;
        desktopHidden.push(key);
        entry.frame.hidden = entry.minimized = true;
      }
      nextFocus();
      opts.area.focus({ preventScroll: true });
      emit();
    },
    cascade() {
      if (opts.phone) return;
      const visible = [...windows.values()].filter(entry => !entry.minimized).sort((a, b) => a.z - b.z);
      const { width, height } = areaSize();
      visible.forEach((entry, i) => {
        const offset = Math.min(24 * i, Math.max(0, width - 240), Math.max(0, height - 140));
        entry.bounds = { x: offset, y: offset, width: Math.min(entry.bounds.width, width - offset), height: Math.min(entry.bounds.height, height - offset) };
        entry.maximized = false;
        paint(entry);
      });
      if (visible.length) emit();
    },
    tile(direction) {
      if (opts.phone) return;
      const visible = [...windows.values()].filter(entry => !entry.minimized);
      const { width, height } = areaSize();
      const bounds = tileBounds(visible.length, width, height, direction);
      visible.forEach((entry, i) => {
        entry.bounds = bounds[i]!;
        entry.maximized = false;
        paint(entry);
      });
      if (visible.length) emit();
    },
    list(): readonly WindowInfo[] {
      return [...windows].map(([key, entry]) => ({ key, route: entry.route, title: entry.title.textContent ?? entry.spec.title, icon: entry.spec.icon, minimized: entry.minimized, focused: focused === key }));
    },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !focused) return;
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const details = target.closest<HTMLDetailsElement>('.media-menu details[open]');
    if (details) {
      event.preventDefault();
      details.open = false;
      details.querySelector<HTMLElement>('summary')?.focus();
      return;
    }
    if (target.closest('.train-strip, [role="menu"], input:not([readonly]), textarea:not([readonly]), select, [contenteditable="true"]')) return;
    if (target !== document.body && target !== opts.area && !windows.get(focused)?.frame.contains(target)) return;
    event.preventDefault();
    wm.close(focused);
  });
  const resize = () => {
    const area = areaSize();
    for (const entry of windows.values()) {
      entry.cancelGesture?.(area);
      clamp(entry, true);
    }
  };
  window.addEventListener('resize', resize);
  // The strip can change the work area without resizing the browser.
  new ResizeObserver(resize).observe(opts.area);
  return wm;
}
