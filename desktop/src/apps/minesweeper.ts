import type { AppFactory } from '../types';
import { createBoard, reveal, toggleFlag, status, type Board } from '../../../src/commands/minesweeper-logic';
import './media.css';

export const minesweeperApp: AppFactory = key => {
  if (key !== 'minesweeper') return null;
  let cleanup = () => {};
  return {
    key, route: '/minesweeper', title: 'Minesweeper', icon: 'minesweeper',
    width: 292, height: 420, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = 'minesweeper-app';
      root.innerHTML = `<div class="media-menu"><details><summary>Game</summary><div role="menu"><button type="button" role="menuitem" data-new>New <span>F2</span></button><button type="button" role="menuitem" data-exit>Exit</button></div></details></div>
        <div class="mines-frame"><div class="mines-dashboard"><output class="mines-led mines-left" aria-label="Mines left">010</output><button type="button" class="mines-face" data-state="normal" aria-label="New game"><span class="face-eyes"></span><span class="face-mouth"></span></button><output class="mines-led mines-time" aria-label="Seconds elapsed">000</output></div><div class="mines-board" role="group" aria-label="Minesweeper board, nine rows and nine columns"></div></div>
        <p class="mines-help">Right-click or hold to flag. F2 starts a new game.</p><p class="mines-status" role="status">Find the 10 mines.</p>`;
      const grid = root.querySelector<HTMLElement>('.mines-board')!;
      const face = root.querySelector<HTMLButtonElement>('.mines-face')!;
      const counter = root.querySelector<HTMLOutputElement>('.mines-left')!;
      const clock = root.querySelector<HTMLOutputElement>('.mines-time')!;
      const message = root.querySelector<HTMLElement>('.mines-status')!;
      const events = new AbortController();
      const { signal } = events;
      let board: Board | undefined;
      const flags = new Set<number>();
      let result: 'playing' | 'won' | 'lost' = 'playing';
      let startedAt = 0;
      let timer: number | undefined;
      let hold: number | undefined;
      let held = false;
      let startX = 0;
      let startY = 0;
      const cells = Array.from({ length: 81 }, (_, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mines-cell';
        button.dataset.cell = String(index);
        grid.append(button);
        return button;
      });

      function clearHold() {
        window.clearTimeout(hold);
        hold = undefined;
      }

      function paint() {
        const flagged = board ? board.cells.filter(cell => cell.flagged).length : flags.size;
        const remaining = 10 - flagged;
        counter.textContent = remaining < 0 ? `-${Math.abs(remaining).toString().padStart(2, '0')}` : remaining.toString().padStart(3, '0');
        face.dataset.state = result === 'won' ? 'cool' : result === 'lost' ? 'dead' : 'normal';
        face.setAttribute('aria-label', `${result === 'won' ? 'You won' : result === 'lost' ? 'Game over' : 'Smiling face'}. New game`);
        message.textContent = result === 'won' ? 'Minefield cleared.' : result === 'lost' ? 'That was a mine. Try a new game.' : 'Find the 10 mines.';
        cells.forEach((button, index) => {
          const cell = board?.cells[index];
          const flaggedCell = cell?.flagged ?? flags.has(index);
          const showMine = cell?.mine && result === 'lost';
          const wrongFlag = flaggedCell && cell && !cell.mine && result === 'lost';
          button.className = 'mines-cell';
          button.textContent = '';
          button.classList.toggle('is-revealed', Boolean(cell?.revealed || showMine || wrongFlag));
          button.classList.toggle('is-exploded', Boolean(cell?.mine && cell.revealed));
          let label = 'Covered';
          if (showMine) {
            const mine = document.createElement('span');
            mine.className = 'mine-glyph';
            mine.setAttribute('aria-hidden', 'true');
            button.append(mine);
            label = 'Mine';
          } else if (flaggedCell || (result === 'won' && cell?.mine)) {
            const flag = document.createElement('span');
            flag.className = wrongFlag ? 'flag-glyph wrong-flag' : 'flag-glyph';
            flag.setAttribute('aria-hidden', 'true');
            button.append(flag);
            label = wrongFlag ? 'Incorrect flag' : 'Flagged';
          } else if (cell?.revealed) {
            if (cell.adjacent) button.textContent = String(cell.adjacent);
            button.dataset.number = String(cell.adjacent);
            label = cell.adjacent ? `${cell.adjacent} adjacent mines` : 'Empty';
          }
          button.setAttribute('aria-label', `Row ${Math.floor(index / 9) + 1}, column ${index % 9 + 1}: ${label}`);
          button.setAttribute('aria-disabled', String(result !== 'playing' || Boolean(cell?.revealed)));
        });
      }

      function finishTurn() {
        result = board ? status(board) : 'playing';
        if (result !== 'playing') {
          window.clearInterval(timer);
          timer = undefined;
          if (result === 'won') {
            counter.textContent = '000';
            host.egg('minesweeper-win');
          }
        }
        paint();
        if (result === 'won') counter.textContent = '000';
      }

      function flag(index: number) {
        if (result !== 'playing') return;
        if (board) toggleFlag(board, index % 9, Math.floor(index / 9));
        else if (flags.has(index)) flags.delete(index);
        else flags.add(index);
        paint();
      }

      function uncover(index: number) {
        if (result !== 'playing' || (!board && flags.has(index)) || board?.cells[index].flagged) return;
        if (!board) {
          // Redraw until the first cell has no adjacent mines, so the opening click clears a region (~3 tries on 9x9/10).
          do board = createBoard(9, 9, 10, Math.random, [index % 9, Math.floor(index / 9)]);
          while (board.cells[index].adjacent !== 0);
          for (const flagged of flags) toggleFlag(board, flagged % 9, Math.floor(flagged / 9));
          flags.clear();
          startedAt = performance.now();
          timer = window.setInterval(() => {
            clock.textContent = Math.min(999, Math.floor((performance.now() - startedAt) / 1000)).toString().padStart(3, '0');
          }, 250);
        }
        reveal(board, index % 9, Math.floor(index / 9));
        finishTurn();
      }

      function reset() {
        clearHold();
        window.clearInterval(timer);
        timer = undefined;
        board = undefined;
        flags.clear();
        result = 'playing';
        held = false;
        clock.textContent = '000';
        root.querySelector('details')!.open = false;
        paint();
      }
      face.addEventListener('click', reset, { signal });
      root.querySelector('[data-new]')!.addEventListener('click', reset, { signal });
      root.querySelector('[data-exit]')!.addEventListener('click', () => host.close(), { signal });
      root.addEventListener('keydown', event => {
        if (event.key === 'F2') { event.preventDefault(); reset(); }
      }, { signal });
      grid.addEventListener('click', event => {
        const cell = (event.target as Element).closest<HTMLButtonElement>('[data-cell]');
        if (!cell || held) return;
        uncover(Number(cell.dataset.cell));
      }, { signal });
      grid.addEventListener('contextmenu', event => {
        event.preventDefault();
        const cell = (event.target as Element).closest<HTMLButtonElement>('[data-cell]');
        if (cell && !held) flag(Number(cell.dataset.cell));
      }, { signal });
      grid.addEventListener('pointerdown', event => {
        const cell = (event.target as Element).closest<HTMLButtonElement>('[data-cell]');
        if (!cell) return;
        held = false;
        clearHold();
        if (event.button !== 0 || result !== 'playing') return;
        face.dataset.state = 'worried';
        if (event.pointerType === 'touch' || event.pointerType === 'pen') {
          startX = event.clientX;
          startY = event.clientY;
          cell.setPointerCapture(event.pointerId);
          hold = window.setTimeout(() => { held = true; flag(Number(cell.dataset.cell)); }, 450);
        }
      }, { signal });
      grid.addEventListener('pointermove', event => {
        if (hold !== undefined && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) {
          clearHold();
          held = true;
        }
      }, { signal });
      const release = () => {
        clearHold();
        face.dataset.state = result === 'won' ? 'cool' : result === 'lost' ? 'dead' : 'normal';
      };
      document.addEventListener('pointerup', release, { signal });
      document.addEventListener('pointercancel', release, { signal });
      window.addEventListener('blur', release, { signal });
      paint();
      cleanup = () => {
        clearHold();
        window.clearInterval(timer);
        events.abort();
      };
      return root;
    },
    destroy() { cleanup(); },
  };
};
