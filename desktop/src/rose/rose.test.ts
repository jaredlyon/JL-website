import { describe, expect, it } from 'vitest';
import { butterfly, camera, FLIGHT, FLOATS, KIND, perch, PERIOD, pointsIn, pose, sheetsOf, typeset, VISIT, WIND, WITHER } from './flower';
import { ROSES } from './roses';

const grow = (rose = ROSES[0]) => { const sheets = sheetsOf(rose.shape); return { rose, sheets, points: new Float32Array(pointsIn(sheets) * 4), shape: rose.shape }; };

describe('the flower', () => {
  it('has the shape the reel\'s own code gives it', () => {
    const { sheets, points, shape } = grow();
    const at = (n: number, a: number, b: number) => { const o = (sheets[n].at + a * sheets[n].nv + b) * 4; return [points[o], points[o + 1], points[o + 2]]; };
    const near = (got: number[], want: number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 4));
    pose(points, sheets, shape, 0, 1); // at t = 0 there is neither breath nor sway
    near(at(5, 10, 20), [-0.12251, 0.48058, 0.02289]);
    near(at(41, 43, 35), [-0.5794, -0.05754, 0.14076]);
    near(at(20, 0, 30), [0.08935, 0.3877, -0.28898]);
  });

  it('is written at the pace of the reel\'s letter counter', () => {
    const { rose, sheets } = grow(), { data, count } = typeset(rose, sheets);
    const REEL = [[1.63, 1284], [3.13, 3756], [4.63, 16496], [5.63, 32009], [6.63, 51748], [7.63, 59338]]; // of 59,338
    for (const [t, want] of REEL) {
      let landed = 0;
      for (let i = 0; i < count; i++) { const kind = data[i * FLOATS + 2]; if (kind <= KIND.sepal && data[i * FLOATS + 8] + FLIGHT[kind] < t) landed++; }
      expect(Math.abs(landed / count - want / 59338)).toBeLessThan(0.08);
    }
    expect(count).toBeGreaterThan(45000);
  });

  it('keeps every letter of every rose on its sheet', () => {
    for (const rose of ROSES) {
      expect(rose.text).toMatch(/^[!-~]([ -~]*[!-~])?$/); // the type sheet is plain ASCII
      const { sheets, points, shape } = grow(rose), { data, count, dust } = typeset(rose, sheets), known = new Map(sheets.map(s => [s.at, s]));
      expect(data.length).toBe((count + dust) * FLOATS);
      for (let i = 0; i < count; i++) {
        const o = i * FLOATS, sheet = known.get(data[o])!;
        if (!(data[o + 4] >= 0 && data[o + 4] < sheet.nu - 1 && data[o + 5] >= 0 && data[o + 5] <= sheet.nv - 1 && data[o + 7] > 0 && data[o + 7] < 95)) throw new Error(`${rose.name}: letter ${i} is off its sheet`);
      }
      for (let t = 0; t < PERIOD; t += 2.7) {
        pose(points, sheets, shape, t);
        if (!points.every(v => Math.abs(v) < 3)) throw new Error(`${rose.name} is out of shape at ${t}`);
      }
    }
  });

  it('is wholly blown away before the next one grows', () => {
    for (const rose of ROSES) {
      const { sheets, points, shape } = grow(rose);
      pose(points, sheets, shape, WITHER);
      let last = 0;
      for (let o = 0, end = sheets[shape.petals + 9].at * 4; o < end; o += 4) last = Math.max(last, WITHER + WIND.wait + WIND.x * points[o] + WIND.y * points[o + 1] + WIND.chance + WIND.fade);
      expect(last).toBeLessThan(PERIOD);
      expect(VISIT.gone).toBeLessThan(WITHER);
    }
  });

  it('is watched by a camera that never jumps', () => {
    let was = camera(0);
    for (let t = 0.05; t < PERIOD; t += 0.05) {
      const now = camera(t);
      for (const key of ['yaw', 'pitch', 'look'] as const) expect(Math.abs(now[key] - was[key])).toBeLessThan(0.02);
      was = now;
    }
  });
});

describe('the mission blue', () => {
  it('flies in, settles above the petals and leaves, without a jump', () => {
    for (const rose of ROSES) {
      const { sheets, points, shape } = grow(rose);
      let was: ReturnType<typeof perch>, frame = 0;
      for (let t = VISIT.comes; t <= VISIT.gone; t += 1 / 30) {
        if (frame++ % 12 === 0) pose(points, sheets, shape, t);
        const now = perch(points, sheets, shape, t)!;
        if (was) expect(Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z)).toBeLessThan(0.12);
        was = now;
      }
      expect(perch(points, sheets, shape, VISIT.comes - 0.1)).toBeUndefined();
      expect(perch(points, sheets, shape, VISIT.gone + 0.1)).toBeUndefined();
      const rest = perch(points, sheets, shape, 40)!;
      butterfly(points, sheets, rest);
      expect(points.every(Number.isFinite)).toBe(true);
      expect(Math.sin(Math.atan2(rest.x, rest.z) - camera(40).yaw)).toBeGreaterThan(-0.95); // on the side we can see
      expect(Math.cos(Math.atan2(rest.x, rest.z) - camera(40).yaw)).toBeGreaterThan(0.2);
    }
  });
});
