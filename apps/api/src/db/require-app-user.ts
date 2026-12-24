import type { Pool } from 'pg'

/**
 * Stops the API from running as the migration user, an administrator, or any other user
 * that could change audit entries. It checks real rights, not the user's name.
 */
export async function requireAppUser(pool: Pool): Promise<void> {
  const { rows } = await pool.query<{ is_owner: boolean; can_change_audit_log: boolean }>(`
    SELECT
      EXISTS (
        SELECT FROM pg_database
        WHERE datname = current_database() AND pg_has_role(datdba, 'MEMBER')
      ) OR EXISTS (
        SELECT FROM pg_class
        WHERE relnamespace IN (to_regnamespace('public'), to_regnamespace('mock_bank'))
          AND pg_has_role(relowner, 'MEMBER')
      ) AS is_owner,
      coalesce(
        has_table_privilege(to_regclass('public.audit_log'), 'UPDATE, DELETE, TRUNCATE'), false
      ) AS can_change_audit_log
  `)
  const user = rows[0]
  if (!user || user.is_owner || user.can_change_audit_log) {
    throw new Error(
      'DATABASE_URL must use the app user. This user owns the database or could change audit entries.',
    )
  }
}
