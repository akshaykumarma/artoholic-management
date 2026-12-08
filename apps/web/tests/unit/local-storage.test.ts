import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { diskStorage, localPath } from '../../server/storage/local';
import { GET, PUT } from '../../app/api/v1/storage/[...key]/route';

let dir: string;
const env = { ...process.env };

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'artoholic-local-'));
  process.env.LOCAL_STORAGE_DIR = dir;
  process.env.STORAGE_DRIVER = 'local';
  process.env.APP_URL = 'http://localhost:3000';
});
afterAll(async () => {
  process.env = env;
  await rm(dir, { recursive: true, force: true });
});

const paramsOf = (url: string) => ({ params: { key: new URL(url).pathname.replace('/api/v1/storage/', '').split('/') } });

describe('STORAGE_DRIVER=local (photos on this computer)', () => {
  it('uploads through a signed link, then serves the file through a signed download link', async () => {
    const key = 'damage/2026-12/photo-1.jpeg';
    const putUrl = await diskStorage.presignPut(key, 'image/jpeg');
    expect(putUrl.startsWith('http://localhost:3000/api/v1/storage/damage/2026-12/photo-1.jpeg?')).toBe(true);
    const body = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]);
    const res = await PUT(new Request(putUrl, { method: 'PUT', body, headers: { 'content-type': 'image/jpeg' } }), paramsOf(putUrl));
    expect(res.status).toBe(200);
    expect(await diskStorage.head(key)).toEqual({ bytes: 6, contentType: 'image/jpeg' });

    const getUrl = await diskStorage.presignGet(key);
    const got = await GET(new Request(getUrl), paramsOf(getUrl));
    expect(got.status).toBe(200);
    expect(got.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await got.arrayBuffer())).toEqual(body);
  });

  it('refuses a tampered or wrong-purpose link', async () => {
    const putUrl = await diskStorage.presignPut('damage/x.jpeg', 'image/jpeg');
    const tampered = putUrl.replace(/sig=[0-9a-f]{4}/, 'sig=0000');
    const r1 = await PUT(new Request(tampered, { method: 'PUT', body: 'x', headers: { 'content-type': 'image/jpeg' } }), paramsOf(tampered));
    expect(r1.status).toBe(403);
    const r2 = await GET(new Request(putUrl), paramsOf(putUrl)); // an upload link can't download
    expect(r2.status).toBe(403);
    const r3 = await PUT(new Request(putUrl, { method: 'PUT', body: 'x', headers: { 'content-type': 'text/html' } }), paramsOf(putUrl));
    expect(r3.status).toBe(400);
  });

  it('never resolves a key outside the storage folder', () => {
    expect(localPath('../etc/passwd')).toBeNull();
    expect(localPath('damage/../../secret')).toBeNull();
    expect(localPath('/abs/path')).toBeNull();
    expect(localPath('damage/ok.jpeg')).toBe(path.join(dir, 'damage', 'ok.jpeg'));
  });

  it('deletes files (retention)', async () => {
    await diskStorage.putObject('reports/r.xlsx', Buffer.from('abc'), 'application/octet-stream');
    expect(await diskStorage.getObject('reports/r.xlsx')).toEqual(Buffer.from('abc'));
    await diskStorage.deleteObject('reports/r.xlsx');
    expect(await diskStorage.head('reports/r.xlsx')).toBeNull();
  });
});
