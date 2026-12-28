import type { AppFactory } from '../types';
import './docs.css';

export const imageApp: AppFactory = key => {
  if (!key.startsWith('image:')) return null;
  const name = key.slice(6);
  if (!name || name === '.' || name === '..' || /[/\\?#\u0000-\u001f]/.test(name)) return null;
  const screenshot = name === 'jared-website-2025';
  return {
    key, route: `/recycle/${encodeURIComponent(name)}`, title: screenshot ? 'My 2025 Site' : `${name}.png - Image Viewer`, icon: 'image', width: 760, height: 520, resizable: true, fill: { width: 0.55, height: 0.72 },
    render() {
      const root = document.createElement('div');
      root.className = 'doc-app image-app';
      const image = document.createElement('img');
      image.src = `/recycle/${encodeURIComponent(name)}.png`;
      image.alt = screenshot ? "Screenshot of Jared's 2025 website" : name;
      const error = document.createElement('p');
      error.hidden = true;
      error.setAttribute('role', 'status');
      error.textContent = `Unable to load ${name}.png.`;
      image.addEventListener('error', () => { image.hidden = true; error.hidden = false; });
      root.append(image, error);
      return root;
    },
  };
};
