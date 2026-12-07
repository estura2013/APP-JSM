import { auth } from './auth';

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

/** Extracts the dynamic segment that follows `parent` in the URL path. */
export function idFromPath(request: Request, parent: string) {
  const { pathname } = new URL(request.url);
  const parts = pathname.split('/').filter(Boolean);
  const idx = parts.indexOf(parent);
  const raw = idx >= 0 ? parts[idx + 1] : '';
  return raw ? decodeURIComponent(raw) : '';
}
