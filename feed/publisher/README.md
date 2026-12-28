# Waffle feed publisher

Node 22+ only, with no runtime dependencies. Reads the local herdr-core socket and pushes field-by-field snapshots to the Worker. The SFMTA vendor modules must exist first (`npm run sync:sfmta` from the repository root). Neither the socket nor raw terminal records are published.

## Read-only preview

```sh
node feed/publisher/publish.mjs --once --dry-run
hc ls
```

Run from the repository root. Dry run prints one `FeedSnapshot` with a `lab` sample to stdout, closes both socket connections, and makes no HTTP request; no token or feed URL is required. It reads git branches without changing repositories. Compare statuses by terminal address: finished/no-status panes are omitted, `error` maps to `blocked`, and viewed `done` turns become `idle`, matching herdr-app's attention rules rather than hc's raw `done` state. Live helpers without layout panes contribute helper counts, not separate trains.

The builder uses one-based tab positions and zero-based seats and space indexes. All spaces are included. The publisher defaults to by-tab placement and no pins; `SFMTA_LEVELS` overrides the placement rule.

## Install (operator action)

1. Deploy `feed/worker` and provision its PUSH_TOKEN first.
2. Confirm `/home/jlyon/.local/bin/node` exists and is Node 22 or newer.
3. Create `~/.config/waffle-feed/` with mode 700. Using an editor, create `~/.config/waffle-feed/env` with mode 600 and these entries (replace the token placeholder):

   ```text
   FEED_URL=https://feed.jaredalyon.dev/v1/snapshot
   PUSH_TOKEN=<same private token as the Worker>
   ```

   Optional `HC_SOCKET` overrides `/run/user/<uid>/herdr-core/default.sock`. Do not commit this file. FEED_URL must use HTTPS, to avoid sending the token over plaintext.
4. Install and enable the user unit:

   ```sh
   mkdir -p ~/.config/systemd/user
   cp feed/publisher/waffle-feed.service ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now waffle-feed.service
   journalctl --user -u waffle-feed.service -f
   ```

For unattended operation, the user's systemd manager must already survive logout (an operator can enable user lingering if needed). After updating an existing install's checkout, run `systemctl --user restart waffle-feed.service`; no unit or secret change is needed. Stop publication with `systemctl --user disable --now waffle-feed.service`; the site will mark the last snapshot stale after two minutes.

The event subscription uses its own socket because plain-mode subscriptions become notifications-only. A second connection reads `doc.get` and `terminal.list`. Events/heartbeats coalesce for one second, branches cache for 60 seconds (git timeout: two seconds), changed snapshots push no more than once every ten seconds, and unchanged state pushes every 60 seconds. Failed pushes are logged once per attempt and retry on later ticks, respecting the ten-second limit. Core reconnection backs off 1, 2, 5, 10, then 30 seconds; missing heartbeats also reconnect. `--once` without `--dry-run` performs one authenticated publication and exits.

Train titles, branch names, tabs and spaces intentionally become public; raw cwd, argv and PID do not. The public animation seed is the first 12 hex digits of SHA-256 over `address:pid`. Git lookup failure yields a null branch.

`lab` contains GPU load and temperature (`nvidia-smi`), used and total RAM and uptime (`/proc`), up to 60 one-minute GPU/RAM pairs, and an approximate count of today's assistant messages rounded down to tens. A separate thread reads only new bytes from session logs modified since Pacific midnight, at most once per five minutes. No session text, paths or identifiers are included in `lab`. A count error becomes `null`; a hardware failure leaves the last successful reading in place with its original timestamp, or `lab: null` if there hasn't been one. Lab readings ride along with train changes and the heartbeat; they cannot trigger or delay an ordinary push.

## Tests

After vendor sync, run `npx vitest run feed/publisher` from the repository root. Worker handler tests are documented in `../worker/README.md`.
