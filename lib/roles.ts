import { eq, sql } from 'drizzle-orm';
import { db } from './db';
import { userRoles, type UserRole } from './schema';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

/** Emails always allowed to sign up and become admin (recovery / owner). */
export function isAllowlistedAdmin(email?: string | null): boolean {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && ADMIN_EMAILS.includes(normalized));
}

/**
 * Resolves a user's role, creating it on first use.
 *
 * The very first account in the workspace becomes the admin so a fresh install
 * is never locked out; everyone after that starts as staff. Emails listed in
 * ADMIN_EMAILS are always admins.
 */
export async function ensureRole(
  userId: string,
  email?: string | null,
): Promise<UserRole> {
  const normalizedEmail = email?.trim().toLowerCase();

  const existing = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    if (normalizedEmail && ADMIN_EMAILS.includes(normalizedEmail) && existing[0].role !== 'admin') {
      await db
        .update(userRoles)
        .set({ role: 'admin' })
        .where(eq(userRoles.userId, userId));
      return 'admin';
    }
    return existing[0].role;
  }

  const role: UserRole =
    normalizedEmail && ADMIN_EMAILS.includes(normalizedEmail) ? 'admin' : 'staff';

  return db.transaction(async (tx) => {
    // Serialise first-admin assignment so two simultaneous sign-ups cannot both
    // win the admin slot.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('user_roles_bootstrap'))`);

    const admins = await tx
      .select({ userId: userRoles.userId })
      .from(userRoles)
      .where(eq(userRoles.role, 'admin'))
      .limit(1);

    const finalRole: UserRole =
      role === 'admin' || admins.length === 0 ? 'admin' : 'staff';

    await tx
      .insert(userRoles)
      .values({ userId, role: finalRole })
      .onConflictDoNothing();

    const [row] = await tx
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, userId))
      .limit(1);

    return row?.role ?? finalRole;
  });
}

export async function roleFor(userId: string): Promise<UserRole> {
  const [row] = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, userId))
    .limit(1);
  return row?.role ?? 'staff';
}
