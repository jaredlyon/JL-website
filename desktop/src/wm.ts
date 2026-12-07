import { iconUrl, type AppHost, type AppWindowSpec, type Bounds, type Content, type ShellActions, type WindowInfo, type WindowKey, type WindowManager } from './types';

type ManagedWindow = {
  spec: AppWindowSpec;
  frame: HTMLDivElement;
  titleBar: HTMLDivElement;
  title: HTMLDivElement;
  maximize: HTMLButtonElement | null;
  bounds: Bounds;
  maximized: boolean;
  minimized: boolean;
  z: number;
  opener: HTMLElement | null;
};

export function createWindowManager(opts: {
  layer: HTMLElement;
  area: HTMLElement;
  content: Content;
  phone: boolean;
  reducedMotion: boolean;
  resolve: (key: WindowKey) => AppWindowSpec | null;
  actions: ShellActions;
}): WindowManager {
  const windows = new Map<WindowKey, ManagedWindow>();
  const listeners = new Set<() => void>();
  let focused: WindowKey | null = null;
  let z = 0;
  let cascade = 0;
  const emit = () => { for (const listener of listeners) listener(); };
  const areaSize = () => ({ width: opts.area.clientWidth, height: opts.area.clientHeight });
  const firstFocus = (entry: ManagedWindow) => {
    const target = entry.frame.querySelector<HTMLElement>('.app-body :is(button, a[href], input, select, textarea, [tabindex]):not([disabled]):not([tabindex="-1"]):not([hidden])');
    (target ?? entry.frame).focus({ preventScroll: true });
  };
  const paint = (entry: ManagedWindow) => {
    const { width, height } = areaSize();
    const full = opts.phone || entry.maximized;
    entry.frame.classList.toggle('maximized', full);
    Object.assign(entry.frame.style, {
      left: `${full ? 0 : entry.bounds.x}px`, top: `${full ? 0 : entry.bounds.y}px`,
      width: `${full ? width : entry.bounds.width}px`, height: `${full ? height : entry.bounds.height}px`,
    });
    entry.maximize?.setAttribute('aria-label', entry.maximized ? 'Restore' : 'Maximize');
    entry.maximize?.setAttribute('title', entry.maximized ? 'Restore' : 'Maximize');
  };
  const clamp = (entry: ManagedWindow, fullyInside = false) => {
    const area = areaSize();
    const b = entry.bounds;
    b.width = Math.min(b.width, Math.max(0, area.width - 16));
    b.height = Math.min(b.height, Math.max(0, area.height - 16));
    b.x = Math.max(48 - b.width, Math.min(b.x, area.width - (fullyInside ? b.width : 48)));
    b.y = Math.max(0, Math.min(b.y, Math.max(0, area.height - (fullyInside ? b.height : 24))));
    paint(entry);
  };
  const refreshFocus = () => {
    for (const [key, entry] of windows) entry.titleBar.classList.toggle('inactive', key !== focused);
  };
  const nextFocus = () => {
    const next = [...windows.entries()].filter(([, entry]) => !entry.minimized).sort((a, b) => b[1].z - a[1].z)[0];
    focused = next?.[0] ?? null;
    refreshFocus();
    return next?.[1];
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
    open(key, place) {
      if (windows.has(key)) { wm.focus(key); return; }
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
        const back = button('Back', () => wm.close(key));
        back.className = 'back-button';
        back.textContent = 'Back';
        controls.append(back);
      } else {
        maximize = button('Maximize', () => wm.toggleMaximize(key));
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
      const offset = 24 * cascade;
      if (originX + offset + width > area.width || 24 + offset + height > area.height) cascade = 0;
      const entry: ManagedWindow = {
        spec, frame, titleBar, title, maximize,
        bounds: place && !opts.phone ? { ...place } : { x: Math.min(originX + 24 * cascade, Math.max(0, area.width - width - 8)), y: Math.min(24 * (cascade + 1), Math.max(0, area.height - height - 8)), width, height },
        maximized: false, minimized: false, z: 0,
        opener: document.activeElement instanceof HTMLElement ? document.activeElement : null,
      };
      if (!place) cascade += 1;
      const host: AppHost = {
        key, content: opts.content, phone: opts.phone, reducedMotion: opts.reducedMotion,
        open: next => wm.open(next),
        openExternal: url => { window.open(url, '_blank', 'noopener'); },
        close: () => wm.close(key),
        setTitle(text) {
          entry.title.textContent = text;
          entry.frame.setAttribute('aria-label', text);
          if (windows.has(key)) emit();
        },
        egg: id => opts.actions.egg(id),
      };
      body.append(spec.render(host));
      windows.set(key, entry);
      opts.layer.append(frame);
      if (place && !opts.phone) clamp(entry, true); else paint(entry);
      frame.addEventListener('pointerdown', () => {
        if (focused !== key) wm.focus(key);
      });
      if (!opts.phone) {
        titleBar.addEventListener('dblclick', event => {
          if (!(event.target instanceof Element && event.target.closest('button'))) wm.toggleMaximize(key);
        });
        const gesture = (handle: HTMLElement, resize: boolean) => {
          handle.addEventListener('pointerdown', event => {
            if (event.button !== 0 || entry.maximized || (event.target instanceof Element && event.target.closest('button'))) return;
            event.preventDefault();
            wm.focus(key);
            const start = { ...entry.bounds };
            handle.setPointerCapture(event.pointerId);
            const move = (next: PointerEvent) => {
              if (next.pointerId !== event.pointerId) return;
              const dx = next.clientX - event.clientX;
              const dy = next.clientY - event.clientY;
              if (resize) {
                entry.bounds.width = Math.max(240, start.width + dx);
                entry.bounds.height = Math.max(160, start.height + dy);
              } else {
                entry.bounds.x = start.x + dx;
                entry.bounds.y = start.y + dy;
              }
              clamp(entry);
            };
            const end = (next: PointerEvent) => {
              if (next.pointerId !== event.pointerId) return;
              handle.removeEventListener('pointermove', move);
              handle.removeEventListener('pointerup', end);
              handle.removeEventListener('pointercancel', end);
              handle.removeEventListener('lostpointercapture', end);
              if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
            };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', end);
            handle.addEventListener('pointercancel', end);
            handle.addEventListener('lostpointercapture', end);
          });
        };
        gesture(titleBar, false);
        if (spec.resizable) {
          const grip = document.createElement('div');
          grip.className = 'resize-grip';
          grip.setAttribute('aria-hidden', 'true');
          frame.append(grip);
          gesture(grip, true);
        }
      }
      wm.focus(key);
    },
    close(key) {
      const entry = windows.get(key);
      if (!entry) return;
      windows.delete(key);
      entry.frame.remove();
      try { entry.spec.destroy?.(); }
      finally {
        if (focused === key) {
          const next = nextFocus();
          if (next) firstFocus(next);
          else if (entry.opener?.isConnected) entry.opener.focus({ preventScroll: true });
        }
        emit();
      }
    },
    focus(key) {
      const entry = windows.get(key);
      if (!entry) return;
      const restore = entry.minimized || focused !== key;
      entry.minimized = false;
      entry.frame.hidden = false;
      focused = key;
      entry.z = ++z;
      entry.frame.style.zIndex = String(entry.z);
      refreshFocus();
      if (restore || !entry.frame.contains(document.activeElement)) firstFocus(entry);
      emit();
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
      if (!entry || opts.phone) return;
      entry.maximized = !entry.maximized;
      paint(entry);
      wm.focus(key);
    },
    list(): readonly WindowInfo[] {
      return [...windows].map(([key, entry]) => ({ key, title: entry.title.textContent ?? entry.spec.title, icon: entry.spec.icon, minimized: entry.minimized, focused: focused === key }));
    },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !focused) return;
    if (document.querySelector('[aria-modal="true"]')) return;
    if (event.target instanceof Element && event.target.closest('[role="menu"], input:not([readonly]), textarea:not([readonly]), select, [contenteditable="true"]')) return;
    event.preventDefault();
    wm.close(focused);
  });
  const resize = () => { for (const entry of windows.values()) clamp(entry, true); };
  window.addEventListener('resize', resize);
  // The strip can change the work area without resizing the browser.
  new ResizeObserver(resize).observe(opts.area);
  return wm;
}
