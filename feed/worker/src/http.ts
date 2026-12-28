export const cors = { 'access-control-allow-origin': '*' };

export async function readJson(req: Request, maxBytes: number): Promise<{ value: unknown } | { error: 400 | 413 }> {
  if (Number(req.headers.get('content-length')) > maxBytes) return { error: 413 };
  const reader = req.body?.getReader();
  if (!reader) return { error: 400 };
  const decoder = new TextDecoder();
  let text = '';
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel().catch(() => {});
        return { error: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { value: JSON.parse(text + decoder.decode()) };
  } catch {
    return { error: 400 };
  } finally {
    reader.releaseLock();
  }
}
