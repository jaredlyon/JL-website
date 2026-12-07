import type { AppFactory } from '../types';
import './docs.css';

export const ieApp: AppFactory = key => {
  if (key !== 'ie') return null;
  return {
    key, route: '/ie', title: "Jared's Home Page - Internet Explorer", icon: 'ie', width: 640, height: 520, resizable: true, fill: { width: 0.45, height: 0.72 },
    render() {
      const root = document.createElement('div');
      root.className = 'doc-app ie-app';
      root.innerHTML = '<div class="doc-toolbar"><button type="button" disabled>Back</button><button type="button" disabled>Forward</button><button type="button" class="ie-home">Home</button></div><label class="doc-address">Address <input readonly value="http://jaredalyon.dev/~jared/"></label><div class="ie-page"><h1>Welcome to Jared\'s Home Page!</h1><hr><ul></ul><hr><p class="ie-footer">Best viewed in Waffle 98 at 800×600.</p></div><div class="status-bar"><p class="status-bar-field">Done</p></div>';
      const page = root.querySelector<HTMLElement>('.ie-page')!;
      root.querySelector('.ie-home')!.addEventListener('click', () => { page.scrollTop = 0; });
      const list = root.querySelector('ul')!;
      for (const [label, href] of [
        ['GitHub', 'https://github.com/jaredlyon'],
        ['LinkedIn', 'https://www.linkedin.com/in/jaredalyon/'],
        ['Flickr', 'https://www.flickr.com/photos/186022573@N06/'],
        ['Film & TV (YouTube)', 'https://www.youtube.com/playlist?list=PLUOd_w2Nu8k6Z0t2swcBmPvONDldOkyPl'],
        ['Spotify', 'https://open.spotify.com/user/kingwaffleshnoz'],
        ['Steam', 'https://steamcommunity.com/id/bwubbwub/'],
        ['PC build (PCPartPicker)', 'https://pcpartpicker.com/b/tw6rxr'],
        ["This site's source", 'https://github.com/jaredlyon/JL-website'],
        ['herdr-sfmta', 'https://github.com/jaredlyon/herdr-sfmta'],
      ]) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = href;
        link.textContent = label;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        item.append(link);
        list.append(item);
      }
      return root;
    },
  };
};
