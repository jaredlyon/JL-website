import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanContacts, handleContact, reserveContact } from './contact';

const url = 'https://feed.example/v1/contact';
const contact = { name: 'Test visitor', email: 'visitor@example.com', subject: 'Hi', message: 'Hello, this is a test.', website: '', elapsed: 3000 };
const request = (body: string, type = 'application/json') => new Request(url, {
  method: 'POST', body, headers: { 'content-type': type, 'cf-connecting-ip': '203.0.113.9' },
});
const ready = () => ({
  mail: { CONTACT_TO: 'mailbox@example.com', MAIL: { send: vi.fn(async () => ({ messageId: 'example' })) } },
  reserve: vi.fn(async () => true),
});
const clock = { hour: 3_600_000, day: 86_400_000, start: 1_000_000_000 };

afterEach(() => vi.restoreAllMocks());

describe('contact HTTP protocol', () => {
  it('answers JSON POST preflight with public CORS', async () => {
    const { mail, reserve } = ready();
    const result = await handleContact(new Request(url, { method: 'OPTIONS' }), mail, reserve);
    expect(result.status).toBe(204);
    expect(result.headers.get('access-control-allow-origin')).toBe('*');
    expect(result.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
    expect(result.headers.get('access-control-allow-headers')).toBe('content-type');
  });

  it('sends plain text with a fixed sender, reply-to and a single-line subject', async () => {
    const { mail, reserve } = ready();
    const result = await handleContact(request(JSON.stringify({ ...contact, subject: 'Hi\r\nBcc: bad@example.com' })), mail, reserve);
    expect(result.status).toBe(204);
    expect(result.headers.get('access-control-allow-origin')).toBe('*');
    expect(await result.text()).toBe('');
    expect(reserve).toHaveBeenCalledWith('203.0.113.9');
    expect(mail.MAIL.send).toHaveBeenCalledExactlyOnceWith({
      from: { name: 'Waffle 98', email: 'contact@jaredalyon.dev' }, to: 'mailbox@example.com', replyTo: contact.email,
      subject: '[jaredalyon.dev] Hi Bcc: bad@example.com', text: `From: Test visitor <${contact.email}>\n\n${contact.message}`,
    });
  });

  it.each([{ website: 'filled' }, { elapsed: 2999 }])('discards the trap without sending or reserving', async patch => {
    const { mail, reserve } = ready();
    expect((await handleContact(request(JSON.stringify({ ...contact, ...patch })), mail, reserve)).status).toBe(204);
    expect(mail.MAIL.send).not.toHaveBeenCalled();
    expect(reserve).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'a'.repeat(81) }, { email: 'a'.repeat(196) + '@b.com' }, { email: 'bad@address' },
    { email: 'visitor@example.com\r\nBcc: bad@example.com' }, { subject: 'a'.repeat(151) },
    { message: 'short' }, { message: 'a'.repeat(5001) }, { elapsed: null },
  ])('rejects invalid fields with public CORS', async patch => {
    const { mail, reserve } = ready();
    const result = await handleContact(request(JSON.stringify({ ...contact, ...patch })), mail, reserve);
    expect(result.status).toBe(400);
    expect(result.headers.get('access-control-allow-origin')).toBe('*');
    expect(await result.json()).toEqual({ error: 'invalid' });
    expect(reserve).not.toHaveBeenCalled();
  });

  it('caps streamed UTF-8 bytes at 16 KiB and permits empty name and subject', async () => {
    const { mail, reserve } = ready();
    const exact = JSON.stringify({ ...contact, name: '', subject: '' }).padEnd(16 * 1024);
    const oversized = JSON.stringify({ ...contact, padding: 'é'.repeat(8192) });
    expect((await handleContact(request(exact), mail, reserve)).status).toBe(204);
    expect((await handleContact(request(oversized), mail, reserve)).status).toBe(400);
    expect((await handleContact(request(JSON.stringify(contact), 'text/plain'), mail, reserve)).status).toBe(400);
    expect(reserve).toHaveBeenCalledTimes(1);
  });

  it('does not attempt delivery when busy and returns unavailable without exposing provider errors', async () => {
    const { mail, reserve } = ready();
    const valid = () => request(JSON.stringify(contact));
    reserve.mockResolvedValueOnce(false);
    const busy = await handleContact(valid(), mail, reserve);
    expect(busy.status).toBe(429);
    expect(await busy.json()).toEqual({ error: 'busy' });
    expect(mail.MAIL.send).not.toHaveBeenCalled();
    mail.MAIL.send.mockRejectedValueOnce(new Error('provider detail'));
    const failed = await handleContact(valid(), mail, reserve);
    expect(failed.status).toBe(502);
    expect(failed.headers.get('access-control-allow-origin')).toBe('*');
    expect(await failed.json()).toEqual({ error: 'unavailable' });
    expect((await handleContact(valid(), {}, reserve)).status).toBe(502);
  });
});

function storageFixture() {
  const data = new Map<string, unknown>();
  let nextAlarm: number | null = null;
  const txn = {
    get: async (key: string) => structuredClone(data.get(key)),
    put: async (key: string, value: unknown) => { data.set(key, structuredClone(value)); },
    delete: async (key: string) => data.delete(key),
    setAlarm: async (at: number) => { nextAlarm = at; },
    deleteAlarm: async () => { nextAlarm = null; },
  };
  const storage = { transaction: async (fn: (input: typeof txn) => unknown) => fn(txn) } as unknown as DurableObjectStorage;
  return { storage, data, alarm: () => nextAlarm };
}

describe('stored send quotas', () => {
  it('allows three sends per IP until its rolling hour expires and deletes the salted IP records', async () => {
    const { storage, data, alarm } = storageFixture();
    const now = vi.spyOn(Date, 'now').mockReturnValue(clock.start);
    const ip = '203.0.113.9';
    for (let i = 0; i < 3; i++) expect(await reserveContact(storage, ip)).toBe(true);
    expect(await reserveContact(storage, ip)).toBe(false);
    expect(await reserveContact(storage, '203.0.113.99')).toBe(true);
    const limits = data.get('contact-limits');
    expect(limits).toMatchObject({ recent: [{ hash: expect.stringMatching(/^[a-f0-9]{64}$/) }, {}, {}, {}] });
    expect(JSON.stringify(limits)).not.toContain(ip);
    expect(alarm()).toBe(clock.start + clock.hour);
    now.mockReturnValue(clock.start + clock.hour - 1);
    expect(await reserveContact(storage, ip)).toBe(false);
    now.mockReturnValue(clock.start + clock.hour);
    await cleanContacts(storage);
    expect(data.get('contact-limits')).toMatchObject({ recent: [], daily: Array(4).fill(clock.start) });
    expect(alarm()).toBe(clock.start + clock.day);
    expect(await reserveContact(storage, ip)).toBe(true);
  });

  it('shares one rolling 30-message daily limit across all IPs', async () => {
    const { storage, data, alarm } = storageFixture();
    const now = vi.spyOn(Date, 'now').mockReturnValue(clock.start);
    for (let i = 1; i <= 30; i++) expect(await reserveContact(storage, `203.0.113.${i}`)).toBe(true);
    now.mockReturnValue(clock.start + clock.day - 1);
    expect(await reserveContact(storage, '203.0.113.100')).toBe(false);
    now.mockReturnValue(clock.start + clock.day);
    await cleanContacts(storage);
    expect(data.has('contact-limits')).toBe(false);
    expect(alarm()).toBeNull();
    expect(await reserveContact(storage, '203.0.113.100')).toBe(true);
  });
});
