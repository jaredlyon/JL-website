import { mountBeach } from './beach/beach';
import { mountCurrents } from './currents/currents';
import { PIECES, type PieceSlug } from './data/pieces';
import { readDisplay } from './display';
import { mountFireworks } from './fireworks/fireworks';
import { mountJellyfish } from './jellyfish/jellyfish';
import { mountPond } from './pond/pond';
import { mountRose } from './rose/rose';
import { mountSakura } from './sakura/sakura';
import type { SaverId } from './types';
import './apps/gallery.css';

export interface GalleryPiece { destroy(): void }

interface PieceOptions { still: boolean; sound: 'off' | 'button'; say?(line: string): void }

const mounts: Record<PieceSlug, (host: HTMLElement, opts: PieceOptions) => GalleryPiece> = {
  'koi-pond': mountPond, fireworks: mountFireworks, 'baker-beach': mountBeach,
  rose: mountRose, jellyfish: mountJellyfish, currents: mountCurrents, 'cherry-blossom': mountSakura,
};

type ScreenSaver = Exclude<SaverId, 'off'>;
const saverSlugs: Record<ScreenSaver, PieceSlug> = {
  pond: 'koi-pond', fireworks: 'fireworks', beach: 'baker-beach', rose: 'rose',
  jellyfish: 'jellyfish', currents: 'currents', sakura: 'cherry-blossom',
};
let active = false;
const inputs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

export function mountGalleryPiece(host: HTMLElement, slug: PieceSlug, opts: PieceOptions): GalleryPiece {
  const piece = mounts[slug](host, opts);
  const error = host.querySelector('.currents-error');
  if (error) {
    const image = document.createElement('img');
    image.src = `/og/gallery-${slug}.jpg`;
    image.alt = PIECES.find(piece => piece.slug === slug)!.title;
    error.parentElement!.classList.add('gallery-fallback');
    error.before(image);
  }
  return piece;
}

export function showFullScreen(slug: PieceSlug): void {
  if (active) return;
  active = true;
  const previous = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'gallery-full';
  dialog.setAttribute('aria-label', PIECES.find(piece => piece.slug === slug)!.title);
  dialog.setAttribute('aria-modal', 'true');
  dialog.innerHTML = `<div class="gallery-full-view" tabindex="-1" autofocus>
    <button class="gallery-exit" type="button">Exit</button>
    <div class="gallery-piece"></div>
  </div>`;
  const view = dialog.firstElementChild as HTMLElement;
  const exit = view.querySelector('button')!;
  document.body.append(dialog);
  dialog.showModal();
  previous?.dispatchEvent(new Event('waffle:gallery-enter'));
  const piece = mountGalleryPiece(view.querySelector<HTMLElement>('.gallery-piece')!, slug, {
    still: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: 'button',
  });
  let hideTimer = 0;
  const showExit = () => {
    exit.classList.remove('gallery-exit-idle');
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => exit.classList.add('gallery-exit-idle'), 3000);
  };
  view.addEventListener('pointermove', showExit);
  view.addEventListener('pointerdown', showExit);
  showExit();

  let entered = false;
  const fullscreenChanged = () => {
    if (document.fullscreenElement === view) entered = true;
    else if (entered) dialog.close();
  };
  document.addEventListener('fullscreenchange', fullscreenChanged);
  exit.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.removeEventListener('fullscreenchange', fullscreenChanged);
    if (document.fullscreenElement === view) void document.exitFullscreen().catch(() => {});
    window.clearTimeout(hideTimer);
    piece.destroy();
    dialog.remove();
    active = false;
    if (previous instanceof HTMLElement && previous.isConnected) {
      previous.dispatchEvent(new Event('waffle:gallery-exit'));
      previous.focus({ preventScroll: true });
    }
  }, { once: true });
  void view.requestFullscreen?.().catch(() => {});
}

export function runScreensaver(saver: ScreenSaver): void {
  if (active) return;
  active = true;
  const previous = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'screensaver-screen';
  overlay.setAttribute('role', 'presentation');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  const piece = mountGalleryPiece(overlay, saverSlugs[saver], {
    still: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: 'off',
  });
  const hint = document.createElement('p');
  hint.className = 'gallery-saver-hint';
  hint.textContent = 'Move the mouse or press a key to return';
  overlay.append(hint);
  const hintTimer = window.setTimeout(() => hint.remove(), 4000);
  const started = performance.now();
  const close = () => {
    for (const type of inputs) window.removeEventListener(type, dismiss, true);
    document.removeEventListener('visibilitychange', hidden);
    window.clearTimeout(hintTimer);
    piece.destroy();
    overlay.remove();
    active = false;
  };
  const dismiss = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (performance.now() - started < 300) return;
    close();
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    window.dispatchEvent(new Event('waffle:display'));
  };
  const hidden = () => { if (document.visibilityState !== 'visible') close(); };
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
