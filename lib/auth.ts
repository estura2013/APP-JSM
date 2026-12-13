import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from './db';
import * as authSchema from './auth-schema';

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
