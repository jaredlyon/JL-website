import type { CommandSpec, Program, ProgramHost } from '../types';
import { createBoard, reveal, status, toggleFlag, type Board } from './minesweeper-logic';
import './minesweeper.css';

function minesweeper(): Program {
  let host: ProgramHost;
  let view: HTMLElement;
  let header: HTMLElement;
  let result: HTMLElement;
  let flagButton: HTMLButtonElement;
  let cells: HTMLButtonElement[];
  let board: Board | null = null;
  const flags = new Set<number>();
  let cursor = 0;
  let flagMode = false;
  let started = 0;
  let elapsed = 0;
  let timer: ReturnType<typeof setInterval>;

  const gameStatus = () => board ? status(board) : 'playing';
  const updateHeader = () => {
    if (started && gameStatus() === 'playing') elapsed = Math.floor((performance.now() - started) / 1000);
    header.textContent = `minesweeper  mines: 10  flags: ${flags.size}  time: ${elapsed}s`;
  };
  const draw = () => {
    updateHeader();
    const state = gameStatus();
    cells.forEach((button, i) => {
      const cell = board?.cells[i];
      const shown = cell?.revealed || (state === 'lost' && cell?.mine);
      const text = shown ? cell?.mine ? '* ' : cell?.adjacent ? `${cell.adjacent} ` : '· ' : flags.has(i) ? 'F ' : '■ ';
      // Keep the text node during focus so Safari's pending pointer click retains its target.
      if (button.textContent !== text) button.textContent = text;
      button.classList.toggle('cursor', i === cursor);
      button.tabIndex = i === cursor ? 0 : -1;
      const label = shown ? cell?.mine ? 'mine' : `${cell?.adjacent ?? 0} adjacent mines` : flags.has(i) ? 'flagged' : 'hidden';
      button.setAttribute('aria-label', `Row ${Math.floor(i / 9) + 1}, column ${i % 9 + 1}: ${label}`);
      button.setAttribute('aria-disabled', String(state !== 'playing' || !!cell?.revealed));
    });
    result.textContent = state === 'won'
      ? 'You win. A Dueling DQN needed 400k training steps for this. (projects/minesweeper-3d.md)'
      : state === 'lost'
        ? 'Boom. The DQN also lost a lot at first: 0.5% win rate before training.'
        : '';
    flagButton.textContent = `[flag mode: ${flagMode ? 'on' : 'off'}]`;
    flagButton.setAttribute('aria-pressed', String(flagMode));
  };
  const flag = () => {
    if (gameStatus() !== 'playing' || board?.cells[cursor].revealed) return;
    if (board) toggleFlag(board, cursor % 9, Math.floor(cursor / 9));
    if (flags.has(cursor)) flags.delete(cursor);
    else flags.add(cursor);
    draw();
  };
  const uncover = () => {
    if (flags.has(cursor) || gameStatus() !== 'playing') return;
    if (!board) {
      board = createBoard(9, 9, 10, () => host.ctx.random(), [cursor % 9, Math.floor(cursor / 9)]);
      for (const i of flags) toggleFlag(board, i % 9, Math.floor(i / 9));
      started = performance.now();
    }
    reveal(board, cursor % 9, Math.floor(cursor / 9));
    draw();
  };
  const restart = () => {
    board = null;
    flags.clear();
    cursor = 0;
    started = 0;
    elapsed = 0;
    draw();
  };
  return {
    name: 'minesweeper',
    mount(root, programHost) {
      host = programHost;
      view = document.createElement('section');
      view.className = 'minesweeper';
      view.setAttribute('aria-label', 'Minesweeper');
      header = document.createElement('p');
      header.className = 'minesweeper-header';
      const instructions = document.createElement('p');
      instructions.className = 'minesweeper-help';
      instructions.textContent = 'arrows/WASD move · Enter/space reveal · f flag · r restart · q/Esc quit';
      const grid = document.createElement('div');
      grid.className = 'minesweeper-grid';
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', '9 by 9 minefield');
      cells = Array.from({ length: 81 }, (_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'minesweeper-cell';
        button.addEventListener('focus', () => { cursor = i; draw(); });
        button.addEventListener('click', (event) => { cursor = i; if (flagMode && event.detail !== 0) flag(); else uncover(); });
        button.addEventListener('contextmenu', (event) => { event.preventDefault(); cursor = i; flag(); });
        grid.append(button);
        return button;
      });
      result = document.createElement('p');
      result.className = 'minesweeper-result';
      result.setAttribute('role', 'status');
      const controls = document.createElement('div');
      controls.className = 'minesweeper-controls';
      flagButton = document.createElement('button');
      flagButton.type = 'button';
      flagButton.addEventListener('click', () => { flagMode = !flagMode; draw(); });
      const resetButton = document.createElement('button');
      resetButton.type = 'button';
      resetButton.textContent = '[r restart]';
      resetButton.addEventListener('click', restart);
      const quitButton = document.createElement('button');
      quitButton.type = 'button';
      quitButton.textContent = '[q quit]';
      quitButton.addEventListener('click', () => host.exit());
      controls.append(flagButton, resetButton, quitButton);
      view.append(header, instructions, grid, result, controls);
      root.append(view);
      draw();
      cells[0].focus();
      timer = setInterval(updateHeader, 1000);
    },
    onKey(event) {
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (key === 'q' || key === 'escape') {
        event.preventDefault();
        host.exit();
        return;
      }
      if (event.target instanceof HTMLButtonElement && (key === 'enter' || key === ' ')) return;
      const x = cursor % 9;
      const y = Math.floor(cursor / 9);
      if (key === 'arrowleft' || key === 'a') cursor = y * 9 + Math.max(0, x - 1);
      else if (key === 'arrowright' || key === 'd') cursor = y * 9 + Math.min(8, x + 1);
      else if (key === 'arrowup' || key === 'w') cursor = Math.max(0, y - 1) * 9 + x;
      else if (key === 'arrowdown' || key === 's') cursor = Math.min(8, y + 1) * 9 + x;
      else if (key === 'enter' || key === ' ') uncover();
      else if (key === 'f') flag();
      else if (key === 'r') restart();
      else return;
      event.preventDefault();
      draw();
      cells[cursor].focus();
    },
    unmount() {
      clearInterval(timer);
      view.remove();
    },
  };
}

export const commands: CommandSpec[] = [{
  name: 'minesweeper',
  async run(ctx) {
    ctx.secret('minesweeper');
    await ctx.startProgram(minesweeper());
  },
}];
