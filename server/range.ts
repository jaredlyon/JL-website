// Cloudflare Pages' asset server ignores Range requests, and Safari will not play or seek audio
// without them. These Functions serve the site's audio with byte ranges; only
// /currents/* runs through them, so the rest of the site never touches the Worker request budget.

/** Answers `request` from the static `asset`: 206 for a satisfiable byte range, 416 if not. */
export async function withRange(request: Request, asset: Response): Promise<Response> {
  if (!asset.ok) return asset;
  // A missing file falls through to the single-page fallback; that is not audio.
  if (asset.headers.get('content-type')?.startsWith('text/html')) return new Response('Not found', { status: 404 });
  const headers = new Headers(asset.headers);
  headers.set('accept-ranges', 'bytes');
  headers.delete('content-encoding');
  // No validator check is made here, so a conditional range gets the full representation.
  const range = request.headers.has('if-range') ? null : /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range || (range[1] === '' && range[2] === '')) return new Response(asset.body, { headers });
  // The asset server sends no content-length, so the size comes from the body itself (under 20 MB).
  const body = await asset.arrayBuffer();
  const size = body.byteLength;
  const start = range[1] === '' ? Math.max(size - Number(range[2]), 0) : Number(range[1]);
  const end = range[1] === '' || range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'accept-ranges': 'bytes', 'content-range': `bytes */${size}` } });
  headers.set('content-range', `bytes ${start}-${end}/${size}`);
  headers.set('content-length', String(end - start + 1));
  return new Response(body.slice(start, end + 1), { status: 206, headers });
}

interface Context { request: Request; env: { ASSETS: { fetch(input: Request | URL): Promise<Response> } } }

/** A Pages Function handler for GET requests under its route. */
export const serveWithRange = async ({ request, env }: Context) => withRange(request, await env.ASSETS.fetch(new URL(request.url)));
