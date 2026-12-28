import { expect, it } from 'vitest';
import { createBoard, reveal, status, toggleFlag } from '../../../src/commands/minesweeper-logic';
import { chord } from './mines-chord';

it('opens the covered neighbours of a number with the right flags', () => {
  const board = createBoard(3, 3, 1, () => 0, [1, 1]);
  reveal(board, 1, 1);
  toggleFlag(board, 0, 0);
  chord(board, 4);
  expect(status(board)).toBe('won');
  expect(board.cells[0].revealed).toBe(false);
});

it.each([0, 2])('leaves the board alone with %d flags next to a one', flagCount => {
  const board = createBoard(3, 3, 1, () => 0, [1, 1]);
  reveal(board, 1, 1);
  for (let x = 0; x < flagCount; x++) toggleFlag(board, x, 0);
  chord(board, 4);
  expect(board.cells.flatMap((cell, index) => cell.revealed ? [index] : [])).toEqual([4]);
});

it('hits a mine when the flag count matches but a flag is wrong', () => {
  const board = createBoard(3, 3, 1, () => 0, [1, 1]);
  reveal(board, 1, 1);
  toggleFlag(board, 1, 0);
  chord(board, 4);
  expect(status(board)).toBe('lost');
  expect(board.cells[0].revealed).toBe(true);
  expect(board.cells[1].revealed).toBe(false);
});

it('does not count a flag across the row boundary as a neighbour', () => {
  const board = createBoard(3, 2, 1, () => 0, [0, 1]);
  reveal(board, 0, 1);
  toggleFlag(board, 0, 0);
  toggleFlag(board, 2, 0);
  chord(board, 3);
  expect(board.cells[4].revealed).toBe(true);
  expect(board.cells[2].revealed).toBe(false);
});
