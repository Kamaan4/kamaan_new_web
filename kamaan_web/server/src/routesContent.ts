import type { Express, Request, Response } from 'express';
import express from 'express';
import multer from 'multer';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession } from './auth.js';
import { detectMime, randomSuffix, writeMediaFile } from './uploads.js';
import { pgDateString, pgTimestampString } from './format.js';
import {
  normalizeBlogCategoriesCsv,
  normalizeCategoriesFromPost,
  readingMinutesFromHtml,
} from './blogCategories.js';
import { normalizeBlogSlug } from './blogSlug.js';

const uploadMem = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 125 * 1024 * 1024 },
});

export function installContentRoutes(app: Express): void {
  const json = express.json({ limit: '15mb' });
  app.all('/api/blog-posts.php', json, uploadMem.any(), blogPostsHandler);
  app.all('/api/works-projects.php', json, uploadMem.any(), worksProjectsHandler);
}

function normalizeWorksTypeField(raw: string): string {
  const allowed = new Set(['design', 'development', 'marketing', 'management']);
  const parts = raw
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter((p) => allowed.has(p));
  return [...new Set(parts)].join(',');
}

function normalizeSlug(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function rowToPublic(row: Record<string, unknown>): Record<string, unknown> {
  const r = { ...row };
  r.id = String(r.id);
  r.is_featured = Number(r.is_featured);
  r.is_published = Number(r.is_published);
  r.sort_order = Number(r.sort_order);
  const html = String(r.content_html ?? '');
  if (html) r.reading_minutes = readingMinutesFromHtml(html);
  const cats = normalizeBlogCategoriesCsv(String(r.categories ?? ''));
  r.categories = cats;
  r.categories_list = cats === '' ? [] : cats.split(',').map((x) => x.trim()).filter(Boolean);
  if ('published_at' in r && r.published_at != null) r.published_at = pgDateString(r.published_at);
  if ('created_at' in r && r.created_at != null) r.created_at = pgTimestampString(r.created_at);
  if ('updated_at' in r && r.updated_at != null) r.updated_at = pgTimestampString(r.updated_at);
  return r;
}

function buildPreviewText(html: string, maxLen = 180): string {
  let stripped = html.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  stripped = stripped.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  stripped = stripped.replace(/<[^>]+>/g, ' ');
  stripped = stripped.replace(/\s+/gu, ' ').trim();
  if (!stripped) return '';
  if (stripped.length <= maxLen) return stripped;
  return stripped.slice(0, maxLen - 3).trimEnd() + '...';
}

async function blogPostsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    const slug = String(req.query.slug ?? '').trim();
    const admin = String(req.query.admin ?? '') === '1';
    const category = String(req.query.category ?? '').toLowerCase().trim();

    if (admin) {
      if (!requireAdminSession(req, res)) return;
      const { rows } = await pool.query(
        `SELECT id, title, slug, image_url, meta_title, meta_keywords, meta_excerpt, categories,
                author, published_at, content_html, is_featured, is_published, sort_order, created_at, updated_at
         FROM blog_posts ORDER BY sort_order ASC, published_at DESC NULLS LAST, id DESC`
      );
      res.json(rows.map((r) => rowToPublic(r)));
      return;
    }

    if (slug) {
      const { rows } = await pool.query(
        `SELECT id, title, slug, image_url, meta_title, meta_keywords, meta_excerpt, categories,
                author, published_at, content_html, is_featured, is_published, sort_order
         FROM blog_posts WHERE slug = $1 AND is_published = 1 LIMIT 1`,
        [slug]
      );
      if (!rows[0]) {
        res.status(404).json({ error: 'Post not found.' });
        return;
      }
      res.json(rowToPublic(rows[0]));
      return;
    }

    let sql = `SELECT id, title, slug, image_url, meta_title, meta_keywords, meta_excerpt, categories,
                      author, published_at, content_html, is_featured, is_published, sort_order
               FROM blog_posts WHERE is_published = 1`;
    const params: string[] = [];
    if (category) {
      sql += ` AND $1 = ANY(string_to_array(replace(categories, ' ', ''), ','))`;
      params.push(category);
    }
    sql += ` ORDER BY is_featured DESC, sort_order ASC, published_at DESC NULLS LAST, id DESC`;
    const { rows } = await pool.query(sql, params);
    const out = rows.map((r) => {
      const row = { ...r };
      row.preview_text = buildPreviewText(String(row.content_html ?? ''), 180);
      const pub = rowToPublic(row);
      delete pub.content_html;
      return pub;
    });
    res.json(out);
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;
    const body = req.body as Record<string, unknown>;
    const action = String(body.action ?? '').trim();

    if (action === 'upload-inline-image') {
      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'file');
      if (!file || file.size === 0) {
        res.status(400).json({ error: 'Missing image file.' });
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        res.status(400).json({ error: 'Image too large (max 25MB).' });
        return;
      }
      const mime = await detectMime(file.buffer);
      const allowed: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      if (!mime || !allowed[mime]) {
        res.status(400).json({ error: 'Allowed images: JPG, PNG, WEBP, GIF.' });
        return;
      }
      const filename = `blog-inline-${randomSuffix()}.${allowed[mime]}`;
      const imageUrl = await writeMediaFile('blog', filename, file.buffer, mime);
      res.json({ location: imageUrl });
      return;
    }

    if (action === 'create-article') {
      const title = String(body.title ?? '').trim();
      const slug = normalizeBlogSlug(String(body.slug ?? ''));
      const metaTitle = String(body.meta_title ?? '').trim();
      const metaKeywords = String(body.meta_keywords ?? '').trim();
      const metaExcerpt = String(body.meta_excerpt ?? '').trim();
      const author = String(body.author ?? '').trim();
      const publishedRaw = String(body.published_at ?? '').trim();
      const contentHtml = String(body.content_html ?? '');
      const isFeatured = String(body.is_featured ?? '') === '1' ? 1 : 0;
      const isPublished = String(body.is_published ?? '') === '0' ? 0 : 1;
      const sortOrder = Number(body.sort_order ?? 0);
      const categories = normalizeCategoriesFromPost(body);
      if (!title || !slug) {
        res.status(400).json({ error: 'Title and slug are required.' });
        return;
      }
      let publishedAt: string | null = null;
      if (publishedRaw && /^\d{4}-\d{2}-\d{2}$/.test(publishedRaw)) publishedAt = publishedRaw;

      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'blog_image');
      if (!file || file.size === 0) {
        res.status(400).json({ error: 'Blog image is required for new posts.' });
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        res.status(400).json({ error: 'Image too large (max 25MB).' });
        return;
      }
      const mime = await detectMime(file.buffer);
      const allowed: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      if (!mime || !allowed[mime]) {
        res.status(400).json({ error: 'Allowed images: JPG, PNG, WEBP, GIF.' });
        return;
      }
      const filename = `blog-${randomSuffix()}.${allowed[mime]}`;
      const imageUrl = await writeMediaFile('blog', filename, file.buffer, mime);
      try {
        const ins = await pool.query(
          `INSERT INTO blog_posts
           (title, slug, image_url, meta_title, meta_keywords, meta_excerpt, categories, author, published_at,
            content_html, is_featured, is_published, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [
            title,
            slug,
            imageUrl,
            metaTitle.slice(0, 255),
            metaKeywords.slice(0, 512),
            metaExcerpt.slice(0, 512),
            categories,
            author,
            publishedAt,
            contentHtml,
            isFeatured,
            isPublished,
            sortOrder,
          ]
        );
        res.json({ ok: true, id: String(ins.rows[0].id) });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === '23505') {
          res.status(409).json({ error: 'Slug already exists. Choose another slug.' });
          return;
        }
        throw e;
      }
      return;
    }

    if (action === 'update-article') {
      const id = Number(body.id);
      if (!id || id <= 0) {
        res.status(400).json({ error: 'Valid id required.' });
        return;
      }
      const title = String(body.title ?? '').trim();
      const slug = normalizeBlogSlug(String(body.slug ?? ''));
      const metaTitle = String(body.meta_title ?? '').trim();
      const metaKeywords = String(body.meta_keywords ?? '').trim();
      const metaExcerpt = String(body.meta_excerpt ?? '').trim();
      const author = String(body.author ?? '').trim();
      const publishedRaw = String(body.published_at ?? '').trim();
      const contentHtml = String(body.content_html ?? '');
      const isFeatured = String(body.is_featured ?? '') === '1' ? 1 : 0;
      const isPublished = String(body.is_published ?? '') === '0' ? 0 : 1;
      const sortOrder = Number(body.sort_order ?? 0);
      const categories = normalizeCategoriesFromPost(body);
      if (!title || !slug) {
        res.status(400).json({ error: 'Title and slug are required.' });
        return;
      }
      let publishedAt: string | null = null;
      if (publishedRaw && /^\d{4}-\d{2}-\d{2}$/.test(publishedRaw)) publishedAt = publishedRaw;

      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'blog_image');
      try {
        if (file && file.size > 0) {
          if (file.size > 25 * 1024 * 1024) {
            res.status(400).json({ error: 'Image too large (max 25MB).' });
            return;
          }
          const mime = await detectMime(file.buffer);
          const allowed: Record<string, string> = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
            'image/gif': 'gif',
          };
          if (!mime || !allowed[mime]) {
            res.status(400).json({ error: 'Allowed images: JPG, PNG, WEBP, GIF.' });
            return;
          }
          const filename = `blog-${randomSuffix()}.${allowed[mime]}`;
          const imageUrl = await writeMediaFile('blog', filename, file.buffer, mime);
          await pool.query(
            `UPDATE blog_posts SET
               title = $1, slug = $2, image_url = $3, meta_title = $4, meta_keywords = $5, meta_excerpt = $6,
               categories = $7, author = $8, published_at = $9, content_html = $10, is_featured = $11, is_published = $12, sort_order = $13
             WHERE id = $14`,
            [
              title,
              slug,
              imageUrl,
              metaTitle.slice(0, 255),
              metaKeywords.slice(0, 512),
              metaExcerpt.slice(0, 512),
              categories,
              author,
              publishedAt,
              contentHtml,
              isFeatured,
              isPublished,
              sortOrder,
              id,
            ]
          );
        } else {
          await pool.query(
            `UPDATE blog_posts SET
               title = $1, slug = $2, meta_title = $3, meta_keywords = $4, meta_excerpt = $5,
               categories = $6, author = $7, published_at = $8, content_html = $9, is_featured = $10, is_published = $11, sort_order = $12
             WHERE id = $13`,
            [
              title,
              slug,
              metaTitle.slice(0, 255),
              metaKeywords.slice(0, 512),
              metaExcerpt.slice(0, 512),
              categories,
              author,
              publishedAt,
              contentHtml,
              isFeatured,
              isPublished,
              sortOrder,
              id,
            ]
          );
        }
        res.json({ ok: true, id: String(id) });
      } catch (e: unknown) {
        const err = e as { code?: string };
        if (err.code === '23505') {
          res.status(409).json({ error: 'Slug already exists. Choose another slug.' });
          return;
        }
        throw e;
      }
      return;
    }

    res.status(400).json({ error: 'Unknown POST action.' });
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSession(req, res)) return;
    const entity = String(req.query.entity ?? '').trim();
    const id = Number(req.query.id);
    if (entity !== 'article' || !id || id <= 0) {
      res.status(400).json({ error: 'Valid article id required.' });
      return;
    }
    await pool.query(`DELETE FROM blog_posts WHERE id = $1`, [id]);
    res.json({ ok: true });
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

async function fetchBlocks(projectId: number) {
  const { rows } = await pool.query(
    `SELECT id, media_type, layout_type, media_url, caption, sort_order
     FROM works_project_blocks WHERE project_id = $1 ORDER BY sort_order ASC, id ASC`,
    [projectId]
  );
  return rows.map((r) => ({
    ...r,
    id: String(r.id),
    sort_order: Number(r.sort_order),
  }));
}

async function syncCaseStudy(
  slug: string,
  title: string,
  industry: string,
  isPublished: number
): Promise<void> {
  const s = slug.trim();
  if (!s) return;
  const year = new Date().getFullYear();
  const initials = (() => {
    const t = title.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 2);
    return t || 'cs';
  })();
  await pool.query(
    `INSERT INTO case_studies
       (slug, title, year, industry, tagline, hero_color, hero_initials, client_name, client_country_code, location_label, timezone, book_call_url, is_published)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     ON CONFLICT (slug) DO UPDATE SET
       title = EXCLUDED.title,
       industry = EXCLUDED.industry,
       year = EXCLUDED.year,
       is_published = EXCLUDED.is_published`,
    [
      s,
      title || s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      year,
      industry || 'General',
      '',
      '#5b21b6',
      initials,
      '',
      '',
      '',
      'UTC',
      '',
      isPublished ? 1 : 0,
    ]
  );
}

async function uniqueWorksSlug(title: string): Promise<string> {
  let base = normalizeSlug(title);
  if (!base) base = 'work';
  let candidate = base;
  let n = 2;
  while (true) {
    const { rows } = await pool.query(`SELECT 1 FROM works_projects WHERE slug = $1 LIMIT 1`, [candidate]);
    if (!rows[0]) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

async function uploadWorksMedia(file: Express.Multer.File): Promise<string> {
  if (file.size > 60 * 1024 * 1024) {
    const e = new Error('FILE_TOO_LARGE');
    throw e;
  }
  const mime = await detectMime(file.buffer);
  const allowed: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
  };
  if (!mime || !allowed[mime]) {
    const e = new Error('BAD_MIME');
    throw e;
  }
  const filename = `works-${randomSuffix()}.${allowed[mime]}`;
  return writeMediaFile('works', filename, file.buffer, mime);
}

/** Multipart / qs may send duplicate keys as an array; `Number([a,b])` is NaN. */
function parsePositiveIntField(v: unknown): number {
  if (v == null) return 0;
  if (Array.isArray(v)) {
    for (const x of v) {
      const n = Number(String(x).trim());
      if (Number.isInteger(n) && n > 0) return n;
    }
    return 0;
  }
  const n = Number(String(v).trim());
  return Number.isInteger(n) && n > 0 ? n : 0;
}

async function worksProjectsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    const slug = String(req.query.slug ?? '').trim();
    const includeUnpublished = String(req.query.admin ?? '') === '1';
    if (includeUnpublished && !requireAdminSession(req, res)) return;
    const where = includeUnpublished ? 'TRUE' : 'is_published = 1';

    try {
      if (slug) {
        const { rows } = await pool.query(
          `SELECT id, title, slug, industry, categories, summary, main_media_type, main_media_url, is_published, coming_soon, sort_order
           FROM works_projects WHERE slug = $1 AND ${where} LIMIT 1`,
          [slug]
        );
        if (!rows[0]) {
          res.status(404).json({ error: 'Project not found.' });
          return;
        }
        const row = rows[0] as Record<string, unknown>;
        row.id = String(row.id);
        row.is_published = Number(row.is_published);
        row.coming_soon = Number(row.coming_soon);
        row.sort_order = Number(row.sort_order);
        row.blocks = await fetchBlocks(Number(row.id));
        res.json(row);
        return;
      }

      const { rows } = await pool.query(
        `SELECT id, title, slug, industry, categories, summary, main_media_type, main_media_url, is_published, coming_soon, sort_order
         FROM works_projects WHERE ${where} ORDER BY sort_order ASC, id ASC`
      );
      res.json(
        rows.map((r) => ({
          ...r,
          id: String(r.id),
          is_published: Number(r.is_published),
          coming_soon: Number(r.coming_soon),
          sort_order: Number(r.sort_order),
        }))
      );
    } catch {
      if (slug) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json([]);
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;
    const body = req.body as Record<string, unknown>;
    const action = String(body.action ?? '').trim();

    if (action === 'create-project') {
      const title = String(body.title ?? '').trim();
      const industry = normalizeWorksTypeField(String(body.industry ?? '')) || 'design';
      const categories = String(body.categories ?? '').trim();
      const summary = String(body.summary ?? '').trim();
      let mainMediaType = String(body.main_media_type ?? 'image').trim();
      const sortOrder = Number(body.sort_order ?? 0);
      const isPublished = String(body.is_published ?? '1') === '0' ? 0 : 1;
      const comingSoon = String(body.coming_soon ?? '0') === '1' ? 1 : 0;
      if (!title) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      const slug = await uniqueWorksSlug(title);
      if (mainMediaType !== 'image' && mainMediaType !== 'video') mainMediaType = 'image';
      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'main_media');
      if (!file) {
        res.status(400).json({ error: 'Missing uploaded file.' });
        return;
      }
      let mainMediaUrl: string;
      try {
        mainMediaUrl = await uploadWorksMedia(file);
      } catch (e) {
        if (e instanceof Error && e.message === 'FILE_TOO_LARGE') {
          res.status(400).json({ error: 'File too large (max 60MB).' });
          return;
        }
        res.status(400).json({ error: 'Allowed files: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.' });
        return;
      }
      const ins = await pool.query(
        `INSERT INTO works_projects
         (title, slug, industry, categories, summary, main_media_type, main_media_url, is_published, coming_soon, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [title, slug, industry, categories, summary, mainMediaType, mainMediaUrl, isPublished, comingSoon, sortOrder]
      );
      await syncCaseStudy(slug, title, industry, isPublished);
      res.json({ ok: true, id: String(ins.rows[0].id), slug });
      return;
    }

    if (action === 'add-block') {
      const projectId = parsePositiveIntField(body.project_id);
      let mediaType = String(body.media_type ?? 'image').trim();
      let layoutType = String(body.layout_type ?? 'long').trim();
      const caption = String(body.caption ?? '').trim();
      const sortOrder = Number(body.sort_order ?? 0);
      if (!projectId) {
        res.status(400).json({
          error: 'Valid project_id required.',
        });
        return;
      }
      if (mediaType !== 'image' && mediaType !== 'video') mediaType = 'image';
      if (layoutType !== 'long' && layoutType !== 'short') layoutType = 'long';
      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'media');
      if (!file) {
        res.status(400).json({ error: 'Missing uploaded file.' });
        return;
      }
      let mediaUrl: string;
      try {
        mediaUrl = await uploadWorksMedia(file);
      } catch {
        res.status(400).json({ error: 'Allowed files: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.' });
        return;
      }
      const ins = await pool.query(
        `INSERT INTO works_project_blocks (project_id, media_type, layout_type, media_url, caption, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [projectId, mediaType, layoutType, mediaUrl, caption, sortOrder]
      );
      res.json({ ok: true, id: String(ins.rows[0].id) });
      return;
    }

    if (action === 'add-blocks-bulk') {
      const projectId = parsePositiveIntField(body.project_id);
      if (!projectId) {
        res.status(400).json({ error: 'Valid project_id required.' });
        return;
      }
      const files =
        (req.files as Express.Multer.File[] | undefined)?.filter(
          (f) => f.fieldname === 'media' && f.size > 0
        ) ?? [];
      if (!files.length) {
        res.status(400).json({ error: 'Upload at least one image.' });
        return;
      }
      const ord = await pool.query(
        `SELECT COALESCE(MAX(sort_order), -1) AS max_ord FROM works_project_blocks WHERE project_id = $1`,
        [projectId]
      );
      let sortOrder = Number(ord.rows[0]?.max_ord ?? -1) + 1;
      const ids: string[] = [];
      for (const file of files) {
        let mediaUrl: string;
        try {
          mediaUrl = await uploadWorksMedia(file);
        } catch {
          res.status(400).json({ error: 'Allowed files: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.' });
          return;
        }
        const ins = await pool.query(
          `INSERT INTO works_project_blocks (project_id, media_type, layout_type, media_url, caption, sort_order)
           VALUES ($1,'image','long',$2,'',$3) RETURNING id`,
          [projectId, mediaUrl, sortOrder]
        );
        ids.push(String(ins.rows[0].id));
        sortOrder += 1;
      }
      res.json({ ok: true, ids, count: ids.length });
      return;
    }

    if (action === 'update-project') {
      const id = Number(body.id);
      if (!id || id <= 0) {
        res.status(400).json({ error: 'Valid id required.' });
        return;
      }
      const existing = await pool.query(`SELECT slug FROM works_projects WHERE id = $1 LIMIT 1`, [id]);
      const slug = String(existing.rows[0]?.slug ?? '').trim();
      if (!slug) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const title = String(body.title ?? '').trim();
      const industry = normalizeWorksTypeField(String(body.industry ?? '')) || 'design';
      const categories = String(body.categories ?? '').trim();
      const summary = String(body.summary ?? '').trim();
      let mainMediaType = String(body.main_media_type ?? 'image').trim();
      const sortOrder = Number(body.sort_order ?? 0);
      const isPublished = String(body.is_published ?? '1') === '0' ? 0 : 1;
      const comingSoon = String(body.coming_soon ?? '0') === '1' ? 1 : 0;
      if (!title) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      if (mainMediaType !== 'image' && mainMediaType !== 'video') mainMediaType = 'image';
      const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'main_media');
      if (file && file.size > 0) {
        let newMain: string;
        try {
          newMain = await uploadWorksMedia(file);
        } catch {
          res.status(400).json({ error: 'Allowed files: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.' });
          return;
        }
        await pool.query(
          `UPDATE works_projects SET
             title = $1, industry = $2, categories = $3, summary = $4, main_media_type = $5, main_media_url = $6, sort_order = $7, is_published = $8, coming_soon = $9
           WHERE id = $10`,
          [title, industry, categories, summary, mainMediaType, newMain, sortOrder, isPublished, comingSoon, id]
        );
      } else {
        await pool.query(
          `UPDATE works_projects SET
             title = $1, industry = $2, categories = $3, summary = $4, main_media_type = $5, sort_order = $6, is_published = $7, coming_soon = $8
           WHERE id = $9`,
          [title, industry, categories, summary, mainMediaType, sortOrder, isPublished, comingSoon, id]
        );
      }
      await syncCaseStudy(slug, title, industry, isPublished);
      res.json({ ok: true, id: String(id), slug });
      return;
    }

    res.status(400).json({ error: 'Unknown POST action.' });
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSession(req, res)) return;
    const data = req.body as Record<string, unknown>;
    const action = String(data.action ?? '').trim();

    if (action === 'update-project') {
      const id = Number(data.id);
      if (!id || id <= 0) {
        res.status(400).json({ error: 'Valid id required.' });
        return;
      }
      const existing = await pool.query(`SELECT slug FROM works_projects WHERE id = $1 LIMIT 1`, [id]);
      const slug = String(existing.rows[0]?.slug ?? '').trim();
      if (!slug) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const title = String(data.title ?? '').trim();
      const industry = normalizeWorksTypeField(String(data.industry ?? '')) || 'design';
      const categories = String(data.categories ?? '').trim();
      const summary = String(data.summary ?? '').trim();
      const sortOrder = Number(data.sort_order ?? 0);
      const isPublished = Number(data.is_published) === 1 ? 1 : 0;
      if (!title) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      await pool.query(
        `UPDATE works_projects SET title = $1, industry = $2, categories = $3, summary = $4, sort_order = $5, is_published = $6 WHERE id = $7`,
        [title, industry, categories, summary, sortOrder, isPublished, id]
      );
      await syncCaseStudy(slug, title, industry, isPublished);
      res.json({ ok: true, id: String(id), slug });
      return;
    }

    if (action === 'reorder-projects') {
      const rawIds = data.ids;
      if (!Array.isArray(rawIds) || rawIds.length === 0) {
        res.status(400).json({ error: 'ids array required.' });
        return;
      }
      const ids = rawIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0);
      if (!ids.length) {
        res.status(400).json({ error: 'Valid ids required.' });
        return;
      }
      for (let i = 0; i < ids.length; i++) {
        await pool.query(`UPDATE works_projects SET sort_order = $1 WHERE id = $2`, [i, ids[i]]);
      }
      res.json({ ok: true });
      return;
    }

    if (action === 'reorder-blocks') {
      const rawIds = data.ids;
      if (!Array.isArray(rawIds) || rawIds.length === 0) {
        res.status(400).json({ error: 'ids array required.' });
        return;
      }
      const ids = rawIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0);
      if (!ids.length) {
        res.status(400).json({ error: 'Valid block ids required.' });
        return;
      }
      for (let i = 0; i < ids.length; i++) {
        await pool.query(`UPDATE works_project_blocks SET sort_order = $1 WHERE id = $2`, [i, ids[i]]);
      }
      res.json({ ok: true });
      return;
    }

    if (action === 'update-block') {
      const id = Number(data.id);
      if (!id || id <= 0) {
        res.status(400).json({ error: 'Valid block id required.' });
        return;
      }
      let mediaType = String(data.media_type ?? 'image').trim();
      let layoutType = String(data.layout_type ?? 'short').trim();
      const caption = String(data.caption ?? '').trim();
      const sortOrder = Number(data.sort_order ?? 0);
      if (mediaType !== 'image' && mediaType !== 'video') mediaType = 'image';
      if (layoutType !== 'long' && layoutType !== 'short') layoutType = 'short';
      await pool.query(
        `UPDATE works_project_blocks SET media_type = $1, layout_type = $2, caption = $3, sort_order = $4 WHERE id = $5`,
        [mediaType, layoutType, caption, sortOrder, id]
      );
      res.json({ ok: true, id: String(id) });
      return;
    }

    res.status(400).json({ error: 'Unknown PUT action.' });
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSession(req, res)) return;
    const entity = String(req.query.entity ?? '').trim();
    const id = Number(req.query.id);
    if (!id || id <= 0) {
      res.status(400).json({ error: 'Valid id required.' });
      return;
    }
    if (entity === 'project') {
      await pool.query(`DELETE FROM works_projects WHERE id = $1`, [id]);
      res.json({ ok: true });
      return;
    }
    if (entity === 'block') {
      await pool.query(`DELETE FROM works_project_blocks WHERE id = $1`, [id]);
      res.json({ ok: true });
      return;
    }
    res.status(400).json({ error: 'Unknown entity.' });
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}
