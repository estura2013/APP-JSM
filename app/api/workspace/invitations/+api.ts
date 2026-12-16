import { jsonError, requireAdmin } from '@/lib/apiServer';
import { createInvitation, InvitationError } from '@/lib/invitations';
import { invitationInputSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const actor = await requireAdmin(request);
  if (actor instanceof Response) return actor;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body', 400);
  }

  const parsed = invitationInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid invitation', 400);
  }

  try {
    const invitation = await createInvitation({
      ...parsed.data,
      invitedBy: actor.session.user.id,
    });
    return Response.json(invitation, { status: 201 });
  } catch (err) {
    if (err instanceof InvitationError) {
      return jsonError(err.message, 400);
    }
    throw err;
  }
}