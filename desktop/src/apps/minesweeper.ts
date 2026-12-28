import type { AppFactory } from '../types';
import { createBoard, reveal, toggleFlag, status, type Board } from '../../../src/commands/minesweeper-logic';
import { chord } from './mines-chord';
import './media.css';
import './minesweeper.css';

const LEVELS = [
  { id: 'beginner', name: 'Beginner', width: 9, height: 9, mines: 10 },
  { id: 'intermediate', name: 'Intermediate', width: 16, height: 16, mines: 40 },
  { id: 'expert', name: 'Expert', width: 30, height: 16, mines: 99 },
] as const;
type Level = (typeof LEVELS)[number];
const MAX_CELL_SIZE = 26;
const MIN_CELL_SIZE = 18;
/** Window body that fits a level's board at the largest desktop cell size. */
const bodySize = (level: Level) => [level.width * MAX_CELL_SIZE + 58, level.height * MAX_CELL_SIZE + 204] as const;
type Times = Partial<Record<Level['id'], number>>;
const STORAGE_KEY = 'waffle.mines';

function loadSettings() {
  let level: Level = LEVELS[0];
  const times: Times = {};
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { level?: string; times?: Times } | null;
    level = LEVELS.find(item => item.id === saved?.level) ?? level;
    for (const { id } of LEVELS) {
      const seconds = saved?.times?.[id];
      if (typeof seconds === 'number' && Number.isInteger(seconds) && seconds >= 0) times[id] = seconds;
    }
  } catch { /* The game does not require storage. */ }
  return { level, times };
}

export const minesweeperApp: AppFactory = key => {
  if (key !== 'minesweeper') return null;
  let cleanup = () => {};
  const [width, height] = bodySize(loadSettings().level);
  return {
    key, route: '/minesweeper', title: 'Minesweeper', icon: 'minesweeper',
    width, height, resizable: true,
    render(host) {
      let { level, times } = loadSettings();
      const save = () => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ level: level.id, times })); }
        catch { /* Keep playing when storage is blocked. */ }
      };
      const root = document.createElement('div');
      root.className = 'minesweeper-app';
      root.innerHTML = `<div class="media-menu">
          <details><summary tabindex="0">Game</summary><div role="menu" aria-label="Game">
            <button type="button" role="menuitem" data-new>New <span>F2</span></button>
            ${LEVELS.map(item => `<button type="button" role="menuitemradio" data-level="${item.id}">${item.name}</button>`).join('')}
            <button type="button" role="menuitem" data-best>Best Times…</button>
            <button type="button" role="menuitem" data-exit>Exit</button>
          </div></details>
          ${host.phone ? '<button type="button" class="mines-flag-mode" aria-pressed="false">Flag mode</button>' : ''}
        </div>
        <div class="mines-frame">
          <div class="mines-dashboard">
            <output class="mines-led mines-left" aria-label="Mines left" aria-live="off"></output>
            <button type="button" class="mines-face" aria-label="New game"><span class="face-eyes"></span><span class="face-mouth"></span></button>
            <output class="mines-led mines-time" aria-label="Seconds elapsed" aria-live="off"></output>
          </div>
          <div class="mines-scroll" tabindex="-1"><div class="mines-board" role="group"></div></div>
        </div>
        <p class="mines-help">${host.phone ? 'Tap to uncover. Use Flag mode or hold to flag.' : 'Arrows move. Enter or Space opens. F or right-click flags. F2 starts a new game.'}</p>
        <p class="mines-status" role="status"></p>`;
      const menu = root.querySelector('details')!;
      const summary = menu.querySelector('summary')!;
      const menuItems = [...menu.querySelectorAll('button')];
      const flagMode = root.querySelector<HTMLButtonElement>('.mines-flag-mode');
      const scroller = root.querySelector<HTMLElement>('.mines-scroll')!;
      const grid = scroller.querySelector<HTMLElement>('.mines-board')!;
      const face = root.querySelector<HTMLButtonElement>('.mines-face')!;
      const counter = root.querySelector<HTMLOutputElement>('.mines-left')!;
      const clock = root.querySelector<HTMLOutputElement>('.mines-time')!;
      const help = root.querySelector<HTMLElement>('.mines-help')!;
      const message = root.querySelector<HTMLElement>('.mines-status')!;
      const events = new AbortController();
      const { signal } = events;
      let bestDialog: HTMLDialogElement | undefined;
      let board: Board | undefined;
      const flags = new Set<number>();
      let result: 'playing' | 'won' | 'lost' = 'playing';
      let startedAt = 0;
      let timer: number | undefined;
      let hold: number | undefined;
      let held = false;
      let startX = 0;
      let startY = 0;
      let cells: HTMLButtonElement[] = [];
      let active = 0;

      function fitBoard() {
        if (host.phone || !root.clientHeight) return;
        const outerHeight = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          return element.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
        };
        // Side margins (12), frame bevel and padding (22), board border (6).
        const widthFit = (root.offsetWidth - 40) / level.width;
        // offsetTop includes the menu and dashboard; 17px is the lower frame inset and both board borders.
        const height = root.clientHeight - scroller.offsetTop - 17 - outerHeight(message);
        const fit = Math.floor(Math.min(MAX_CELL_SIZE, widthFit, height / level.height));
        help.hidden = false;
        help.hidden = fit >= MIN_CELL_SIZE && fit * level.height + outerHeight(help) > height;
        root.style.setProperty('--mines-cell-size', String(Math.max(MIN_CELL_SIZE, fit)));
      }

      function closeMenu() {
        if (!menu.open) return;
        menu.open = false;
        summary.focus();
      }

      function showBestTimes() {
        const dialog = document.createElement('dialog');
        bestDialog = dialog;
        dialog.className = 'window shell-dialog mines-best';
        dialog.setAttribute('aria-label', 'Best Times');
        dialog.setAttribute('aria-modal', 'true');
        dialog.innerHTML = `<div class="title-bar"><div class="title-bar-text">Best Times</div></div>
          <div class="window-body"><table><tbody>${LEVELS.map(item =>
            `<tr><th scope="row">${item.name}</th><td></td></tr>`).join('')}</tbody></table></div>
          <form method="dialog" class="dialog-buttons"><button type="button">Reset</button><button autofocus>OK</button></form>`;
        const values = dialog.querySelectorAll('td');
        const showTimes = () => LEVELS.forEach(({ id }, index) => {
          values[index].textContent = times[id] === undefined ? 'No time yet' : `${times[id]} s`;
        });
        dialog.querySelector('button')!.addEventListener('click', () => {
          times = {};
          save();
          showTimes();
        });
        dialog.addEventListener('close', () => {
          dialog.remove();
          bestDialog = undefined;
          if (summary.isConnected) summary.focus();
        }, { once: true });
        showTimes();
        document.body.append(dialog);
        dialog.showModal();
      }

      function clearHold() {
        window.clearTimeout(hold);
        hold = undefined;
      }

      function paintFace() {
        face.dataset.state = result === 'won' ? 'cool' : result === 'lost' ? 'dead' : 'normal';
        face.setAttribute('aria-label', result === 'won' ? 'You won. New game' : result === 'lost' ? 'Game over. New game' : 'New game');
      }

      function paint() {
        let remaining: number = level.mines;
        cells.forEach((button, index) => {
          const cell = board?.cells[index];
          const flagged = cell?.flagged ?? flags.has(index);
          if (flagged) remaining -= 1;
          const mine = result === 'lost' && cell?.mine;
          const wrong = result === 'lost' && flagged && !cell?.mine;
          const showFlag = flagged || (result === 'won' && cell?.mine);
          const exploded = mine && cell?.revealed;
          const number = cell?.revealed && !mine ? cell.adjacent : 0;
          const label = mine ? (exploded ? 'Exploded mine' : 'Mine') : wrong ? 'Incorrect flag' :
            showFlag ? 'Flagged' : number ? `${number} adjacent mines` : cell?.revealed ? 'Empty' : 'Covered';
          const disabled = String(result !== 'playing' || label === 'Empty');
          if (button.getAttribute('aria-disabled') !== disabled) button.setAttribute('aria-disabled', disabled);
          const name = `Row ${Math.floor(index / level.width) + 1}, column ${index % level.width + 1}: ${label}`;
          if (button.getAttribute('aria-label') === name) return;
          button.setAttribute('aria-label', name);
          button.classList.toggle('is-revealed', Boolean(cell?.revealed || mine || wrong));
          button.classList.toggle('is-exploded', Boolean(exploded));
          button.textContent = number ? String(number) : '';
          if (number) button.dataset.number = String(number);
          else delete button.dataset.number;
          if (mine || showFlag) {
            const glyph = document.createElement('span');
            glyph.className = mine ? 'mine-glyph' : wrong ? 'flag-glyph wrong-flag' : 'flag-glyph';
            glyph.setAttribute('aria-hidden', 'true');
            button.append(glyph);
          }
        });
        const digits = String(Math.abs(remaining)).padStart(remaining < 0 ? 2 : 3, '0');
        counter.textContent = result === 'won' ? '000' : remaining < 0 ? `-${digits}` : digits;
      }

      function updateClock() {
        const seconds = Math.floor((performance.now() - startedAt) / 1000);
        clock.textContent = String(Math.min(999, seconds)).padStart(3, '0');
        return seconds;
      }

      function finishTurn(current: Board) {
        result = status(current);
        if (result !== 'playing') {
          window.clearInterval(timer);
          const seconds = updateClock();
          const best = times[level.id];
          if (result === 'lost') message.textContent = 'That was a mine. Try a new game.';
          else {
            host.egg('minesweeper-win');
            if (best === undefined || seconds < best) {
              times[level.id] = seconds;
              save();
              message.textContent = `Minefield cleared. New best time: ${seconds} s.`;
            } else message.textContent = 'Minefield cleared.';
          }
          paintFace();
        }
        paint();
      }

      function flag(index: number) {
        if (result !== 'playing' || board?.cells[index].revealed) return;
        if (board) toggleFlag(board, index % level.width, Math.floor(index / level.width));
        else if (!flags.delete(index)) flags.add(index);
        paint();
      }

      function uncover(index: number) {
        if (result !== 'playing' || flags.has(index) || board?.cells[index].flagged) return;
        const { width, height, mines } = level;
        const x = index % width;
        const y = Math.floor(index / width);
        if (!board) {
          // Prefer a clear region; every attempt keeps the opener safe.
          const safe: [number, number] = [x, y];
          let tries = 0;
          do board = createBoard(width, height, mines, Math.random, safe);
          while (++tries < 200 && board.cells[index].adjacent !== 0);
          for (const marked of flags) toggleFlag(board, marked % width, Math.floor(marked / width));
          flags.clear();
          startedAt = performance.now();
          timer = window.setInterval(updateClock, 1000);
        }
        if (board.cells[index].revealed) {
          if (!chord(board, index)) return;
        } else reveal(board, x, y);
        finishTurn(board);
      }

      function reset() {
        closeMenu();
        clearHold();
        window.clearInterval(timer);
        board = undefined;
        flags.clear();
        result = 'playing';
        held = false;
        clock.textContent = '000';
        message.textContent = `Find the ${level.mines} mines.`;
        if (cells.length !== level.width * level.height) {
          radios.forEach(button => button.setAttribute('aria-checked', String(button.dataset.level === level.id)));
          active = 0;
          grid.style.setProperty('--mines-columns', String(level.width));
          grid.setAttribute('aria-label', `Minesweeper board, ${level.height} rows and ${level.width} columns`);
          cells = Array.from({ length: level.width * level.height }, (_, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'mines-cell';
            button.dataset.cell = String(index);
            button.tabIndex = index === active ? 0 : -1;
            return button;
          });
          grid.replaceChildren(...cells);
          scroller.scrollTo(0, 0);
        }
        paintFace();
        paint();
      }

      function cellIndex(event: Event) {
        const cell = (event.target as Element).closest<HTMLButtonElement>('[data-cell]');
        return cell ? Number(cell.dataset.cell) : -1;
      }

      function setActive(index: number) {
        if (index === active) return;
        cells[active].tabIndex = -1;
        cells[index].tabIndex = 0;
        active = index;
      }

      const radios = menu.querySelectorAll<HTMLButtonElement>('[data-level]');
      radios.forEach((button, index) => button.addEventListener('click', () => {
        if (level === LEVELS[index]) { closeMenu(); return; }
        level = LEVELS[index];
        save();
        reset();
        host.resize(...bodySize(level));
        fitBoard();
      }, { signal }));
      face.addEventListener('click', reset, { signal });
      menu.querySelector('[data-new]')!.addEventListener('click', reset, { signal });
      menu.querySelector('[data-best]')!.addEventListener('click', () => { closeMenu(); showBestTimes(); }, { signal });
      menu.querySelector('[data-exit]')!.addEventListener('click', () => { closeMenu(); host.close(); }, { signal });
      flagMode?.addEventListener('click', () => {
        flagMode.setAttribute('aria-pressed', String(flagMode.getAttribute('aria-pressed') !== 'true'));
      }, { signal });
      root.addEventListener('keydown', event => {
        if (event.key === 'F2') { event.preventDefault(); reset(); }
        else if (event.key === 'Escape' && menu.open) { event.preventDefault(); closeMenu(); }
      }, { signal });
      menu.addEventListener('focusout', event => {
        if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) menu.open = false;
      }, { signal });
      menu.addEventListener('keydown', event => {
        if (!menu.open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const last = menuItems.length - 1;
        const index = menuItems.findIndex(item => item === document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? last :
          event.key === 'ArrowDown' ? (index + 1) % menuItems.length : index <= 0 ? last : index - 1;
        event.preventDefault();
        menuItems[next].focus();
      }, { signal });
      grid.addEventListener('focusin', event => {
        const index = cellIndex(event);
        if (index !== -1) setActive(index);
      }, { signal });
      grid.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const index = cellIndex(event);
        if (index === -1) return;
        if (event.key === 'Enter' || event.key === ' ' || event.key.toLowerCase() === 'f') {
          event.preventDefault();
          if (!event.repeat) {
            if (event.key.toLowerCase() === 'f') flag(index);
            else uncover(index);
          }
          return;
        }
        const { width } = level;
        let next = index;
        switch (event.key) {
          case 'ArrowLeft': if (index % width > 0) next -= 1; break;
          case 'ArrowRight': if (index % width < width - 1) next += 1; break;
          case 'ArrowUp': if (index >= width) next -= width; break;
          case 'ArrowDown': if (index + width < cells.length) next += width; break;
          default: return;
        }
        event.preventDefault();
        if (next !== index) cells[next].focus();
      }, { signal });
      grid.addEventListener('click', event => {
        const index = cellIndex(event);
        if (index === -1 || (held && event.detail > 0)) return;
        setActive(index);
        if (flagMode?.getAttribute('aria-pressed') === 'true' && !board?.cells[index].revealed) flag(index);
        else uncover(index);
      }, { signal });
      grid.addEventListener('contextmenu', event => {
        event.preventDefault();
        const index = cellIndex(event);
        if (index === -1) return;
        if (event instanceof PointerEvent && (event.pointerType === 'touch' || event.pointerType === 'pen')) {
          if (held) return;
          clearHold();
          held = true;
        }
        flag(index);
      }, { signal });
      grid.addEventListener('pointerdown', event => {
        const index = cellIndex(event);
        if (index === -1 || !event.isPrimary) return;
        held = false;
        clearHold();
        if (event.button !== 0 || result !== 'playing') return;
        face.dataset.state = 'worried';
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          startX = event.clientX;
          startY = event.clientY;
          cells[index].setPointerCapture(event.pointerId);
          hold = window.setTimeout(() => {
            hold = undefined;
            held = true;
            flag(index);
          }, 450);
        }
      }, { signal });
      grid.addEventListener('pointermove', event => {
        if (event.isPrimary && hold !== undefined && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) {
          clearHold();
          held = true;
        }
      }, { signal });
      const release = () => {
        clearHold();
        if (face.dataset.state === 'worried') face.dataset.state = 'normal';
      };
      document.addEventListener('pointerup', release, { signal });
      document.addEventListener('pointercancel', release, { signal });
      window.addEventListener('blur', release, { signal });
      reset();
      const observer = host.phone ? undefined : new ResizeObserver(fitBoard);
      observer?.observe(root);
      observer?.observe(message);
      cleanup = () => {
        observer?.disconnect();
        clearHold();
        window.clearInterval(timer);
        bestDialog?.remove();
        events.abort();
      };
      return root;
    },
    destroy() { cleanup(); },
  };
};
