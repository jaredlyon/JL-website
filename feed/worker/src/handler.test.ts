import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle, type FeedResponse } from './handler';

const env = { PUSH_TOKEN: 'test-only-token' };
const url = 'https://feed.example/v1/snapshot';
const snapshot = { v: 1, at: 123, levels: 'spread', pins: [], agents: [],
  lab: { gpu: 21, gpuTemp: 55, ramUsed: 38.4, ramTotal: 128, uptimeDays: 4, requestsToday: null, at: 100, history: [[21, 30]] },
};
const request = (body: string, headers: Record<string, string> = {}) => new Request(url, {
  method: 'PUT', body, headers: { authorization: `Bearer ${env.PUSH_TOKEN}`, ...headers },
});
const store = () => ({
  get: vi.fn(async (): Promise<FeedResponse> => ({ receivedAt: null, snapshot: null })),
  put: vi.fn(async (_value: FeedResponse) => {}),
});
afterEach(() => vi.restoreAllMocks());

describe('snapshot HTTP protocol', () => {
  it('returns the empty store with public cache and CORS headers', async () => {
    const response = await handle(new Request(url), env, store());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ receivedAt: null, snapshot: null });
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe('public, max-age=5');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('stores a snapshot with its server receipt time and returns it on GET', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(456);
    let value: FeedResponse = { receivedAt: null, snapshot: null };
    const memory = { get: async () => value, put: async (next: FeedResponse) => { value = next; } };
    const response = await handle(request(JSON.stringify(snapshot)), env, memory);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(response.headers.get('cache-control')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(await (await handle(new Request(url), env, memory)).json())
      .toEqual({ receivedAt: 456, snapshot });
  });

  it.each([undefined, 'Bearer wrong', 'Basic test-only-token', ''])('rejects invalid authorization %s', async (auth) => {
    const target = store();
    const headers: Record<string, string> = auth === undefined ? {} : { authorization: auth };
    const response = await handle(new Request(url, { method: 'PUT', headers, body: '{}' }), env, target);
    expect(response.status).toBe(401);
    expect(target.put).not.toHaveBeenCalled();
  });

  it('does not accept an unconfigured empty token', async () => {
    expect((await handle(request('{}', { authorization: 'Bearer ' }), { PUSH_TOKEN: '' }, store())).status).toBe(401);
  });

  it.each(['{', 'null', '[]', '{}', '{"v":2,"agents":[]}', '{"v":1}', '{"v":1,"agents":{}}'])
    ('rejects invalid JSON or snapshot shape %s', async (body) => {
      const target = store();
      expect((await handle(request(body), env, target)).status).toBe(400);
      expect(target.put).not.toHaveBeenCalled();
    });

  it('rejects an empty body', async () => {
    const req = new Request(url, { method: 'PUT', headers: { authorization: `Bearer ${env.PUSH_TOKEN}` } });
    expect((await handle(req, env, store())).status).toBe(400);
  });

  it('checks actual UTF-8 bytes without relying on Content-Length', async () => {
    const target = store();
    const body = JSON.stringify({ ...snapshot, padding: 'é'.repeat(131072) });
    expect((await handle(request(body), env, target)).status).toBe(413);
    expect(target.put).not.toHaveBeenCalled();
    expect((await handle(request('{}', { 'content-length': '262145' }), env, target)).status).toBe(413);
  });

  it('accepts exactly the byte limit', async () => {
    const body = JSON.stringify(snapshot);
    expect((await handle(request(body.padEnd(262144)), env, store())).status).toBe(204);
  });

  it('answers OPTIONS with public read-only CORS methods', async () => {
    const response = await handle(new Request(url, { method: 'OPTIONS' }), env, store());
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-methods')).toBe('GET, OPTIONS');
    expect(await response.text()).toBe('');
  });

  it.each([['GET', '/'], ['PUT', '/wrong'], ['POST', '/v1/snapshot'], ['HEAD', '/v1/snapshot'], ['DELETE', '/v1/snapshot']])
    ('returns 404 for %s %s', async (method, path) => {
      const target = store();
      const response = await handle(new Request(`https://feed.example${path}`, { method }), env, target);
      expect(response.status).toBe(404);
      expect(target.get).not.toHaveBeenCalled();
      expect(target.put).not.toHaveBeenCalled();
    });
});
