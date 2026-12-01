import { execSync } from 'node:child_process';

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', env: process.env });
}

const dbUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  process.env.NEON_DATABASE_URL ||
  process.env.SUPABASE_DB_URL;

if (dbUrl && !process.env.DATABASE_URL) {
  process.env.DATABASE_URL = dbUrl;
}

run('npx prisma generate');

const isRemoteDb =
  dbUrl &&
  !dbUrl.includes('localhost') &&
  !dbUrl.includes('127.0.0.1');

if (isRemoteDb) {
  console.log('Detected remote PostgreSQL URL — syncing schema and seeding initial data...');
  try {
    run('npx prisma db push --skip-generate');
    run('npx tsx prisma/seed.ts');
  } catch (err) {
    console.warn('Warning: Automatic db push/seed skipped or failed during build:', err?.message || err);
  }
} else {
  console.log('No remote DATABASE_URL detected during build — skipping automatic db push/seed.');
}

run('npx next build');
