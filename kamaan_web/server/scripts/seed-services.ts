/**
 * Seed service_offerings from frontend SERVICE_OFFERINGS bundle.
 * Usage: npm run seed:services --prefix kamaan_web/server
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const offeringsPath = path.resolve(__dirname, '../../frontend/src/lib/serviceOfferings.ts');
const landingPath = path.resolve(__dirname, '../../frontend/src/markup/services-main.html');

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL required');
    process.exit(1);
  }

  const mod = await import(offeringsPath);
  const items = mod.SERVICE_OFFERINGS as Record<string, unknown>[];
  if (!Array.isArray(items)) {
    console.error('SERVICE_OFFERINGS not found in', offeringsPath);
    process.exit(1);
  }

  const client = new pg.Client({ connectionString: url });
  await client.connect();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    await client.query(
      `INSERT INTO service_offerings (
         category, slug, title, summary, intro, body_json, deliverables_json, page_json, sort_order, is_published
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, 1)
       ON CONFLICT (category, slug) DO UPDATE SET
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         intro = EXCLUDED.intro,
         body_json = EXCLUDED.body_json,
         deliverables_json = EXCLUDED.deliverables_json,
         page_json = EXCLUDED.page_json,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW()`,
      [
        item.category,
        item.slug,
        item.title,
        item.summary,
        item.intro,
        JSON.stringify(item.body ?? []),
        JSON.stringify(item.deliverables ?? []),
        item.page ? JSON.stringify(item.page) : null,
        i,
      ]
    );
  }

  if (fs.existsSync(landingPath)) {
    const html = fs.readFileSync(landingPath, 'utf8');
    await client.query(
      `INSERT INTO services_landing (id, html_content, updated_at)
       VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET html_content = EXCLUDED.html_content, updated_at = NOW()`,
      [html]
    );
  }

  console.log(`Seeded ${items.length} service offerings.`);
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
