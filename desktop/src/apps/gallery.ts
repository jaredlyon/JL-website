import type { AppFactory } from '../types';
import { PIECES, type PieceSlug } from '../data/pieces';
import { messageBox } from '../dialog';
import { mountGalleryPiece, showFullScreen, type GalleryPiece } from '../screensaver';
import './media.css';

const notes: Partial<Record<PieceSlug, { credit?: string; hint?: string }>> = {
  'koi-pond': {
    credit: 'Some of the koi patterns are inspired by the winners of the <a href="https://www.worldofnishikigoi.com/post/major-awards-the-national-koi-show-2025" target="_blank" rel="noopener noreferrer">2025 National Koi Show</a>, via World of Nishikigoi.',
    hint: 'Click to feed the koi.',
  },
  'baker-beach': { hint: 'Drag to draw in the sand.' },
  rose: { hint: 'Drag to turn the rose.' },
  currents: {
    credit: 'I built this piece for <a href="https://chris.jaredalyon.dev/" target="_blank" rel="noopener noreferrer">Chris Zazueta</a>\'s portfolio site.',
  },
};

export const galleryApp: AppFactory = key => {
  if (key !== 'gallery') return null;
  let piece: GalleryPiece | undefined;
  let jump: (slug: string) => void;
  let copiedTimer = 0;
  return {
    key, route: '/gallery', title: 'ASCII Art Gallery - Notepad', icon: 'notepad',
    width: 520, height: 640, resizable: true, fill: { width: 0.45, height: 0.92 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'gallery-app';
      root.innerHTML = `<div class="media-menu"><details><summary>File</summary><div role="menu">
          <button type="button" role="menuitem">Copy Link</button>
          <button type="button" role="menuitem">Full Screen</button>
          <button type="button" role="menuitem">Close</button>
        </div></details></div>
        <div class="gallery-toolbar">
          <div class="gallery-navigation"><button type="button">◀ Prev</button><select aria-label="Piece"></select><button type="button">Next ▶</button></div>
          <button type="button">Copy Link</button>
          <button type="button">Full Screen</button>
        </div>
        <div class="gallery-stage"><div class="gallery-piece"></div></div>
        <p class="gallery-credit"></p>`;
      const [prev, next, copy, full] = root.querySelectorAll<HTMLButtonElement>('.gallery-toolbar button');
      const items = Array.from(root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
      const [copyItem, fullItem, closeItem] = items;
      const menu = root.querySelector('details')!;
      const picker = root.querySelector('select')!;
      const credit = root.querySelector<HTMLElement>('.gallery-credit')!;
      const stage = root.querySelector<HTMLElement>('.gallery-piece')!;
      PIECES.forEach(({ title }, i) => picker.add(new Option(`${i + 1}. ${title}`)));

      let index = -1;
      let openedWithoutSlug = true;
      let fullScreen = false;
      const mount = () => {
        const { slug } = PIECES[index];
        const note = notes[slug];
        let fallback = false, line = '';
        const caption = () => {
          credit.innerHTML = [note?.credit, !fallback && !host.reducedMotion && note?.hint, line].filter(Boolean).join(' ');
          credit.hidden = !credit.innerHTML;
        };
        caption();
        piece = mountGalleryPiece(stage, slug, {
          still: host.reducedMotion, sound: 'button',
          say(next) { line = next; caption(); },
          onFallback(showing) { fallback = showing; if (showing) line = ''; caption(); },
        });
      };
      const resetCopy = () => {
        window.clearTimeout(copiedTimer);
        copy.textContent = 'Copy Link';
      };
      const show = (i: number) => {
        if (i !== index) {
          index = i;
          picker.selectedIndex = i;
          prev.disabled = i === 0;
          next.disabled = i === PIECES.length - 1;
          resetCopy();
          if (!fullScreen) {
            piece?.destroy();
            mount();
          }
        }
        host.setRoute(i === 0 && openedWithoutSlug ? '/gallery' : `/gallery/${PIECES[i].slug}`);
      };
      jump = slug => {
        const i = PIECES.findIndex(piece => piece.slug === slug);
        if (i < 0) return;
        openedWithoutSlug = false;
        show(i);
      };
      const copyLink = async () => {
        const copied = index;
        const url = `https://jaredalyon.dev/gallery/${PIECES[copied].slug}`;
        try {
          await navigator.clipboard.writeText(url);
          if (!root.isConnected || index !== copied) return;
          window.clearTimeout(copiedTimer);
          copy.textContent = 'Copied';
          copiedTimer = window.setTimeout(resetCopy, 2000);
        } catch {
          if (root.isConnected) void messageBox({ title: 'Copy Link', text: url });
        }
      };
      const enterFullScreen = () => {
        full.focus();
        showFullScreen(PIECES[index].slug);
      };
      full.addEventListener('waffle:gallery-enter', () => {
        fullScreen = true;
        piece?.destroy();
        piece = undefined;
      });
      full.addEventListener('waffle:gallery-exit', () => {
        fullScreen = false;
        mount();
      });
      menu.addEventListener('keydown', event => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        menu.open = true;
        const current = items.findIndex(item => item === event.target);
        if (event.key === 'Home') items[0].focus();
        else if (event.key === 'End' || (event.key === 'ArrowUp' && current === -1)) items[items.length - 1].focus();
        else items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
      });
      copyItem.addEventListener('click', () => { menu.open = false; menu.querySelector('summary')?.focus(); void copyLink(); });
      fullItem.addEventListener('click', () => { menu.open = false; enterFullScreen(); });
      closeItem.addEventListener('click', () => host.close());
      prev.addEventListener('click', () => show(index - 1));
      next.addEventListener('click', () => show(index + 1));
      picker.addEventListener('change', () => show(picker.selectedIndex));
      copy.addEventListener('click', copyLink);
      full.addEventListener('click', enterFullScreen);
      show(0);
      return root;
    },
    show(arg) { jump(arg); },
    destroy() { window.clearTimeout(copiedTimer); piece?.destroy(); },
  };
};
