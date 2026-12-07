import { iconUrl, type AppFactory } from '../types';
import { eggs } from '../eggs';
import { messageBox } from '../dialog';
import './docs.css';

export const computerApp: AppFactory = (key, content) => {
  if (key !== 'computer') return null;
  let unsubscribe = () => {};
  return {
    key, route: '/computer', title: 'System Properties', icon: 'computer', width: 420, height: 440, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app properties-app';
      root.innerHTML = '<menu role="tablist" aria-label="System Properties"><li role="tab" aria-selected="true"><a href="#">General</a></li></menu><div class="properties-panel" role="tabpanel" aria-label="General"><div class="system-layout"><div class="system-monitor" aria-hidden="true"><div></div></div><div class="system-facts"><p>System:<br>Waffle 98<br>Second Edition</p><p class="system-registration"></p><dl></dl><p class="system-secrets" aria-live="polite"></p></div></div></div><div class="doc-buttons"><button type="button">Resume</button><button type="button">Credits</button><button type="button">OK</button></div>';
      root.querySelector('a')!.addEventListener('click', event => event.preventDefault());
      const icon = document.createElement('img');
      icon.src = iconUrl('waffle');
      icon.alt = '';
      icon.width = icon.height = 64;
      root.querySelector('.system-monitor > div')!.append(icon);
      const registration = root.querySelector('.system-registration')!;
      registration.append(document.createTextNode('Registered to:'), document.createElement('br'), document.createTextNode('Jared Lyon'), document.createElement('br'));
      const role = content.facts.find(([label]) => label === 'Role');
      if (role) registration.append(document.createTextNode(role[1].textContent ?? ''));
      const dl = root.querySelector('dl')!;
      const caption = document.createElement('p');
      caption.textContent = 'Computer:';
      dl.before(caption);
      for (const label of ['GPU', 'School', 'Location', 'Focus', 'Uptime', 'Packages']) {
        const fact = content.facts.find(([name]) => name === label);
        if (!fact) continue;
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        dt.textContent = `${label}:`;
        row.append(dt, fact[1].cloneNode(true));
        dl.append(row);
      }
      const update = () => { root.querySelector('.system-secrets')!.textContent = `Secrets found: ${eggs.count()} of ${eggs.total}`; };
      update();
      unsubscribe = eggs.onChange(update);
      const [resume, credits, ok] = root.querySelectorAll('button');
      resume.addEventListener('click', () => host.open('doc:resume'));
      credits.addEventListener('click', () => {
        const lines = [
          'W95FA by FontsArena (SIL OFL 1.1)', '98.css by Jordan Scales (MIT)',
          'herdr-sfmta art by Jared Lyon (CC BY 4.0)',
          ...Array.from(content.credits?.querySelectorAll('p') ?? [], p => p.textContent ?? ''),
        ];
        void messageBox({ title: 'Credits', text: lines.join('\n\n') });
      });
      ok.addEventListener('click', () => host.close());
      return root;
    },
    destroy() { unsubscribe(); },
  };
};
