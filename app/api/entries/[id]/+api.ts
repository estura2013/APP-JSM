import { eq } from 'drizzle-orm';
import { idFromPath, jsonError, requireSession } from '@/lib/apiServer';
import { db } from '@/lib/db';
import { ledgerEntries } from '@/lib/schema';
import { entryPatchSchema } from '@/lib/validation';

export async function PUT(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const id = idFromPath(request, 'entries');
  if (!id) return jsonError('Entry id is required', 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body', 400);
  }

  const parsed = entryPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid entry', 400);
  }

  const [row] = await db
    .update(ledgerEntries)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(ledgerEntries.id, id))
    .returning();

  if (!row) return jsonError('Entry not found', 404);
  return Response.json(row);
}

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const id = idFromPath(request, 'entries');
  if (!id) return jsonError('Entry id is required', 400);

  const deleted = await db
    .delete(ledgerEntries)
    .where(eq(ledgerEntries.id, id))
    .returning({ id: ledgerEntries.id });

  if (deleted.length === 0) return jsonError('Entry not found', 404);
  return Response.json({ ok: true, id });
}
