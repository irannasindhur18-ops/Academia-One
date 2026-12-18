import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import type { Response } from 'express';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type. Allowed formats: PDF, Office docs, CSV, TXT, PNG, JPG, WEBP.'));
      return;
    }
    cb(null, true);
  },
});

export function resolveSafeUploadPath(storedFileName: string): string | null {
  const baseName = path.basename(storedFileName);
  const resolved = path.resolve(UPLOADS_DIR, baseName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function deleteStoredFile(storedFileName: string | null | undefined): void {
  if (!storedFileName) return;
  const safePath = resolveSafeUploadPath(storedFileName);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch (err) {
      console.error('Failed to remove uploaded file:', err);
    }
  }
}

export function streamAuthorizedDownload(
  res: Response,
  storedFileName: string | null | undefined,
  originalName: string | null | undefined,
): void {
  if (!storedFileName) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  const safePath = resolveSafeUploadPath(storedFileName);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'File is no longer available on the server.' });
    return;
  }
  const downloadName = (originalName || 'document').replace(/[\r\n"]/g, '_');
  res.download(safePath, downloadName);
}
