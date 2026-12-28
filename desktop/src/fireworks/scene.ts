/*
 * ASCII Fireworks over the Bay, after the fireworks.py on screen in @leo.code.art's reel
 * (instagram.com/reels/DhDCg14tGfs). The editor shows all of fireworks(t), and it is followed here:
 * city_lights, then the fuse until BREAK at 3.5 s, then flash, chrysanthemum, satellites and willow
 * (shells.ts), then reflect on a three second swell. What those calls draw is measured from the
 * frames. The city (skyline.ts), the other fireworks and the rest of the show are our own.
 */
import { hash } from '../jellyfish/scene';
import { FLOATS, KIND, put, type RGB, type Sheet } from './marks';
import { fire, SHOW } from './shells';
import { boats, lights, raise, SHORE, type BayLight } from './skyline';

export const WIDE = 720; // the reel's panel, in its own pixels
export const TALL = 732;
const rnd = (a: number, b: number) => hash(a, b) / 4294967296;
const TAU = Math.PI * 2;

const BIN = 9; // the water gathers the light above it in columns this wide
interface Star { x: number; y: number; k: number }
interface Swell extends Star { bin: number }
export interface Stage {
  edge: [number, number];
  ceiling: number;
  bayLights: BayLight[];
  stars: Star[];
  swell: Swell[];
  above: Float32Array;
  spill: Float32Array;
  still: Float32Array;
}

/** Sets the stage: from x0 to x1 across, and up to y0 (0 is the top of the reel's panel, and up is negative). */
export function stage(city: Sheet, x0: number, x1: number, y0: number): Stage {
  const edge: [number, number] = [x0, x1];
  const bayLights = raise(city, x0, x1);
  const stars: Star[] = [];
  for (let i = Math.floor(x0 / 60); i * 60 < x1; i++) for (let j = Math.floor(y0 / 60); j * 60 < SHORE - 130; j++) for (let k = 0; k < 2; k++) {
    if (rnd(i * 7 + k + 5000, j + 90) < 0.7) stars.push({ x: (i + rnd(i + 5000, j * 3 + k)) * 60, y: (j + rnd(j + 300, i * 3 + k + 5000)) * 60, k: rnd(i + k * 77 + 5000, j + 11) });
  }
  const bins = Math.ceil((x1 - x0) / BIN) + 1;
  const above = new Float32Array(bins * 3);
  const spill = new Float32Array(bins * 3);
  const still = new Float32Array(bins * 3);
  gather(city, still, 0.5, x0);
  const swell: Swell[] = [];
  for (let row = 0, y = SHORE + 5; y < TALL + 6; row++, y += 5.2) for (let x = x0 - 6 * rnd(row, 1); x < x1; x += 6.2) {
    const k = rnd(Math.round(x * 3) + 9000, row);
    if (k < 0.86) swell.push({ x: x + 3 * rnd(row, Math.round(x) + 9000), y: y + 1.6 * k, bin: Math.max(0, Math.min(bins - 1, Math.floor((x - x0) / BIN))) * 3, k });
  }
  return { edge, ceiling: y0, bayLights, stars, swell, above, spill, still };
}
/** Adds up the light of some marks, column by column. */
function gather({ data, count }: Sheet, into: Float32Array, gain: number, left: number) {
  const last = into.length / 3 - 1;
  for (let i = 0, o = 0; i < count; i++, o += FLOATS) {
    const b = Math.floor((data[o] - left) / BIN), a = gain * data[o + 2];
    if (b < 0 || b > last) continue;
    for (let h = 0; h < 3; h++) into[b * 3 + h] += data[o + 4 + h] * a;
  }
}

/** Writes the night at time t, in seconds; `ms` is the date, for the crown of Salesforce Tower. */
export function show({ edge, ceiling, bayLights, stars, swell, above, spill, still }: Stage, live: Sheet, t: number, ms: number) {
  live.count = 0;
  fire(live, ((t % SHOW) + SHOW) % SHOW, edge);
  above.fill(0);
  gather(live, above, 1, edge[0]);
  const lit = live.count;
  let sum = 0;
  for (let i = 0; i < above.length; i++) sum += above[i];
  const flare = Math.min(1, sum / 9000); // how much the show lights up the city, 0 to 1
  lights(live, t, ms, edge, bayLights);
  spill.set(still);
  // of what shines, only the lights that move are new to the water here
  for (let i = 0; i < above.length; i++) spill[i] += above[i];
  const cols = above.length / 3;
  for (const w of swell) { // reflect(sin(2 * pi * t / 3))
    const wave = 0.5 + 0.5 * Math.sin(TAU * (t / 3 + w.k * 5) + w.x * 0.02), deep = (w.y - SHORE) / (TALL - SHORE), reach = 1 + Math.round(3 * deep);
    let r = 0, g = 0, b = 0;
    for (let k = -reach; k <= reach; k++) { // the further out, the more the light spreads
      const o = Math.max(0, Math.min(cols - 1, w.bin / 3 + k)) * 3;
      r += spill[o]; g += spill[o + 1]; b += spill[o + 2];
    }
    const gain = 1 / ((2 * reach + 1) * 40), soft = 1.25 * gain / (1 + Math.max(r, g, b) * gain); // it brightens ever more slowly, and keeps its colour
    const c: RGB = [0.05 + r * soft, 0.065 + g * soft, 0.09 + b * soft];
    put(live, w.x, w.y, w.k < 0.12 ? KIND.dot : KIND.bar, w.k < 0.12 ? 2 : 3.4 + 2.6 * w.k, 0, c, (0.35 + 0.65 * wave) * (0.55 + 0.6 * w.k) * (1.1 - 0.35 * deep));
  }
  boats(live, t, edge);
  for (const s of stars) if (s.y > ceiling - 5) put(live, s.x, s.y, s.k > 0.93 ? KIND.plus : KIND.dot, s.k > 0.93 ? 4 : 1.7, 0, [0.8, 0.86, 1], (0.16 + 0.34 * s.k) * (0.7 + 0.3 * Math.sin(t * (0.6 + s.k) + s.k * 40)));
  return { flare, lit };
}
