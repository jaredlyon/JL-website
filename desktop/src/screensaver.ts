import { mountBeach } from './beach/beach';
import { mountCurrents } from './currents/currents';
import { readDisplay } from './display';
import { mountFireworks } from './fireworks/fireworks';
import { mountJellyfish } from './jellyfish/jellyfish';
import { mountPond } from './pond/pond';
import { mountRose } from './rose/rose';
import { mountSakura } from './sakura/sakura';
import type { SaverId } from './types';

let active = false;
const inputs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

export function runScreensaver(saver: Exclude<SaverId, 'off'>): void {
  if (active) return;
  active = true;
  const previous = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'screensaver-screen';
  overlay.setAttribute('role', 'presentation');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  const piece = saver === 'currents' ? mountCurrents(overlay, { sound: 'off', still: false }) : { pond: mountPond, fireworks: mountFireworks, beach: mountBeach, rose: mountRose, jellyfish: mountJellyfish, sakura: mountSakura }[saver](overlay, { still: false });
  const started = performance.now();
  const dismiss = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (performance.now() - started < 300) return;
    for (const type of inputs) window.removeEventListener(type, dismiss, true);
    document.removeEventListener('visibilitychange', hidden);
    piece.destroy();
    overlay.remove();
    active = false;
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    window.dispatchEvent(new Event('waffle:display'));
  };
  const hidden = () => {
    if (document.visibilityState !== 'visible') {
      for (const type of inputs) window.removeEventListener(type, dismiss, true);
      document.removeEventListener('visibilitychange', hidden);
      piece.destroy(); overlay.remove(); active = false;
    }
  };
  for (const type of inputs) window.addEventListener(type, dismiss, { capture: true, passive: false });
  document.addEventListener('visibilitychange', hidden);
}

export function startScreensaverWatch(opts: { phone: boolean; reducedMotion: boolean }): void {
  if (opts.phone || opts.reducedMotion) return;
  let timer = 0;
  let settings = readDisplay();
  const arm = () => {
    window.clearTimeout(timer);
    if (settings.saver === 'off' || document.visibilityState !== 'visible') return;
    timer = window.setTimeout(() => {
      if (!active && document.visibilityState === 'visible' && settings.saver !== 'off' && !document.querySelector('dialog[open], .boot-screen, .shutdown-screen, .bsod-screen')) runScreensaver(settings.saver);
      arm();
    }, settings.saverMinutes * 60_000);
  };
  for (const type of inputs) window.addEventListener(type, arm, { passive: true });
  window.addEventListener('waffle:display', () => { settings = readDisplay(); arm(); });
  document.addEventListener('visibilitychange', arm);
  arm();
}
