import { StorageClient } from '@supabase/storage-js';
import { config } from './config.js';

/**
 * Supabase Storage auth headers.
 * - New secret keys (sb_secret_…): apikey header only — Bearer triggers "Invalid JWT".
 * - Legacy service_role JWT (eyJ…): apikey + Bearer for backward compatibility.
 * @see https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys
 */
function storageAuthHeaders(secretKey: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: secretKey };
  if (secretKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${secretKey}`;
  }
  return headers;
}

function getClient(): StorageClient {
  if (!config.supabaseUrl || !config.supabaseSecretKey) {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SECRET_KEY must be set for admin media uploads (Supabase → Settings → API Keys → Secret keys).',
    );
  }
  return new StorageClient(`${config.supabaseUrl}/storage/v1`, storageAuthHeaders(config.supabaseSecretKey));
}

function normalizeFolder(folder: string): string {
  return folder.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/');
}

function objectPathFromPublicUrl(url: string): { bucket: string; path: string } | null {
  if (!url) return null;
  const marker = '/storage/v1/object/public/';
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rest = url.slice(idx + marker.length);
  const slash = rest.indexOf('/');
  if (slash <= 0) return null;
  return {
    bucket: rest.slice(0, slash),
    path: decodeURIComponent(rest.slice(slash + 1)),
  };
}

/**
 * Upload admin CMS media. Object path = `{folder}/{filename}` inside the configured bucket.
 * Folders are created implicitly on first upload (no manual folder setup in the dashboard).
 */
export async function uploadAdminMedia(
  folder: string,
  filename: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  const storage = getClient();
  const bucket = config.supabaseStorageBucket;
  const objectPath = `${normalizeFolder(folder)}/${filename}`;

  const { error } = await storage.from(bucket).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: false,
  });

  if (error) {
    const msg = error.message || 'unknown error';
    if (/bucket not found|does not exist|not found/i.test(msg)) {
      throw new Error(
        `Supabase bucket "${bucket}" not found. In Supabase → Storage, create a public bucket named "${bucket}" (once), then retry.`,
      );
    }
    throw new Error(`Supabase upload failed: ${msg}`);
  }

  const { data } = storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}

/** Best-effort delete for objects uploaded to Supabase (supports legacy team-images bucket). */
export async function deleteAdminMedia(publicUrl: string): Promise<void> {
  const parsed = objectPathFromPublicUrl(publicUrl);
  if (!parsed?.path) return;
  try {
    await getClient().from(parsed.bucket).remove([parsed.path]);
  } catch {
    /* ignore */
  }
}

export async function uploadTeamImage(
  filename: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  return uploadAdminMedia('team', filename, buffer, mimeType);
}

export async function deleteTeamImage(imageUrl: string): Promise<void> {
  await deleteAdminMedia(imageUrl);
}
