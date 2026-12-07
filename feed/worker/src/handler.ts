export interface FeedAgent {
  address: string;
  status: 'working' | 'blocked' | 'done' | 'idle';
  since: number | null;
  seat: number;
  tabIndex: number;
  tabName: string;
  spaceIndex: number;
  spaceName: string;
  program: string;
  programName: string;
  name: string;
  title: string;
  branch: string | null;
  seed: string;
  helpers: number;
}

export interface FeedSnapshot {
  v: 1;
  at: number;
  levels: 'spread' | 'tab' | 'space' | 'program';
  pins: unknown[];
  agents: FeedAgent[];
}

export interface FeedResponse {
  receivedAt: number | null;
  snapshot: FeedSnapshot | null;
}

const MAX_BYTES = 262144;
const cors = { 'access-control-allow-origin': '*' };

export async function handle(
  req: Request,
  env: { PUSH_TOKEN: string },
  store: { get(): Promise<FeedResponse>; put(v: FeedResponse): Promise<void> },
): Promise<Response> {
  const reply = (status: number) => new Response(null, { status, headers: cors });
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...cors, 'access-control-allow-methods': 'GET, OPTIONS' },
    });
  }
  if (new URL(req.url).pathname !== '/v1/snapshot') return reply(404);
  if (req.method === 'GET') {
    return new Response(JSON.stringify(await store.get()), {
      headers: {
        ...cors,
        'content-type': 'application/json',
        'cache-control': 'public, max-age=5',
      },
    });
  }
  if (req.method !== 'PUT') return reply(404);
  if (!env.PUSH_TOKEN || req.headers.get('authorization') !== `Bearer ${env.PUSH_TOKEN}`) {
    return reply(401);
  }
  if (Number(req.headers.get('content-length')) > MAX_BYTES) return reply(413);

  const reader = req.body?.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let length = 0;
  if (reader) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > MAX_BYTES) {
          await reader.cancel().catch(() => {});
          return reply(413);
        }
        text += decoder.decode(value, { stream: true });
      }
    } catch {
      return reply(400);
    } finally {
      reader.releaseLock();
    }
  }
  let snapshot: FeedSnapshot;
  try {
    snapshot = JSON.parse(text + decoder.decode());
  } catch {
    return reply(400);
  }
  if (!snapshot || snapshot.v !== 1 || !Array.isArray(snapshot.agents)) return reply(400);
  await store.put({ receivedAt: Date.now(), snapshot });
  return reply(204);
}
