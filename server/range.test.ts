import { describe, expect, it } from 'vitest';
import { withRange } from './range';

const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const asset = () => new Response(bytes, { headers: { 'content-type': 'audio/mpeg' } });
const get = (range?: string) => new Request('https://x/music/a.mp3', { headers: range ? { range } : {} });

describe('withRange', () => {
  it.each([
    ['bytes=0-99', 0, 99],
    ['bytes=900-', 900, 999],
    ['bytes=-10', 990, 999],
    ['bytes=990-5000', 990, 999],
    ['bytes=999-999', 999, 999],
  ])('serves %s as a 206 with exactly those bytes', async (range, start, end) => {
    const r = await withRange(get(range), asset());
    expect(r.status).toBe(206);
    expect(r.headers.get('content-range')).toBe(`bytes ${start}-${end}/1000`);
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(bytes.slice(start, end + 1));
  });

  it('refuses a range past the end with 416', async () => {
    const r = await withRange(get('bytes=1000-'), asset());
    expect(r.status).toBe(416);
    expect(r.headers.get('content-range')).toBe('bytes */1000');
  });

  it('serves the whole file, advertising ranges, when none is asked for', async () => {
    const r = await withRange(get(), asset());
    expect(r.status).toBe(200);
    expect(r.headers.get('accept-ranges')).toBe('bytes');
    expect((await r.arrayBuffer()).byteLength).toBe(1000);
  });

  it('serves the whole file when an If-Range condition is present', async () => {
    const request = get('bytes=0-99');
    request.headers.set('if-range', '"old-version"');
    const r = await withRange(request, asset());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-range')).toBeNull();
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(bytes);
  });

  it('turns the single-page fallback for a missing file into a 404', async () => {
    const r = await withRange(get('bytes=0-1'), new Response('<!doctype html>', { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    expect(r.status).toBe(404);
  });
});
