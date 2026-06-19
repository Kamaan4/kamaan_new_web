import type { Express, Request, Response } from 'express';
import express from 'express';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession } from './auth.js';

const CASE_SELECT_PUBLIC = `SELECT cs.id, cs.slug, cs.title, cs.year, cs.industry, cs.tagline, cs.hero_intro, cs.hero_color, cs.hero_initials,
  cs.client_name, cs.client_country_code, cs.location_label, cs.timezone, cs.book_call_url, cs.launch_project_url, cs.launch_project_label,
  cs.promo_kicker, cs.promo_headline, cs.promo_badge, cs.promo_video_url, cs.promo_video_poster_url, cs.promo_overlay_label,
  cs.case_study_video_title, cs.case_study_video_title_color, cs.post_video_heading, cs.post_video_description,
  wp.main_media_url AS cover_url, wp.main_media_type AS cover_media_type
  FROM case_studies cs
  INNER JOIN works_projects wp ON wp.slug = cs.slug AND wp.is_published = 1
  WHERE cs.slug = $1 AND cs.is_published = 1 LIMIT 1`;

export function installCaseStudyRoutes(app: Express): void {
  app.all('/api/case-study.php', caseStudyPublicHandler);
  app.all('/api/case-study-admin.php', express.json({ limit: '2mb' }), caseStudyAdminHandler);
}

async function caseStudyPublicHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, OPTIONS', 'Content-Type');
  if (handleOptions(req, res, 'GET, OPTIONS', 'Content-Type')) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  const slug = String(req.query.slug ?? '').trim();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    res.status(400).json({ error: 'Invalid or missing slug.' });
    return;
  }
  try {
    const { rows } = await pool.query(CASE_SELECT_PUBLIC, [slug]);
    const row = rows[0] as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Case study not found.' });
      return;
    }
    if (!String(row.book_call_url ?? '').trim()) row.book_call_url = '/contact';
    row.year = row.year != null ? Number(row.year) : null;
    row.gallery = [] as unknown[];

    try {
      const w = await pool.query(
        `SELECT b.media_url, b.caption, b.layout_type, b.media_type, b.sort_order
         FROM works_projects p
         INNER JOIN works_project_blocks b ON b.project_id = p.id
         WHERE p.slug = $1
         ORDER BY b.sort_order ASC, b.id ASC`,
        [slug]
      );
      const mapped = w.rows.map((wr) => ({
        image_url: String(wr.media_url ?? ''),
        caption: String(wr.caption ?? ''),
        label: String(wr.layout_type ?? '').toUpperCase(),
        media_type: String(wr.media_type ?? 'image'),
        layout_type: String(wr.layout_type ?? 'short'),
        sort_order: Number(wr.sort_order ?? 0),
      }));
      if (mapped.length) (row.gallery as unknown[]).push(...mapped);
    } catch {
      /* fallback */
    }

    const caseStudyId = Number(row.id ?? 0);
    if (Array.isArray(row.gallery) && row.gallery.length === 0 && caseStudyId > 0) {
      try {
        const g = await pool.query(
          `SELECT image_url, caption, label, sort_order
           FROM case_study_gallery_items WHERE case_study_id = $1 ORDER BY sort_order ASC, id ASC`,
          [caseStudyId]
        );
        row.gallery = g.rows;
      } catch {
        row.gallery = [];
      }
    }

    delete row.id;
    res.json(row);
  } catch {
    res.status(500).json({ error: 'Query failed. Ensure sql/case_studies.sql is imported.' });
  }
}

async function caseStudyAdminHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, PUT, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, PUT, OPTIONS')) return;
  if (!requireAdminSession(req, res)) return;

  if (req.method === 'GET') {
    const slug = String(req.query.slug ?? '').trim();
    if (!slug) {
      const { rows } = await pool.query(
        `SELECT slug, title FROM (
           SELECT slug, title FROM case_studies
           UNION
           SELECT slug, title FROM works_projects
         ) t ORDER BY title ASC, slug ASC`
      );
      res.json(rows);
      return;
    }
    const { rows } = await pool.query(
      `SELECT slug, title, year, industry, hero_color, hero_initials, tagline, hero_intro,
              promo_kicker, promo_headline, promo_badge, promo_video_poster_url, book_call_url,
              launch_project_url, launch_project_label,
              client_name, client_country_code, location_label, timezone,
              case_study_video_title, case_study_video_title_color, promo_overlay_label, promo_video_url,
              post_video_heading, post_video_description, is_published
       FROM case_studies WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    if (rows[0]) {
      res.json(rows[0]);
      return;
    }
    const w = await pool.query(`SELECT slug, title, industry FROM works_projects WHERE slug = $1 LIMIT 1`, [slug]);
    if (!w.rows[0]) {
      res.status(404).json({ error: 'Case study not found.' });
      return;
    }
    const wr = w.rows[0] as { slug: string; title: string; industry: string };
    res.json({
      slug: String(wr.slug ?? slug),
      title: String(wr.title ?? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())),
      year: new Date().getFullYear(),
      industry: String(wr.industry ?? ''),
      hero_color: '#0a0a0a',
      tagline: '',
      hero_intro: '',
      promo_kicker: '',
      promo_headline: '',
      promo_badge: '',
      promo_video_poster_url: '',
      book_call_url: '',
      launch_project_url: '',
      launch_project_label: '',
      client_name: '',
      client_country_code: '',
      location_label: '',
      timezone: 'UTC',
      case_study_video_title: '',
      case_study_video_title_color: '#ffffff',
      promo_overlay_label: '',
      promo_video_url: '',
      post_video_heading: '',
      post_video_description: '',
      hero_initials: '',
      is_published: 1,
    });
    return;
  }

  if (req.method === 'PUT') {
    const data = req.body as Record<string, unknown>;
    const slug = String(data.slug ?? '').trim();
    if (!slug) {
      res.status(400).json({ error: 'slug is required.' });
      return;
    }
    const title = String(data.title ?? '').trim();
    const year = Number(data.year ?? 0);
    const industry = String(data.industry ?? '').trim();
    const heroColor = String(data.hero_color ?? '#5b21b6').trim();
    const tagline = String(data.tagline ?? '').trim();
    const heroIntro = String(data.hero_intro ?? '').trim();
    const promoKicker = String(data.promo_kicker ?? '').trim();
    const promoHeadline = String(data.promo_headline ?? '').trim();
    const promoBadge = String(data.promo_badge ?? '').trim();
    const posterUrl = String(data.promo_video_poster_url ?? '').trim();
    const videoTitle = String(data.case_study_video_title ?? '').trim();
    const videoTitleColor = String(data.case_study_video_title_color ?? '#ffffff').trim();
    const overlayLabel = String(data.promo_overlay_label ?? '').trim();
    const videoUrl = String(data.promo_video_url ?? '').trim();
    const descHeading = String(data.post_video_heading ?? '').trim();
    const descText = String(data.post_video_description ?? '').trim();
    const bookCallUrl = String(data.book_call_url ?? '').trim();
    const launchUrl = String(data.launch_project_url ?? '').trim();
    const launchLabel = String(data.launch_project_label ?? '').trim();
    const clientName = String(data.client_name ?? '').trim();
    const clientCountryCode = String(data.client_country_code ?? '').trim();
    const locationLabel = String(data.location_label ?? '').trim();
    const timezone = String(data.timezone ?? 'UTC').trim() || 'UTC';
    const heroInitials = String(data.hero_initials ?? '').trim();
    const isPublished = Number(data.is_published) === 0 ? 0 : 1;

    try {
      await pool.query(
        `UPDATE case_studies SET
           title = $1, year = $2, industry = $3, hero_color = $4, tagline = $5, hero_intro = $6,
           promo_kicker = $7, promo_headline = $8, promo_badge = $9, promo_video_poster_url = $10, book_call_url = $11,
           launch_project_url = $12, launch_project_label = $13,
           case_study_video_title = $14, case_study_video_title_color = $15,
           promo_overlay_label = $16, promo_video_url = $17,
           post_video_heading = $18, post_video_description = $19,
           client_name = $20, client_country_code = $21, location_label = $22, timezone = $23,
           hero_initials = COALESCE(NULLIF($24, ''), hero_initials),
           is_published = $25
         WHERE slug = $26`,
        [
          title,
          year,
          industry,
          heroColor,
          tagline,
          heroIntro,
          promoKicker,
          promoHeadline,
          promoBadge,
          posterUrl,
          bookCallUrl,
          launchUrl,
          launchLabel,
          videoTitle,
          videoTitleColor,
          overlayLabel,
          videoUrl,
          descHeading,
          descText,
          clientName,
          clientCountryCode,
          locationLabel,
          timezone,
          heroInitials,
          isPublished,
          slug,
        ]
      );
      const ex = await pool.query(`SELECT 1 FROM case_studies WHERE slug = $1 LIMIT 1`, [slug]);
      if (!ex.rows[0]) {
        const baseTitle = title || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        const baseYear = year > 0 ? year : new Date().getFullYear();
        const baseColor = heroColor || '#0a0a0a';
        const initials = heroInitials || (() => {
          const s = baseTitle.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 2);
          return s || 'cs';
        })();
        await pool.query(
          `INSERT INTO case_studies (
             slug, title, year, industry, tagline, hero_intro, hero_color, hero_initials,
             client_name, client_country_code, location_label, timezone, book_call_url,
             launch_project_url, launch_project_label,
             promo_kicker, promo_headline, promo_badge, promo_video_poster_url,
             case_study_video_title, case_study_video_title_color, promo_overlay_label, promo_video_url,
             post_video_heading, post_video_description, is_published
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8,
             $9, $10, $11, $12, $13,
             $14, $15,
             $16, $17, $18, $19,
             $20, $21, $22, $23,
             $24, $25, $26
           )`,
          [
            slug,
            baseTitle,
            baseYear,
            industry,
            tagline,
            heroIntro,
            baseColor,
            initials,
            clientName,
            clientCountryCode,
            locationLabel,
            timezone,
            bookCallUrl,
            launchUrl,
            launchLabel,
            promoKicker,
            promoHeadline,
            promoBadge,
            posterUrl,
            videoTitle,
            videoTitleColor,
            overlayLabel,
            videoUrl,
            descHeading,
            descText,
            isPublished,
          ]
        );
      }
      await pool.query(`UPDATE works_projects SET is_published = $1 WHERE slug = $2`, [isPublished, slug]);
      res.json({ ok: true, slug });
    } catch (e: unknown) {
      const err = e as { code?: string; message?: string };
      const msg = String(err.message ?? '');
      if (err.code === '22001' || /value too long/i.test(msg)) {
        res.status(400).json({
          error:
            'Text is too long for a database field. Run sql/case_studies_post_video_description_text.sql in phpMyAdmin, or shorten the text.',
          detail: msg,
        });
        return;
      }
      res.status(500).json({
        error: 'Could not save (database error).',
        detail: msg,
        sqlstate: err.code,
      });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
