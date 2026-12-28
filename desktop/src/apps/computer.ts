import { iconUrl, type AppFactory } from '../types';
import { eggs } from '../eggs';
import { messageBox } from '../dialog';
import { wireContent } from './wordpad';
import './docs.css';
import './computer.css';

/** Device Manager: each computer and its parts, as [kind, part]. */
const MACHINES: ReadonlyArray<{ name: string; parts: ReadonlyArray<readonly [string, string]>; link?: readonly [string, string] }> = [
  { name: 'waffle', parts: [
    ['System', 'NVIDIA DGX Spark'],
    ['Processor and graphics', 'GB10 Grace Blackwell'],
    ['Memory', '128 GB unified'],
    ['Network', '200 Gb/s direct cable to boysen'],
    ['Job', 'Runs my coding agents and dev containers'],
  ] },
  { name: 'boysen', parts: [
    ['System', 'NVIDIA DGX Spark'],
    ['Processor and graphics', 'GB10 Grace Blackwell'],
    ['Memory', '128 GB unified'],
    ['Network', '200 Gb/s direct cable to waffle'],
    ['Job', 'Serves local models and takes the heavy GPU jobs'],
  ] },
  { name: 'My PC (2025 rebuild)', parts: [
    ['Processor', 'AMD Ryzen 7 7800X3D'],
    ['Graphics', 'Gigabyte AERO OC GeForce RTX 5070 12 GB'],
    ['Memory', 'G.Skill Trident Z5 RGB 32 GB DDR5-6400'],
    ['Motherboard', 'ASUS ROG Strix B850-A Gaming WiFi'],
    ['Disk drives', '4 × Samsung 990 Pro 2 TB'],
    ['Cooling', 'NZXT Kraken Elite 360 RGB, Lian Li Uni Fan SL-Infinity and P28'],
    ['Case', 'HYTE Y70 Touch Infinite'],
    ['Power supply', 'Corsair RM1000x 1000 W'],
  ], link: ['See the build on PCPartPicker', 'https://pcpartpicker.com/b/tw6rxr'] },
];

export const computerApp: AppFactory = (key, content) => {
  if (key !== 'computer') return null;
  let unsubscribe = () => {};
  return {
    key, route: '/computer', title: 'System Properties', icon: 'computer', width: 420, height: 500, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app properties-app';
      root.innerHTML = `<menu role="tablist" aria-label="System Properties">
          <button type="button" role="tab" id="system-tab-0" aria-controls="system-panel-0">General</button>
          <button type="button" role="tab" id="system-tab-1" aria-controls="system-panel-1">Device Manager</button>
        </menu>
        <div class="properties-panel" role="tabpanel" id="system-panel-0" aria-labelledby="system-tab-0"><div class="system-layout"><div class="system-monitor" aria-hidden="true"><div><img src="${iconUrl('waffle')}" alt="" width="64" height="64"></div></div><div class="system-facts"><p>System:<br>Waffle 98<br>Second Edition</p><p class="system-registration"></p><p>Computer:</p><dl></dl><p class="system-secrets" aria-live="polite"></p></div></div></div>
        <div class="properties-panel" role="tabpanel" id="system-panel-1" aria-labelledby="system-tab-1" tabindex="0"><ul class="device-tree"></ul></div>
        <div class="doc-buttons"><button type="button">Resume</button><button type="button">Credits</button><button type="button">OK</button></div>`;
      const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      const panels = [...root.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
      const choose = (index: number) => {
        tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
        panels.forEach((panel, i) => { panel.hidden = i !== index; });
      };
      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => choose(index));
        tab.addEventListener('keydown', event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          choose(1 - index);
          tabs[1 - index].focus();
        });
      });
      choose(0);

      const registration = root.querySelector('.system-registration')!;
      registration.append('Registered to:', document.createElement('br'), 'Jared Lyon', document.createElement('br'));
      const role = content.facts.find(([label]) => label === 'Role');
      if (role) registration.append(role[1].textContent ?? '');
      const dl = root.querySelector('dl')!;
      for (const label of ['GPU', 'School', 'Location', 'Focus', 'Uptime', 'Packages']) {
        const fact = content.facts.find(([name]) => name === label);
        if (!fact) continue;
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        dt.textContent = `${label}:`;
        row.append(dt, fact[1].cloneNode(true));
        dl.append(row);
      }

      const tree = root.querySelector<HTMLElement>('.device-tree')!;
      for (const { name, parts, link } of MACHINES) {
        const item = document.createElement('li');
        item.innerHTML = `<details open><summary><img src="${iconUrl('computer')}" alt="" width="16" height="16"></summary><ul></ul></details>`;
        item.querySelector('summary')!.append(name);
        const list = item.querySelector('ul')!;
        for (const [kind, part] of parts) {
          const row = document.createElement('li');
          const label = document.createElement('b');
          label.textContent = `${kind}: `;
          row.append(label, part);
          list.append(row);
        }
        if (link) {
          const row = document.createElement('li');
          const anchor = document.createElement('a');
          [anchor.textContent, anchor.href] = link;
          anchor.target = '_blank';
          row.append(anchor);
          list.append(row);
        }
        tree.append(item);
      }
      wireContent(tree, host);

      const secrets = root.querySelector('.system-secrets')!;
      const update = () => {
        secrets.textContent = `Secrets found: ${eggs.count()} of ${eggs.total}`;
        if (eggs.count() < eggs.total) return;
        const reward = document.createElement('button');
        reward.type = 'button';
        reward.textContent = 'Display Properties';
        reward.addEventListener('click', () => host.open('display'));
        secrets.append(document.createElement('br'), 'All secrets found. There is a new wallpaper in ', reward);
      };
      update();
      unsubscribe = eggs.onChange(update);
      const [resume, credits, ok] = root.querySelectorAll<HTMLButtonElement>('.doc-buttons button');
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
