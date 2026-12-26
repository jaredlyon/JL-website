/*
 * Ripples on the pond: a sheet of water, one height per cell, that rings when something touches it.
 * It only moves the light about (see water() in scene.ts), so a wake shows as bent glints, not lines.
 */
const CELL = 1 / 108; // as in scene.ts
const PACE = 0.06; // how fast rings spread: (cells per step) squared, a little slower than a koi, so wakes trail in a V
const CALM = 0.982; // what is left of a ripple's energy after each step
const STEP = 1 / 30;

/** Heights now, with a margin of one still cell all round: row stride is `span`. */
export let heights = new Float32Array(0);
export let span = 0;
let before = heights, col = 0, row = 0, rows = 0, owed = 0;

/** Lays a flat sheet over a window of cells. */
export function smoothOver(atCol: number, atRow: number, cols: number, down: number) {
  [col, row, span, rows, owed] = [atCol, atRow, cols + 2, down + 2, 0];
  heights = new Float32Array(span * rows);
  before = new Float32Array(span * rows);
}

/** Taps the water: a push down with a raised rim, so no water is made or lost. The ring swells, then dies away. */
export function splash(x: number, y: number, force: number, size = 1.7) {
  const cx = x / CELL - col + 0.5, cy = y / CELL - row + 0.5, reach = Math.ceil(size * 2.5);
  for (let j = Math.max(1, Math.floor(cy) - reach); j <= Math.min(rows - 2, Math.floor(cy) + reach); j++) {
    for (let i = Math.max(1, Math.floor(cx) - reach); i <= Math.min(span - 2, Math.floor(cx) + reach); i++) {
      const d = ((i - cx) ** 2 + (j - cy) ** 2) / size ** 2;
      heights[j * span + i] -= force * (1 - d) * Math.exp(-d);
    }
  }
}

/** Lets `dt` seconds pass. */
export function spread(dt: number) {
  for (owed += dt; owed > STEP / 2; owed -= STEP) {
    for (let j = 1; j < rows - 1; j++) for (let i = 1, c = j * span + 1; i < span - 1; i++, c++) {
      const h = heights[c];
      before[c] = (2 * h - before[c] + PACE * (heights[c - 1] + heights[c + 1] + heights[c - span] + heights[c + span] - 4 * h)) * CALM;
    }
    [heights, before] = [before, heights];
  }
}
