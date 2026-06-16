/**
 * Reset the site admin password (admin_users table).
 * Usage: DATABASE_URL=... ADMIN_PASSWORD='YourNewPassword' npx tsx scripts/seed-admin-password.ts
 */
import bcrypt from 'bcryptjs';
import pg from 'pg';

async function main() {
  const url = process.env.DATABASE_URL;
  const password = process.env.ADMIN_PASSWORD;
  const username = process.env.ADMIN_USERNAME || 'admin';
  if (!url) {
    console.error('DATABASE_URL required');
    process.exit(1);
  }
  if (!password) {
    console.error('ADMIN_PASSWORD env var is required — refusing to set a default password.');
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const hash = await bcrypt.hash(password, 10);
  await client.query(
    `INSERT INTO admin_users (username, password, is_active)
     VALUES ($1, $2, 1)
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, is_active = 1`,
    [username, hash]
  );
  console.log(`Admin user "${username}" password updated.`);
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
