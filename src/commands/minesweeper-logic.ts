export interface Cell {
  mine: boolean;
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
}

export interface Board {
  width: number;
  height: number;
  cells: Cell[];
}

function neighbours(board: Board, index: number): number[] {
  const x = index % board.width;
  const y = Math.floor(index / board.width);
  const result: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx >= 0 && x + dx < board.width && y + dy >= 0 && y + dy < board.height) {
        result.push((y + dy) * board.width + x + dx);
      }
    }
  }
  return result;
}

export function createBoard(w: number, h: number, mines: number, rng: () => number, safe: [number, number]): Board {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 ||
      !Number.isInteger(mines) || mines < 0 || mines >= w * h ||
      !Number.isInteger(safe[0]) || !Number.isInteger(safe[1]) ||
      safe[0] < 0 || safe[0] >= w || safe[1] < 0 || safe[1] >= h) {
    throw new RangeError('Invalid board dimensions, mine count or safe cell');
  }
  const board: Board = {
    width: w,
    height: h,
    cells: Array.from({ length: w * h }, () => ({ mine: false, adjacent: 0, revealed: false, flagged: false })),
  };
  const safeIndex = safe[1] * w + safe[0];
  const candidates = board.cells.map((_, i) => i).filter((i) => i !== safeIndex);
  for (let i = 0; i < mines; i++) {
    const pick = i + Math.floor(rng() * (candidates.length - i));
    [candidates[i], candidates[pick]] = [candidates[pick], candidates[i]];
    board.cells[candidates[i]].mine = true;
  }
  for (let i = 0; i < board.cells.length; i++) {
    board.cells[i].adjacent = neighbours(board, i).filter((n) => board.cells[n].mine).length;
  }
  return board;
}

export function status(board: Board): 'playing' | 'won' | 'lost' {
  if (board.cells.some((cell) => cell.mine && cell.revealed)) return 'lost';
  return board.cells.every((cell) => cell.mine || cell.revealed) ? 'won' : 'playing';
}

function indexAt(board: Board, x: number, y: number): number | null {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < board.width && y >= 0 && y < board.height
    ? y * board.width + x : null;
}

export function reveal(board: Board, x: number, y: number): void {
  const index = indexAt(board, x, y);
  if (index === null || status(board) !== 'playing') return;
  const first = board.cells[index];
  if (first.flagged || first.revealed) return;
  first.revealed = true;
  if (first.mine) return;
  const pending = [index];
  for (let i = 0; i < pending.length; i++) {
    if (board.cells[pending[i]].adjacent !== 0) continue;
    for (const next of neighbours(board, pending[i])) {
      const cell = board.cells[next];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      pending.push(next);
    }
  }
}

export function toggleFlag(board: Board, x: number, y: number): void {
  const index = indexAt(board, x, y);
  if (index === null || status(board) !== 'playing' || board.cells[index].revealed) return;
  board.cells[index].flagged = !board.cells[index].flagged;
}
