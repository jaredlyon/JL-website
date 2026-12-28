import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { parentPort, workerData } from 'node:worker_threads';

const exec = promisify(execFile);
const MINUTES_5 = 300_000;
const pacific = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });

export function pacificMidnight(now) {
  const [month, , day, , year] = pacific.formatToParts(now).map(part => part.value);
  const standard = Date.UTC(Number(year), Number(month) - 1, Number(day), 8);
  const daylight = standard - 3_600_000;
  return pacific.format(daylight) === pacific.format(now) ? daylight : standard;
}

export function parseHardware(gpuText, memoryText, uptimeText) {
  const query = /^(\d+),\s*(-?\d+)$/.exec(gpuText.trim());
  const total = Number(/^MemTotal:\s+(\d+) kB$/m.exec(memoryText)?.[1]);
  const available = Number(/^MemAvailable:\s+(\d+) kB$/m.exec(memoryText)?.[1]);
  const uptime = Number(/^(\d+(?:\.\d+)?)\s/.exec(uptimeText)?.[1]);
  if (!query || !Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(available)
    || available > total || !Number.isFinite(uptime)) return null;
  const gpu = Number(query[1]), gpuTemp = Number(query[2]);
  if (gpu > 100 || !Number.isFinite(gpuTemp)) return null;
  return {
    gpu, gpuTemp,
    ramUsed: Math.round((total - available) / 2 ** 20 * 10) / 10,
    ramTotal: Math.round(total / 2 ** 20 * 10) / 10,
    uptimeDays: Math.floor(uptime / 86_400),
  };
}

export async function sampleLab() {
  try {
    const [gpu, memory, uptime] = await Promise.all([
      exec('nvidia-smi', ['--query-gpu=utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits'], { timeout: 3000, maxBuffer: 4096 }),
      readFile('/proc/meminfo', 'utf8'),
      readFile('/proc/uptime', 'utf8'),
    ]);
    const readings = parseHardware(gpu.stdout, memory, uptime);
    return readings ? { at: Date.now(), ...readings } : null;
  } catch { return null; }
}

export function isAssistantRequest(line, since) {
  if (!line.trim()) return false;
  const entry = JSON.parse(line);
  const message = entry?.message;
  return entry?.type === 'message' && message?.role === 'assistant'
    && Number.isFinite(message.timestamp) && message.timestamp >= since;
}

const offsets = new Map();
let previousDay;
let lastRefresh = -Infinity;
let cached = null;
let pending;

async function scan(since) {
  const root = join(homedir(), '.omp/agent/sessions');
  const seen = new Set();
  let count = 0;
  for (const entry of await readdir(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue;
    const path = join(entry.parentPath, entry.name);
    const { size, mtimeMs, ino, dev } = await stat(path);
    if (mtimeMs < since) continue;
    seen.add(path);
    const saved = offsets.get(path);
    const prior = saved?.ino === ino && saved.dev === dev && saved.size <= size ? saved : null;
    let fileCount = prior?.count ?? 0;
    if (size > (prior?.size ?? 0)) {
      let parts = prior?.parts.slice() ?? [];
      let position = prior?.size ?? 0;
      for await (const chunk of createReadStream(path, { start: position, end: size - 1 })) {
        position += chunk.length;
        let start = 0;
        for (let end; (end = chunk.indexOf(10, start)) !== -1; start = end + 1) {
          const part = chunk.subarray(start, end);
          const line = parts.length ? Buffer.concat([...parts, part]) : part;
          if (isAssistantRequest(line.toString('utf8'), since)) fileCount++;
          parts = [];
        }
        if (start < chunk.length) parts.push(chunk.subarray(start));
      }
      if (position !== size) throw new Error('Session log changed during read');
      offsets.set(path, { ino, dev, size, count: fileCount, parts });
    } else if (!prior) offsets.delete(path);
    count += fileCount;
  }
  for (const path of offsets.keys()) if (!seen.has(path)) offsets.delete(path);
  return Math.floor(count / 10) * 10;
}

export async function requestsToday(now) {
  const since = pacificMidnight(now);
  if (pending) return previousDay === since ? pending : null;
  if (now - lastRefresh < MINUTES_5) return previousDay === since ? cached : null;
  if (since !== previousDay) { offsets.clear(); previousDay = since; }
  lastRefresh = now;
  pending = scan(since).catch(() => null);
  try { return cached = await pending; }
  finally { pending = undefined; }
}

if (parentPort && workerData === 'waffle-lab-counter') {
  const refresh = async () => {
    const now = Date.now();
    parentPort.postMessage({ day: pacificMidnight(now), count: await requestsToday(now) });
    setTimeout(refresh, MINUTES_5);
  };
  void refresh();
}
