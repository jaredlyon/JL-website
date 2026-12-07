import type { AppFactory } from '../types';
import './docs.css';

const TERMINAL_URL = import.meta.env.VITE_TERMINAL_URL ?? 'https://terminal.jaredalyon.dev/';

export const terminalApp: AppFactory = key => {
  if (key !== 'terminal') return null;
  return {
    key, route: '/terminal', title: 'Terminal', icon: 'terminal', width: 760, height: 520, resizable: true, fill: { width: 0.55, height: 0.78 },
    render() {
      const root = document.createElement('div');
      root.className = 'doc-app terminal-app';
      const toolbar = document.createElement('div');
      toolbar.className = 'doc-toolbar';
      const fullscreen = document.createElement('button');
      fullscreen.type = 'button';
      fullscreen.textContent = 'Open full screen';
      fullscreen.addEventListener('click', () => { location.href = TERMINAL_URL; });
      toolbar.append(fullscreen);
      const frame = document.createElement('iframe');
      frame.src = TERMINAL_URL;
      frame.title = "Jared's terminal site";
      frame.loading = 'lazy';
      root.append(toolbar, frame);
      return root;
    },
  };
};
