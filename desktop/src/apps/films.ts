import { FILMS, OTHER_CREDITS } from '../data/films';
import type { AppFactory } from '../types';
import './films.css';

export const filmsApp: AppFactory = key => {
  if (key !== 'films') return null;
  let showFilm: (slug: string) => void;
  let frame: HTMLIFrameElement | undefined;
  return {
    key, route: '/films', title: 'Media Player', icon: 'mediaplayer', width: 720, height: 560, resizable: true, fill: { width: 0.55, height: 0.78 },
    render(host) {
      const root = document.createElement('div');
      root.className = 'films-app';
      root.innerHTML = `
        <section class="films-player" aria-labelledby="films-title">
          <div class="films-deck">
            <div class="films-screen">
              <img alt="" width="640" height="360">
              <button type="button" class="films-play">Play</button>
            </div>
            <div class="films-transport"><button type="button" disabled>Stop</button></div>
          </div>
          <div class="films-details">
            <h2 id="films-title"></h2>
            <p class="films-year"></p>
            <p class="films-roles"></p>
            <p class="films-director" hidden></p>
            <p class="films-about"></p>
            <a target="_blank" rel="noopener noreferrer">Watch on YouTube</a>
          </div>
        </section>
        <div class="films-library">
          <nav aria-labelledby="films-list-title"><h2 id="films-list-title">Films</h2><ul class="films-list"></ul></nav>
          <section class="films-credits" aria-labelledby="films-credits-title"><h2 id="films-credits-title">More credits</h2><ul></ul></section>
        </div>`;
      const screen = root.querySelector<HTMLElement>('.films-screen')!;
      const poster = screen.querySelector('img')!;
      const play = screen.querySelector('button')!;
      const stop = root.querySelector<HTMLButtonElement>('.films-transport button')!;
      const title = root.querySelector('h2')!;
      const year = root.querySelector('.films-year')!;
      const roles = root.querySelector('.films-roles')!;
      const director = root.querySelector<HTMLElement>('.films-director')!;
      const about = root.querySelector('.films-about')!;
      const watch = root.querySelector('a')!;
      const list = root.querySelector('.films-list')!;
      const credits = root.querySelector('.films-credits ul')!;
      let selected = -1;
      let tabbable = 0;

      const stopPlayback = () => {
        if (!frame) return;
        const restoreFocus = document.activeElement === frame || document.activeElement === stop;
        frame.remove();
        frame = undefined;
        poster.hidden = play.hidden = false;
        stop.disabled = true;
        watch.textContent = 'Watch on YouTube';
        if (restoreFocus) play.focus();
      };
      const moveTab = (index: number) => {
        buttons[tabbable].tabIndex = -1;
        buttons[index].tabIndex = 0;
        tabbable = index;
      };
      const select = (index: number, route = true) => {
        const film = FILMS[index];
        if (selected !== index) {
          stopPlayback();
          buttons[selected]?.setAttribute('aria-pressed', 'false');
          buttons[index].setAttribute('aria-pressed', 'true');
          selected = index;
          poster.src = `/films/${film.slug}.webp`;
          poster.alt = `Still from ${film.title}`;
          title.textContent = film.title;
          year.textContent = String(film.year);
          roles.textContent = `Jared's role: ${film.roles.join(', ')}`;
          director.hidden = !film.director;
          director.textContent = `Director: ${film.director}`;
          about.textContent = film.about;
          watch.href = `https://www.youtube.com/watch?v=${film.youtube}`;
        }
        moveTab(index);
        if (route) host.setRoute(`/films/${film.slug}`);
      };
      const buttons = FILMS.map((film, index) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.tabIndex = -1;
        button.setAttribute('aria-pressed', 'false');
        const name = document.createElement('strong');
        name.textContent = film.title;
        const length = `${Math.floor(film.seconds / 60)}:${String(film.seconds % 60).padStart(2, '0')}`;
        const meta = document.createElement('span');
        meta.textContent = `${film.year} · ${length}`;
        button.append(name, meta);
        item.append(button);
        list.append(item);
        button.addEventListener('click', () => {
          select(index);
          if (host.phone) (frame ? stop : play).focus();
        });
        button.addEventListener('keydown', event => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          let target: number;
          switch (event.key) {
            case 'Home': target = 0; break;
            case 'End': target = FILMS.length - 1; break;
            case 'ArrowUp': target = (index - 1 + FILMS.length) % FILMS.length; break;
            case 'ArrowDown': target = (index + 1) % FILMS.length; break;
            default: return;
          }
          event.preventDefault();
          moveTab(target);
          buttons[target].focus();
        });
        return button;
      });
      for (const credit of OTHER_CREDITS) {
        const item = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = `${credit.title} (${credit.year})`;
        const roles = document.createElement('span');
        roles.textContent = credit.roles.join(', ');
        item.append(name, roles);
        credits.append(item);
      }
      play.addEventListener('click', () => {
        const film = FILMS[selected];
        frame = document.createElement('iframe');
        frame.title = `${film.title} on YouTube`;
        frame.allow = 'autoplay; encrypted-media; picture-in-picture';
        frame.allowFullscreen = true;
        frame.src = `https://www.youtube-nocookie.com/embed/${film.youtube}?autoplay=1`;
        poster.hidden = play.hidden = true;
        screen.append(frame);
        stop.disabled = false;
        watch.textContent = 'Not playing? Watch on YouTube';
        stop.focus({ preventScroll: true });
        host.setRoute(`/films/${film.slug}`);
      });
      stop.addEventListener('click', stopPlayback);
      showFilm = slug => {
        const index = FILMS.findIndex(film => film.slug === slug);
        if (index !== -1) select(index);
      };
      select(0, false);
      return root;
    },
    show(arg) { showFilm(arg); },
    destroy() { frame?.remove(); frame = undefined; },
  };
};
