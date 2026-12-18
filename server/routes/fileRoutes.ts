import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { requireFirebaseAuth, type FirebaseAuthRequest } from '../firebaseVerify.ts';
import {
  UPLOADS_DIR,
  deleteStoredFile,
  streamAuthorizedDownload,
  uploadMiddleware,
} from '../uploads.ts';

interface StoredFileMeta {
  fileId: string;
  storedFileName: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  uploadedByUid: string;
  classId: string;
  category: string;
  createdAt: string;
}

const INDEX_FILE = path.join(UPLOADS_DIR, 'file-index.json');

function loadIndex(): Record<string, StoredFileMeta> {
  try {
    if (!fs.existsSync(INDEX_FILE)) return {};
    return JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8')) as Record<string, StoredFileMeta>;
  } catch {
    return {};
  }
}

function saveIndex(index: Record<string, StoredFileMeta>): void {
  fs.writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2), 'utf8');
}

export const fileRouter = Router();

fileRouter.use(requireFirebaseAuth);

// POST /api/files/upload — Authenticated academic file upload (PDFs, notes, receipts, attachments)
fileRouter.post('/upload', uploadMiddleware.single('file'), (req: FirebaseAuthRequest, res) => {
  const user = req.firebaseUser!;
  if (!req.file) {
    res.status(400).json({ error: 'Please attach a valid file to upload.' });
    return;
  }

  const classId = typeof req.body?.classId === 'string' ? req.body.classId.trim() : '';
  const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'ACADEMIC';
  const fileId = `f_${crypto.randomBytes(12).toString('hex')}`;

  const index = loadIndex();
  const meta: StoredFileMeta = {
    fileId,
    storedFileName: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    fileSize: req.file.size,
    uploadedByUid: user.uid,
    classId,
    category,
    createdAt: new Date().toISOString(),
  };
  index[fileId] = meta;
  saveIndex(index);

  res.status(201).json({
    fileId: meta.fileId,
    fileName: meta.originalName,
    fileSize: meta.fileSize,
    mimeType: meta.mimeType,
  });
});

// GET /api/files/:fileId — Authenticated file download
fileRouter.get('/:fileId', (req: FirebaseAuthRequest, res) => {
  const fileId = req.params.fileId;
  if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
    res.status(400).json({ error: 'Invalid file identifier.' });
    return;
  }
  const index = loadIndex();
  const meta = index[fileId];
  if (!meta) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  streamAuthorizedDownload(res, meta.storedFileName, meta.originalName);
});

// DELETE /api/files/:fileId — Uploader-only file deletion
fileRouter.delete('/:fileId', (req: FirebaseAuthRequest, res) => {
  const user = req.firebaseUser!;
  const fileId = req.params.fileId;
  if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
    res.status(400).json({ error: 'Invalid file identifier.' });
    return;
  }
  const index = loadIndex();
  const meta = index[fileId];
  if (!meta) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  if (meta.uploadedByUid !== user.uid) {
    res.status(403).json({ error: 'Only the uploader may delete this file.' });
    return;
  }
  deleteStoredFile(meta.storedFileName);
  delete index[fileId];
  saveIndex(index);
  res.json({ deleted: true });
});
