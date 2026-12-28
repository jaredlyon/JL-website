# Waffle feed Worker

This is a separate Cloudflare Workers project; it is not included in the site's TypeScript build. Its single SQLite-backed Durable Object stores the latest public snapshot, including `lab` unchanged when provided, and short-lived contact rate limits. Snapshot GETs are cached at the edge for five seconds; the Durable Object records the server receipt time.

## Deploy (operator action)

1. In the Cloudflare account owning `jaredalyon.dev`, turn on **Email Service → Email Routing** for the domain. It adds the MX, SPF and DKIM records the sender needs.
2. Under **Email Service → Email Routing → Destination Addresses**, add the contact recipient and have them click the verification link. Sending to a verified destination works on Workers Free; no inbound routing rule or paid plan is required.
3. From `feed/worker`, use Node 22+ and an authorized Wrangler login for that account. Install locked dependencies with `npm ci --legacy-peer-deps`. Set the recipient through the private prompt with `npx wrangler secret put CONTACT_TO`, then run `npx wrangler deploy`. The `MAIL` binding and sender allowlist are in `wrangler.toml`.
4. On an existing deployment, leave `PUSH_TOKEN` in place. For a new deployment, set it through the interactive prompt with `npx wrangler secret put PUSH_TOKEN` and use the same value in the publisher's private environment file. Never put these values in source control or command arguments.
5. With the updated publisher checkout on waffle-spark, run `systemctl --user restart waffle-feed.service`. Check that the next public snapshot has fresh `lab` data and send one real contact message to verify delivery and Reply-To.

`wrangler.toml` retains the existing custom domain and `SnapshotStore` SQLite migration. The site build never deploys the Worker or creates secrets.

## HTTP contract

- `GET /v1/snapshot`: 200 `{ "receivedAt": null, "snapshot": null }` before the first push, otherwise the last received snapshot. Headers: `content-type: application/json`, `cache-control: public, max-age=5`, `access-control-allow-origin: *`.
- `PUT /v1/snapshot`: `Authorization: Bearer <PUSH_TOKEN>`, JSON snapshot with `v: 1` and an `agents` array; 204 on success, 401 for bad/missing authentication, 400 for invalid JSON/version/agents, 413 above 262144 UTF-8 bytes. The actual streamed size is checked even without Content-Length.
- `OPTIONS /v1/snapshot`: 204; public CORS allows `GET, OPTIONS`, not cross-origin browser publication.
- `POST /v1/contact`: JSON `{name,email,subject,message,website,elapsed}`. Body limit is 16 KiB. `website` must be empty and `elapsed` at least 3000 ms to send; trapped submissions return 204 without sending. Valid sends also return 204; 400 `{"error":"invalid"}`, 429 `{"error":"busy"}` or 502 `{"error":"unavailable"}` otherwise. `OPTIONS /v1/contact` permits `POST, OPTIONS` and JSON content type. All replies have public CORS.
- Other non-OPTIONS routes/methods: 404.

The snapshot is deliberately public and contains names, titles, branches, tabs and space names. It never exposes the herdr-core socket. After a PUT, GET may still return the previous snapshot for up to five seconds. There is no snapshot archive or analytics.

Contact sends plain text to `CONTACT_TO` through the `MAIL` binding. Valid send attempts reserve one of three rolling hourly slots per IP and 30 rolling daily slots across all visitors, even when delivery fails. Only a salted IP hash is kept for the hourly window; a Durable Object alarm removes expired entries even without traffic. The daily limit keeps timestamps only, and message contents are not stored by the Worker.

## Local checks

`npm test` runs the snapshot and contact handler tests with Node's Request/Response. `npm run check` type-checks this separate Worker project. These commands do not deploy it. From the repository root, the publisher tests are `npx vitest run feed/publisher` after the SFMTA vendor sync.
