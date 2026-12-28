import type { AppFactory } from '../types';
import { mountCurrents } from '../currents/currents';
import { mountJellyfish } from '../jellyfish/jellyfish';
import { mountSakura } from '../sakura/sakura';
import { mountPond } from '../pond/pond';
import { mountFireworks } from '../fireworks/fireworks';
import { mountBeach } from '../beach/beach';
import { mountRose } from '../rose/rose';
import './media.css';

interface Piece { title: string; credit?: string; hint?: string /* only when it moves */; mount(host: HTMLElement, still: boolean, say: (line: string) => void): { destroy(): void } }
const PIECES: Piece[] = [
  {
    title: 'Koi Pond',
    credit: 'Some of the koi patterns are inspired by the winners of the <a href="https://www.worldofnishikigoi.com/post/major-awards-the-national-koi-show-2025" target="_blank" rel="noopener noreferrer">2025 National Koi Show</a>, via World of Nishikigoi.',
    hint: 'Click to feed the koi.',
    mount: (host, still) => mountPond(host, { still }),
  },
  {
    title: 'Fireworks over the Bay',
    mount: (host, still) => mountFireworks(host, { still }),
  },
  {
    title: 'Baker Beach',
    hint: 'Drag to draw in the sand.',
    mount: (host, still) => mountBeach(host, { still }),
  },
  {
    title: 'Rose',
    hint: 'Drag to turn the rose.',
    mount: (host, still, say) => mountRose(host, { still, say }),
  },
  {
    title: 'Jellyfish',
    mount: (host, still) => mountJellyfish(host, { still }),
  },
  {
    title: 'Currents',
    credit: 'I built this piece for <a href="https://chris.jaredalyon.dev/" target="_blank" rel="noopener noreferrer">Chris Zazueta</a>\'s portfolio site.',
    mount: (host, still) => mountCurrents(host, { sound: 'button', still }),
  },
  {
    title: 'Cherry Blossom',
    mount: (host, still) => mountSakura(host, { still }),
  },
];

export const galleryApp: AppFactory = key => {
  if (key !== 'gallery') return null;
  let piece: { destroy(): void } | undefined;
  return {
    key, route: '/gallery', title: 'ASCII Art Gallery - Notepad', icon: 'notepad',
    width: 520, height: 640, resizable: true, fill: { width: 0.45, height: 0.92 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'gallery-app';
      root.innerHTML = `<div class="media-menu"><details><summary>File</summary><div role="menu"><button type="button" role="menuitem">Close</button></div></details></div>
        <div class="gallery-toolbar"><button type="button" data-step="-1">◀ Prev</button><span></span><button type="button" data-step="1">Next ▶</button><strong></strong></div>
        <div class="gallery-stage"><div class="gallery-piece"></div></div>
        <p class="gallery-credit"></p>`;
      root.querySelector<HTMLButtonElement>('[role="menuitem"]')!.addEventListener('click', () => host.close());
      const [prev, next] = root.querySelectorAll<HTMLButtonElement>('[data-step]');
      let index = 0;
      const show = (i: number) => {
        index = i;
        piece?.destroy();
        const current = PIECES[i];
        root.querySelector('.gallery-toolbar span')!.textContent = `${i + 1} of ${PIECES.length}`;
        root.querySelector('strong')!.textContent = current.title;
        const credit = root.querySelector<HTMLElement>('.gallery-credit')!;
        const say = (line?: string) => {
          credit.innerHTML = [current.credit, !host.reducedMotion && current.hint, line].filter(Boolean).join(' ');
          credit.hidden = !credit.innerHTML;
        };
        say();
        prev.disabled = i === 0;
        next.disabled = i === PIECES.length - 1;
        piece = current.mount(root.querySelector<HTMLElement>('.gallery-piece')!, host.reducedMotion, say);
      };
      prev.addEventListener('click', () => show(index - 1));
      next.addEventListener('click', () => show(index + 1));
      show(0);
      return root;
    },
    destroy() { piece?.destroy(); },
  };
};
