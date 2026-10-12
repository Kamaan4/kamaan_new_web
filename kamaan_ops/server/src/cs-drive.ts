import type { OAuth2Client } from "google-auth-library";
import prisma from "./prisma";
import { DRIVE_ROOT_FOLDER_NAME, getSettings, googleClient, googleErrorMessage } from "./cs-google";

/**
 * Client services — client files in Google Drive.
 * Layout: "Kamaan Clients" / <client name> / Brand, Contracts, Reports, Assets, Working files.
 * The dashboard only ever reads and writes inside a client's own folder.
 */

const DRIVE = "https://www.googleapis.com/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";
export const CLIENT_SUBFOLDERS = ["Brand", "Contracts", "Reports", "Assets", "Working files"];

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number | null;
  modifiedTime: string | null;
  webViewLink: string | null;
  isFolder: boolean;
};

type RawFile = { id: string; name: string; mimeType: string; size?: string; modifiedTime?: string; webViewLink?: string; parents?: string[] };
const FIELDS = "id,name,mimeType,size,modifiedTime,webViewLink";

function toFile(f: RawFile): DriveFile {
  return {
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: f.size ? Number(f.size) : null,
    modifiedTime: f.modifiedTime ?? null,
    webViewLink: f.webViewLink ?? null,
    isFolder: f.mimeType === FOLDER_MIME,
  };
}

const quote = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function children(client: OAuth2Client, folderId: string): Promise<DriveFile[]> {
  const res = await client.request<{ files?: RawFile[] }>({
    url: `${DRIVE}/files`,
    params: {
      q: `'${quote(folderId)}' in parents and trashed = false`,
      fields: `files(${FIELDS})`,
      orderBy: "folder,name",
      pageSize: 200,
    },
  });
  return (res.data.files ?? []).map(toFile);
}

async function ensureFolder(client: OAuth2Client, name: string, parentId: string | null): Promise<string> {
  const parentClause = parentId ? `'${quote(parentId)}' in parents` : "'root' in parents";
  const found = await client.request<{ files?: RawFile[] }>({
    url: `${DRIVE}/files`,
    params: {
      q: `name = '${quote(name)}' and mimeType = '${FOLDER_MIME}' and ${parentClause} and trashed = false`,
      fields: "files(id,name,mimeType)",
      pageSize: 1,
    },
  });
  const existing = found.data.files?.[0];
  if (existing) return existing.id;
  const created = await client.request<RawFile>({
    url: `${DRIVE}/files`,
    method: "POST",
    params: { fields: "id" },
    data: { name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) },
  });
  return created.data.id;
}

async function driveCall<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    throw new Error(googleErrorMessage(err));
  }
}

/** Create (or find) the client's folder and its standard subfolders. Returns the client folder id. */
export async function setUpClientFolder(companyId: string, serviceClientId: string): Promise<string> {
  return driveCall(async () => {
    const client = await googleClient(companyId);
    const settings = await getSettings(companyId);
    let rootId = settings.driveRootFolderId;
    if (!rootId) {
      rootId = await ensureFolder(client, DRIVE_ROOT_FOLDER_NAME, null);
      await prisma.clientServicesSettings.update({ where: { companyId }, data: { driveRootFolderId: rootId } });
    }
    const sc = await prisma.serviceClient.findFirstOrThrow({ where: { id: serviceClientId, companyId } });
    const folderId = sc.driveFolderId || (await ensureFolder(client, sc.name, rootId));
    for (const name of CLIENT_SUBFOLDERS) await ensureFolder(client, name, folderId);
    if (folderId !== sc.driveFolderId) {
      await prisma.serviceClient.update({ where: { id: sc.id }, data: { driveFolderId: folderId } });
    }
    return folderId;
  });
}

/** The client's subfolders, plus the files inside the chosen one (default: the first). */
export async function listClientFiles(
  companyId: string,
  clientFolderId: string,
  folderId?: string
): Promise<{ folders: DriveFile[]; currentFolderId: string | null; files: DriveFile[]; folderLink: string }> {
  return driveCall(async () => {
    const client = await googleClient(companyId);
    const top = await children(client, clientFolderId);
    const folders = top.filter((f) => f.isFolder);
    const current = folders.find((f) => f.id === folderId) ?? folders[0] ?? null;
    const files = current ? (await children(client, current.id)).filter((f) => !f.isFolder) : [];
    return {
      folders,
      currentFolderId: current?.id ?? null,
      files,
      folderLink: `https://drive.google.com/drive/folders/${clientFolderId}`,
    };
  });
}

/** True if `folderId` is the client's folder or one of its direct subfolders. */
async function isClientFolder(client: OAuth2Client, clientFolderId: string, folderId: string): Promise<boolean> {
  if (folderId === clientFolderId) return true;
  return (await children(client, clientFolderId)).some((f) => f.isFolder && f.id === folderId);
}

export async function uploadClientFile(
  companyId: string,
  clientFolderId: string,
  folderId: string,
  file: { name: string; mimeType: string; data: Buffer }
): Promise<DriveFile> {
  return driveCall(async () => {
    const client = await googleClient(companyId);
    if (!(await isClientFolder(client, clientFolderId, folderId))) throw new Error("That folder does not belong to this client.");
    const boundary = `kamaan${Date.now()}`;
    const meta = JSON.stringify({ name: file.name, parents: [folderId] });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${file.mimeType}\r\n\r\n`),
      file.data,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const res = await client.request<RawFile>({
      url: "https://www.googleapis.com/upload/drive/v3/files",
      method: "POST",
      params: { uploadType: "multipart", fields: FIELDS },
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    });
    return toFile(res.data);
  });
}

/** Upload into a named subfolder (e.g. "Reports"), creating it if it was removed. */
export async function uploadToNamedFolder(
  companyId: string,
  clientFolderId: string,
  folderName: string,
  file: { name: string; mimeType: string; data: Buffer }
): Promise<DriveFile> {
  const client = await googleClient(companyId);
  const folderId = await driveCall(() => ensureFolder(client, folderName, clientFolderId));
  return uploadClientFile(companyId, clientFolderId, folderId, file);
}

/** An image from one of the client's folders, for the Brand kit previews. */
export async function readClientImage(
  companyId: string,
  clientFolderId: string,
  fileId: string
): Promise<{ mimeType: string; data: Buffer }> {
  return driveCall(async () => {
    const client = await googleClient(companyId);
    const meta = await client.request<RawFile>({ url: `${DRIVE}/files/${encodeURIComponent(fileId)}`, params: { fields: "id,mimeType,size,parents" } });
    const parent = meta.data.parents?.[0];
    if (!parent || !(await isClientFolder(client, clientFolderId, parent))) throw new Error("That file does not belong to this client.");
    if (!meta.data.mimeType.startsWith("image/")) throw new Error("Only images can be previewed.");
    if (Number(meta.data.size ?? 0) > 10 * 1024 * 1024) throw new Error("That image is too large to preview.");
    const content = await client.request<ArrayBuffer>({
      url: `${DRIVE}/files/${encodeURIComponent(fileId)}`,
      params: { alt: "media" },
      responseType: "arraybuffer",
    });
    return { mimeType: meta.data.mimeType, data: Buffer.from(content.data) };
  });
}
