import type { AppFactory } from '../types';
import './media.css';
import './notepad.css';

const STORAGE_KEY = 'waffle.notepad';

export const notepadApp: AppFactory = key => {
  if (key !== 'notepad') return null;
  return {
    key, route: '/notepad', title: 'Untitled - Notepad', icon: 'notepad', width: 480, height: 380, resizable: true,
    render(host) {
      const root = document.createElement('div');
      root.className = 'notepad-app';
      root.innerHTML = `<div class="media-menu" aria-label="Notepad menus">
        <details name="notepad-menu"><summary>File</summary><div role="menu" aria-label="File">
          <button type="button" role="menuitem">New</button>
          <button type="button" role="menuitem">Save As…</button>
          <button type="button" role="menuitem">Close</button>
        </div></details>
        <details name="notepad-menu"><summary>Edit</summary><div role="menu" aria-label="Edit">
          <button type="button" role="menuitem">Select All</button>
          <button type="button" role="menuitem" aria-keyshortcuts="F5">Time/Date <span>F5</span></button>
        </div></details>
        <input type="checkbox" id="notepad-wrap" checked><label for="notepad-wrap">Word Wrap</label>
      </div>
      <textarea aria-label="Note" spellcheck="false" wrap="soft"></textarea>
      <div class="status-bar"><p class="status-bar-field" role="status">Kept in this browser only.</p></div>`;
      const [file, edit] = root.querySelectorAll('details');
      const fileSummary = file.querySelector('summary')!;
      const [newNote, saveAs, close, selectAll, timeDate] = root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
      const textarea = root.querySelector('textarea')!;
      const wrap = root.querySelector('input')!;
      const state = root.querySelector<HTMLElement>('[role="status"]')!;
      const storageError = 'Browser storage is unavailable. Use Save As to keep a copy.';
      try { textarea.value = localStorage.getItem(STORAGE_KEY) ?? ''; } catch { state.textContent = storageError; }
      const keep = () => {
        let text = 'Kept in this browser only.';
        try { localStorage.setItem(STORAGE_KEY, textarea.value); } catch { text = storageError; }
        if (state.textContent !== text) state.textContent = text;
      };
      textarea.addEventListener('input', keep);
      wrap.addEventListener('change', () => { textarea.wrap = wrap.checked ? 'soft' : 'off'; });
      const editNote = () => {
        edit.open = false;
        textarea.focus();
      };
      const insertTime = () => {
        const now = new Date();
        editNote();
        textarea.setRangeText(`${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} ${now.toLocaleDateString()}`,
          textarea.selectionStart, textarea.selectionEnd, 'end');
        keep();
      };
      timeDate.addEventListener('click', insertTime);
      selectAll.addEventListener('click', () => { editNote(); textarea.select(); });
      newNote.addEventListener('click', () => {
        file.open = false;
        fileSummary.focus();
        if (textarea.value && !window.confirm('Clear this note? Use Save As first if you want to keep it.')) return;
        textarea.value = '';
        textarea.focus();
        keep();
      });
      saveAs.addEventListener('click', () => {
        file.open = false;
        fileSummary.focus();
        const href = URL.createObjectURL(new Blob([textarea.value], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.download = 'Untitled.txt';
        link.href = href;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      });
      close.addEventListener('click', () => host.close());
      root.addEventListener('focusout', event => {
        const menu = (event.target as HTMLElement).closest('details');
        if (menu && !menu.contains(event.relatedTarget as Node | null)) menu.open = false;
      });
      root.addEventListener('keydown', event => {
        if (event.key === 'F5' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
          event.preventDefault();
          file.open = false;
          insertTime();
          return;
        }
        const menu = (event.target as HTMLElement).closest('details');
        if (!menu || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        menu.open = true;
        const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button'));
        const current = items.findIndex(item => item === event.target);
        if (event.key === 'Home') items[0].focus();
        else if (event.key === 'End' || (event.key === 'ArrowUp' && current === -1)) items[items.length - 1].focus();
        else items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
      });
      return root;
    },
  };
};
