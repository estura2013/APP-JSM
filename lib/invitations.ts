import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { session, user } from './auth-schema';
import { db } from './db';
import {
  invitations,
  userRoles,
  type InvitationRow,
  type UserRole,
} from './schema';

export class InvitationError extends Error {}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function pendingInvitationFor(
  email: string,
): Promise<InvitationRow | null> {
  const normalized = normalizeEmail(email);
  const [row] = await db
    .select()
    .from(invitations)
    .where(
      and(
        eq(invitations.email, normalized),
        eq(invitations.status, 'pending'),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Creates (or re-opens) an invitation for an email address. */
export async function createInvitation(input: {
  email: string;
  role: UserRole;
  invitedBy: string;
}): Promise<InvitationRow> {
  const email = normalizeEmail(input.email);

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);

  if (existingUser) {
    throw new InvitationError('That email already has an account.');
  }

  const [existing] = await db
    .select()
    .from(invitations)
    .where(eq(invitations.email, email))
    .limit(1);

  if (existing?.status === 'pending') {
    throw new InvitationError('An invitation is already pending for that email.');
  }

  if (existing) {
    const [row] = await db
      .update(invitations)
      .set({
        role: input.role,
        status: 'pending',
        invitedBy: input.invitedBy,
        createdAt: new Date(),
        acceptedAt: null,
      })
      .where(eq(invitations.id, existing.id))
      .returning();
    return row;
  }

  const [row] = await db
    .insert(invitations)
    .values({
      id: crypto.randomUUID(),
      email,
      role: input.role,
      invitedBy: input.invitedBy,
    })
    .returning();
  return row;
}

export async function revokeInvitation(id: string): Promise<InvitationRow | null> {
  const [row] = await db
    .update(invitations)
    .set({ status: 'revoked' })
    .where(and(eq(invitations.id, id), eq(invitations.status, 'pending')))
    .returning();
  return row ?? null;
}

export async function listInvitations(): Promise<InvitationRow[]> {
  return db.select().from(invitations).orderBy(desc(invitations.createdAt));
}

/**
 * Marks the pending invitation for this email as accepted and applies its role
 * to the new account. Returns the applied role, or null when there was no
 * invitation (used for the very first, bootstrap admin).
 */
export async function consumeInvitation(
  userId: string,
  email: string,
): Promise<UserRole | null> {
  const normalized = normalizeEmail(email);

  return db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.email, normalized),
          eq(invitations.status, 'pending'),
        ),
      )
      .limit(1);

    if (!invite) return null;

    await tx
      .insert(userRoles)
      .values({ userId, role: invite.role })
      .onConflictDoNothing();

    await tx
      .update(invitations)
      .set({ status: 'accepted', acceptedAt: new Date() })
      .where(eq(invitations.id, invite.id));

    return invite.role;
  });
}

export interface AccountRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  online: boolean;
  lastActiveAt: Date | null;
}

/** Every account in the workspace plus whether it is active right now. */
export async function listAccounts(): Promise<AccountRow[]> {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: userRoles.role,
      createdAt: user.createdAt,
    })
    .from(user)
    .leftJoin(userRoles, eq(userRoles.userId, user.id))
    .orderBy(asc(user.createdAt));

  const sessions = await db
    .select({
      userId: session.userId,
      expiresAt: session.expiresAt,
      updatedAt: session.updatedAt,
    })
    .from(session);

  const now = Date.now();
  const onlineWindow = 15 * 60 * 1000;
  const activity = new Map<string, { lastActiveAt: Date | null }>();

  for (const s of sessions) {
    if (new Date(s.expiresAt).getTime() <= now) continue;
    const at = new Date(s.updatedAt);
    const current = activity.get(s.userId) ?? { lastActiveAt: null };
    if (!current.lastActiveAt || at > current.lastActiveAt) {
      current.lastActiveAt = at;
    }
    activity.set(s.userId, current);
  }

  return rows.map((row) => {
    const lastActiveAt = activity.get(row.id)?.lastActiveAt ?? null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role ?? 'staff',
      createdAt: new Date(row.createdAt),
      online: Boolean(lastActiveAt && now - lastActiveAt.getTime() <= onlineWindow),
      lastActiveAt,
    };
  });
}