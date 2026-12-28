import { cors, readJson } from './http';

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
  lab?: unknown;
}

export interface FeedResponse {
  receivedAt: number | null;
  snapshot: FeedSnapshot | null;
}

const MAX_BYTES = 262144;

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
  const result = await readJson(req, MAX_BYTES);
  if ('error' in result) return reply(result.error);
  const snapshot = result.value as FeedSnapshot;
  if (!snapshot || snapshot.v !== 1 || !Array.isArray(snapshot.agents)) return reply(400);
  await store.put({ receivedAt: Date.now(), snapshot });
  return reply(204);
}
