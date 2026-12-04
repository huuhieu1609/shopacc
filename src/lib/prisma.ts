import { PrismaClient } from '@prisma/client';

// Fix passwords pasted as "[secret ]" (Supabase placeholder brackets) or containing raw spaces/special chars
export function fixPasswordInUrl(url: string): string {
  const m = url.match(/^(postgres(?:ql)?:\/\/)([^:@\/]+):(.*)@([^@]+)$/);
  if (!m) return url;
  let pwd = m[3];
  const bracket = pwd.match(/^\[(.*)\]$/);
  if (bracket) pwd = bracket[1];
  let decoded = pwd;
  try {
    decoded = decodeURIComponent(pwd);
  } catch {
    decoded = pwd;
  }
  return `${m[1]}${m[2]}:${encodeURIComponent(decoded)}@${m[4]}`;
}

function normalizePrismaPostgresUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  // Strip accidental KEY= prefix or surrounding quotes when pasted into env vars UI
  const cleaned = fixPasswordInUrl(
    raw
      .trim()
      .replace(/^[A-Z0-9_]+\s*=\s*/, '')
      .replace(/^['"]|['"]$/g, '')
      .trim()
  );
  if (!cleaned.startsWith('postgres://') && !cleaned.startsWith('postgresql://')) {
    return undefined;
  }
  try {
    const parsed = new URL(cleaned);
    // Strip provider-specific params that Prisma's Rust query engine rejects
    parsed.searchParams.delete('channel_binding');
    parsed.searchParams.delete('supa');
    // Enable pgbouncer mode automatically on Neon (-pooler.) and Supabase transaction pooler (:6543)
    if (
      (parsed.hostname.includes('-pooler.') || parsed.port === '6543') &&
      !parsed.searchParams.has('pgbouncer')
    ) {
      parsed.searchParams.set('pgbouncer', 'true');
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15');
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

export function resolveDatabaseUrl(): string | undefined {
  const raw =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.NEON_DATABASE_URL ||
    process.env.SUPABASE_DB_URL;

  return normalizePrismaPostgresUrl(raw);
}

const resolvedUrl = resolveDatabaseUrl();
if (resolvedUrl) {
  process.env.DATABASE_URL = resolvedUrl;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
