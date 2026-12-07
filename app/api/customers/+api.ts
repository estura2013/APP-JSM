import { asc } from 'drizzle-orm';
import { jsonError, requireSession } from '@/lib/apiServer';
import { db } from '@/lib/db';
import { customers } from '@/lib/schema';
import { customerInputSchema } from '@/lib/validation';

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const rows = await db.select().from(customers).orderBy(asc(customers.name));
  return Response.json(rows);
}

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body', 400);
  }

  const parsed = customerInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid customer', 400);
  }

  const [row] = await db
    .insert(customers)
    .values({
      id: crypto.randomUUID(),
      ...parsed.data,
      createdBy: session.user.id,
    })
    .returning();

  return Response.json(row, { status: 201 });
}
