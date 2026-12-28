import { reveal, type Board } from '../../../src/commands/minesweeper-logic';

export function chord(board: Board, index: number): boolean {
  const { width, height, cells } = board;
  const cell = cells[index];
  if (!cell?.revealed || cell.adjacent === 0) return false;
  const x = index % width;
  const y = Math.floor(index / width);
  const pending: number[] = [];
  let flags = 0;
  for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
    for (let col = Math.max(0, x - 1); col <= Math.min(width - 1, x + 1); col++) {
      const next = row * width + col;
      if (next === index) continue;
      if (cells[next].flagged) flags += 1;
      else if (!cells[next].revealed) pending.push(next);
    }
  }
  if (flags !== cell.adjacent || !pending.length) return false;
  for (const next of pending) reveal(board, next % width, Math.floor(next / width));
  return true;
}
