import { jsonError, requireActor } from '@/lib/apiServer';

export async function GET(request: Request) {
  const actor = await requireActor(request);
  if (!actor) return jsonError('Not signed in', 401);

  return Response.json({
    user: {
      id: actor.session.user.id,
      name: actor.session.user.name,
      email: actor.session.user.email,
    },
    role: actor.role,
  });
}
