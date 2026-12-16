import { idFromPath, jsonError, requireAdmin } from '@/lib/apiServer';
import { revokeInvitation } from '@/lib/invitations';

export async function DELETE(request: Request) {
  const actor = await requireAdmin(request);
  if (actor instanceof Response) return actor;

  const id = idFromPath(request, 'invitations');
  if (!id) return jsonError('Missing invitation id', 400);

  const row = await revokeInvitation(id);
  if (!row) {
    return jsonError('Invitation not found or already handled', 404);
  }

  return Response.json(row);
}