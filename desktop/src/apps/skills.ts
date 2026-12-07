import { iconUrl, type AppFactory } from '../types';
import { messageBox } from '../dialog';
import './docs.css';

export const skillsApp: AppFactory = (key, content) => {
  if (key !== 'skills') return null;
  const groups = Array.from(content.docs.get('skills')?.node.querySelectorAll('dt') ?? [], dt => ({ name: dt.textContent ?? '', text: dt.nextElementSibling?.textContent ?? '' }));
  return {
    key, route: '/skills', title: 'Add/Remove Programs Properties', icon: 'control-panel', width: 460, height: 440, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = 'doc-app properties-app skills-app';
      root.innerHTML = '<menu role="tablist" aria-label="Programs"><li role="tab" aria-selected="true"><a href="#">Install/Uninstall</a></li></menu><div class="properties-panel" role="tabpanel" aria-label="Install/Uninstall"><p>The following software is installed on Jared. To remove a program, ask nicely.</p><div class="skills-list" role="listbox" aria-label="Installed software"></div><div class="skills-description sunken-panel" aria-live="polite"></div><div class="doc-buttons"><button type="button">Add/Remove...</button></div></div><div class="doc-buttons"><button type="button">OK</button></div>';
      root.querySelector('a')!.addEventListener('click', event => event.preventDefault());
      const list = root.querySelector<HTMLElement>('.skills-list')!;
      const description = root.querySelector<HTMLElement>('.skills-description')!;
      let selected = 0;
      const select = (index: number, focus: boolean) => {
        selected = index;
        Array.from(list.children).forEach((element, i) => {
          const option = element as HTMLElement;
          option.setAttribute('aria-selected', String(i === index));
          option.tabIndex = i === index ? 0 : -1;
          if (focus && i === index) option.focus();
        });
        description.textContent = groups[index]?.text ?? '';
      };
      groups.forEach((group, index) => {
        const option = document.createElement('div');
        option.setAttribute('role', 'option');
        const icon = document.createElement('img');
        icon.src = iconUrl('control-panel');
        icon.alt = '';
        icon.width = icon.height = 16;
        option.append(icon, document.createTextNode(group.name));
        option.addEventListener('click', () => select(index, true));
        option.addEventListener('keydown', event => {
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            select(event.key === 'Home' ? 0 : event.key === 'End' ? groups.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + groups.length) % groups.length, true);
          }
        });
        list.append(option);
      });
      select(0, false);
      const [remove, ok] = root.querySelectorAll('button');
      remove.disabled = groups.length === 0;
      remove.addEventListener('click', () => { void messageBox({ title: 'Add/Remove Programs', text: `Uninstalling ${groups[selected].name} would void the warranty.` }); });
      ok.addEventListener('click', () => host.close());
      return root;
    },
  };
};
