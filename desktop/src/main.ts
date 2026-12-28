import './styles/base.css';
import './wm.css';
import './shell.css';
import { readContent } from './content';
import { applyDisplay, readDisplay } from './display';
import { eggs } from './eggs';
import { runBoot } from './boot';
import { showBsod, showShutdown } from './shutdown';
import { watchKonami } from './konami';
import { startScreensaverWatch } from './screensaver';
import { mountDesktopIcons } from './icons';
import { createStartMenu } from './startmenu';
import { mountTaskbar } from './taskbar';
import { createWindowManager } from './wm';
import { attachRouter, keyForPath } from './router';
import { resolveApp } from './apps';
import { mountStripWindow } from './strip-window';
import { messageBox } from './dialog';
import { closeContextMenu } from './popup';
import type { ShellActions, WindowKey, WindowManager } from './types';

/** Scale both 480x324 wallpapers by whole device pixels per art pixel. */
function fitWallpaper(area: HTMLElement): void {
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.ceil(Math.max((area.clientWidth * dpr) / 480, (area.clientHeight * dpr) / 324)));
    const art = k / dpr; // css px per art pixel
    area.style.setProperty('--wallpaper-size', `${480 * art}px ${324 * art}px`);
    // 62% down, then 8 art pixels higher to show more beach; never far enough to uncover the bottom edge.
    const spare = 324 * art - area.clientHeight;
    area.style.setProperty('--wallpaper-y', `${-Math.round(Math.min(spare, spare * 0.62 + 8 * art))}px`);
  };
  fit();
  new ResizeObserver(fit).observe(area);
  window.addEventListener('resize', fit); // zoom changes devicePixelRatio without resizing the area
}

/** The homepage opens with the art gallery front and centre, About Me and Resume either side, in Jared's own arrangement. */
function openLanding(wm: WindowManager, area: HTMLElement): void {
  if (wm.phone) { wm.open('doc:resume'); return; }
  const { width: w, height: h } = area.getBoundingClientRect();
  if (w < 960) { wm.open('doc:resume'); return; } // too narrow for three columns: lead with the resume
  // Fractions of the desktop area, measured from the layout Jared arranged by hand (2026-12-26).
  const place = (x: number, y: number, width: number, height: number) =>
    ({ x: Math.round(x * w), y: Math.round(y * h), width: Math.round(width * w), height: Math.round(height * h) });
  wm.open('doc:about', place(0.009, 0.019, 0.256, 0.646));
  wm.open('doc:resume', place(0.731, 0.084, 0.268, 0.888));
  wm.open('gallery', place(0.273, 0.007, 0.455, 0.982));
}

async function main(): Promise<void> {
  const html = document.documentElement;
  const phoneLayout = matchMedia('(max-width: 719px), (max-height: 499px) and (pointer: coarse)');
  const phone = phoneLayout.matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  html.classList.toggle('phone', phone);
  applyDisplay(readDisplay());
  const source = document.getElementById('content');
  if (!source) throw new Error('Waffle 98 is missing #content');
  const content = readContent(source);
  const path = location.pathname;
  const landingKey = keyForPath(path, content);
  const waffle = document.createElement('main');
  waffle.id = 'waffle';
  waffle.className = 'waffle';
  waffle.setAttribute('aria-label', 'Waffle 98 desktop');
  const strip = document.createElement('section');
  strip.className = 'train-strip'; // not "ad-…": ad blockers' cosmetic filters hid the old .ad-strip
  strip.setAttribute('aria-label', 'Agent Transit: my AI coding agents, live from my home lab');
  const area = document.createElement('div');
  area.className = 'desktop-area';
  area.tabIndex = -1;
  const icons = document.createElement('div');
  icons.className = 'icon-layer';
  const layer = document.createElement('div');
  layer.className = 'window-layer';
  area.append(icons, layer);
  const taskbar = document.createElement('footer');
  taskbar.className = 'taskbar';
  waffle.append(strip, area, taskbar);
  waffle.style.visibility = 'hidden';
  waffle.setAttribute('aria-hidden', 'true');
  document.body.append(waffle);
  let restart = false;
  try {
    restart = sessionStorage.getItem('waffle.restart') === '1';
    if (restart) sessionStorage.removeItem('waffle.restart');
  } catch { /* The desktop can still start. */ }
  let booted = false;
  try { booted = localStorage.getItem('waffle.booted') === 'true'; } catch { /* Treat it as a first visit. */ }
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (restart || (!booted && !reducedMotion && !landingKey && navigation?.type !== 'reload')) await runBoot();
  try { localStorage.setItem('waffle.booted', 'true'); } catch { /* The desktop is already starting. */ }
  waffle.style.visibility = '';
  waffle.removeAttribute('aria-hidden');
  const actions: ShellActions = {
    shutdown: () => showShutdown(() => {}),
    openExternal: url => { window.open(url, '_blank', 'noopener'); },
    egg: id => eggs.found(id),
  };
  let phoneBack: ((key: WindowKey) => void) | undefined;
  const wm: WindowManager = createWindowManager({
    layer, area, content, phone, reducedMotion, resolve: key => resolveApp(key, content), actions,
    phoneBack: key => (phoneBack ?? wm.close)(key),
  });
  fitWallpaper(area);
  mountDesktopIcons(icons, wm, actions);
  const start = createStartMenu(document.body, wm, actions, content);
  mountTaskbar(taskbar, wm, start);
  mountStripWindow(strip, {
    mode: (import.meta.env.VITE_SFMTA_MODE ?? 'live') === 'demo' ? 'demo' : 'live',
    reducedMotion,
  });
  const onMissing = (missingPath: string) =>
    messageBox({ title: 'Waffle 98', icon: 'error', text: `Cannot find '${missingPath}'. It may have been moved or never existed.` });
  if (!landingKey) openLanding(wm, area); // Open before the router so these windows keep the landing address.
  phoneBack = attachRouter(wm, content, onMissing);
  phoneLayout.addEventListener('change', () => {
    const active = wm.list().find(item => item.focused);
    const addressKey = keyForPath(location.pathname, content)?.split('#', 1)[0];
    if (active && addressKey !== active.key) history.replaceState(history.state, '', active.route + location.search + location.hash);
    location.reload();
  });
  watchKonami(showBsod);
  startScreensaverWatch({ phone, reducedMotion });
  let metaAlone = false;
  const modalOpen = () => document.querySelector('dialog[open]');
  const toggleStart = () => {
    closeContextMenu();
    start.toggle();
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Meta') {
      if (!event.repeat) metaAlone = !event.ctrlKey && !event.altKey && !event.shiftKey && !modalOpen();
    } else {
      metaAlone = false;
    }
    if (event.ctrlKey && event.key === 'Escape') {
      event.stopPropagation();
      event.preventDefault();
      if (event.repeat || modalOpen()) return;
      toggleStart();
    }
  }, { capture: true });
  document.addEventListener('keyup', event => {
    if (event.key !== 'Meta') return;
    if (metaAlone && !modalOpen()) { event.preventDefault(); toggleStart(); }
    metaAlone = false;
  });
  window.addEventListener('blur', () => { metaAlone = false; });
  html.classList.remove('no-js');
  html.classList.add('js');
  html.dataset.waffle = 'ready';
  if (!landingKey && path !== '/') await onMissing(path);
}

void main().catch(error => {
  document.getElementById('waffle')?.remove();
  document.querySelector('.boot-screen')?.remove();
  const html = document.documentElement;
  delete html.dataset.waffle;
  html.classList.remove('js');
  html.classList.add('no-js');
  console.error('Waffle 98 could not start', error);
});
