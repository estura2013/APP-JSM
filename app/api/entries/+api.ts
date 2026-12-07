import { asc, eq } from 'drizzle-orm';
import { jsonError, requireSession } from '@/lib/apiServer';
import { db } from '@/lib/db';
import { ledgerEntries } from '@/lib/schema';
import { entryInputSchema } from '@/lib/validation';

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return jsonError('Not signed in', 401);

  const customerId = new URL(request.url).searchParams.get('customerId');

  const rows = await db
    .select()
    .from(ledgerEntries)
    .where(customerId ? eq(ledgerEntries.customerId, customerId) : undefined)
    .orderBy(asc(ledgerEntries.date), asc(ledgerEntries.createdAt));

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

  const parsed = entryInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid entry', 400);
  }

  const [row] = await db
    .insert(ledgerEntries)
    .values({
      id: crypto.randomUUID(),
      ...parsed.data,
      createdBy: session.user.id,
    })
    .returning();

  return Response.json(row, { status: 201 });
}
