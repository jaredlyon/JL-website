import type { AppFactory } from '../types';
import { mountCurrents } from '../currents/currents';
import './media.css';

const PIECES = [{ title: 'Currents', mount: mountCurrents }];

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
        <div class="gallery-toolbar"><button type="button" disabled>◀ Prev</button><span>1 of ${PIECES.length}</span><button type="button" disabled>Next ▶</button><strong></strong></div>
        <div class="gallery-stage"><div class="gallery-piece"></div></div>
        <p class="gallery-credit">I built this piece for <a href="https://chris.jaredalyon.dev/" target="_blank" rel="noopener noreferrer">Chris Zazueta</a>'s portfolio site.</p>`;
      root.querySelector<HTMLButtonElement>('[role="menuitem"]')!.addEventListener('click', () => host.close());
      const current = PIECES[0];
      root.querySelector('strong')!.textContent = current.title;
      piece = current.mount(root.querySelector<HTMLElement>('.gallery-piece')!, { sound: 'button', still: host.reducedMotion });
      return root;
    },
    destroy() { piece?.destroy(); },
  };
};
