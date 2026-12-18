import React, { useState } from 'react';
import { BookOpen, Download, Edit3, FileCheck, Plus, Trash2, Upload } from 'lucide-react';
import type { MaterialCategory } from '../../types/academic';
import type { FacultyAssignment, FacultyMaterial, FacultyWorkspaceData } from './types';
import { useAuth } from '../../context/AuthContext';
import { downloadAuthorizedFile } from '../../services/api';
import {
  deleteFacultyAssignment,
  deleteFacultyStudyMaterial,
  publishFacultyAssignment,
  saveFacultySubmissionRemarks,
  updateFacultyStudyMaterial,
  uploadFacultyStudyMaterial,
} from '../../services/firestoreService';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  SectionHeader,
  SuccessBanner,
  formatBytes,
} from '../../components/ui/Primitives';

export function FacultyMaterialsSection({
  data,
  onRefresh,
}: {
  data: FacultyWorkspaceData;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<FacultyMaterial | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('PDF');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!file) {
      setError('Please choose a file to upload.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await uploadFacultyStudyMaterial(user, data.scope, {
        title,
        category,
        description,
        file,
      });

      setUploadOpen(false);
      setTitle('');
      setDescription('');
      setFile(null);
      setSuccess('Study material uploaded to class library.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to upload material.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);
    setBusy(true);
    try {
      await updateFacultyStudyMaterial(data.scope, editing.id, {
        title,
        category,
        description,
      });
      setEditing(null);
      setSuccess('Study material updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update material.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(material: FacultyMaterial) {
    setError(null);
    try {
      await deleteFacultyStudyMaterial(data.scope, material);
      setSuccess('Study material removed.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to remove material.');
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Study Materials"
        description={`Upload PDFs, notes, previous question papers, and syllabus files for ${data.scope.subjectCode} — ${data.scope.subjectName}.`}
        action={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setTitle('');
              setCategory('PDF');
              setDescription('');
              setFile(null);
              setUploadOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Material</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {data.materials.length === 0 ? (
        <EmptyState
          title="No study materials uploaded yet."
          description="Upload PDFs, lecture notes, syllabus, or question papers for your assigned subject."
          icon={<BookOpen className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                  <th className="py-3 px-4">Title & File</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {data.materials.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-950">{m.title}</div>
                      <div className="text-xs text-zinc-500">
                        {m.fileName} · {formatBytes(m.fileSize)}
                      </div>
                      {m.description && <div className="text-xs text-zinc-500 mt-1">{m.description}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600">{m.category.replace('_', ' ')}</td>
                    <td className="py-3.5 px-4 text-xs font-mono text-zinc-500">{m.createdAt.slice(0, 10)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {m.fileId && (
                          <button
                            type="button"
                            onClick={() => void downloadAuthorizedFile(m.fileId!, m.fileName)}
                            className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setTitle(m.title);
                            setCategory(m.category);
                            setDescription(m.description ?? '');
                            setEditing(m);
                          }}
                          className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100"
                          title="Edit details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(m)}
                          className="p-1.5 text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                          title="Delete upload"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Study Material"
        description={`Files are shared exclusively with students enrolled in ${data.scope.className}.`}
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Material Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Unit 1 Lecture Notes — Scheduling"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              <option value="PDF">PDF Document</option>
              <option value="NOTES">Lecture Notes</option>
              <option value="QUESTION_PAPER">Previous Question Paper</option>
              <option value="SYLLABUS">Syllabus</option>
              <option value="REFERENCE">Reference Material</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Description (Optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Select File (PDF, DOCX, PPTX, TXT, PNG, JPG — Max 10 MB)
            </label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-zinc-300 file:bg-zinc-50 file:text-zinc-900 file:font-medium"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Metadata Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Study Material"
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              <option value="PDF">PDF Document</option>
              <option value="NOTES">Lecture Notes</option>
              <option value="QUESTION_PAPER">Previous Question Paper</option>
              <option value="SYLLABUS">Syllabus</option>
              <option value="REFERENCE">Reference Material</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function FacultyAssignmentsSection({
  data,
  onRefresh,
}: {
  data: FacultyWorkspaceData;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      await publishFacultyAssignment(user, data.scope, {
        title,
        instructions,
        dueDate,
        file: attachment,
      });

      setModalOpen(false);
      setTitle('');
      setInstructions('');
      setDueDate('');
      setAttachment(null);
      setSuccess('Assignment published and class notification posted.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to publish assignment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(assignment: FacultyAssignment) {
    await deleteFacultyAssignment(data.scope, assignment);
    await onRefresh();
  }

  async function handleSaveRemarks(submissionId: string) {
    setError(null);
    try {
      await saveFacultySubmissionRemarks(
        data.scope,
        submissionId,
        remarkDrafts[submissionId] ?? '',
      );
      setSuccess('Remarks saved for student submission.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save remarks.');
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Assignments & Submissions"
        description={`Publish coursework and review submissions for ${data.scope.subjectCode} — ${data.scope.subjectName}.`}
        action={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Publish Assignment</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {data.assignments.length === 0 ? (
        <EmptyState
          title="No assignments published."
          description="Publish an assignment with clear instructions, deadline, and optional reference file."
          icon={<FileCheck className="w-5 h-5" />}
        />
      ) : (
        <div className="space-y-4">
          {data.assignments.map((a) => (
            <div key={a.id} className="bg-white border border-zinc-200 rounded-xl p-6">
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-zinc-100">
                <div>
                  <h3 className="text-base font-semibold text-zinc-950">{a.title}</h3>
                  <div className="text-xs font-mono text-zinc-500 mt-0.5">
                    Deadline: {a.dueDate} · {a.submissions.length} submission(s)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(a)}
                  className="p-1.5 text-zinc-400 hover:text-red-700"
                  title="Delete assignment"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <p className="mt-3 text-sm text-zinc-700 whitespace-pre-wrap">{a.instructions}</p>

              {a.attachmentName && a.attachmentFileId && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      void downloadAuthorizedFile(a.attachmentFileId!, a.attachmentName!)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 underline underline-offset-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Reference: {a.attachmentName}</span>
                  </button>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-zinc-100">
                <div className="text-xs font-semibold text-zinc-700 mb-3">
                  Student Submissions ({a.submissions.length})
                </div>
                {a.submissions.length === 0 ? (
                  <div className="text-xs text-zinc-500">No student submissions received yet.</div>
                ) : (
                  <div className="space-y-3">
                    {a.submissions.map((sub) => (
                      <div key={sub.id} className="border border-zinc-200 rounded-lg p-3.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-medium text-zinc-950">{sub.studentName}</span>{' '}
                            <span className="font-mono text-xs text-zinc-500">({sub.studentSrn})</span>
                          </div>
                          <span className="text-xs font-mono text-zinc-400">{sub.submittedAt}</span>
                        </div>
                        {sub.submissionText && (
                          <p className="mt-2 text-xs text-zinc-700 whitespace-pre-wrap">{sub.submissionText}</p>
                        )}
                        {sub.fileName && sub.fileId && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                void downloadAuthorizedFile(sub.fileId!, sub.fileName!)
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-950 underline underline-offset-2"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{sub.fileName}</span>
                            </button>
                          </div>
                        )}
                        <div className="mt-3 flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={remarkDrafts[sub.id] ?? sub.facultyRemarks ?? ''}
                            onChange={(e) =>
                              setRemarkDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            placeholder="Add faculty evaluation remarks..."
                            className="flex-1 px-2.5 py-1.5 text-xs border border-zinc-200 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveRemarks(sub.id)}
                            className="px-3 py-1.5 text-xs font-medium text-zinc-950 border border-zinc-300 rounded-md hover:bg-zinc-100 whitespace-nowrap"
                          >
                            Save Remarks
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Assignment"
        description={`Visible strictly to ${data.scope.className} for ${data.scope.subjectCode}.`}
      >
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Assignment Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Submission Deadline</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Instructions</label>
            <textarea
              required
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Reference File (Optional — PDF, DOCX, PPTX)
            </label>
            <input
              type="file"
              onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-zinc-300 file:bg-zinc-50 file:text-zinc-900 file:font-medium"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Publishing...' : 'Publish Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
