/**
 * Seed published works_projects (+ matching case_studies) for the homepage orbit and /works.
 *
 * Usage (repo root .env with DATABASE_URL):
 *   npm run seed:works-orbit --prefix kamaan_web/server
 *
 * Safe to re-run: upserts by slug.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as dotenv } from 'dotenv';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const kamaanWebRoot = path.resolve(here, '..', '..');
const monorepoRootEnv = path.resolve(kamaanWebRoot, '..', '.env');
const kamaanWebEnv = path.resolve(kamaanWebRoot, '.env');
const serverEnv = path.resolve(here, '..', '.env');

if (fs.existsSync(monorepoRootEnv)) {
  dotenv({ path: monorepoRootEnv });
} else if (fs.existsSync(kamaanWebEnv)) {
  dotenv({ path: kamaanWebEnv });
} else if (fs.existsSync(serverEnv)) {
  dotenv({ path: serverEnv });
} else {
  dotenv();
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required (/.env, kamaan_web/.env, or kamaan_web/server/.env).');
  process.exit(1);
}

type WorkSeed = {
  title: string;
  slug: string;
  industry: string;
  categories: string;
  summary: string;
  main_media_type: 'image' | 'video';
  main_media_url: string;
  sort_order: number;
};

/** Paths under /media/works — match files you keep in repo or upload later. */
const WORKS: WorkSeed[] = [
  {
    title: 'Helvetic Padel',
    slug: 'helvetic-padel',
    industry: 'sports',
    categories: 'Brand, Web',
    summary: 'Series branding and digital presence.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-155837-39962fd0.jpg',
    sort_order: 0,
  },
  {
    title: 'Interior Moderna',
    slug: 'interior-moderna',
    industry: 'interiors',
    categories: 'Web, Identity',
    summary: 'Editorial web experience.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-162727-0668a1ac.jpg',
    sort_order: 1,
  },
  {
    title: 'Digital Aura',
    slug: 'digital-aura',
    industry: 'technology',
    categories: 'Product, UI',
    summary: 'SaaS dashboard and marketing site.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-162805-94977259.jpg',
    sort_order: 2,
  },
  {
    title: 'Maraya Rituals',
    slug: 'maraya-rituals',
    industry: 'wellness',
    categories: 'E-commerce, Brand',
    summary: 'Luxury ritual brand launch.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-162826-22d8029a.jpg',
    sort_order: 3,
  },
  {
    title: 'EbbnFlow',
    slug: 'ebbnflow',
    industry: 'fintech',
    categories: 'Web, Motion',
    summary: 'Fintech narrative and site.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-162916-be0c075a.jpg',
    sort_order: 4,
  },
  {
    title: 'Shaal',
    slug: 'shaal',
    industry: 'retail',
    categories: 'Brand, Campaign',
    summary: 'Retail campaign and digital toolkit.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-164018-2960c450.jpg',
    sort_order: 5,
  },
  {
    title: 'Wasssl',
    slug: 'wasssl',
    industry: 'consumer',
    categories: 'Identity, Packaging',
    summary: 'Consumer brand refresh.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-164955-22cc3049.jpg',
    sort_order: 6,
  },
  {
    title: 'Amena',
    slug: 'amena',
    industry: 'beauty',
    categories: 'Web, Content',
    summary: 'Beauty brand storytelling.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-155837-39962fd0.jpg',
    sort_order: 7,
  },
  {
    title: 'Showreel',
    slug: 'kamaan-showreel',
    industry: 'agency',
    categories: 'Motion',
    summary: '120fps motion showcase.',
    main_media_type: 'video',
    main_media_url: '/media/showreel-120fps.mp4',
    sort_order: 8,
  },
  {
    title: 'Studio B-roll',
    slug: 'studio-broll',
    industry: 'creative',
    categories: 'Motion, Social',
    summary: 'B-roll and social cutdowns.',
    main_media_type: 'image',
    main_media_url: '/media/works/works-20260326-162727-0668a1ac.jpg',
    sort_order: 9,
  },
];

function initials(title: string): string {
  const t = title.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 2);
  return t || 'cs';
}

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: url });
  const year = new Date().getFullYear();

  try {
    for (const w of WORKS) {
      await pool.query(
        `INSERT INTO works_projects
           (title, slug, industry, categories, summary, main_media_type, main_media_url, is_published, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,1,$8)
         ON CONFLICT (slug) DO UPDATE SET
           title = EXCLUDED.title,
           industry = EXCLUDED.industry,
           categories = EXCLUDED.categories,
           summary = EXCLUDED.summary,
           main_media_type = EXCLUDED.main_media_type,
           main_media_url = EXCLUDED.main_media_url,
           is_published = 1,
           sort_order = EXCLUDED.sort_order`,
        [
          w.title,
          w.slug,
          w.industry,
          w.categories,
          w.summary,
          w.main_media_type,
          w.main_media_url,
          w.sort_order,
        ]
      );

      await pool.query(
        `INSERT INTO case_studies
           (slug, title, year, industry, tagline, hero_color, hero_initials, client_name, client_country_code, location_label, timezone, book_call_url, is_published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1)
         ON CONFLICT (slug) DO UPDATE SET
           title = EXCLUDED.title,
           industry = EXCLUDED.industry,
           year = EXCLUDED.year,
           is_published = 1`,
        [
          w.slug,
          w.title,
          year,
          w.industry,
          '',
          '#5b21b6',
          initials(w.title),
          '',
          '',
          '',
          'UTC',
          '/contact',
        ]
      );
    }
    console.log(`Seeded ${WORKS.length} works_projects + case_studies (by slug).`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
