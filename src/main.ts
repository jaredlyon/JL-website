import './tokens.css';
import './style.css';
import './skin-omp.css';
import './skin-crt.css';
import { createState, sanitizeUser } from './state';
import { createVfs } from './term/vfs';
import { mountTerminal } from './term/screen';
import { hiddenFiles } from './commands/eggs-text';
import { SKINS, type Skin } from './types';

const state = createState();
const url = new URL(location.href);
if (url.searchParams.has('user') || url.searchParams.has('theme')) {
  const name = sanitizeUser(url.searchParams.get('user') ?? '');
  if (name && name !== 'root' && name !== 'jared') state.setUser(name);
  const skin = url.searchParams.get('theme');
  if (SKINS.includes(skin as Skin)) state.setSkin(skin as Skin);
  url.searchParams.delete('user'); url.searchParams.delete('theme');
  history.replaceState({}, '', url.pathname + url.search + url.hash);
}
if (state.skin() === 'omp') for (const face of ['400', 'italic 400', '700']) void document.fonts?.load(`${face} 15px "JetBrains Mono"`);
if (state.skin() === 'crt') void document.fonts?.load('18px "IBM 3270"');
const content = document.querySelector<HTMLElement>('#content')!;
mountTerminal(document.querySelector<HTMLElement>('main.viewport')!, document.querySelector<HTMLElement>('nav.statusbar')!, state, createVfs(content, hiddenFiles));
console.log('%cguest@jare-dev:~$ you opened devtools. respect.\nsource: https://github.com/jaredlyon/JL-website\nthere are 26 secrets in the terminal. type: secrets', 'font-family: monospace');
