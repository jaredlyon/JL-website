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
import type { ShellActions } from './types';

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
  mountDesktopIcons(icons, wm, actions);
  const start = createStartMenu(document.body, wm, actions);
  mountTaskbar(taskbar, wm, start);
  mountStripWindow(strip, {
    mode: (import.meta.env.VITE_SFMTA_MODE ?? 'live') === 'demo' ? 'demo' : 'live',
    feedUrl: import.meta.env.VITE_SFMTA_FEED ?? 'https://feed.jaredalyon.dev/v1/snapshot',
    reducedMotion,
  });
  attachRouter(wm, content);
  watchKonami(showBsod);
  startScreensaverWatch({ phone, reducedMotion });
  if (!localStorage.getItem('waffle.welcomed') && !landingKey) {
    wm.open('doc:about');
    localStorage.setItem('waffle.welcomed', 'true');
  }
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
