/**
 * Recovers the installation Super Admin from the server's command line, for when its
 * password is lost. Run without a password it only prints the Super Admin's username.
 * Usage: SUPER_ADMIN_PASSWORD='…' npm run reset:super-admin
 */
import path from 'node:path';
import { config } from 'dotenv';
config({ path: path.resolve(__dirname, '../../../.env') });

export async function resetSuperAdmin(password: string | undefined): Promise<string> {
  const { withTransaction } = await import('../db/client');
  const { hashPassword } = await import('../server/auth/password');
  const { revokeUserSessions } = await import('../server/auth/sessions');
  const { writeAudit } = await import('../server/audit/write');
  const { now } = await import('../server/auth/clock');
  if (password !== undefined && password.length < 8) throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters.');
  return withTransaction(async (tx) => {
    const { rows } = await tx.query<{ id: string; username: string }>(
      "SELECT u.id, u.username FROM users u JOIN user_roles r ON r.user_id = u.id WHERE r.role = 'super_admin' ORDER BY u.created_at LIMIT 1 FOR UPDATE OF u"
    );
    const admin = rows[0];
    if (!admin) throw new Error('There is no Super Admin yet. Create one with npm run seed:super-admin.');
    if (password === undefined) return `The Super Admin's username is "${admin.username}". Set SUPER_ADMIN_PASSWORD to give it a new password.`;
    await tx.query(
      "UPDATE users SET password_hash = $2, must_change_password = false, password_changed_at = $3, status = 'active', deactivated_at = NULL, deactivated_by = NULL, updated_at = $3 WHERE id = $1",
      [admin.id, await hashPassword(password), now()]
    );
    await revokeUserSessions(tx, admin.id);
    await writeAudit(tx, { action: 'user.super_admin_password_reset', entityType: 'user', entityId: admin.id, after: { username: admin.username } });
    return `Password changed for the Super Admin "${admin.username}". Sign in with it now.`;
  });
}

if (require.main === module) {
  (async () => {
    const { closePool } = await import('../db/client');
    try {
      console.log(await resetSuperAdmin(process.env.SUPER_ADMIN_PASSWORD));
    } finally {
      await closePool();
    }
  })().catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
