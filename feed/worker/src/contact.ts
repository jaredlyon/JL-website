import { cors, readJson } from './http';

export interface ContactEnv { CONTACT_TO?: string; MAIL?: SendEmail }
interface Contact { name: string; email: string; subject: string; message: string }
const EMAIL = /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/;
const MAX_BYTES = 16 * 1024;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function validateContact(body: unknown): Contact | 'trap' | null {
  if (!body || typeof body !== 'object') return null;
  const { name, email, subject, message, website, elapsed } = body as Record<string, unknown>;
  if ((typeof website === 'string' && website !== '') || (typeof elapsed === 'number' && Number.isFinite(elapsed) && elapsed < 3000)) return 'trap';
  if (website !== '' || typeof elapsed !== 'number' || !Number.isFinite(elapsed)
    || typeof name !== 'string' || name.length > 80 || typeof subject !== 'string' || subject.length > 150
    || typeof email !== 'string' || email.length > 200 || !EMAIL.test(email)
    || typeof message !== 'string' || message.length > 5000 || message.trim().length < 10) return null;
  return { name, email, subject, message };
}

const safeHeader = (text: string) => text.replace(/[\r\n]+/g, ' ').trim();
const response = (status: 400 | 429 | 502, error: 'invalid' | 'busy' | 'unavailable') => new Response(JSON.stringify({ error }), {
  status, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' },
});

export async function handleContact(req: Request, env: ContactEnv, reserve: (ip: string) => Promise<boolean>): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, {
    status: 204,
    headers: { ...cors, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' },
  });
  if (req.method !== 'POST') return new Response(null, { status: 404, headers: cors });
  if (req.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') return response(400, 'invalid');
  const result = await readJson(req, MAX_BYTES);
  const contact = 'value' in result ? validateContact(result.value) : null;
  if (contact === null) return response(400, 'invalid');
  if (contact === 'trap') return new Response(null, { status: 204, headers: cors });

  const to = safeHeader(env.CONTACT_TO ?? '');
  if (!env.MAIL || !EMAIL.test(to)) return response(502, 'unavailable');
  try {
    if (!await reserve(req.headers.get('cf-connecting-ip') ?? '')) return response(429, 'busy');
    await env.MAIL.send({
      from: { name: 'Waffle 98', email: 'contact@jaredalyon.dev' },
      to,
      replyTo: safeHeader(contact.email),
      subject: `[jaredalyon.dev] ${safeHeader(contact.subject)}`,
      text: `From: ${safeHeader(contact.name) || '(name not given)'} <${contact.email}>\n\n${contact.message}`,
    });
    return new Response(null, { status: 204, headers: cors });
  } catch (error) {
    console.error('contact mail failed:', error instanceof Error ? error.message : error);
    return response(502, 'unavailable');
  }
}

interface Limits { recent: Array<{ at: number; hash: string }>; daily: number[] }
const KEY = 'contact-limits';
const SALT = 'contact-salt';

async function prune(txn: DurableObjectTransaction, now: number): Promise<Limits> {
  const limits = await txn.get<Limits>(KEY);
  return {
    recent: limits?.recent.filter(entry => now - entry.at < HOUR) ?? [],
    daily: limits?.daily.filter(at => now - at < DAY) ?? [],
  };
}

async function save(txn: DurableObjectTransaction, limits: Limits): Promise<void> {
  if (limits.daily.length) await txn.put(KEY, limits);
  else await txn.delete(KEY);
  let first = Infinity;
  for (const { at } of limits.recent) first = Math.min(first, at + HOUR);
  for (const at of limits.daily) first = Math.min(first, at + DAY);
  if (first < Infinity) await txn.setAlarm(first);
  else await txn.deleteAlarm();
}

export function reserveContact(storage: DurableObjectStorage, ip: string): Promise<boolean> {
  return storage.transaction(async txn => {
    const now = Date.now();
    const limits = await prune(txn, now);
    if (limits.daily.length >= 30) return false;
    let salt = await txn.get<string>(SALT);
    if (!salt) { salt = crypto.randomUUID(); await txn.put(SALT, salt); }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (limits.recent.filter(entry => entry.hash === hash).length >= 3) return false;
    limits.recent.push({ at: now, hash });
    limits.daily.push(now);
    // Reserve before attempting delivery: simultaneous sends cannot slip past the limits.
    await save(txn, limits);
    return true;
  });
}

export function cleanContacts(storage: DurableObjectStorage): Promise<void> {
  return storage.transaction(async txn => { await save(txn, await prune(txn, Date.now())); });
}
