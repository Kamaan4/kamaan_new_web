import fs from "fs";
import path from "path";
import multer from "multer";

export const GROUP_UPLOADS_DIR = path.join(__dirname, "..", "uploads", "group-messages");

const MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

if (!fs.existsSync(GROUP_UPLOADS_DIR)) {
  fs.mkdirSync(GROUP_UPLOADS_DIR, { recursive: true });
}

function safeBaseName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "file";
}

export const groupMessageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, GROUP_UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").slice(0, 12);
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`);
    },
  }),
  limits: { fileSize: MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || "").toLowerCase();
    if (ALLOWED_MIME.has(mime) || mime.startsWith("image/")) {
      cb(null, true);
      return;
    }
    cb(new Error("File type not allowed. Use images, PDF, Office docs, text, or ZIP."));
  },
});

export function relativeGroupAttachmentPath(filename: string): string {
  return path.posix.join("group-messages", filename);
}

export function absoluteGroupAttachmentPath(relativePath: string): string {
  const normalized = relativePath.replace(/^group-messages[/\\]/, "");
  return path.join(GROUP_UPLOADS_DIR, path.basename(normalized));
}

export { safeBaseName, MAX_BYTES };
