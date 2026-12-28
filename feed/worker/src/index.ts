import { cleanContacts, handleContact, reserveContact, type ContactEnv } from './contact';
import { handle, type FeedResponse } from './handler';

interface Env extends ContactEnv {
  PUSH_TOKEN: string;
  STORE: DurableObjectNamespace;
}

export class SnapshotStore implements DurableObject {
  private latest: FeedResponse = { receivedAt: null, snapshot: null };

  constructor(ctx: DurableObjectState, private env: Env) {
    ctx.blockConcurrencyWhile(async () => {
      this.latest = (await ctx.storage.get<FeedResponse>('latest')) ?? this.latest;
    });
    this.storage = ctx.storage;
  }

  private storage: DurableObjectStorage;

  fetch(req: Request): Promise<Response> {
    if (new URL(req.url).pathname === '/v1/contact') {
      return handleContact(req, this.env, ip => reserveContact(this.storage, ip));
    }
    return handle(req, this.env, {
      get: async () => this.latest,
      put: async (value) => {
        await this.storage.put('latest', value);
        this.latest = value;
      },
    });
  }

  alarm(): Promise<void> {
    return cleanContacts(this.storage);
  }
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const store = env.STORE.get(env.STORE.idFromName('latest'));
    if (req.method !== 'GET' || new URL(req.url).pathname !== '/v1/snapshot') {
      return store.fetch(req);
    }
    const cacheKey = new Request(req.url, { method: 'GET' });
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
    const response = await store.fetch(req);
    if (response.ok) ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  },
} satisfies ExportedHandler<Env>;
