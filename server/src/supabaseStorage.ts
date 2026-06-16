import { StorageClient } from '@supabase/storage-js';
import { config } from './config.js';

const BUCKET = 'team-images';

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
      'SUPABASE_URL and SUPABASE_SECRET_KEY must be set for team image uploads (Supabase → Settings → API Keys → Secret keys).',
    );
  }
  return new StorageClient(`${config.supabaseUrl}/storage/v1`, storageAuthHeaders(config.supabaseSecretKey));
}

export async function uploadTeamImage(
  filename: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  const storage = getClient();
  const { error } = await storage
    .from(BUCKET)
    .upload(filename, buffer, { contentType: mimeType, upsert: false });
  if (error) throw new Error(`Supabase upload failed: ${error.message}`);
  const { data } = storage.from(BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}

export async function deleteTeamImage(imageUrl: string): Promise<void> {
  if (!imageUrl) return;
  const marker = `/object/public/${BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return;
  const filePath = decodeURIComponent(imageUrl.slice(idx + marker.length));
  if (!filePath) return;
  try {
    await getClient().from(BUCKET).remove([filePath]);
  } catch {
    /* best-effort */
  }
}
