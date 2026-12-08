import { LOCAL_MAX_BYTES, localPath, localRead, localWrite, verifyLocalLink } from '@/server/storage/local';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Upload (PUT) and download (GET) for STORAGE_DRIVER=local. The signed link is the permission,
 * exactly like an S3 presigned link, so no session or CSRF token is needed here.
 */
function keyOf(params: { key: string[] }): string {
  return params.key.map((p) => decodeURIComponent(p)).join('/');
}

function enabled(): boolean {
  return process.env.STORAGE_DRIVER === 'local';
}

export async function PUT(req: Request, { params }: { params: { key: string[] } }) {
  if (!enabled()) return new Response(null, { status: 404 });
  const key = keyOf(params);
  const link = verifyLocalLink('put', key, new URL(req.url).searchParams);
  if (!link.ok || !localPath(key)) return new Response('Link expired or invalid', { status: 403 });
  const type = req.headers.get('content-type') ?? '';
  if (link.contentType && type.split(';')[0]!.trim() !== link.contentType) return new Response('Wrong content type', { status: 400 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length === 0 || body.length > LOCAL_MAX_BYTES) return new Response('File too large or empty', { status: 413 });
  await localWrite(key, body, link.contentType || type || 'application/octet-stream');
  return new Response(null, { status: 200 });
}

export async function GET(req: Request, { params }: { params: { key: string[] } }) {
  if (!enabled()) return new Response(null, { status: 404 });
  const key = keyOf(params);
  if (!verifyLocalLink('get', key, new URL(req.url).searchParams).ok) return new Response('Link expired or invalid', { status: 403 });
  const file = await localRead(key);
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file.body), {
    headers: { 'content-type': file.contentType, 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff' }
  });
}
