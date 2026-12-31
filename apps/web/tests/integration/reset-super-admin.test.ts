import { describe, it, expect } from 'vitest';
import { POST as signIn } from '../../app/api/v1/auth/sign-in/route';
import { makeReq } from '../request';
import { getPool } from '../../db/client';
import { createUser } from '../helpers';
import { resetSuperAdmin } from '../../scripts/reset-super-admin';

const tryIn = (identifier: string, password: string) =>
  signIn(makeReq('POST', '/api/v1/auth/sign-in', { body: { identifier, password } }));

describe('npm run reset:super-admin', () => {
  it('says so when there is no Super Admin', async () => {
    await expect(resetSuperAdmin('a-new-password')).rejects.toThrow(/no Super Admin/);
  });

  it('prints the username without a password, and changes nothing', async () => {
    const owner = await createUser({ roles: ['super_admin'], username: 'owner' });
    expect(await resetSuperAdmin(undefined)).toContain('"owner"');
    expect((await tryIn('owner', owner.password)).status).toBe(200);
  });

  it('refuses a short password', async () => {
    await createUser({ roles: ['super_admin'] });
    await expect(resetSuperAdmin('short')).rejects.toThrow(/at least 8/);
  });

  it('sets the new password, ends old sessions and records it in the audit log', async () => {
    const owner = await createUser({ roles: ['super_admin'], username: 'owner' });
    const other = await createUser({ roles: ['admin'], username: 'asha' });
    expect((await tryIn('owner', owner.password)).status).toBe(200);

    expect(await resetSuperAdmin('fresh-start-2026')).toContain('"owner"');

    expect((await tryIn('owner', owner.password)).status).toBe(401);
    expect((await tryIn('owner', 'fresh-start-2026')).status).toBe(200);
    expect((await tryIn('asha', other.password)).status).toBe(200);
    const live = await getPool().query("SELECT 1 FROM sessions WHERE user_id = $1 AND revoked_at IS NULL", [owner.id]);
    expect(live.rowCount).toBe(1); // only the sign-in made after the reset
    const audit = await getPool().query("SELECT 1 FROM audit_entries WHERE action = 'user.super_admin_password_reset' AND entity_id = $1", [owner.id]);
    expect(audit.rowCount).toBe(1);
  });
});
