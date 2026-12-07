# Waffle feed Worker

This is a separate Cloudflare Workers project; it is not included in the site's TypeScript build. It stores only the latest public agent snapshot in a single SQLite-backed Durable Object. GETs are cached at the edge for five seconds; the Durable Object records the server receipt time.

## Deploy (operator action)

From `feed/worker`, with Node 22+ and access to the Cloudflare account owning `jaredalyon.dev`:

```sh
npm install
npx wrangler secret put PUSH_TOKEN
npx wrangler deploy
```

Supply a strong, unique token through the interactive secret prompt. Use the same value in the publisher's private environment file; never put it in source control or a command argument. `wrangler.toml` binds the `feed.jaredalyon.dev` custom domain and creates the `SnapshotStore` SQLite migration. No deployment or secret creation is part of the site build.

## HTTP contract

- `GET /v1/snapshot`: 200 `{ "receivedAt": null, "snapshot": null }` before the first push, otherwise the last received snapshot. Headers: `content-type: application/json`, `cache-control: public, max-age=5`, `access-control-allow-origin: *`.
- `PUT /v1/snapshot`: `Authorization: Bearer <PUSH_TOKEN>`, JSON snapshot with `v: 1` and an `agents` array; 204 on success, 401 for bad/missing authentication, 400 for invalid JSON/version/agents, 413 above 262144 UTF-8 bytes. The actual streamed size is checked even without Content-Length.
- `OPTIONS`: 204; public CORS allows `GET, OPTIONS`, not cross-origin browser publication.
- All other routes/methods: 404.

The endpoint is deliberately public and contains names, titles, branches, tabs and space names. It never exposes the herdr-core socket. After a PUT, GET may still return the previous snapshot for up to five seconds. There is no history or analytics.

## Local checks

`npm test` runs the pure handler tests with Node's Request/Response. `npm run check` type-checks this separate Worker project. These commands do not deploy it. From the repository root, the publisher tests are `npx vitest run feed/publisher/build.test.mjs` after the SFMTA vendor sync.
