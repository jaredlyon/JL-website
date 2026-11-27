import { describe, expect, it } from 'vitest';
import { createBoard, reveal, status, toggleFlag } from './minesweeper-logic';

function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

describe('minesweeper logic', () => {
  it('keeps the first reveal safe across 200 seeds with exactly 10 mines', () => {
    for (let seed = 0; seed < 200; seed++) {
      const x = seed % 9;
      const y = Math.floor(seed / 9) % 9;
      const board = createBoard(9, 9, 10, random(seed), [x, y]);
      expect(board.cells.filter((c) => c.mine)).toHaveLength(10);
      expect(board.cells[y * 9 + x].mine).toBe(false);
      reveal(board, x, y);
      expect(board.cells[y * 9 + x].revealed).toBe(true);
      expect(status(board)).not.toBe('lost');
    }
  });

  it('floods a zero region and its numbered boundary', () => {
    const board = createBoard(5, 5, 1, () => 0, [4, 4]);
    expect(board.cells[24].adjacent).toBe(0);
    reveal(board, 4, 4);
    expect(board.cells.filter((c) => c.revealed)).toHaveLength(24);
    expect(board.cells[0].revealed).toBe(false);
    expect(board.cells[1].adjacent).toBe(1);
    expect(board.cells[1].revealed).toBe(true);
  });

  it('does not reveal flags directly or during a flood', () => {
    const board = createBoard(5, 5, 1, () => 0, [4, 4]);
    toggleFlag(board, 4, 4);
    reveal(board, 4, 4);
    expect(board.cells[24].revealed).toBe(false);
    reveal(board, 3, 4);
    expect(board.cells[24].revealed).toBe(false);
    expect(status(board)).toBe('playing');
    toggleFlag(board, 4, 4);
    reveal(board, 4, 4);
    expect(status(board)).toBe('won');
  });

  it('wins after every safe cell is revealed', () => {
    const board = createBoard(9, 9, 10, random(7), [0, 0]);
    board.cells.forEach((c, i) => { if (!c.mine) reveal(board, i % 9, Math.floor(i / 9)); });
    expect(status(board)).toBe('won');
    const mine = board.cells.findIndex((c) => c.mine);
    reveal(board, mine % 9, Math.floor(mine / 9));
    expect(status(board)).toBe('won');
  });

  it('loses after a mine is revealed and stops further moves', () => {
    const board = createBoard(9, 9, 10, random(9), [0, 0]);
    const mine = board.cells.findIndex((c) => c.mine);
    reveal(board, mine % 9, Math.floor(mine / 9));
    expect(status(board)).toBe('lost');
    reveal(board, 0, 0);
    toggleFlag(board, 0, 0);
    expect(board.cells[0].revealed).toBe(false);
    expect(board.cells[0].flagged).toBe(false);
  });

  it('ignores out-of-bounds moves and flags on revealed cells', () => {
    const board = createBoard(9, 9, 10, random(4), [0, 0]);
    reveal(board, -1, 0);
    reveal(board, 9, 0);
    toggleFlag(board, 0, -1);
    toggleFlag(board, 0, 9);
    expect(board.cells.every((c) => !c.revealed && !c.flagged)).toBe(true);
    reveal(board, 0, 0);
    toggleFlag(board, 0, 0);
    expect(board.cells[0].flagged).toBe(false);
  });

  it('rejects impossible boards', () => {
    expect(() => createBoard(0, 9, 10, random(1), [0, 0])).toThrow(RangeError);
    expect(() => createBoard(2, 2, 4, random(1), [0, 0])).toThrow(RangeError);
    expect(() => createBoard(2, 2, 1, random(1), [2, 0])).toThrow(RangeError);
  });
});
