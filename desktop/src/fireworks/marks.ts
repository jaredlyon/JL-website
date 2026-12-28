/** The characters the night is written in. Nothing sits on a grid: each is placed freely and turned its own way. */
export const KIND = { bar: 0, dot: 1, plus: 2, cross: 3, star: 4, ring: 5 } as const;
export type RGB = readonly [number, number, number]; // 0 to 1
export const FLOATS = 8; // x, y, size, angle, r, g, b, kind

export interface Sheet { data: Float32Array; count: number }
export const sheet = (room: number): Sheet => ({ data: new Float32Array(room * FLOATS), count: 0 });

/** Writes one character, `size` long, `a` bright. Light adds up where they cross. */
export function put(on: Sheet, x: number, y: number, kind: number, size: number, angle: number, c: RGB, a: number) {
  if (a < 0.012) return;
  let o = on.count * FLOATS;
  if (o === on.data.length) {
    const more = new Float32Array(on.data.length * 2);
    more.set(on.data);
    on.data = more;
  }
  const d = on.data;
  d[o++] = x; d[o++] = y; d[o++] = size; d[o++] = angle;
  d[o++] = c[0] * a; d[o++] = c[1] * a; d[o++] = c[2] * a; d[o] = kind;
  on.count++;
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
