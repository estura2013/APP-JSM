import 'dotenv/config';
import dns from 'node:dns';
import https from 'node:https';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

dns.setDefaultResultOrder('ipv4first');

const DOH_ENDPOINTS = [
  'https://cloudflare-dns.com/dns-query',
  'https://dns.google/resolve',
];

const RESOLVE_TTL_MS = 5 * 60 * 1000;
const RESOLVE_TIMEOUT_MS = 3000;

type CacheEntry = { address: string; expires: number };
const resolveCache = new Map<string, CacheEntry>();

function resolveViaDoh(hostname: string): Promise<string[]> {
  const attempt = (endpoint: string): Promise<string[]> =>
    new Promise((resolve, reject) => {
      const url = `${endpoint}?name=${encodeURIComponent(hostname)}&type=A`;
      const req = https.get(
        url,
        { headers: { accept: 'application/dns-json' }, timeout: RESOLVE_TIMEOUT_MS },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => {
            try {
              const json = JSON.parse(body) as {
                Answer?: { type: number; data: string }[];
              };
              const ips = (json.Answer ?? [])
                .filter((a) => a.type === 1)
                .map((a) => a.data);
              if (ips.length) resolve(ips);
              else reject(new Error('no A records'));
            } catch (err) {
              reject(err);
            }
          });
        },
      );
      req.on('timeout', () => req.destroy(new Error('doh timeout')));
      req.on('error', reject);
    });

  return DOH_ENDPOINTS.reduce<Promise<string[]>>(
    (chain, endpoint) => chain.catch(() => attempt(endpoint)),
    Promise.reject(new Error('no endpoints')),
  );
}

function systemLookup(hostname: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    dns.lookup(hostname, { family: 4, all: true }, (err, addresses) => {
      if (err) return reject(err);
      resolve(addresses.map((a) => a.address));
    });
  });
}

async function resolveHost(hostname: string): Promise<string[]> {
  const cached = resolveCache.get(hostname);
  if (cached && cached.expires > Date.now()) return [cached.address];

  try {
    const ips = await resolveViaDoh(hostname);
    const address = ips[0];
    resolveCache.set(hostname, { address, expires: Date.now() + RESOLVE_TTL_MS });
    return ips;
  } catch {
    const ips = await systemLookup(hostname);
    if (ips[0]) {
      resolveCache.set(hostname, { address: ips[0], expires: Date.now() + RESOLVE_TTL_MS });
    }
    return ips;
  }
}

const dbHostname = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? '').hostname;
  } catch {
    return '';
  }
})();

const originalLookup = dns.lookup;

const patchedLookup: typeof dns.lookup = (((
  hostname: string,
  options: unknown,
  callback: unknown,
) => {
  const opts =
    typeof options === 'function'
      ? ({} as dns.LookupOptions)
      : ((options ?? {}) as dns.LookupOptions);
  const cb = (typeof options === 'function' ? options : callback) as (
    err: NodeJS.ErrnoException | null,
    address: unknown,
    family?: number,
  ) => void;

  if (hostname !== dbHostname) {
    return originalLookup(
      hostname,
      options as never,
      callback as never,
    );
  }

  resolveHost(hostname)
    .then((ips) => {
      if (opts.all) {
        cb(null, ips.map((address) => ({ address, family: 4 })));
      } else {
        cb(null, ips[0], 4);
      }
    })
    .catch((err) => cb(err, undefined));
}) as unknown as typeof dns.lookup;

if (dbHostname) {
  dns.lookup = patchedLookup;
}

const globalForDb = globalThis as unknown as {
  pool?: Pool;
};

export const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL?.includes('sslmode=require')
      ? { rejectUnauthorized: false }
      : undefined,
    connectionTimeoutMillis: 15000,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.pool = pool;

export const db = drizzle(pool, { casing: 'snake_case' });
