import { auth } from './auth';
import { ensureRole, roleFor } from './roles';
import type { UserRole } from './schema';

export type AppSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

/** Returns the signed-in session, or null when the request is unauthenticated. */
export async function requireSession(
  request: Request,
): Promise<AppSession | null> {
  return auth.api.getSession({ headers: request.headers });
}

/** Resolves the signed-in user's role, provisioning it on first use. */
export function sessionRole(session: AppSession): Promise<UserRole> {
  return ensureRole(session.user.id, session.user.email);
}

/** Like `requireSession` but also returns the user's role. */
export async function requireActor(
  request: Request,
): Promise<{ session: AppSession; role: UserRole } | null> {
  const session = await requireSession(request);
  if (!session) return null;
  const role = await sessionRole(session);
  return { session, role };
}

/** Guards a destructive action so only admins may proceed. */
export async function requireAdmin(
  request: Request,
): Promise<{ session: AppSession; role: UserRole } | Response> {
  const actor = await requireActor(request);
  if (!actor) return jsonError('Not signed in', 401);
  if (actor.role !== 'admin') {
    return jsonError('Only an admin can do this', 403);
  }
  return actor;
}

/** Extracts the dynamic segment that follows `parent` in the URL path. */
export function idFromPath(request: Request, parent: string) {
  const { pathname } = new URL(request.url);
  const parts = pathname.split('/').filter(Boolean);
  const idx = parts.indexOf(parent);
  const raw = idx >= 0 ? parts[idx + 1] : '';
  return raw ? decodeURIComponent(raw) : '';
}

export { roleFor };

