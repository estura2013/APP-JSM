import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  out: './drizzle',
  schema: ['./lib/schema.ts', './lib/auth-schema.ts'],
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
