import { jsonError, requireAdmin } from '@/lib/apiServer';
import { listAccounts, listInvitations } from '@/lib/invitations';

export async function GET(request: Request) {
  const actor = await requireAdmin(request);
  if (actor instanceof Response) return actor;

  const [invitations, accounts] = await Promise.all([
    listInvitations(),
    listAccounts(),
  ]);

  return Response.json({
    currentUserId: actor.session.user.id,
    invitations,
    accounts,
  });
}