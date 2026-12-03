import { execSync } from 'node:child_process';

function normalizeUrl(raw, forMigration = false) {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete('channel_binding');
    parsed.searchParams.delete('supa');
    if (
      !forMigration &&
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
    return raw;
  }
}

function run(cmd, customEnv = process.env) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', env: customEnv });
}

const migrationUrl = normalizeUrl(
  process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL,
  true,
);

const runtimeUrl = normalizeUrl(
  process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING,
  false,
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
    run('npx prisma db push --skip-generate', { ...process.env, DATABASE_URL: migrationUrl });
    run('npx tsx prisma/seed.ts', { ...process.env, DATABASE_URL: migrationUrl });
  } catch (err) {
    console.warn('Warning: Automatic db push/seed skipped or failed during build:', err?.message || err);
  }
} else {
  console.log('No remote DATABASE_URL detected during build — skipping automatic db push/seed.');
}

run('npx next build');
