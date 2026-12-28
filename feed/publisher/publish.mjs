import net from 'node:net';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { Worker } from 'node:worker_threads';
import { buildSnapshot } from './build.mjs';
import { pacificMidnight, requestsToday, sampleLab } from './lab.mjs';

const exec = promisify(execFile);
const socketPath = process.env.HC_SOCKET ?? `/run/user/${process.getuid()}/herdr-core/default.sock`;
const flags = new Set(process.argv.slice(2));
const dryRun = flags.has('--dry-run');
const onceOnly = flags.has('--once') || dryRun;
const stop = new AbortController();
const branchCache = new Map();
const connections = new Set();
const readings = [];
let lab = null;
let requests = null;

async function sampleHardware() {
  const sample = await sampleLab();
  if (!sample) return;
  readings.push({ at: sample.at, pair: [sample.gpu, Math.round(100 * sample.ramUsed / sample.ramTotal)] });
  while (readings.length > 60 || readings[0].at <= sample.at - 3_600_000) readings.shift();
  lab = { ...sample, history: readings.map(reading => reading.pair) };
}

function labSnapshot() {
  return lab && { ...lab, requestsToday: requests?.day === pacificMidnight(Date.now()) ? requests.count : null };
}

function shutdown() {
  stop.abort();
  for (const connection of connections) connection.destroy();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

async function connect(onEvent = () => {}) {
  const socket = net.createConnection(socketPath);
  connections.add(socket);
  const lines = createInterface({ input: socket });
  const pending = new Map();
  let nextId = 0;
  let failure = new Error('core connection closed');
  const closed = new Promise((resolve) => {
    socket.on('error', (error) => { failure = error; });
    socket.on('close', () => {
      connections.delete(socket);
      lines.close();
      for (const { reject, timer } of pending.values()) {
        clearTimeout(timer);
        reject(failure);
      }
      pending.clear();
      resolve(failure);
    });
  });
  lines.on('line', (line) => {
    let message;
    try { message = JSON.parse(line); }
    catch { socket.destroy(new Error('invalid core JSON')); return; }
    if (message.id === undefined) { onEvent(message); return; }
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    clearTimeout(call.timer);
    if (message.error) call.reject(new Error(message.error.message ?? 'core RPC error'));
    else call.resolve(message.result);
  });
  await once(socket, 'connect');
  return {
    socket,
    closed,
    call(method, params = {}) {
      if (socket.destroyed) return Promise.reject(failure);
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`core ${method} timed out`));
          socket.destroy();
        }, 10_000);
        pending.set(id, { resolve, reject, timer });
        socket.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
      });
    },
  };
}

async function branchesFor(terminals) {
  const dirs = new Set(terminals.filter((t) => t.state === 'live')
    .map((t) => t.foreground?.cwd ?? t.cwd).filter(Boolean));
  const branches = new Map();
  // Sequential, bounded subprocesses keep a busy desktop from spawning a git stampede.
  for (const dir of dirs) {
    let cached = branchCache.get(dir);
    if (!cached || Date.now() - cached.at >= 60_000) {
      let value = null;
      try {
        const { stdout } = await exec('git', ['-C', dir, 'rev-parse', '--abbrev-ref', 'HEAD'],
          { timeout: 2_000, maxBuffer: 4096 });
        value = stdout.trim() || null;
      } catch { /* Non-repositories and unavailable folders have no branch. */ }
      cached = { at: Date.now(), value };
      branchCache.set(dir, cached);
    }
    branches.set(dir, cached.value);
  }
  for (const dir of branchCache.keys()) if (!dirs.has(dir)) branchCache.delete(dir);
  return branches;
}

async function snapshot(rpc) {
  const [document, listed] = await Promise.all([
    rpc.call('doc.get', { name: 'herdr-app' }),
    rpc.call('terminal.list'),
  ]);
  const terminals = listed.terminals;
  return buildSnapshot({ doc: document.value, terminals, branches: await branchesFor(terminals),
    levels: process.env.SFMTA_LEVELS ?? 'tab', pins: [], now: Date.now() }); // Jared's own clients use "By tab"
}

async function push(value) {
  const body = JSON.stringify(value);
  if (Buffer.byteLength(body) > 262144) throw new Error('snapshot exceeds Worker body limit');
  const response = await fetch(process.env.FEED_URL, {
    method: 'PUT',
    headers: { authorization: `Bearer ${process.env.PUSH_TOKEN}`, 'content-type': 'application/json' },
    body,
    signal: AbortSignal.any([stop.signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) throw new Error(`feed returned HTTP ${response.status}`);
  await response.arrayBuffer();
}

async function session(onReady) {
  let rpc, events, timer, debounce;
  let dirty = true;
  let busy = false;
  let latest = null;
  let lastAttempt = -Infinity;
  let lastSuccess = -Infinity;
  let lastJSON = null;
  try {
    rpc = await connect();
    // In plain mode events.subscribe makes that connection notifications-only.
    events = await connect(() => {
      if (debounce) return;
      debounce = setTimeout(() => { debounce = null; dirty = true; }, 1000);
    });
    events.socket.setTimeout(45_000, () => events.socket.destroy(new Error('core heartbeat timed out')));
    await events.call('events.subscribe');
    onReady();
    if (onceOnly) {
      const value = { ...await snapshot(rpc), lab: labSnapshot() };
      if (dryRun) process.stdout.write(JSON.stringify(value, null, 2) + '\n');
      else await push(value);
      return;
    }
    const tick = async () => {
      if (busy || stop.signal.aborted) return;
      busy = true;
      try {
        const heartbeat = Date.now() - lastSuccess >= 60_000; // well inside the strip's 120 s staleness limit
        if (dirty || (heartbeat && Date.now() - lastAttempt >= 10_000)) {
          dirty = false;
          latest = await snapshot(rpc);
        }
        if (!latest || Date.now() - lastAttempt < 10_000) return;
        const { at: _at, ...content } = latest;
        const json = JSON.stringify(content);
        if (json === lastJSON && !heartbeat) return;
        lastAttempt = Date.now();
        try {
          await push({ ...latest, at: Date.now(), lab: labSnapshot() });
          lastSuccess = Date.now();
          lastJSON = json;
        } catch (error) {
          if (!stop.signal.aborted) console.error(`waffle-feed: push failed: ${error.message}`);
        }
      } catch (error) {
        rpc.socket.destroy(error);
      } finally { busy = false; }
    };
    timer = setInterval(() => { void tick(); }, 1000);
    await tick();
    throw await Promise.race([rpc.closed, events.closed]);
  } finally {
    clearInterval(timer);
    clearTimeout(debounce);
    rpc?.socket.destroy();
    events?.socket.destroy();
  }
}

async function main() {
  for (const flag of flags) {
    if (!['--once', '--dry-run'].includes(flag)) throw new Error(`unknown option: ${flag}`);
  }
  if (!dryRun) {
    if (!process.env.FEED_URL || !process.env.PUSH_TOKEN) throw new Error('FEED_URL and PUSH_TOKEN are required');
    const url = new URL(process.env.FEED_URL);
    if (url.protocol !== 'https:') throw new Error('FEED_URL must use HTTPS');
  }
  let counter, sampler;
  if (dryRun) {
    const now = Date.now();
    const [count] = await Promise.all([requestsToday(now), sampleHardware()]);
    requests = { day: pacificMidnight(now), count };
  } else {
    void sampleHardware();
    if (!onceOnly) {
      sampler = setInterval(() => { void sampleHardware(); }, 60_000);
      try {
        // Parsing local session logs must not stall herdr events or pushes.
        counter = new Worker(new URL('./lab.mjs', import.meta.url), { workerData: 'waffle-lab-counter' });
        counter.on('message', result => { requests = result; });
        counter.on('error', () => { requests = null; });
      } catch { /* Train snapshots do not need the optional request count. */ }
    }
  }
  let attempt = 0;
  const backoff = [1, 2, 5, 10, 30];
  try {
    while (!stop.signal.aborted) {
      try {
        await session(() => { attempt = 0; });
        return;
      } catch (error) {
        if (stop.signal.aborted) return;
        if (onceOnly) throw error;
        const delay = backoff[Math.min(attempt++, backoff.length - 1)];
        console.error(`waffle-feed: core unavailable; retry in ${delay}s: ${error.message}`);
        try { await sleep(delay * 1000, undefined, { signal: stop.signal }); }
        catch { return; }
      }
    }
  } finally {
    clearInterval(sampler);
    await counter?.terminate();
  }
}

main().catch((error) => {
  console.error(`waffle-feed: ${error.message}`);
  process.exitCode = 1;
}).finally(() => {
  process.removeListener('SIGINT', shutdown);
  process.removeListener('SIGTERM', shutdown);
});
