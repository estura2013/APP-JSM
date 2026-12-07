import { createAuthClient } from 'better-auth/react';

/**
 * Auth client. The base URL is derived from the current origin so the same
 * build works on localhost, the ngrok tunnel and the Ideavo preview host.
 */
export const authClient = createAuthClient({
  baseURL: typeof window !== 'undefined' ? window.location.origin : undefined,
});
