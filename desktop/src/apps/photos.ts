import { flickrUrl, PHOTOS } from '../data/photos';
import type { AppFactory } from '../types';
import './photos.css';

export const photosApp: AppFactory = key => {
  if (key !== 'photos') return null;
  let showPhoto: (slug: string) => void;
  let cleanup = () => {};
  return {
    key, route: '/photos', title: 'Photos', icon: 'photos', width: 760, height: 560, resizable: true, fill: { width: 0.55, height: 0.78 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'photos-app';
      root.innerHTML = `
        <div class="photos-index">
          <div class="photos-tools">
            <label>Photo type: <select><option>All</option><option>Film</option><option>Digital</option></select></label>
            <span role="status"></span>
          </div>
          <div class="photos-sheet" role="group" aria-label="Contact sheet"></div>
        </div>
        <div class="photos-view" hidden>
          <div class="photos-tools">
            <button type="button">Back to contact sheet</button>
            <button type="button">Previous</button>
            <button type="button">Next</button>
            <button type="button" aria-pressed="false">Slide Show</button>
          </div>
          <figure class="photos-print">
            <div class="photos-image" role="group" aria-label="Photograph" tabindex="0"><img alt=""></div>
            <figcaption class="photos-caption">
              <div aria-live="polite"><h2></h2><p></p></div>
              <div><span class="photos-error" role="status"></span><a target="_blank" rel="noopener noreferrer">View on Flickr</a><small>© Jared Lyon</small></div>
            </figcaption>
          </figure>
        </div>`;
      const contact = root.querySelector<HTMLElement>('.photos-index')!;
      const view = root.querySelector<HTMLElement>('.photos-view')!;
      const sheet = root.querySelector<HTMLElement>('.photos-sheet')!;
      const filter = contact.querySelector('select')!;
      const count = contact.querySelector('[role="status"]')!;
      const [back, previous, next, slides] = view.querySelectorAll('button');
      const print = view.querySelector('figure')!;
      const stage = print.querySelector<HTMLElement>('.photos-image')!;
      const image = stage.querySelector('img')!;
      const heading = print.querySelector('h2')!;
      const details = print.querySelector('p')!;
      const link = print.querySelector('a')!;
      const error = print.querySelector('.photos-error')!;
      const preload = new Image();
      let timer = 0;
      let fade: Animation | undefined;
      let frame: HTMLElement | null = null;
      let swipe: { pointerId: number; x: number; y: number } | undefined;
      let suppressClick = false;
      let photos = PHOTOS;
      let tiles: HTMLButtonElement[] = [];
      let tabbable: HTMLButtonElement | undefined;
      let index = -1;
      let playing = false;
      let hovered = false;
      let focused = false;

      const queueSlide = () => {
        window.clearTimeout(timer);
        if (playing && !frame?.hidden && !hovered && !focused && !swipe) {
          timer = window.setTimeout(() => show((index + 1) % photos.length, true), 5000);
        }
      };
      const visibility = new MutationObserver(() => {
        if (frame?.hidden) {
          hovered = focused = false;
          swipe = undefined;
        }
        queueSlide();
      });
      const toggleSlides = (on: boolean) => {
        playing = on;
        visibility.disconnect();
        frame = on ? root.closest<HTMLElement>('.app-window') : null;
        if (frame) visibility.observe(frame, { attributeFilter: ['hidden'] });
        slides.setAttribute('aria-pressed', String(on));
        heading.parentElement!.setAttribute('aria-live', on ? 'off' : 'polite');
        queueSlide();
      };
      const moveTab = (tile: HTMLButtonElement) => {
        if (tabbable) tabbable.tabIndex = -1;
        tile.tabIndex = 0;
        tabbable = tile;
      };
      const renderSheet = () => {
        photos = filter.value === 'All' ? PHOTOS : PHOTOS.filter(photo => photo.film === (filter.value === 'Film'));
        tiles = photos.map((photo, at) => {
          const tile = document.createElement('button');
          tile.type = 'button';
          tile.tabIndex = -1;
          tile.setAttribute('aria-label', `${photo.title}, ${photo.film ? 'film' : 'digital'}, ${photo.when}`);
          tile.setAttribute('aria-description', photo.alt);
          tile.title = photo.title;
          const thumb = document.createElement('img');
          thumb.alt = '';
          thumb.loading = 'lazy';
          thumb.src = `/photos/thumbs/${photo.slug}.webp`;
          const label = document.createElement('span');
          label.textContent = photo.title;
          tile.append(thumb, label);
          tile.addEventListener('focus', () => moveTab(tile));
          tile.addEventListener('click', () => show(at));
          return tile;
        });
        sheet.replaceChildren(...tiles);
        if (tiles[0]) moveTab(tiles[0]);
        count.textContent = `${photos.length} photos`;
      };
      const showSheet = () => {
        const tile = tiles[index];
        toggleSlides(false);
        fade?.cancel();
        hovered = focused = false;
        swipe = undefined;
        index = -1;
        view.hidden = true;
        contact.hidden = false;
        host.setRoute('/photos');
        tile?.focus();
      };
      const show = (at: number, fromSlide = false) => {
        const entering = view.hidden;
        const photo = photos[at];
        index = at;
        swipe = undefined;
        error.textContent = '';
        image.width = photo.width;
        image.height = photo.height;
        image.alt = photo.alt;
        image.src = `/photos/${photo.slug}.webp`;
        heading.textContent = photo.title;
        details.textContent = `${photo.film ? 'Film · scan posted' : 'Digital ·'} ${photo.when}`;
        link.href = flickrUrl(photo);
        if (photos.length > 1) preload.src = `/photos/${photos[(at + 1) % photos.length].slug}.webp`;
        contact.hidden = true;
        view.hidden = false;
        fade?.cancel();
        if (fromSlide && !host.reducedMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          fade = image.animate([{ opacity: 0.55 }, { opacity: 1 }], 180);
        }
        host.setRoute(`/photos/${photo.slug}`);
        if (entering) back.focus();
        queueSlide();
      };
      showPhoto = slug => {
        const photo = PHOTOS.find(item => item.slug === slug);
        if (!photo) return;
        if (!photos.includes(photo)) {
          filter.value = 'All';
          renderSheet();
        }
        show(photos.indexOf(photo));
      };
      const step = (by: number) => show((index + by + photos.length) % photos.length);
      image.addEventListener('error', () => {
        if (index < 0 || !root.isConnected) return;
        const fallback = tiles[index].querySelector('img')!.src;
        if (image.src === fallback) return;
        image.src = fallback;
        error.textContent = 'This photo could not load. Try it on Flickr.';
      });
      stage.addEventListener('pointerdown', event => {
        if (!event.isPrimary) return;
        suppressClick = false;
        if (event.pointerType !== 'touch') return;
        swipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        queueSlide();
      });
      stage.addEventListener('pointerup', event => {
        if (!swipe || event.pointerId !== swipe.pointerId) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        swipe = undefined;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          suppressClick = true;
          step(dx < 0 ? 1 : -1);
        } else {
          queueSlide();
        }
      });
      for (const end of ['pointercancel', 'lostpointercapture'] as const) {
        stage.addEventListener(end, event => {
          if (event.pointerId !== swipe?.pointerId) return;
          swipe = undefined;
          queueSlide();
        });
      }
      stage.addEventListener('click', event => {
        if (!suppressClick || event.detail === 0) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }, true);
      filter.addEventListener('change', renderSheet);
      back.addEventListener('click', showSheet);
      previous.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      slides.addEventListener('click', () => toggleSlides(!playing));
      print.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        hovered = true;
        queueSlide();
      });
      print.addEventListener('pointerleave', () => { hovered = false; queueSlide(); });
      print.addEventListener('focusin', () => { focused = true; queueSlide(); });
      print.addEventListener('focusout', event => {
        if (event.relatedTarget instanceof Node && print.contains(event.relatedTarget)) return;
        focused = false;
        queueSlide();
      });
      sheet.addEventListener('keydown', event => {
        if (!tabbable || event.altKey || event.ctrlKey || event.metaKey) return;
        const at = tiles.indexOf(tabbable);
        let target: number;
        switch (event.key) {
          case 'Home': target = 0; break;
          case 'End': target = tiles.length - 1; break;
          case 'ArrowLeft': target = at - 1; break;
          case 'ArrowRight': target = at + 1; break;
          case 'ArrowUp':
          case 'ArrowDown': {
            const columns = getComputedStyle(sheet).gridTemplateColumns.split(' ').length;
            target = at + (event.key === 'ArrowUp' ? -columns : columns);
            break;
          }
          default: return;
        }
        event.preventDefault();
        tiles[target]?.focus();
      });
      view.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
          case 'ArrowLeft': case 'ArrowUp': step(-1); break;
          case 'ArrowRight': case 'ArrowDown': step(1); break;
          case 'Home': show(0); break;
          case 'End': show(photos.length - 1); break;
          case 'Escape': showSheet(); break;
          default: return;
        }
        event.preventDefault();
      });
      renderSheet();
      cleanup = () => {
        toggleSlides(false);
        fade?.cancel();
        image.removeAttribute('src');
        preload.removeAttribute('src');
      };
      return root;
    },
    show(arg) { showPhoto(arg); },
    destroy() { cleanup(); },
  };
};
