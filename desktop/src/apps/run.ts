import { iconUrl, type AppFactory } from '../types';
import { messageBox } from '../dialog';
import { PROJECTS } from '../projects';
import './docs.css';

const commands = new Map<string, string>([
  ['about', 'doc:about'], ['resume', 'doc:resume'], ['work', 'doc:work'],
  ['school', 'doc:school'], ['education', 'doc:school'], ['projects', 'folder:projects'],
  ['hobbies', 'folder:fun'], ['skills', 'skills'], ['contact', 'contact'],
  ['outlook', 'contact'], ['msimn', 'contact'], ['ie', 'ie'], ['iexplore', 'ie'],
  ['winamp', 'winamp'], ['minesweeper', 'minesweeper'], ['winmine', 'minesweeper'],
  ['notepad', 'notepad'], ['gallery', 'gallery'], ['photos', 'photos'],
  ['films', 'films'], ['mplayer2', 'films'], ['defrag', 'defrag'], ['sysmon', 'sysmon'], ['terminal', 'terminal'],
  ['cmd', 'terminal'], ['command', 'terminal'], ['computer', 'computer'],
  ['display', 'display'], ['desk.cpl', 'display'], ['find', 'find'], ['help', 'help'],
  ...PROJECTS.map(project => [project.run, `doc:${project.slug}`] as [string, string]),
]);
const jokes = new Map([
  ['sudo', 'Waffle 98 does not believe in sudo. Try asking nicely.'],
  ['format c:', 'Formatting refused. You still need those files.'],
  ['coffee', 'Out of coffee. Please insert coffee and press any key.'],
  ['rm -rf /', 'Request refused. The recycle bin has enough responsibility already.'],
]);

export const runApp: AppFactory = key => {
  if (key !== 'run') return null;
  return {
    key, route: '/run', title: 'Run', icon: 'run', width: 360, height: 150, resizable: false,
    render(host) {
      const root = document.createElement('form');
      root.className = 'doc-app run-app';
      root.innerHTML = '<div class="run-intro"><img width="32" height="32" alt=""><p>Type the name of a program, folder, document, or Internet resource, and Waffle 98 will open it for you.</p></div><label class="run-field">Open: <input type="text" list="run-commands" autocomplete="off" autofocus></label><datalist id="run-commands"></datalist><div class="run-buttons"><button type="submit" class="default" disabled>OK</button><button type="button" class="run-cancel">Cancel</button><button type="button" disabled>Browse…</button></div>';
      root.querySelector('img')!.src = iconUrl('run');
      const input = root.querySelector('input')!;
      const ok = root.querySelector<HTMLButtonElement>('[type="submit"]')!;
      const list = root.querySelector('datalist')!;
      let history: string[] = [];
      try {
        const saved: unknown = JSON.parse(localStorage.getItem('waffle.runHistory') ?? '[]');
        if (Array.isArray(saved)) history = saved.filter((entry): entry is string => typeof entry === 'string' && !!entry.trim()).slice(0, 8);
      } catch { /* Storage may be unavailable or contain an older, invalid value. */ }
      for (const command of new Set([...history, ...commands.keys(), ...jokes.keys()])) {
        const option = document.createElement('option');
        option.value = command;
        list.append(option);
      }
      input.addEventListener('input', () => { ok.disabled = !input.value.trim(); });
      input.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        host.close();
      });
      root.querySelector('.run-cancel')!.addEventListener('click', () => host.close());
      root.addEventListener('submit', event => {
        event.preventDefault();
        const value = input.value.trim();
        if (!value) return;
        const command = value.toLowerCase().replace(/\.(exe|doc)$/, '');
        const target = commands.get(command);
        const external = /^https?:\/\//i.test(value);
        const joke = jokes.get(command);
        if (!target && !external) {
          if (joke) {
            host.egg('run');
            void messageBox({ title: 'Run', text: joke, icon: command === 'format c:' || command === 'rm -rf /' ? 'warning' : 'info' });
          } else {
            void messageBox({ icon: 'error', title: value, text: `Cannot find the file '${value}' (or one of its components). Make sure the path and filename are correct and that all required libraries are available.` });
          }
          return;
        }
        history = [value, ...history.filter(entry => entry.toLowerCase() !== value.toLowerCase())].slice(0, 8);
        try { localStorage.setItem('waffle.runHistory', JSON.stringify(history)); }
        catch { /* Opening a program must still work when browser storage is blocked. */ }
        host.close();
        if (external) host.openExternal(value);
        else host.open(target!);
      });
      return root;
    },
  };
};
