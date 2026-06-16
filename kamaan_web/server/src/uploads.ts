import fs from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { config } from './config.js';
import { uploadAdminMedia } from './supabaseStorage.js';

export async function detectMime(buffer: Buffer): Promise<string | undefined> {
  const ft = await fileTypeFromBuffer(buffer);
  return ft?.mime;
}

export function randomSuffix(): string {
  const hex = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${stamp}-${hex}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function canUseSupabase(): boolean {
  return Boolean(config.supabaseUrl && config.supabaseSecretKey);
}

/** Admin CMS upload: Supabase Storage when configured, else local disk (dev only). */
export async function writeMediaFile(
  subdir: string,
  filename: string,
  data: Buffer,
  mimeType?: string,
): Promise<string> {
  const mime = mimeType || (await detectMime(data)) || 'application/octet-stream';

  if (canUseSupabase()) {
    return uploadAdminMedia(subdir, filename, data, mime);
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required for admin media uploads in production.');
  }

  const dir = path.join(config.mediaRoot, subdir);
  await fs.mkdir(dir, { recursive: true });
  const fsPath = path.join(dir, filename);
  await fs.writeFile(fsPath, data);
  return `/media/${subdir}/${filename}`;
}

export function repoPathFromMediaUrl(mediaUrl: string): string | null {
  const rel = mediaUrl.startsWith('./media/')
    ? mediaUrl.slice('./media/'.length)
    : mediaUrl.startsWith('/media/')
      ? mediaUrl.slice('/media/'.length)
      : null;
  if (rel == null || rel === '') return null;
  return path.join(config.mediaRoot, ...rel.split('/'));
}
