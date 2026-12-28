import { describe, expect, it } from 'vitest';
import { createLife, HUE } from './life';
import { type Beach, CH, createBeach, CW, GLYPHS, HIGH, HIGH_AT, type RGB, SECONDS, swash } from './surf';

type Size = [number, number];
const PANEL: Size = [720, 800], SIZES: Size[] = [PANEL, [1068, 800], [2400, 800], [720, 1700]];
function open([w, h]: Size) {
  const beach = createBeach(), look = ([w, h]: Size) => beach.view(Math.floor((720 - w) / 2 / CW), Math.floor((800 - h) / 2 / CH), Math.ceil(w / CW) + 1, Math.ceil(h / CH) + 1, w, h);
  look([w, h]);
  return { beach, life: createLife(beach), look };
}
const light = (cells: Uint8Array, i: number) => (cells[i * 4 + 3] ? Math.max(cells[i * 4], cells[i * 4 + 1], cells[i * 4 + 2]) : 0);

describe("the reel's surf", () => {
  it('washes up and drains as measured, two waves a loop', () => {
    for (const [t, d] of [[0, 478], [2, 530], [4, 486], [5, 446], [7, 646], [8, 746], [9, 762], [10, 701], [12, 497], [13, 441]]) expect(Math.abs(swash(t) - d), `at ${t} s`).toBeLessThan(12);
    let best = 0;
    for (let t = 0; t < SECONDS; t += 0.05) if (swash(t) > swash(best)) best = t;
    expect(Math.abs(best - HIGH_AT)).toBeLessThan(0.15);
    expect(Math.abs(swash(best) - HIGH)).toBeLessThan(6);
  });

  it('ends a loop on the very letters it began with', () => {
    const { beach } = open(PANEL), first = beach.waves(0).cells.slice();
    expect(beach.waves(7).cells).not.toEqual(first);
    expect(beach.waves(SECONDS).cells).toEqual(first);
    expect(beach.waves(9 * SECONDS).cells).toEqual(first);
  });

  it('crosses the join as smoothly as any other moment', () => {
    const { beach } = open(PANEL);
    const change = (t: number) => {
      const a = beach.waves(t - 1 / 30).cells.slice(), b = beach.waves(t).cells;
      let sum = 0;
      for (let i = 0; i < b.length / 4; i++) sum += Math.abs(light(a, i) - light(b, i));
      return sum;
    };
    const around = [-0.5, -0.3, 0.3, 0.5].map(x => change(SECONDS + x)), join = change(SECONDS);
    expect(join).toBeLessThan(1.25 * Math.max(...around));
  });

  it('is white behind the waterline and amber ahead of it', () => {
    const { beach } = open(PANEL);
    for (const t of [0.5, 5.5, 7, 13]) {
      const { cells, cols, rows } = beach.waves(t), foam = [0, 0], sand = [0, 0];
      for (let i = 0; i < cols * rows; i++) {
        const [d, s] = beach.middle(i), u = beach.waterline(t, s) - d;
        if (u > 10 && u < 70) { foam[0]++; if (light(cells, i) > 170) foam[1]++; }
        if (u < -60 && d > 560 && d < 660 && beach.sinceWet(d, s) > 9) { sand[0]++; if (cells[i * 4] > 1.3 * cells[i * 4 + 2]) sand[1]++; }
      }
      expect(foam[1] / foam[0], `foam at ${t} s`).toBeGreaterThan(0.45);
      if (sand[0] > 200) expect(sand[1] / sand[0], `sand at ${t} s`).toBeGreaterThan(0.7);
    }
  });

  it('runs from corner to corner of any window, and leaves no part of it bare', () => {
    for (const size of SIZES) {
      const { beach } = open(size), { cols, rows } = beach, seen = new Float32Array(48);
      for (let t = 0; t < SECONDS; t += 0.5) {
        const { cells } = beach.waves(t);
        for (let i = 0; i < cols * rows; i++) if (light(cells, i) > 20) seen[Math.floor((i % cols) * 8 / cols) + 8 * Math.floor(Math.floor(i / cols) * 6 / rows)]++;
      }
      if (size !== PANEL) expect(Math.min(...seen), `${size}`).toBeGreaterThan(20); // the reel's own corner is black
      const wet = (x: number, y: number) => { const [d, s] = beach.place(360 + x * size[0] / 2, 400 + y * size[1] / 2); return d < beach.waterline(5, s); };
      expect([wet(-0.98, -0.98), wet(0.98, 0.98)]).toEqual([true, false]);
    }
  });
});

describe('life on the beach', () => {
  it('keeps the walker, the dog and the birds out of the water, and never makes them jump', () => {
    for (const size of SIZES) {
      const { beach, life } = open(size);
      for (let n = 0; n < 3; n++) for (let t = life.start(n); t < life.start(n + 1) - 38; t += 1 / 15) for (const who of [life.walker, life.dog]) {
        const a = who(n, t), b = who(n, t + 1 / 15);
        if (a.d < beach.waterline(t, a.s) + 8) throw new Error(`wet feet at ${t} in ${size}`);
        if (Math.hypot(a.d - b.d, a.s - b.s) * 15 > 330) throw new Error(`a jump at ${t} in ${size}`);
      }
      for (let i = 0; i < 7; i++) for (let t = 0; t < 120; t += 1 / 15) {
        const a = life.piper(i, t), b = life.piper(i, t + 1 / 15);
        if (a.d < beach.waterline(t, a.s) + 8) throw new Error(`a wet bird at ${t} in ${size}`);
        if (Math.hypot(a.d - b.d, a.s - b.s) * 15 > 420) throw new Error(`a bird jumps at ${t} in ${size}`);
      }
    }
  });

  it('never lets the water, the birds or each other cover the person and the dog', () => {
    for (const size of SIZES) {
      const { beach } = open(size), person = new Set<number>(), dog = new Set<number>(), birds = new Set<number>();
      const spy: Beach = Object.create(beach, { // the same beach, noting every letter a figure is made of, even one the water would hide
        wetAt: { value: () => false },
        ink: { value: (i: number, g: number, tone: RGB) => {
          if (tone === HUE.coat || tone === HUE.pale || (tone === HUE.bill && GLYPHS[g] === '0')) person.add(i);
          else if (tone === HUE.dog || (tone === HUE.bill && GLYPHS[g] === '*')) dog.add(i);
          else if (tone === HUE.wing || tone === HUE.bird) birds.add(i);
        } },
      });
      const life = createLife(spy);
      let seen = 0;
      for (let t = 0; t < life.start(2); t += 0.15) { // a walk each way
        for (const set of [person, dog, birds]) set.clear();
        life.show(t);
        if (person.size && dog.size) seen++;
        for (const i of [...person, ...dog]) {
          const [d, s] = beach.middle(i);
          if (d < beach.waterline(t, s)) throw new Error(`water over them at ${t} in ${size}`);
          if (birds.has(i)) throw new Error(`a bird over them at ${t} in ${size}`);
        }
        for (const i of dog) for (const by of [0, 1, -1, beach.cols, -beach.cols]) if (person.has(i + by)) throw new Error(`they touch at ${t} in ${size}`);
      }
      expect(seen).toBeGreaterThan(200);
    }
  });

  it('sets treasures down among the grains, without a bare patch around them', () => {
    const { beach } = open([2400, 800]), bare: number[] = [];
    const life = createLife(Object.create(beach, { ink: { value: (i: number, g: number) => { if (!g) bare.push(i); } } }));
    let looked = 0;
    for (const t of [1, 2]) { // before anyone is out walking
      life.show(t);
      const flock = [0, 1, 2, 3, 4, 5, 6].map(i => life.piper(i, t));
      for (const x of life.treasures(-1, ...beach.shore)) {
        if (flock.some(p => Math.hypot(p.d - x.d, p.s - x.s) < 50)) continue;
        looked++;
        expect(bare.filter(i => { const [d, s] = beach.middle(i); return Math.hypot(d - x.d, s - x.s) < 24; })).toEqual([]);
      }
    }
    expect(looked).toBeGreaterThan(6);
  });

  it('leaves and takes treasures only while the big wave covers them', () => {
    const { beach, life } = open([2400, 800]), [a, b] = beach.shore, ids = (n: number) => life.treasures(n, a, b);
    let came = 0;
    for (let n = 0; n < 40; n++) {
      const now = ids(n), next = ids(n + 1), same = new Set(now.map(x => x.key));
      expect(now.length).toBeGreaterThan(2);
      for (const x of next) if (!same.has(x.key)) { came++; expect(x.d).toBeLessThan(beach.waterline(HIGH_AT, x.s)); }
    }
    expect(came).toBeGreaterThan(20);
  });

  it('keeps a drawing until a wave reaches it, whatever the window does', () => {
    const { beach, life, look } = open([1068, 800]);
    beach.waves(4);
    life.draw([600, -100], [900, -100], 4);
    const all = life.drawn.length;
    expect(all).toBeGreaterThan(90);
    beach.waves(5); life.show(5);
    expect(life.drawn.length).toBe(all);
    look([720, 800]);
    beach.waves(HIGH_AT); life.show(HIGH_AT);
    const top = beach.waterline(HIGH_AT, -100), left = life.drawn.length;
    expect(left).toBeLessThan(all);
    expect(Math.min(...life.drawn.map(p => p.d))).toBeGreaterThan(top);
    for (let t = HIGH_AT; t < 120; t += 0.5) { beach.waves(t); life.show(t); }
    expect(life.drawn.length).toBeGreaterThan(left - 8); // out of reach, it stays
  });

  it('does not mark the water', () => {
    const { life } = open(PANEL);
    life.draw([100, -100], [400, -100], 5);
    expect(life.drawn.length).toBe(0);
  });
});
