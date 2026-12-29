import type { AppFactory } from '../types';
import { FAVORITES } from '../links';
import { keyForPath } from '../router';
import './docs.css';
import './ie.css';

const SITE = 'https://jaredalyon.dev';
const HOME = new URL('/ie', SITE);
const SOURCE = 'https://github.com/jaredlyon/JL-website';

const pages = new Map([
  ['home', {
    title: "Welcome to Jared's Home Page!",
    body: `<ul>
      <li><a href="/ie/friends">Friends of the site</a></li>
      <li><a href="/ie/construction">Under construction</a></li>
      <li><a href="/ie/about-this-site">About this site</a></li>
    </ul><hr><ul class="ie-links"></ul>`,
  }],
  ['friends', {
    title: 'Friends of the site',
    body: `<p><a href="https://christopherzazueta.com/" target="_blank" rel="noopener noreferrer">Chris Zazueta</a> (film and sound)</p>
      <p>Films, photography and short-form work by a filmmaker and cinematographer in New York and San José.</p>
      <p>Want your site here? <a href="/contact">Send me a message.</a></p>`,
  }],
  ['construction', {
    title: 'Under construction',
    body: `<div class="ie-barrier" aria-hidden="true"><span></span></div>
      <h2>What changed lately</h2>
      <ul>
        <li>Installed <a href="/photos">Photos</a>, <a href="/films">Media Player</a>, <a href="/defrag">Disk Defragmenter</a>, <a href="/sysmon">System Monitor</a> and <a href="/notepad">Notepad</a>.</li>
        <li><a href="/winamp">Winamp</a> now plays eight of my Spotify playlists.</li>
        <li>Outlook Express can really send mail.</li>
        <li>Added Rose, Baker Beach and Fireworks over the Bay to the <a href="/gallery">ASCII Art Gallery</a>.</li>
        <li>Gave the koi pond ripples, feeding, seasons and names for the fish.</li>
      </ul>`,
  }],
  ['about-this-site', {
    title: 'About this site',
    body: `<p>Waffle 98 is built with plain HTML, CSS and TypeScript, bundled by Vite. The desktop builds its documents from the same HTML as the terminal site.</p>
      <p>The desktop and terminal are separate builds on Cloudflare Pages. The Agent Transit strip uses herdr-sfmta to show my coding agents as trains, with live updates from my home lab.</p>
      <p>The pixel icons and art are original. The interface uses W95FA and 98.css, with no Microsoft assets.</p>
      <p><a href="${SOURCE}" target="_blank" rel="noopener noreferrer">View the source on GitHub</a></p>`,
  }],
]);
const missingPage = {
  title: 'The page cannot be displayed',
  body: '<p>The page you are looking for may have been moved or removed. Check the address, or click Back to try another page.</p>',
};

export const ieApp: AppFactory = key => {
  if (key !== 'ie') return null;
  let showPage: (url: URL) => void;
  return {
    key, route: '/ie', title: "Jared's Home Page - Internet Explorer", icon: 'ie', width: 640, height: 520, resizable: true, fill: { width: 0.45, height: 0.72 },
    show(arg) { showPage(new URL(`/ie/${arg}`, SITE)); },
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app ie-app';
      root.innerHTML = `
        <div class="doc-toolbar">
          <button type="button">Back</button><button type="button">Forward</button>
          <button type="button">Home</button><button type="button">Refresh</button>
        </div>
        <form class="ie-address">
          <label for="ie-location">Address</label>
          <input id="ie-location" type="text" inputmode="url" autocapitalize="off" spellcheck="false">
          <button type="submit">Go</button>
        </form>
        <section class="ie-page" aria-labelledby="ie-page-title"></section>
        <div class="status-bar"><p class="status-bar-field">Done</p></div>`;
      const [back, forward, home, refresh] = root.querySelectorAll<HTMLButtonElement>('.doc-toolbar button');
      const address = root.querySelector<HTMLInputElement>('input')!;
      const status = root.querySelector<HTMLElement>('.status-bar-field')!;
      const page = root.querySelector<HTMLElement>('.ie-page')!;
      const history = [HOME];
      let index = 0;

      const draw = (focusHeading = false) => {
        const url = history[index];
        const path = url.pathname.replace(/\/+$/, '');
        const slug = path === '/ie' ? 'home' : path.startsWith('/ie/') ? path.slice(4) : '';
        const { title, body } = pages.get(slug) ?? missingPage;
        page.innerHTML = `<h1 id="ie-page-title" tabindex="-1">${title}</h1><hr>${body}<hr><p class="ie-footer">Best viewed in Waffle 98 at 800×600.</p>`;
        const links = page.querySelector('.ie-links');
        if (links) {
          for (const [label, href] of [
            ...FAVORITES,
            ["This site's source", SOURCE],
            ['herdr-sfmta', 'https://github.com/jaredlyon/herdr-sfmta'],
          ]) {
            const item = document.createElement('li');
            const link = document.createElement('a');
            link.href = href;
            link.textContent = label;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            item.append(link);
            links.append(item);
          }
        }
        back.disabled = index === 0;
        forward.disabled = index === history.length - 1;
        address.value = url.href;
        status.textContent = 'Done';
        page.scrollTop = 0;
        host.setRoute(slug ? path : '/ie');
        if (focusHeading) page.querySelector('h1')?.focus();
      };

      showPage = (url: URL) => {
        if (url.href !== history[index].href) {
          history.splice(index + 1, history.length, url);
          index++;
        }
        draw();
      };

      const navigate = (url: URL) => {
        if (!['https:', 'http:'].includes(url.protocol)) {
          status.textContent = 'Enter an http:// or https:// address.';
          return;
        }
        if (url.origin !== location.origin && !['jaredalyon.dev', 'www.jaredalyon.dev'].includes(url.host)) {
          host.openExternal(url.href);
          address.value = history[index].href;
          return;
        }
        const path = url.pathname.replace(/\/+$/, '');
        if (!path) showPage(HOME);
        else if (path === '/ie' || path.startsWith('/ie/')) showPage(new URL(path + url.search + url.hash, SITE));
        else {
          const key = keyForPath(path, host.content);
          if (key) {
            address.value = history[index].href;
            host.open(key);
          } else showPage(new URL(path + url.search + url.hash, SITE));
        }
      };

      back.addEventListener('click', () => { index--; draw(index === 0); });
      forward.addEventListener('click', () => { index++; draw(index === history.length - 1); });
      home.addEventListener('click', () => showPage(HOME));
      refresh.addEventListener('click', () => draw());
      root.querySelector('form')!.addEventListener('submit', event => {
        event.preventDefault();
        const value = address.value.trim();
        try {
          navigate(new URL(/^(www\.)?jaredalyon\.dev(?:[/?#]|$)/i.test(value) ? `https://${value}` : value, SITE));
        } catch {
          status.textContent = 'Check the address and try again.';
        }
      });

      const linkAt = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
      page.addEventListener('click', event => {
        const link = linkAt(event.target);
        if (!link || link.target === '_blank' || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(new URL(link.href));
        if (link.getAttribute('href')?.startsWith('/ie/')) page.querySelector('h1')?.focus();
      });
      const showTarget = (event: Event) => { status.textContent = linkAt(event.target)?.href ?? 'Done'; };
      page.addEventListener('pointerover', showTarget);
      page.addEventListener('focusin', showTarget);
      page.addEventListener('pointerout', event => { status.textContent = linkAt(event.relatedTarget)?.href ?? 'Done'; });
      page.addEventListener('focusout', () => { status.textContent = 'Done'; });
      draw();
      return root;
    },
  };
};
