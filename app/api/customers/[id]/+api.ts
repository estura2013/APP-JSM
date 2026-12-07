import { eq } from 'drizzle-orm';
import { idFromPath, jsonError, requireSession } from '@/lib/apiServer';
import { db } from '@/lib/db';
import { customers } from '@/lib/schema';
import { customerPatchSchema } from '@/lib/validation';

export async function PUT(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const id = idFromPath(request, 'customers');
  if (!id) return jsonError('Customer id is required', 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body', 400);
  }

  const parsed = customerPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid customer', 400);
  }

  const [row] = await db
    .update(customers)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(customers.id, id))
    .returning();

  if (!row) return jsonError('Customer not found', 404);
  return Response.json(row);
}

export async function DELETE(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const id = idFromPath(request, 'customers');
  if (!id) return jsonError('Customer id is required', 400);

  const deleted = await db
    .delete(customers)
    .where(eq(customers.id, id))
    .returning({ id: customers.id });

  if (deleted.length === 0) return jsonError('Customer not found', 404);
  return Response.json({ ok: true, id });
}
