import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Storage } from './index';

/**
 * STORAGE_DRIVER=local: files live in a folder on this computer (LOCAL_STORAGE_DIR, default
 * apps/web/.data/uploads) and the browser uploads and downloads them through /api/v1/storage/<key>
 * with short-lived signed links, the way S3 presigned links work. For running on one computer only.
 */
const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,300}$/;
export const LOCAL_MAX_BYTES = 20 * 1024 * 1024;

export function localRoot(): string {
  return path.resolve(process.env.LOCAL_STORAGE_DIR ?? path.join(process.cwd(), '.data', 'uploads'));
}

export function localPath(key: string): string | null {
  if (!SAFE_KEY.test(key) || key.split('/').some((part) => part === '..' || part === '.' || part === '')) return null;
  const root = localRoot();
  const full = path.resolve(root, key);
  return full.startsWith(root + path.sep) ? full : null;
}

function secret(): string {
  return process.env.SETTINGS_ENCRYPTION_KEY || process.env.OTP_HASH_SECRET || 'artoholic-local-storage';
}

function signature(op: 'put' | 'get', key: string, exp: number, contentType: string): string {
  return createHmac('sha256', secret()).update(`${op}\n${key}\n${exp}\n${contentType}`).digest('hex');
}

function baseUrl(): string {
  return (process.env.APP_URL || process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

function signedUrl(op: 'put' | 'get', key: string, seconds: number, contentType = ''): string {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  const q = new URLSearchParams({ op, exp: String(exp), sig: signature(op, key, exp, contentType) });
  if (contentType) q.set('ct', contentType);
  return `${baseUrl()}/api/v1/storage/${key.split('/').map(encodeURIComponent).join('/')}?${q}`;
}

/** Checks a signed link from the query string; returns the content type it was signed for. */
export function verifyLocalLink(op: 'put' | 'get', key: string, params: URLSearchParams): { ok: boolean; contentType: string } {
  const exp = Number(params.get('exp'));
  const sig = params.get('sig') ?? '';
  const contentType = params.get('ct') ?? '';
  if (params.get('op') !== op || !Number.isFinite(exp) || exp < Date.now() / 1000) return { ok: false, contentType };
  const want = Buffer.from(signature(op, key, exp, contentType));
  const got = Buffer.from(sig);
  return { ok: want.length === got.length && timingSafeEqual(want, got), contentType };
}

function metaPath(full: string): string {
  return `${full}.meta.json`;
}

async function put(key: string, body: Buffer, contentType: string): Promise<void> {
  const full = localPath(key);
  if (!full) throw new Error('Invalid storage key');
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
  await writeFile(metaPath(full), JSON.stringify({ contentType }));
}

export async function localRead(key: string): Promise<{ body: Buffer; contentType: string } | null> {
  const full = localPath(key);
  if (!full) return null;
  try {
    const body = await readFile(full);
    const meta = JSON.parse(await readFile(metaPath(full), 'utf8').catch(() => '{}')) as { contentType?: string };
    return { body, contentType: meta.contentType ?? 'application/octet-stream' };
  } catch {
    return null;
  }
}

export const localWrite = put;

export const diskStorage: Storage = {
  presignPut: async (key, contentType) => signedUrl('put', key, 300, contentType),
  presignGet: async (key) => signedUrl('get', key, 900),
  async head(key) {
    const full = localPath(key);
    if (!full) return null;
    try {
      const s = await stat(full);
      const meta = JSON.parse(await readFile(metaPath(full), 'utf8').catch(() => '{}')) as { contentType?: string };
      return { bytes: s.size, contentType: meta.contentType ?? 'application/octet-stream' };
    } catch {
      return null;
    }
  },
  putObject: (key, body, contentType) => put(key, body, contentType),
  getObject: async (key) => (await localRead(key))?.body ?? null,
  async deleteObject(key) {
    const full = localPath(key);
    if (!full) return;
    await rm(full, { force: true });
    await rm(metaPath(full), { force: true });
  }
};
