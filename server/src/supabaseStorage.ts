import { StorageClient } from '@supabase/storage-js';
import { config } from './config.js';

const BUCKET = 'team-images';

function getClient(): StorageClient {
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set for image uploads.');
  }
  return new StorageClient(`${config.supabaseUrl}/storage/v1`, {
    apikey: config.supabaseServiceRoleKey,
    Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
  });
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
