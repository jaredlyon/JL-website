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
    area.style.setProperty('--wallpaper-size', `${(480 * k) / dpr}px ${(324 * k) / dpr}px`);
  };
  fit();
  new ResizeObserver(fit).observe(area);
  window.addEventListener('resize', fit); // zoom changes devicePixelRatio without resizing the area
}

/** The homepage opens the recruiter view: a loose collage of Work History, About Me, the art gallery and Resume on top. */
function openLanding(wm: WindowManager, area: HTMLElement): void {
  if (wm.phone) { wm.open('doc:resume'); return; }
  const box = area.getBoundingClientRect();
  let left = 0;
  let right = box.width;
  for (const icon of area.querySelectorAll('.icon-layer .desktop-icon')) {
    const r = icon.getBoundingClientRect();
    if (r.left + r.width / 2 - box.left < box.width / 2) left = Math.max(left, r.right - box.left);
    else right = Math.min(right, r.left - box.left);
  }
  const x0 = left + 12;
  const u = right - 12 - x0;
  const h = box.height;
  if (u < 640) { wm.open('doc:resume'); return; } // too narrow for a collage: lead with the resume
  const galleryHeight = 0.8 * h;
  const galleryWidth = Math.min(0.31 * u, galleryHeight * 0.78);
  const place = (x: number, y: number, width: number, height: number) => ({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) });
  wm.open('doc:work', place(x0 + 0.42 * u, 0.01 * h, 0.36 * u, 0.52 * h));
  wm.open('doc:about', place(x0, 0.12 * h, 0.3 * u, 0.68 * h));
  wm.open('gallery', place(x0 + u - galleryWidth, 0.16 * h, galleryWidth, galleryHeight));
  wm.open('doc:resume', place(x0 + 0.27 * u, 0.06 * h, Math.max(460, u - galleryWidth - 0.25 * u), 0.9 * h));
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
  strip.setAttribute('aria-label', "SFMTA: Jared's agents");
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
  const start = createStartMenu(document.body, wm, actions);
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
