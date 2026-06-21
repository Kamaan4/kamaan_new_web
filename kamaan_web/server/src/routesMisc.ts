import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';
import { applyJsonCors, handleOptions } from './cors.js';
import { requireAdminSession, requireAdminSessionOrBearer } from './auth.js';
import { detectMime, randomSuffix, writeMediaFile } from './uploads.js';
import { deleteAdminMedia, uploadAdminMedia, uploadTeamImage } from './supabaseStorage.js';
import { ensureOurWorksGallerySchema, ensureServicesGallerySchema } from './schemaEnsure.js';

const uploadMem = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 125 * 1024 * 1024 },
});

function normalizeColor(input: string, fallback: string): string {
  const v = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  return fallback;
}

function defaultFooterPayload() {
  return {
    gradient_start: '#000000',
    gradient_end: '#000000',
    glow_color: '#1a1a1a',
    surface_color: '#141414',
    text_color: '#e9f1ea',
  };
}

export function installMiscRoutes(app: Express): void {
  app.all('/api/footer-theme.php', express.urlencoded({ extended: true }), footerThemeHandler);
  app.all('/api/agency-hero.php', agencyHeroHandler);
  app.all('/api/team-intro.php', express.json({ limit: '1mb' }), uploadMem.any(), teamIntroHandler);
  app.all('/api/team-page.php', uploadMem.any(), teamPageHandler);
  app.all('/api/trusted-founders.php', uploadMem.any(), trustedFoundersHandler);
  app.all('/api/our-works-gallery.php', uploadMem.any(), ourWorksGalleryHandler);
  app.all('/api/services-gallery.php', uploadMem.any(), servicesGalleryHandler);
  app.all('/api/confessions.php', express.json(), confessionsHandler);
  app.all('/api/admin-auth.php', express.json({ limit: '1mb' }), adminAuthHandler);
}

async function footerThemeHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query(
        `SELECT gradient_start, gradient_end, glow_color, surface_color, text_color
         FROM footer_theme_settings WHERE id = 1 LIMIT 1`
      );
      res.json(rows[0] ?? defaultFooterPayload());
    } catch {
      res.json(defaultFooterPayload());
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;
    const b = req.body as Record<string, string>;
    const gradientStart = normalizeColor(String(b.gradient_start ?? ''), '#000000');
    const gradientEnd = normalizeColor(String(b.gradient_end ?? ''), '#000000');
    const glowColor = normalizeColor(String(b.glow_color ?? ''), '#1a1a1a');
    const surfaceColor = normalizeColor(String(b.surface_color ?? ''), '#141414');
    const textColor = normalizeColor(String(b.text_color ?? ''), '#e9f1ea');
    try {
      await pool.query(
        `INSERT INTO footer_theme_settings (id, gradient_start, gradient_end, glow_color, surface_color, text_color)
         VALUES (1, $1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           gradient_start = EXCLUDED.gradient_start,
           gradient_end = EXCLUDED.gradient_end,
           glow_color = EXCLUDED.glow_color,
           surface_color = EXCLUDED.surface_color,
           text_color = EXCLUDED.text_color`,
        [gradientStart, gradientEnd, glowColor, surfaceColor, textColor]
      );
      res.json({
        ok: true,
        gradient_start: gradientStart,
        gradient_end: gradientEnd,
        glow_color: glowColor,
        surface_color: surfaceColor,
        text_color: textColor,
      });
    } catch {
      res.status(500).json({ error: 'Could not save footer theme. Import sql/footer_theme_settings.sql first.' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

async function agencyHeroHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, OPTIONS', 'Content-Type');
  if (handleOptions(req, res, 'GET, OPTIONS', 'Content-Type')) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  try {
    const { rows } = await pool.query(
      `SELECT headline_lines, subheadline, video_poster_url, video_mp4_url, video_webm_url,
              cta_label, cta_href, background_scene_id
       FROM agency_hero WHERE id = 1 AND is_published = 1 LIMIT 1`
    );
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: 'Agency hero not configured or unpublished.' });
      return;
    }
    let lines = row.headline_lines;
    if (typeof lines === 'string') {
      try {
        lines = JSON.parse(lines);
      } catch {
        lines = [];
      }
    }
    if (!Array.isArray(lines)) lines = [];
    const out = {
      headlineLines: lines.map((x: unknown) => String(x)),
      subheadline: String(row.subheadline ?? ''),
      videoPosterUrl: String(row.video_poster_url ?? ''),
      videoMp4Url: String(row.video_mp4_url ?? ''),
      videoWebmUrl: String(row.video_webm_url ?? ''),
      ctaLabel: String(row.cta_label ?? ''),
      ctaHref: String(row.cta_href ?? ''),
      backgroundSceneId: String(row.background_scene_id ?? ''),
    };
    res.json(out);
  } catch {
    res.status(500).json({ error: 'Query failed. Import sql/agency_hero.sql.' });
  }
}

function normalizeTeamSettings(row: Record<string, unknown> | undefined) {
  return {
    eyebrow: String(row?.eyebrow ?? 'Built for Value'),
    headline_line_1: String(row?.headline_line_1 ?? 'Over'),
    headline_line_2: String(row?.headline_line_2 ?? 'Volume'),
    cta_label: String(row?.cta_label ?? 'Know more about us'),
    cta_href: String(row?.cta_href ?? 'services.html'),
  };
}

async function loadTeamPayload() {
  const settingsRes = await pool.query(
    `SELECT eyebrow, headline_line_1, headline_line_2, cta_label, cta_href
     FROM team_intro_settings WHERE id = 1 LIMIT 1`
  );
  const settings = normalizeTeamSettings(settingsRes.rows[0]);
  const membersRes = await pool.query(
    `SELECT id, image_url, alt_text, member_name, member_role, profile_url, sort_order, is_active
     FROM team_intro_members ORDER BY sort_order ASC, id ASC`
  );
  const members = membersRes.rows.map((m) => ({
    ...m,
    id: String(m.id),
    sort_order: Number(m.sort_order),
  }));
  return { settings, members };
}

async function teamIntroHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      res.json(await loadTeamPayload());
    } catch {
      res.json({
        settings: {
          eyebrow: 'Built for Value',
          headline_line_1: 'Over',
          headline_line_2: 'Volume',
          cta_label: 'Know more about us',
          cta_href: '/team',
        },
        members: [],
      });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const action = String((req.body as { action?: string }).action ?? 'member').trim();
    if (action === 'settings') {
      const eyebrow = String((req.body as { eyebrow?: string }).eyebrow ?? '').trim();
      const line1 = String((req.body as { headline_line_1?: string }).headline_line_1 ?? '').trim();
      const line2 = String((req.body as { headline_line_2?: string }).headline_line_2 ?? '').trim();
      const ctaLabel = String((req.body as { cta_label?: string }).cta_label ?? '').trim();
      const ctaHref = String((req.body as { cta_href?: string }).cta_href ?? '').trim();
      if (!eyebrow || !line1 || !line2) {
        res.status(400).json({ error: 'Eyebrow and both headline lines are required.' });
        return;
      }
      if (eyebrow.length > 120 || line1.length > 80 || line2.length > 80) {
        res.status(400).json({ error: 'Settings text is too long.' });
        return;
      }
      if (ctaLabel.length > 80 || ctaHref.length > 255) {
        res.status(400).json({ error: 'CTA text or link is too long.' });
        return;
      }
      await pool.query(
        `INSERT INTO team_intro_settings (id, eyebrow, headline_line_1, headline_line_2, cta_label, cta_href)
         VALUES (1, $1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           eyebrow = EXCLUDED.eyebrow,
           headline_line_1 = EXCLUDED.headline_line_1,
           headline_line_2 = EXCLUDED.headline_line_2,
           cta_label = EXCLUDED.cta_label,
           cta_href = EXCLUDED.cta_href`,
        [eyebrow, line1, line2, ctaLabel, ctaHref]
      );
      res.json({ ok: true });
      return;
    }

    const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'image');
    if (!file) {
      res.status(400).json({ error: 'Image file is required.' });
      return;
    }
    const memberName = String((req.body as { member_name?: string }).member_name ?? '').trim();
    const memberRole = String((req.body as { member_role?: string }).member_role ?? '').trim();
    const altText = String((req.body as { alt_text?: string }).alt_text ?? '').trim();
    const profileUrl = String((req.body as { profile_url?: string }).profile_url ?? '').trim();
    const sortOrder = Number((req.body as { sort_order?: string }).sort_order ?? 0);
    if (!memberName) {
      res.status(400).json({ error: 'Member name is required.' });
      return;
    }
    if (memberName.length > 120 || memberRole.length > 160 || altText.length > 220) {
      res.status(400).json({ error: 'Text fields are too long.' });
      return;
    }
    if (profileUrl.length > 512) {
      res.status(400).json({ error: 'Profile URL is too long.' });
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      res.status(400).json({ error: 'Image is too large (max 6MB).' });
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
      res.status(400).json({ error: 'Only JPG, PNG, WEBP, or GIF files are allowed.' });
      return;
    }
    const filename = `team-${randomSuffix()}.${allowed[mime]}`;
    const imageUrl = await uploadTeamImage(filename, file.buffer, mime);
    const ins = await pool.query(
      `INSERT INTO team_intro_members (image_url, alt_text, member_name, member_role, profile_url, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, 1) RETURNING id`,
      [imageUrl, altText, memberName, memberRole, profileUrl, sortOrder]
    );
    res.status(201).json({
      id: String(ins.rows[0].id),
      image_url: imageUrl,
      alt_text: altText,
      member_name: memberName,
      member_role: memberRole,
      profile_url: profileUrl,
      sort_order: sortOrder,
    });
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const body = req.body as Record<string, unknown>;
    const id = Number(body.id);
    if (!id || id <= 0) {
      res.status(400).json({ error: 'Valid numeric "id" is required.' });
      return;
    }
    const memberName = String(body.member_name ?? '').trim();
    const memberRole = String(body.member_role ?? '').trim();
    const altText = String(body.alt_text ?? '').trim();
    const profileUrl = String(body.profile_url ?? '').trim();
    const sortOrder = Number(body.sort_order ?? 0);
    const isActiveRaw = body.is_active;
    const isActive = isActiveRaw === undefined ? 1 : (isActiveRaw !== 'false' && isActiveRaw !== '0' && isActiveRaw !== false && isActiveRaw !== 0) ? 1 : 0;
    if (!memberName) {
      res.status(400).json({ error: 'Member name is required.' });
      return;
    }
    if (memberName.length > 120 || memberRole.length > 160 || altText.length > 220) {
      res.status(400).json({ error: 'Text fields are too long.' });
      return;
    }
    if (profileUrl.length > 512) {
      res.status(400).json({ error: 'Profile URL is too long.' });
      return;
    }
    const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'image' && f.size > 0);
    let newImageUrl = '';
    if (file) {
      if (file.size > 6 * 1024 * 1024) {
        res.status(400).json({ error: 'Image too large (max 6 MB).' });
        return;
      }
      const mime = await detectMime(file.buffer);
      const allowed: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
      if (!mime || !allowed[mime]) {
        res.status(400).json({ error: 'Only JPG, PNG, WEBP or GIF allowed.' });
        return;
      }
      newImageUrl = await uploadTeamImage(`team-intro-${randomSuffix()}.${allowed[mime]}`, file.buffer, mime);
    }
    const up = newImageUrl
      ? await pool.query(
          `UPDATE team_intro_members
           SET member_name = $1, member_role = $2, alt_text = $3, profile_url = $4, sort_order = $5, is_active = $6, image_url = $7
           WHERE id = $8`,
          [memberName, memberRole, altText, profileUrl, sortOrder, isActive, newImageUrl, id]
        )
      : await pool.query(
          `UPDATE team_intro_members
           SET member_name = $1, member_role = $2, alt_text = $3, profile_url = $4, sort_order = $5, is_active = $6
           WHERE id = $7`,
          [memberName, memberRole, altText, profileUrl, sortOrder, isActive, id]
        );
    if (up.rowCount === 0) {
      res.status(404).json({ error: 'Team member not found.' });
      return;
    }
    res.json({ ok: true, id: String(id), ...(newImageUrl ? { image_url: newImageUrl } : {}) });
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const id = Number(req.query.id);
    if (!id || id <= 0) {
      res.status(400).json({ error: 'Valid query parameter "id" is required for delete.' });
      return;
    }
    const sel = await pool.query(`SELECT image_url FROM team_intro_members WHERE id = $1`, [id]);
    if (!sel.rows[0]) {
      res.status(404).json({ error: 'Team member not found.' });
      return;
    }
    await pool.query(`DELETE FROM team_intro_members WHERE id = $1`, [id]);
    await deleteAdminMedia(String(sel.rows[0].image_url ?? ''));
    res.json({ ok: true, id: String(id) });
    return;
  }

  res.status(405).json({ error: 'Method not allowed. Use GET, POST, PUT, or DELETE.' });
}

async function teamPageHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      const { rows } = await pool.query(
        `SELECT id, image_url, alt_text, member_name, member_role, sort_order, is_active
         FROM team_page_members ORDER BY sort_order ASC, id ASC`
      );
      res.json({ members: rows.map((m) => ({ ...m, id: String(m.id), sort_order: Number(m.sort_order) })) });
    } catch {
      res.status(500).json({ error: 'Query failed. Run server/migrations/005_team_page_members.sql.' });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'image');
    if (!file) { res.status(400).json({ error: 'Image file is required.' }); return; }
    const memberName = String((req.body as { member_name?: string }).member_name ?? '').trim();
    const memberRole = String((req.body as { member_role?: string }).member_role ?? '').trim();
    const altText = String((req.body as { alt_text?: string }).alt_text ?? '').trim();
    const sortOrder = Number((req.body as { sort_order?: string }).sort_order ?? 0);
    if (!memberName) { res.status(400).json({ error: 'Member name is required.' }); return; }
    if (memberName.length > 120 || memberRole.length > 160 || altText.length > 220) {
      res.status(400).json({ error: 'Text fields are too long.' }); return;
    }
    if (file.size > 6 * 1024 * 1024) { res.status(400).json({ error: 'Image too large (max 6 MB).' }); return; }
    const mime = await detectMime(file.buffer);
    const allowed: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
    if (!mime || !allowed[mime]) { res.status(400).json({ error: 'Only JPG, PNG, WEBP or GIF allowed.' }); return; }
    const filename = `team-page-${randomSuffix()}.${allowed[mime]}`;
    const imageUrl = await uploadAdminMedia('team-page', filename, file.buffer, mime);
    const ins = await pool.query(
      `INSERT INTO team_page_members (image_url, alt_text, member_name, member_role, sort_order, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE) RETURNING id`,
      [imageUrl, altText, memberName, memberRole, sortOrder]
    );
    res.status(201).json({ id: String(ins.rows[0].id), image_url: imageUrl, alt_text: altText, member_name: memberName, member_role: memberRole, sort_order: sortOrder });
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const body = req.body as Record<string, string>;
    const id = Number(body.id);
    if (!id || id <= 0) { res.status(400).json({ error: 'Valid numeric "id" is required.' }); return; }
    const memberName = String(body.member_name ?? '').trim();
    const memberRole = String(body.member_role ?? '').trim();
    const altText = String(body.alt_text ?? '').trim();
    const sortOrder = Number(body.sort_order ?? 0);
    const isActiveRaw = body.is_active;
    const isActive = isActiveRaw === undefined ? true : (isActiveRaw !== 'false' && isActiveRaw !== '0');
    if (!memberName) { res.status(400).json({ error: 'Member name is required.' }); return; }
    if (memberName.length > 120 || memberRole.length > 160 || altText.length > 220) {
      res.status(400).json({ error: 'Text fields are too long.' }); return;
    }
    const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === 'image' && f.size > 0);
    let newImageUrl = '';
    if (file) {
      if (file.size > 6 * 1024 * 1024) { res.status(400).json({ error: 'Image too large (max 6 MB).' }); return; }
      const mime = await detectMime(file.buffer);
      const allowed: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
      if (!mime || !allowed[mime]) { res.status(400).json({ error: 'Only JPG, PNG, WEBP or GIF allowed.' }); return; }
      newImageUrl = await uploadAdminMedia(
        'team-page',
        `team-page-${randomSuffix()}.${allowed[mime]}`,
        file.buffer,
        mime,
      );
    }
    const up = newImageUrl
      ? await pool.query(
          `UPDATE team_page_members SET member_name=$1, member_role=$2, alt_text=$3, sort_order=$4, is_active=$5, image_url=$6 WHERE id=$7`,
          [memberName, memberRole, altText, sortOrder, isActive, newImageUrl, id]
        )
      : await pool.query(
          `UPDATE team_page_members SET member_name=$1, member_role=$2, alt_text=$3, sort_order=$4, is_active=$5 WHERE id=$6`,
          [memberName, memberRole, altText, sortOrder, isActive, id]
        );
    if (up.rowCount === 0) { res.status(404).json({ error: 'Member not found.' }); return; }
    res.json({ ok: true, id: String(id), ...(newImageUrl ? { image_url: newImageUrl } : {}) });
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const id = Number(req.query.id);
    if (!id || id <= 0) { res.status(400).json({ error: 'Valid query param "id" required.' }); return; }
    const sel = await pool.query(`SELECT image_url FROM team_page_members WHERE id=$1`, [id]);
    if (!sel.rows[0]) { res.status(404).json({ error: 'Member not found.' }); return; }
    await pool.query(`DELETE FROM team_page_members WHERE id=$1`, [id]);
    await deleteAdminMedia(String(sel.rows[0].image_url ?? ''));
    res.json({ ok: true, id: String(id) });
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

function defaultTrustedSettings() {
  return { main_title: 'Trust by Founders', stat_line: '+40 founders' };
}

function defaultTrustedVideos() {
  return Array.from({ length: 5 }, (_, i) => ({ slot: i + 1, video_url: '', label: '', poster_url: '' }));
}

async function loadTrustedPayload() {
  const settings = defaultTrustedSettings();
  let videos = defaultTrustedVideos();
  try {
    const s = await pool.query(`SELECT main_title, stat_line FROM trusted_founders_settings WHERE id = 1 LIMIT 1`);
    if (s.rows[0]) {
      settings.main_title = String(s.rows[0].main_title ?? settings.main_title);
      settings.stat_line = String(s.rows[0].stat_line ?? settings.stat_line);
    }
  } catch {
    /* use defaults */
  }
  try {
    let vr;
    try {
      vr = await pool.query(
        `SELECT slot, video_url, COALESCE(label, '') AS label, COALESCE(poster_url, '') AS poster_url FROM trusted_founders_video_slots WHERE slot BETWEEN 1 AND 5 ORDER BY slot ASC`
      );
    } catch {
      try {
        vr = await pool.query(
          `SELECT slot, video_url, COALESCE(label, '') AS label FROM trusted_founders_video_slots WHERE slot BETWEEN 1 AND 5 ORDER BY slot ASC`
        );
      } catch {
        vr = await pool.query(
          `SELECT slot, video_url FROM trusted_founders_video_slots WHERE slot BETWEEN 1 AND 5 ORDER BY slot ASC`
        );
      }
    }
    const bySlot: Record<number, { video_url: string; label: string; poster_url: string }> = {};
    for (const r of vr.rows) {
      const sl = Number(r.slot);
      if (sl >= 1 && sl <= 5) {
        bySlot[sl] = {
          video_url: String(r.video_url ?? ''),
          label: String(r.label ?? '').trim(),
          poster_url: String(r.poster_url ?? '').trim(),
        };
      }
    }
    videos = defaultTrustedVideos().map((item) => ({
      slot: item.slot,
      video_url: Object.prototype.hasOwnProperty.call(bySlot, item.slot)
        ? bySlot[item.slot].video_url
        : item.video_url,
      label: Object.prototype.hasOwnProperty.call(bySlot, item.slot) ? bySlot[item.slot].label : '',
      poster_url: Object.prototype.hasOwnProperty.call(bySlot, item.slot)
        ? bySlot[item.slot].poster_url
        : '',
    }));
  } catch {
    /* defaults */
  }
  return { settings, videos };
}

function sanitizeVideoUrl(raw: string): string {
  let u = raw.trim();
  if (u === '' || /[\r\n\x00]/.test(u)) return '';
  if (u.length > 512) return '';
  if (/^javascript:/i.test(u)) return '';
  return u;
}

async function trustedFoundersHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      res.json(await loadTrustedPayload());
    } catch {
      res.json({ settings: defaultTrustedSettings(), videos: defaultTrustedVideos() });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;
    const action = String((req.body as { action?: string }).action ?? '').trim();
    if (action === 'settings') {
      const mainTitle = String((req.body as { main_title?: string }).main_title ?? '').trim();
      const statLine = String((req.body as { stat_line?: string }).stat_line ?? '').trim();
      if (!mainTitle || !statLine) {
        res.status(400).json({ error: 'Title and stat line are required.' });
        return;
      }
      if (mainTitle.length > 200 || statLine.length > 200) {
        res.status(400).json({ error: 'Title or stat line is too long (max 200 characters).' });
        return;
      }
      try {
        await pool.query(
          `INSERT INTO trusted_founders_settings (id, main_title, stat_line)
           VALUES (1, $1, $2)
           ON CONFLICT (id) DO UPDATE SET main_title = EXCLUDED.main_title, stat_line = EXCLUDED.stat_line`,
          [mainTitle, statLine]
        );
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'Could not save settings. Run sql/trusted_founders.sql on your database.' });
      }
      return;
    }

    if (action === 'save_videos') {
      const urls: Record<number, string> = {};
      const labels: Record<number, string> = {};
      const posters: Record<number, string> = {};
      for (let slot = 1; slot <= 5; slot++) {
        const keyUrl = `video_url_${slot}`;
        const keyLabel = `label_${slot}`;
        let incoming = sanitizeVideoUrl(String((req.body as Record<string, string>)[keyUrl] ?? ''));
        const labelRaw = String((req.body as Record<string, string>)[keyLabel] ?? '').trim();
        if (labelRaw.length > 200) {
          res.status(400).json({ error: `Slot ${slot} label is too long (max 200 characters).` });
          return;
        }
        labels[slot] = labelRaw;
        const file = (req.files as Express.Multer.File[] | undefined)?.find((f) => f.fieldname === `video_file_${slot}`);
        if (file && file.size > 0) {
          if (file.size > 120 * 1024 * 1024) {
            res.status(400).json({ error: 'Video too large (max 120MB).' });
            return;
          }
          const mime = await detectMime(file.buffer);
          const allowed: Record<string, string> = {
            'video/mp4': 'mp4',
            'video/webm': 'webm',
            'video/quicktime': 'mov',
          };
          if (!mime || !allowed[mime]) {
            res.status(400).json({ error: 'Allowed video types: MP4, WEBM, MOV.' });
            return;
          }
          const filename = `slot${slot}-${randomSuffix()}.${allowed[mime]}`;
          incoming = await writeMediaFile('trusted-founders', filename, file.buffer, mime);
        }
        urls[slot] = incoming;

        // Cover image (first-frame poster) — captured client-side in admin and uploaded here.
        let posterIncoming = sanitizeVideoUrl(String((req.body as Record<string, string>)[`poster_url_${slot}`] ?? ''));
        const posterFile = (req.files as Express.Multer.File[] | undefined)?.find(
          (f) => f.fieldname === `poster_file_${slot}`
        );
        if (posterFile && posterFile.size > 0) {
          if (posterFile.size > 8 * 1024 * 1024) {
            res.status(400).json({ error: 'Cover image too large (max 8MB).' });
            return;
          }
          const pMime = await detectMime(posterFile.buffer);
          const pAllowed: Record<string, string> = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
          };
          if (!pMime || !pAllowed[pMime]) {
            res.status(400).json({ error: 'Allowed cover types: JPG, PNG, WEBP.' });
            return;
          }
          const pName = `slot${slot}-poster-${randomSuffix()}.${pAllowed[pMime]}`;
          posterIncoming = await writeMediaFile('trusted-founders', pName, posterFile.buffer, pMime);
        }
        posters[slot] = posterIncoming;
      }
      try {
        await pool.query('BEGIN');
        for (let slot = 1; slot <= 5; slot++) {
          await pool.query(
            `INSERT INTO trusted_founders_video_slots (slot, video_url, label, poster_url) VALUES ($1, $2, $3, $4)
             ON CONFLICT (slot) DO UPDATE SET video_url = EXCLUDED.video_url, label = EXCLUDED.label, poster_url = EXCLUDED.poster_url`,
            [slot, urls[slot] ?? '', labels[slot] ?? '', posters[slot] ?? '']
          );
        }
        await pool.query('COMMIT');
        res.json({ ok: true });
      } catch {
        await pool.query('ROLLBACK').catch(() => {});
        res.status(500).json({ error: 'Could not save videos. Run sql/trusted_founders.sql on your database.' });
      }
      return;
    }

    res.status(400).json({ error: 'Unknown action.' });
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

function defaultOurWorksSlots() {
  return Array.from({ length: 5 }, (_, i) => ({
    slot: i + 1,
    video_url: '',
    client_name: '',
    caption_body: '',
    hashtag_1: '',
    hashtag_2: '',
    caption_text: '',
  }));
}

function stripPlainText(raw: string, maxLen: number): string {
  return raw.replace(/<[^>]*>/g, '').trim().slice(0, maxLen);
}

async function loadOurWorksGalleryPayload() {
  try {
    await ensureOurWorksGallerySchema();
    const { rows } = await pool.query(
      `SELECT slot, video_url,
              COALESCE(client_name, '') AS client_name,
              COALESCE(caption_body, '') AS caption_body,
              COALESCE(hashtag_1, '') AS hashtag_1,
              COALESCE(hashtag_2, '') AS hashtag_2,
              COALESCE(caption_text, '') AS caption_text
       FROM our_works_gallery_slots WHERE slot BETWEEN 1 AND 5 ORDER BY slot ASC`
    );
    const bySlot: Record<
      number,
      {
        video_url: string;
        client_name: string;
        caption_body: string;
        hashtag_1: string;
        hashtag_2: string;
        caption_text: string;
      }
    > = {};
    for (const r of rows) {
      const sl = Number(r.slot);
      if (sl >= 1 && sl <= 5) {
        const legacyBody = stripPlainText(String(r.caption_text ?? ''), 200);
        const body = stripPlainText(String(r.caption_body ?? ''), 200) || legacyBody;
        bySlot[sl] = {
          video_url: String(r.video_url ?? ''),
          client_name: stripPlainText(String(r.client_name ?? ''), 64),
          caption_body: body,
          hashtag_1: stripPlainText(String(r.hashtag_1 ?? ''), 40),
          hashtag_2: stripPlainText(String(r.hashtag_2 ?? ''), 40),
          caption_text: body,
        };
      }
    }
    return defaultOurWorksSlots().map((item) => ({
      slot: item.slot,
      video_url: bySlot[item.slot]?.video_url ?? '',
      client_name: bySlot[item.slot]?.client_name ?? '',
      caption_body: bySlot[item.slot]?.caption_body ?? '',
      hashtag_1: bySlot[item.slot]?.hashtag_1 ?? '',
      hashtag_2: bySlot[item.slot]?.hashtag_2 ?? '',
      caption_text: bySlot[item.slot]?.caption_body ?? '',
    }));
  } catch {
    return defaultOurWorksSlots();
  }
}

async function ourWorksGalleryHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      res.json({ slots: await loadOurWorksGalleryPayload() });
    } catch {
      res.json({ slots: defaultOurWorksSlots() });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;

    const urls: Record<number, string> = {};
    const clients: Record<number, string> = {};
    const bodies: Record<number, string> = {};
    const hashtags1: Record<number, string> = {};
    const hashtags2: Record<number, string> = {};

    for (let slot = 1; slot <= 5; slot++) {
      const body = req.body as Record<string, string>;
      const keyUrl = `video_url_${slot}`;
      const keyClient = `client_name_${slot}`;
      const keyBody = `caption_body_${slot}`;
      const keyTag1 = `hashtag_1_${slot}`;
      const keyTag2 = `hashtag_2_${slot}`;
      let incoming = sanitizeVideoUrl(String(body[keyUrl] ?? ''));
      const clientRaw = stripPlainText(String(body[keyClient] ?? ''), 64);
      const bodyRaw = stripPlainText(String(body[keyBody] ?? ''), 200);
      const tag1Raw = stripPlainText(String(body[keyTag1] ?? ''), 40);
      const tag2Raw = stripPlainText(String(body[keyTag2] ?? ''), 40);

      clients[slot] = clientRaw;
      bodies[slot] = bodyRaw;
      hashtags1[slot] = tag1Raw;
      hashtags2[slot] = tag2Raw;

      const file = (req.files as Express.Multer.File[] | undefined)?.find(
        (f) => f.fieldname === `video_file_${slot}`
      );
      if (file && file.size > 0) {
        if (file.size > 120 * 1024 * 1024) {
          res.status(400).json({ error: 'Video too large (max 120MB).' });
          return;
        }
        const mime = await detectMime(file.buffer);
        const allowed: Record<string, string> = {
          'video/mp4': 'mp4',
          'video/webm': 'webm',
          'video/quicktime': 'mov',
        };
        if (!mime || !allowed[mime]) {
          res.status(400).json({ error: 'Allowed video types: MP4, WEBM, MOV.' });
          return;
        }
        const filename = `slot${slot}-${randomSuffix()}.${allowed[mime]}`;
        incoming = await writeMediaFile('our-works-gallery', filename, file.buffer, mime);
      }
      urls[slot] = incoming;
    }

    try {
      await ensureOurWorksGallerySchema();
      await pool.query('BEGIN');
      for (let slot = 1; slot <= 5; slot++) {
        await pool.query(
          `INSERT INTO our_works_gallery_slots
             (slot, video_url, client_name, caption_body, hashtag_1, hashtag_2, caption_text)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (slot) DO UPDATE SET
             video_url = EXCLUDED.video_url,
             client_name = EXCLUDED.client_name,
             caption_body = EXCLUDED.caption_body,
             hashtag_1 = EXCLUDED.hashtag_1,
             hashtag_2 = EXCLUDED.hashtag_2,
             caption_text = EXCLUDED.caption_body,
             updated_at = NOW()`,
          [
            slot,
            urls[slot] ?? '',
            clients[slot] ?? '',
            bodies[slot] ?? '',
            hashtags1[slot] ?? '',
            hashtags2[slot] ?? '',
            bodies[slot] ?? '',
          ]
        );
      }
      await pool.query('COMMIT');
      res.json({ ok: true });
    } catch (e) {
      console.error('[kamaan] our-works-gallery save failed:', e);
      await pool.query('ROLLBACK').catch(() => {});
      const detail = e instanceof Error ? e.message : String(e);
      res.status(500).json({
        error: 'Could not save gallery.',
        detail,
      });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

const SERVICES_GALLERY_CATEGORIES = ['design', 'develop', 'market', 'manage'] as const;
type ServicesGalleryCategory = (typeof SERVICES_GALLERY_CATEGORIES)[number];

function defaultServicesGalleryTiles() {
  const seeds: Array<{
    category: ServicesGalleryCategory;
    slot: number;
    media_type: 'image' | 'gradient';
    image_url: string;
    alt_text: string;
    gradient_css: string;
    tile_size: 'lg' | 'sm';
  }> = [
    { category: 'design', slot: 1, media_type: 'image', image_url: '/media/d1%20(1).jpg', alt_text: 'Design work 1', gradient_css: '', tile_size: 'lg' },
    { category: 'design', slot: 2, media_type: 'image', image_url: '/media/d1%20(2).jpg', alt_text: 'Design work 2', gradient_css: '', tile_size: 'sm' },
    { category: 'design', slot: 3, media_type: 'image', image_url: '/media/d1%20(3).jpg', alt_text: 'Design work 3', gradient_css: '', tile_size: 'sm' },
    { category: 'design', slot: 4, media_type: 'image', image_url: '/media/d1%20(4).jpg', alt_text: 'Design work 4', gradient_css: '', tile_size: 'lg' },
    { category: 'design', slot: 5, media_type: 'image', image_url: '/media/d1%20(5).jpg', alt_text: 'Design work 5', gradient_css: '', tile_size: 'sm' },
    { category: 'design', slot: 6, media_type: 'image', image_url: '/media/d1%20(6).jpg', alt_text: 'Design work 6', gradient_css: '', tile_size: 'sm' },
    { category: 'develop', slot: 1, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-07.webp', alt_text: 'Development work, healthcare site', gradient_css: '', tile_size: 'lg' },
    { category: 'develop', slot: 2, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-10%20(1).webp', alt_text: 'Development work, services layout', gradient_css: '', tile_size: 'sm' },
    { category: 'develop', slot: 3, media_type: 'image', image_url: '/media/Maraya%20web%20kamaan-06%20(4).webp', alt_text: 'Development work, Maraya web', gradient_css: '', tile_size: 'sm' },
    { category: 'develop', slot: 4, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-08.webp', alt_text: 'Development work, services hero', gradient_css: '', tile_size: 'lg' },
    { category: 'develop', slot: 5, media_type: 'image', image_url: '/media/Kamaan%20Dev%20section-09%20(1).webp', alt_text: 'Development work, product showcase', gradient_css: '', tile_size: 'sm' },
    { category: 'develop', slot: 6, media_type: 'image', image_url: '/media/Kamaan%20ihayat%20web-11%20(1).webp', alt_text: 'Development work, Ihayat web', gradient_css: '', tile_size: 'sm' },
    { category: 'market', slot: 1, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #be123c 0%, #9f1239 100%)', tile_size: 'lg' },
    { category: 'market', slot: 2, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', tile_size: 'sm' },
    { category: 'market', slot: 3, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)', tile_size: 'sm' },
    { category: 'market', slot: 4, media_type: 'image', image_url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMnlmNHQ0bWwxem5mM2VhM2dkOHBmcDJmM3lnc3A0YnYxNWhkMnlyeSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/26tn33aiTi1jkl6H6/giphy.gif', alt_text: 'Market campaign preview', gradient_css: '', tile_size: 'sm' },
    { category: 'market', slot: 5, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #4c1d95 0%, #5b21b6 100%)', tile_size: 'lg' },
    { category: 'market', slot: 6, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #0f766e 0%, #115e59 100%)', tile_size: 'sm' },
    { category: 'manage', slot: 1, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #334155 0%, #1e293b 100%)', tile_size: 'sm' },
    { category: 'manage', slot: 2, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #475569 0%, #334155 100%)', tile_size: 'sm' },
    { category: 'manage', slot: 3, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)', tile_size: 'lg' },
    { category: 'manage', slot: 4, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #78716c 0%, #57534e 100%)', tile_size: 'sm' },
    { category: 'manage', slot: 5, media_type: 'image', image_url: 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdTl0eWhwN2h6aWg2MXN4OHNnN2x3Y2VxN2UwOW5jMGlwNmpjZWx1eSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3oKIPtjElfqwMOTbH2/giphy.gif', alt_text: 'Operations dashboard preview', gradient_css: '', tile_size: 'lg' },
    { category: 'manage', slot: 6, media_type: 'gradient', image_url: '', alt_text: '', gradient_css: 'linear-gradient(135deg, #292524 0%, #44403c 100%)', tile_size: 'sm' },
  ];
  return seeds;
}

function sanitizeMediaUrl(raw: string, maxLen = 1024): string {
  let u = raw.trim();
  if (u === '' || /[\r\n\x00]/.test(u)) return '';
  if (u.length > maxLen) return '';
  if (/^javascript:/i.test(u)) return '';
  return u;
}

function sanitizeGradientCss(raw: string): string {
  const v = raw.trim().slice(0, 512);
  if (!v) return '';
  if (!/^linear-gradient\(/i.test(v)) return '';
  if (/[;{}]/.test(v)) return '';
  return v;
}

function parseServicesGalleryCategory(raw: string): ServicesGalleryCategory | null {
  const c = raw.trim().toLowerCase();
  return (SERVICES_GALLERY_CATEGORIES as readonly string[]).includes(c)
    ? (c as ServicesGalleryCategory)
    : null;
}

async function loadServicesGalleryPayload() {
  try {
    await ensureServicesGallerySchema();
    const { rows } = await pool.query(
      `SELECT category, slot, media_type, image_url, alt_text, gradient_css, tile_size
       FROM services_gallery_tiles
       ORDER BY category ASC, slot ASC`
    );
    const byKey: Record<string, ReturnType<typeof defaultServicesGalleryTiles>[number]> = {};
    for (const r of rows) {
      const category = parseServicesGalleryCategory(String(r.category ?? ''));
      const slot = Number(r.slot);
      if (!category || slot < 1 || slot > 6) continue;
      byKey[`${category}:${slot}`] = {
        category,
        slot,
        media_type: String(r.media_type) === 'gradient' ? 'gradient' : 'image',
        image_url: sanitizeMediaUrl(String(r.image_url ?? '')),
        alt_text: stripPlainText(String(r.alt_text ?? ''), 220),
        gradient_css: sanitizeGradientCss(String(r.gradient_css ?? '')),
        tile_size: String(r.tile_size) === 'lg' ? 'lg' : 'sm',
      };
    }
    return defaultServicesGalleryTiles().map((item) => byKey[`${item.category}:${item.slot}`] ?? item);
  } catch {
    return defaultServicesGalleryTiles();
  }
}

async function servicesGalleryHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, OPTIONS')) return;

  if (req.method === 'GET') {
    try {
      res.json({ tiles: await loadServicesGalleryPayload() });
    } catch {
      res.json({ tiles: defaultServicesGalleryTiles() });
    }
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSession(req, res)) return;

    const body = req.body as Record<string, string>;
    const files = req.files as Express.Multer.File[] | undefined;
    const rows: ReturnType<typeof defaultServicesGalleryTiles> = [];

    for (const category of SERVICES_GALLERY_CATEGORIES) {
      for (let slot = 1; slot <= 6; slot++) {
        const prefix = `${category}_`;
        const mediaTypeRaw = String(body[`${prefix}media_type_${slot}`] ?? 'image').trim();
        const media_type = mediaTypeRaw === 'gradient' ? 'gradient' : 'image';
        let image_url = sanitizeMediaUrl(String(body[`${prefix}image_url_${slot}`] ?? ''));
        const alt_text = stripPlainText(String(body[`${prefix}alt_text_${slot}`] ?? ''), 220);
        const gradient_css =
          media_type === 'gradient'
            ? sanitizeGradientCss(String(body[`${prefix}gradient_css_${slot}`] ?? ''))
            : '';
        const tile_size = String(body[`${prefix}tile_size_${slot}`] ?? 'sm') === 'lg' ? 'lg' : 'sm';

        const file = files?.find((f) => f.fieldname === `${prefix}image_file_${slot}`);
        if (file && file.size > 0) {
          if (file.size > 12 * 1024 * 1024) {
            res.status(400).json({ error: 'Image too large (max 12MB).' });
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
            res.status(400).json({ error: 'Allowed image types: JPG, PNG, WEBP, GIF.' });
            return;
          }
          const filename = `${category}-slot${slot}-${randomSuffix()}.${allowed[mime]}`;
          image_url = await writeMediaFile('services-gallery', filename, file.buffer, mime);
        }

        rows.push({
          category,
          slot,
          media_type: media_type === 'gradient' && !image_url ? 'gradient' : 'image',
          image_url: media_type === 'gradient' && !image_url ? '' : image_url,
          alt_text,
          gradient_css: media_type === 'gradient' ? gradient_css : '',
          tile_size,
        });
      }
    }

    try {
      await ensureServicesGallerySchema();
      await pool.query('BEGIN');
      for (const row of rows) {
        await pool.query(
          `INSERT INTO services_gallery_tiles
             (category, slot, media_type, image_url, alt_text, gradient_css, tile_size)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (category, slot) DO UPDATE SET
             media_type = EXCLUDED.media_type,
             image_url = EXCLUDED.image_url,
             alt_text = EXCLUDED.alt_text,
             gradient_css = EXCLUDED.gradient_css,
             tile_size = EXCLUDED.tile_size,
             updated_at = NOW()`,
          [
            row.category,
            row.slot,
            row.media_type,
            row.image_url,
            row.alt_text,
            row.gradient_css,
            row.tile_size,
          ]
        );
      }
      await pool.query('COMMIT');
      res.json({ ok: true });
    } catch (e) {
      console.error('[kamaan] services-gallery save failed:', e);
      await pool.query('ROLLBACK').catch(() => {});
      const detail = e instanceof Error ? e.message : String(e);
      res.status(500).json({ error: 'Could not save services gallery.', detail });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed.' });
}

function validateConfession(
  data: Record<string, unknown>
): { text: string; cite: string; variant: string } | { error: string } {
  const text = String(data.text ?? '').trim();
  const cite = String(data.cite ?? '').trim();
  const variant = data.variant === 'red' ? 'red' : 'cream';
  if (!text || !cite) return { error: 'Fields "text" and "cite" are required.' };
  if (text.length > 4000 || cite.length > 512) return { error: 'Payload too long.' };
  return { text, cite, variant };
}

async function confessionsHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type, Authorization');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS')) return;

  if (req.method === 'GET') {
    const { rows } = await pool.query(
      `SELECT id, body AS text, attribution AS cite, variant
       FROM client_confessions ORDER BY created_at DESC, id DESC`
    );
    res.json(rows.map((r) => ({ ...r, id: String(r.id) })));
    return;
  }

  if (req.method === 'POST') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const v = validateConfession(req.body as Record<string, unknown>);
    if ('error' in v) {
      res.status(400).json({ error: v.error });
      return;
    }
    const ins = await pool.query(
      `INSERT INTO client_confessions (body, attribution, variant) VALUES ($1, $2, $3) RETURNING id`,
      [v.text, v.cite, v.variant]
    );
    res.status(201).json({
      id: String(ins.rows[0].id),
      text: v.text,
      cite: v.cite,
      variant: v.variant,
    });
    return;
  }

  if (req.method === 'PUT') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const v = validateConfession(req.body as Record<string, unknown>);
    if ('error' in v) {
      res.status(400).json({ error: v.error });
      return;
    }
    const id = Number((req.body as { id?: unknown }).id);
    if (!id || id <= 0) {
      res.status(400).json({ error: 'Valid numeric "id" is required for update.' });
      return;
    }
    const up = await pool.query(
      `UPDATE client_confessions SET body = $1, attribution = $2, variant = $3 WHERE id = $4`,
      [v.text, v.cite, v.variant, id]
    );
    if (up.rowCount === 0) {
      res.status(404).json({ error: 'Confession not found.' });
      return;
    }
    res.json({ id: String(id), text: v.text, cite: v.cite, variant: v.variant });
    return;
  }

  if (req.method === 'DELETE') {
    if (!requireAdminSessionOrBearer(req, res)) return;
    const id = Number(req.query.id);
    if (!id || id <= 0) {
      res.status(400).json({ error: 'Valid query parameter "id" is required for delete.' });
      return;
    }
    const del = await pool.query(`DELETE FROM client_confessions WHERE id = $1`, [id]);
    if (del.rowCount === 0) {
      res.status(404).json({ error: 'Confession not found.' });
      return;
    }
    res.json({ ok: true, id: String(id) });
    return;
  }

  res.status(405).json({ error: 'Method not allowed. Use GET, POST, PUT, or DELETE.' });
}

async function verifyAndMaybeUpgradePassword(
  client: import('pg').PoolClient,
  user: { id: number; password: string },
  password: string
): Promise<boolean> {
  const stored = user.password ?? '';
  if (!stored) return false;
  if (stored.startsWith('$2')) {
    const ok = await bcrypt.compare(password, stored);
    if (ok) {
      try {
        const rounds = bcrypt.getRounds(stored);
        if (rounds < 10) {
          const newHash = await bcrypt.hash(password, 10);
          await client.query(`UPDATE admin_users SET password = $1 WHERE id = $2`, [newHash, user.id]);
        }
      } catch {
        /* ignore rehash errors */
      }
    }
    return ok;
  }
  if (stored !== password) return false;
  const newHash = await bcrypt.hash(password, 10);
  await client.query(`UPDATE admin_users SET password = $1 WHERE id = $2`, [newHash, user.id]);
  return true;
}

async function adminAuthHandler(req: Request, res: Response): Promise<void> {
  applyJsonCors(res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type');
  if (handleOptions(req, res, 'GET, POST, PUT, DELETE, OPTIONS', 'Content-Type')) return;

  if (req.method === 'GET') {
    const uid = req.session?.adminUserId;
    const un = req.session?.adminUsername;
    if (uid != null && un) {
      res.json({ logged_in: true, username: un });
    } else {
      res.json({ logged_in: false });
    }
    return;
  }

  if (req.method === 'POST') {
    const data = req.body as { username?: string; password?: string };
    const username = String(data.username ?? '').trim();
    const password = String(data.password ?? '');
    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const client = await pool.connect();
    try {
      const { rows } = await client.query(
        `SELECT id, username, password FROM admin_users WHERE username = $1 AND is_active = 1 LIMIT 1`,
        [username]
      );
      const user = rows[0] as { id: number; username: string; password: string } | undefined;
      if (!user || !(await verifyAndMaybeUpgradePassword(client, user, password))) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      req.session.adminUserId = user.id;
      req.session.adminUsername = user.username;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => (err ? reject(err) : resolve()));
      });
      res.json({ ok: true, username: user.username });
    } catch (e) {
      console.error('[admin-auth] login failed:', e);
      const msg = e instanceof Error ? e.message : String(e);
      let hint = 'Login failed on the server.';
      if (msg.includes('admin_users') || (msg.includes('relation') && msg.includes('does not exist'))) {
        hint = 'Admin tables missing — redeploy so migrations run, or set DATABASE_URL on Render.';
      } else if (msg.includes('session') || msg.includes('connect-pg-simple') || msg.includes('"sess"')) {
        hint =
          'Session store error — redeploy latest code (fixes session table). Ensure SESSION_SECRET is set on Render.';
      }
      res.status(500).json({ error: hint });
    } finally {
      client.release();
    }
    return;
  }

  if (req.method === 'PUT') {
    const data = req.body as { action?: string; recovery_code?: string; new_username?: string; new_password?: string };
    if (String(data.action ?? '').trim() !== 'forgot-reset') {
      res.status(400).json({ error: 'Invalid action.' });
      return;
    }
    const recoveryCode = String(data.recovery_code ?? '').trim();
    const newUsername = String(data.new_username ?? '').trim();
    const newPassword = String(data.new_password ?? '');
    if (!recoveryCode || !newUsername || !newPassword) {
      res.status(400).json({ error: 'Recovery code, new username, and new password are required.' });
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,60}$/.test(newUsername)) {
      res.status(400).json({
        error: 'Username must be 3-60 chars: letters, numbers, dot, underscore, or dash.',
      });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const cfg = await pool.query(`SELECT recovery_code_hash FROM admin_auth_config WHERE id = 1 LIMIT 1`);
    const expectedHash = String(cfg.rows[0]?.recovery_code_hash ?? '');
    if (!expectedHash) {
      res.status(500).json({ error: 'Missing admin auth configuration. Import sql/admin-users.sql.' });
      return;
    }
    const givenHash = crypto.createHash('sha256').update(recoveryCode, 'utf8').digest('hex');
    const exp = expectedHash.toLowerCase();
    const giv = givenHash.toLowerCase();
    const a = Buffer.from(exp, 'hex');
    const b = Buffer.from(giv, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid recovery code.' });
      return;
    }
    const userRow = await pool.query(`SELECT id FROM admin_users WHERE is_active = 1 ORDER BY id ASC LIMIT 1`);
    if (!userRow.rows[0]) {
      res.status(404).json({ error: 'No active admin user found.' });
      return;
    }
    const newHash = await bcrypt.hash(newPassword, 10);
    try {
      await pool.query(`UPDATE admin_users SET username = $1, password = $2 WHERE id = $3`, [
        newUsername,
        newHash,
        userRow.rows[0].id,
      ]);
      res.json({ ok: true });
    } catch (e: unknown) {
      const err = e as { code?: string };
      if (err.code === '23505') {
        res.status(400).json({ error: 'Username already exists.' });
        return;
      }
      res.status(400).json({ error: 'Could not update admin credentials.' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    req.session.destroy(() => {
      res.clearCookie('connect.sid', { path: '/' });
      res.json({ ok: true });
    });
    return;
  }

  res.status(405).json({ error: 'Method not allowed. Use GET, POST, PUT, or DELETE.' });
}
