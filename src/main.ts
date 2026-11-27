import './tokens.css';
import './style.css';
import { createState, sanitizeUser } from './state';
import { createVfs } from './term/vfs';
import { mountTerminal } from './term/screen';
import { hiddenFiles } from './commands/eggs-text';

const state = createState();
const url = new URL(location.href);
if (url.searchParams.has('user')) {
  const name = sanitizeUser(url.searchParams.get('user') ?? '');
  if (name && name !== 'root' && name !== 'jared') state.setUser(name);
  url.searchParams.delete('user');
  history.replaceState({}, '', url.pathname + url.search + url.hash);
}
const content = document.querySelector<HTMLElement>('#content')!;
mountTerminal(document.querySelector<HTMLElement>('main.viewport')!, document.querySelector<HTMLElement>('nav.statusbar')!, state, createVfs(content, hiddenFiles));
console.log('%cguest@jare-dev:~$ you opened devtools. respect.\nsource: https://github.com/jaredlyon/JL-website\nthere are 26 secrets in the terminal. type: secrets', 'font-family: monospace');
