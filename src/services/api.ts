import { auth } from '../lib/firebase';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getFirebaseAuthHeader(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new ApiError('Please sign in to access files.', 401);
  }
  const token = await currentUser.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export interface UploadedFileResponse {
  fileId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export async function uploadAcademicFile(
  file: File,
  classId: string,
  category: string,
): Promise<UploadedFileResponse> {
  const headers = await getFirebaseAuthHeader();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('classId', classId);
  formData.append('category', category);

  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : `Upload failed (${res.status}).`,
      res.status,
    );
  }
  return data as UploadedFileResponse;
}

export async function deleteAcademicFile(fileId: string): Promise<void> {
  if (!fileId) return;
  try {
    const headers = await getFirebaseAuthHeader();
    await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers,
    });
  } catch {
    // Non-blocking cleanup
  }
}

export async function downloadAuthorizedFile(
  fileIdOrPath: string,
  fallbackName: string,
): Promise<void> {
  const headers = await getFirebaseAuthHeader();
  const urlPath = fileIdOrPath.startsWith('/api/files/')
    ? fileIdOrPath
    : `/api/files/${encodeURIComponent(fileIdOrPath)}`;

  const res = await fetch(urlPath, { headers });
  if (!res.ok) {
    let message = 'Unable to download file.';
    try {
      const json = await res.json();
      if (typeof json?.error === 'string') message = json.error;
    } catch {
      // ignore
    }
    throw new ApiError(message, res.status);
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fallbackName || 'document';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
