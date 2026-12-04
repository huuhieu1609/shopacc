import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';

function cleanRawUrl(raw) {
  if (!raw) return undefined;
  const cleaned = String(raw)
    .trim()
    .replace(/^[A-Z0-9_]+\s*=\s*/, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();
  if (!cleaned.startsWith('postgres://') && !cleaned.startsWith('postgresql://')) {
    return undefined;
  }
  return fixPasswordInUrl(cleaned);
}

// Fix passwords pasted as "[secret ]" (Supabase placeholder brackets) or containing raw spaces/special chars
function fixPasswordInUrl(url) {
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

function normalizeRuntimeUrl(raw) {
  const cleaned = cleanRawUrl(raw);
  if (!cleaned) return undefined;
  try {
    const parsed = new URL(cleaned);
    parsed.searchParams.delete('channel_binding');
    parsed.searchParams.delete('supa');
    if (
      (parsed.hostname.includes('-pooler.') || parsed.port === '6543') &&
      !parsed.searchParams.has('pgbouncer')
    ) {
      parsed.searchParams.set('pgbouncer', 'true');
    }
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '20');
    }
    return parsed.toString();
  } catch {
    return cleaned;
  }
}

function deriveMigrationUrl() {
  // If DATABASE_URL uses Supabase IPv4 pooler (:6543), derive IPv4 Session Pooler (:5432)
  // because Supabase's direct host (db.*.supabase.co) is IPv6-only and unreachable from CI containers!
  const poolerCandidate = cleanRawUrl(
    process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL,
  );
  if (poolerCandidate && poolerCandidate.includes('pooler.supabase.com')) {
    try {
      const parsed = new URL(poolerCandidate);
      parsed.port = '5432';
      parsed.searchParams.delete('pgbouncer');
      parsed.searchParams.delete('supa');
      parsed.searchParams.delete('channel_binding');
      parsed.searchParams.set('connect_timeout', '20');
      return parsed.toString();
    } catch {
      // Fallback below
    }
  }

  const directCandidate = cleanRawUrl(
    process.env.DATABASE_URL_UNPOOLED ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL,
  );
  if (!directCandidate) return undefined;
  try {
    const parsed = new URL(directCandidate);
    parsed.searchParams.delete('pgbouncer');
    parsed.searchParams.delete('supa');
    parsed.searchParams.delete('channel_binding');
    parsed.searchParams.set('connect_timeout', '20');
    return parsed.toString();
  } catch {
    return directCandidate;
  }
}

function run(cmd, customEnv = process.env) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', env: customEnv });
}

const migrationUrl = deriveMigrationUrl();
const runtimeUrl = normalizeRuntimeUrl(
  process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING,
);

if (runtimeUrl) {
  process.env.DATABASE_URL = runtimeUrl;
}

run('npx prisma generate');

const isRemoteDb =
  migrationUrl &&
  !migrationUrl.includes('localhost') &&
  !migrationUrl.includes('127.0.0.1');

if (isRemoteDb) {
  console.log('Detected remote PostgreSQL URL — syncing schema and seeding initial data...');
  try {
    const u = new URL(migrationUrl);
    const pwd = decodeURIComponent(u.password);
    const hash = createHash('sha256').update(pwd).digest('hex').slice(0, 8);
    console.log(
      `[db-check] user=${u.username} host=${u.hostname} pwdLength=${pwd.length} endsWithSpace=${pwd.endsWith(' ')} pwdHash=${hash}`,
    );
  } catch {
    console.log('[db-check] could not parse migration URL');
  }
  try {
    run('npx prisma db push --skip-generate', { ...process.env, DATABASE_URL: migrationUrl });
    run('npx tsx prisma/seed.ts', { ...process.env, DATABASE_URL: migrationUrl });
  } catch (err) {
    console.warn('Warning: Automatic db push/seed skipped or failed during build:', err?.message || err);
  }
} else {
  console.log('No remote DATABASE_URL detected during build — skipping automatic db push/seed.');
}

run('npx next build');
