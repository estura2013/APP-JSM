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
    allowedHosts: ['localhost:*', '*.exp.direct', '*.ngrok-free.app', '*.ideavo.ai'],
    fallback: process.env.BETTER_AUTH_URL,
  },
  advanced: {
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session['user'];
