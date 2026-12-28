import { DEFAULT_DISPLAY, type DisplaySettings, type SchemeId, type BackgroundId, type SaverId, type AppFactory } from './types';
import { runScreensaver } from './screensaver';
import { eggs } from './eggs';

const schemes: Array<[SchemeId, string]> = [['standard', 'Waffle Standard'], ['high-contrast', 'High Contrast Black'], ['eggplant', 'Eggplant'], ['rainy-day', 'Rainy Day']];
const backgrounds: Array<[BackgroundId, string]> = [['baker', 'Baker Beach'], ['neowise', 'Neowise'], ['teal', '(None)'], ['clouds', 'Clouds'], ['waffle', 'Waffle'], ['fog', 'Fog']];
const savers: Array<[SaverId, string]> = [['off', '(None)'], ['pond', 'Koi Pond'], ['fireworks', 'Fireworks over the Bay'], ['beach', 'Baker Beach'], ['rose', 'Rose'], ['jellyfish', 'Jellyfish'], ['currents', 'Currents'], ['sakura', 'Cherry Blossom']];
const waits = [1, 2, 5, 10] as const;
/** Neowise is the reward for finding every secret, so it stays out of the list until then. */
const unlocked = () => backgrounds.filter(([id]) => id !== 'neowise' || eggs.count() === eggs.total);

export function readDisplay(): DisplaySettings {
  const settings = { ...DEFAULT_DISPLAY };
  try {
    const scheme = schemes.find(([id]) => id === localStorage.getItem('waffle.scheme'));
    const background = unlocked().find(([id]) => id === localStorage.getItem('waffle.wallpaper'));
    // every visitor used to have 'on' stored for them, so it means the default, not a choice of Currents
    const saver = savers.find(([id]) => id === localStorage.getItem('waffle.saver'));
    const minutes = waits.find(value => String(value) === localStorage.getItem('waffle.saverMinutes'));
    if (scheme) settings.scheme = scheme[0];
    if (background) settings.background = background[0];
    if (saver) settings.saver = saver[0];
    if (minutes) settings.saverMinutes = minutes;
  } catch { /* Use defaults when storage is blocked. */ }
  return settings;
}

export function applyDisplay(s: DisplaySettings): void {
  const html = document.documentElement;
  for (const name of [...html.classList]) if (name.startsWith('scheme-') || name.startsWith('bg-')) html.classList.remove(name);
  html.classList.add(`scheme-${s.scheme}`, `bg-${s.background}`);
  try {
    localStorage.setItem('waffle.scheme', s.scheme);
    localStorage.setItem('waffle.wallpaper', s.background);
    localStorage.setItem('waffle.saver', s.saver);
    localStorage.setItem('waffle.saverMinutes', String(s.saverMinutes));
  } catch { /* The current desktop still reflects the user's selection. */ }
  window.dispatchEvent(new Event('waffle:display'));
}

export const displayApp: AppFactory = key => {
  if (key !== 'display') return null;
  return {
    key, route: '/display', title: 'Display Properties', icon: 'display', width: 400, height: 360, resizable: false,
    render(host) {
      let draft = readDisplay();
      const choices = unlocked();
      const body = document.createElement('div');
      body.className = 'display-properties';
      body.setAttribute('role', 'dialog');
      body.setAttribute('aria-label', 'Display Properties');
      const tabs = document.createElement('menu');
      tabs.setAttribute('role', 'tablist');
      tabs.setAttribute('aria-label', 'Display settings');
      const page = document.createElement('article');
      page.className = 'display-page';
      const monitor = document.createElement('div');
      monitor.className = 'display-monitor';
      monitor.setAttribute('aria-label', 'Display preview');
      const screen = document.createElement('div');
      const sample = document.createElement('div');
      sample.className = 'display-sample';
      sample.innerHTML = '<strong>Active Window</strong><span>Waffle 98</span>';
      screen.append(sample); monitor.append(screen);
      page.append(monitor);
      const panels: HTMLElement[] = [];
      const tabButtons: HTMLButtonElement[] = [];
      const updatePreview = () => {
        screen.className = `display-preview-screen scheme-${draft.scheme} bg-${draft.background}`;
      };
      const makeSelect = (labelText: string, id: string, options: ReadonlyArray<readonly [string, string]>, value: string) => {
        const row = document.createElement('div');
        row.className = 'display-field';
        const label = document.createElement('label');
        label.htmlFor = id; label.textContent = labelText;
        const select = document.createElement('select');
        select.id = id;
        for (const [optionValue, text] of options) select.add(new Option(text, optionValue));
        select.value = value;
        row.append(label, select);
        return { row, select };
      };
      const chooseTab = (index: number) => {
        panels.forEach((panel, i) => { panel.hidden = i !== index; });
        tabButtons.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
      };
      for (const [index, name] of ['Background', 'Appearance', 'Screen Saver'].entries()) {
        const tab = document.createElement('button');
        tab.type = 'button'; tab.textContent = name;
        tab.id = `display-tab-${index}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', `display-panel-${index}`);
        tab.addEventListener('click', () => chooseTab(index));
        tab.addEventListener('keydown', event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
          chooseTab(next); tabButtons[next]!.focus();
        });
        const panel = document.createElement('div');
        panel.id = `display-panel-${index}`;
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        panel.className = 'display-panel';
        tabs.append(tab); tabButtons.push(tab);
        page.append(panel); panels.push(panel);
      }
      const backgroundRow = document.createElement('div');
      backgroundRow.className = 'display-field wallpaper-field';
      const backgroundLabel = document.createElement('span');
      backgroundLabel.id = 'display-background-label';
      backgroundLabel.textContent = 'Wallpaper:';
      const backgroundList = document.createElement('div');
      backgroundList.id = 'display-background';
      backgroundList.tabIndex = 0;
      backgroundList.setAttribute('role', 'listbox');
      backgroundList.setAttribute('aria-labelledby', backgroundLabel.id);
      const backgroundOptions: HTMLElement[] = [];
      const chooseBackground = (index: number) => {
        draft.background = choices[index]![0];
        backgroundOptions.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
        backgroundList.setAttribute('aria-activedescendant', backgroundOptions[index]!.id);
        updatePreview();
      };
      choices.forEach(([id, label], index) => {
        const option = document.createElement('div');
        option.id = `display-background-${id}`;
        option.setAttribute('role', 'option');
        option.textContent = label;
        option.addEventListener('click', () => { chooseBackground(index); backgroundList.focus(); });
        backgroundOptions.push(option);
        backgroundList.append(option);
      });
      backgroundList.addEventListener('keydown', event => {
        const index = choices.findIndex(([id]) => id === draft.background);
        let next = index;
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = Math.max(0, index - 1);
        else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = Math.min(choices.length - 1, index + 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = choices.length - 1;
        else return;
        event.preventDefault();
        chooseBackground(next);
      });
      chooseBackground(choices.findIndex(([id]) => id === draft.background));
      backgroundRow.append(backgroundLabel, backgroundList);
      panels[0]!.append(backgroundRow);
      const appearance = makeSelect('Color scheme:', 'display-scheme', schemes, draft.scheme);
      appearance.select.addEventListener('change', () => {
        draft.scheme = schemes.find(([id]) => id === appearance.select.value)![0]; updatePreview();
      });
      panels[1]!.append(appearance.row);
      const saver = makeSelect('Screen saver:', 'display-saver', savers, draft.saver);
      const wait = makeSelect('Wait:', 'display-saver-wait', waits.map(value => [String(value), `${value} minutes`]), String(draft.saverMinutes));
      const preview = document.createElement('button');
      preview.textContent = 'Preview'; preview.type = 'button';
      preview.addEventListener('click', () => { if (draft.saver !== 'off') runScreensaver(draft.saver); });
      const updateSaver = () => { wait.select.disabled = preview.disabled = draft.saver === 'off'; };
      saver.select.addEventListener('change', () => { draft.saver = savers.find(([id]) => id === saver.select.value)![0]; updateSaver(); });
      wait.select.addEventListener('change', () => { draft.saverMinutes = waits.find(value => String(value) === wait.select.value)!; });
      panels[2]!.append(saver.row, wait.row, preview);
      const note = document.createElement('p');
      note.className = 'display-saver-note';
      note.textContent = host.phone || host.reducedMotion ? 'Automatic screen saving is disabled on phones and with reduced motion. Preview is available on request.' : 'The screen saver starts when the desktop is idle. Move the mouse or press a key to return.';
      panels[2]!.append(note);
      const buttons = document.createElement('div');
      buttons.className = 'dialog-buttons';
      for (const label of ['OK', 'Cancel', 'Apply']) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = label;
        button.addEventListener('click', () => {
          if (label !== 'Cancel') { applyDisplay(draft); draft = { ...draft }; }
          if (label !== 'Apply') host.close();
        });
        buttons.append(button);
      }
      body.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !event.ctrlKey) { event.preventDefault(); event.stopPropagation(); host.close(); }
        if (event.key !== 'Tab') return;
        const focusable = [...body.querySelectorAll<HTMLElement>('button:not(:disabled), select:not(:disabled), [role="listbox"]')].filter(element => element.tabIndex >= 0 && !element.closest('[hidden]'));
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      });
      body.append(tabs, page, buttons);
      chooseTab(0); updatePreview(); updateSaver();
      return body;
    },
  };
};
