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
import type { ShellActions, WindowManager } from './types';

/** Scale the 480x324 wallpaper by whole device pixels per art pixel, just big enough to cover the desktop. */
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
  const phone = matchMedia('(max-width: 719px)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('phone', phone);
  applyDisplay(readDisplay());
  const source = document.getElementById('content');
  if (!source) throw new Error('Waffle 98 is missing #content');
  const content = readContent(source);
  const landingKey = keyForPath(location.pathname, content);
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
  try {
    if (!localStorage.getItem('waffle.booted') && !reducedMotion && !landingKey) await runBoot();
  } finally {
    localStorage.setItem('waffle.booted', 'true');
    waffle.style.visibility = '';
    waffle.removeAttribute('aria-hidden');
  }
  const actions: ShellActions = {
    shutdown: () => showShutdown(() => {}),
    openExternal: url => { window.open(url, '_blank', 'noopener'); },
    egg: id => eggs.found(id),
  };
  const wm = createWindowManager({ layer, area, content, phone, reducedMotion, resolve: key => resolveApp(key, content), actions });
  fitWallpaper(area);
  mountDesktopIcons(icons, wm, actions);
  const start = createStartMenu(document.body, wm, actions, content);
  mountTaskbar(taskbar, wm, start);
  mountStripWindow(strip, {
    mode: (import.meta.env.VITE_SFMTA_MODE ?? 'live') === 'demo' ? 'demo' : 'live',
    feedUrl: import.meta.env.VITE_SFMTA_FEED ?? 'https://feed.jaredalyon.dev/v1/snapshot',
    reducedMotion,
  });
  if (!landingKey) openLanding(wm, area); // every homepage visit, before the router so these windows keep "/"
  attachRouter(wm, content);
  watchKonami(showBsod);
  startScreensaverWatch({ phone, reducedMotion });
  let metaAlone = false;
  document.addEventListener('keydown', event => {
    if (event.key === 'Meta') {
      if (!event.repeat) metaAlone = !event.ctrlKey && !event.altKey && !event.shiftKey;
    } else {
      metaAlone = false;
    }
    if (event.ctrlKey && event.key === 'Escape' && !event.repeat) {
      event.preventDefault();
      start.toggle();
    }
  }, { capture: true });
  document.addEventListener('keyup', event => {
    if (event.key !== 'Meta') return;
    if (metaAlone) { event.preventDefault(); start.toggle(); }
    metaAlone = false;
  });
  window.addEventListener('blur', () => { metaAlone = false; });
}

void main();
