import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sql } from 'drizzle-orm';
import { db } from './db';
import * as authSchema from './auth-schema';
import { consumeInvitation, pendingInvitationFor } from './invitations';
import { ensureRole, isAllowlistedAdmin } from './roles';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: authSchema.user,
      session: authSchema.session,
      account: authSchema.account,
      verification: authSchema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
  },
  session: {
    // Refresh the session record at least every 5 minutes of activity so the
    // workspace screen can show a meaningful "active now" presence.
    updateAge: 60 * 5,
  },
  databaseHooks: {
    user: {
      create: {
        // Invite-only: an account may only be opened for an email that an admin
        // has invited (the very first account bootstraps the workspace).
        before: async (newUser) => {
          const email = String(newUser.email ?? '').trim().toLowerCase();

          const [{ count } = { count: 0 }] = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(authSchema.user);

          if (count === 0) return;
          if (isAllowlistedAdmin(email)) return;

          const invite = await pendingInvitationFor(email);
          if (!invite) {
            throw new APIError('FORBIDDEN', {
              message:
                'This email has not been invited. Ask your workspace admin for an invitation.',
            });
          }
        },
        // Apply the invited role (or bootstrap the first admin).
        after: async (newUser) => {
          const email = String(newUser.email ?? '').trim().toLowerCase();
          const invitedRole = await consumeInvitation(newUser.id, email);
          if (!invitedRole) {
            await ensureRole(newUser.id, email);
          }
        },
      },
    },
  },
  baseURL: {
    // The app is served from several hosts (localhost, the exp.direct tunnel and
    // the cross-origin Ideavo preview host). Accept any host and derive the base
    // URL from the incoming request so sign-in works everywhere.
    allowedHosts: ['*'],
    fallback: process.env.BETTER_AUTH_URL,
  },
  // Allow the preview host and every origin the app is embedded from.
  trustedOrigins: ['*'],
  advanced: {
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session['user'];
