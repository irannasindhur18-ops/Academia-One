import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CreditCard,
  Download,
  FileCheck,
  FileUp,
  Plus,
  Send,
} from 'lucide-react';
import type { AssignmentItem } from '../../types/academic';
import type { StudentDashboardData } from './types';
import { downloadAuthorizedFile } from '../../services/api';
import { submitStudentAssignment, submitStudentLeave } from '../../services/firestoreService';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  SectionHeader,
  StatTile,
  StatusText,
  SuccessBanner,
  formatBytes,
  formatCurrency,
} from '../../components/ui/Primitives';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StudentTimetableView({ data }: { data: StudentDashboardData }) {
  const todayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
  const defaultDay = DAYS_OF_WEEK.includes(todayName) ? todayName : 'Monday';

  const [viewMode, setViewMode] = useState<'DAILY' | 'WEEKLY' | 'EXAM'>('WEEKLY');
  const [selectedDay, setSelectedDay] = useState<string>(defaultDay);

  const regularEntries = data.timetable.filter((t) => t.entryType !== 'EXAM');
  const examEntries = data.timetable.filter((t) => t.entryType === 'EXAM');
  const dailyEntries = regularEntries.filter((t) => t.dayOfWeek === selectedDay);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart Timetable"
        description="Lectures, laboratory schedules, and examination timetables maintained by your Class Adviser."
        action={
          <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
            {(['DAILY', 'WEEKLY', 'EXAM'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setViewMode(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === tab
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab === 'DAILY' ? 'Daily' : tab === 'WEEKLY' ? 'Weekly' : 'Exams'}
              </button>
            ))}
          </div>
        }
      />

      {data.timetable.length === 0 ? (
        <EmptyState
          title="No timetable entries published."
          description="Daily lectures, lab schedules, and examination dates will appear once your Class Adviser publishes the timetable."
          icon={<CalendarDays className="w-5 h-5" />}
        />
      ) : viewMode === 'EXAM' ? (
        examEntries.length === 0 ? (
          <EmptyState
            title="No examination timetable published."
            description="Examination dates, timings, and halls will appear here when scheduled."
            icon={<CalendarDays className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Hall / Room</th>
                    <th className="py-3 px-4">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {examEntries.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-900">{e.examDate}</td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-700">
                        {e.startTime} – {e.endTime}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-950">{e.subjectName ?? 'Examination'}</div>
                        {e.subjectCode && <div className="text-xs font-mono text-zinc-500">{e.subjectCode}</div>}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-900">{e.room}</td>
                      <td className="py-3.5 px-4 text-xs text-zinc-600">{e.notes ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : viewMode === 'DAILY' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {DAYS_OF_WEEK.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                  selectedDay === day
                    ? 'bg-zinc-950 text-white border-zinc-950'
                    : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          {dailyEntries.length === 0 ? (
            <EmptyState
              title={`No classes scheduled on ${selectedDay}.`}
              description="Select another day or check the Weekly schedule."
            />
          ) : (
            <div className="space-y-3">
              {dailyEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-mono text-zinc-500">
                      {entry.startTime} – {entry.endTime} · {entry.entryType}
                    </div>
                    <div className="mt-1 text-base font-semibold text-zinc-950">
                      {entry.subjectName ?? 'Scheduled Session'}
                      {entry.subjectCode ? ` (${entry.subjectCode})` : ''}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-600">
                      {entry.facultyName ? `Faculty: ${entry.facultyName}` : 'Faculty unassigned'} · Room{' '}
                      <span className="font-mono">{entry.room}</span>
                    </div>
                  </div>
                  {entry.notes && <div className="text-xs text-zinc-500 max-w-xs">{entry.notes}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAYS_OF_WEEK.map((day) => {
            const items = regularEntries.filter((e) => e.dayOfWeek === day);
            return (
              <div key={day} className="bg-white border border-zinc-200 rounded-xl p-5">
                <div className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">{day}</div>
                {items.length === 0 ? (
                  <div className="py-6 text-xs text-zinc-400">No scheduled sessions.</div>
                ) : (
                  <div className="mt-3 space-y-3">
                    {items.map((e) => (
                      <div key={e.id} className="pb-3 border-b border-zinc-100 last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                          <span className="font-mono tabular-nums">
                            {e.startTime}–{e.endTime}
                          </span>
                          <span>{e.entryType === 'LAB' ? 'Lab' : 'Lecture'}</span>
                        </div>
                        <div className="mt-1 text-sm font-medium text-zinc-950">
                          {e.subjectName ?? 'Class Session'}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500">
                          {e.facultyName ?? '—'} · Room {e.room}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudentMaterialsView({
  data,
  searchQuery,
}: {
  data: StudentDashboardData;
  searchQuery: string;
}) {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.studyMaterials.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.subjectName.toLowerCase().includes(q) ||
        m.subjectCode.toLowerCase().includes(q)
      );
    });
  }, [data.studyMaterials, categoryFilter, searchQuery]);

  async function handleDownload(fileId: string | undefined, fileName: string) {
    setDownloadError(null);
    if (!fileId) {
      setDownloadError('File attachment is unavailable.');
      return;
    }
    try {
      await downloadAuthorizedFile(fileId, fileName);
    } catch (err: unknown) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to download file.');
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Study Material Library"
        description="PDFs, notes, previous question papers, syllabus documents, and references uploaded by faculty."
        action={
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
          >
            <option value="ALL">All Categories</option>
            <option value="PDF">PDF</option>
            <option value="NOTES">Notes</option>
            <option value="QUESTION_PAPER">Question Papers</option>
            <option value="SYLLABUS">Syllabus</option>
            <option value="REFERENCE">Reference</option>
          </select>
        }
      />

      {downloadError && <ErrorBanner message={downloadError} />}

      {filtered.length === 0 ? (
        <EmptyState
          title="No study materials uploaded yet."
          description="Subject-wise PDFs, notes, and question papers uploaded by your Subject Faculty will appear here."
          icon={<BookOpen className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                  <th className="py-3 px-4">Title & File</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Uploaded By</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-zinc-50/60">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-950">{m.title}</div>
                      <div className="text-xs text-zinc-500">
                        {m.fileName} · {formatBytes(m.fileSize)}
                      </div>
                      {m.description && <div className="text-xs text-zinc-500 mt-1">{m.description}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-zinc-900">{m.subjectName}</div>
                      <div className="text-xs font-mono text-zinc-500">{m.subjectCode}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600">{m.category.replace('_', ' ')}</td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600">
                      <div>{m.uploadedByName}</div>
                      <div className="font-mono text-zinc-400">{m.createdAt.slice(0, 10)}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDownload(m.fileId, m.fileName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-950 border border-zinc-300 rounded-lg hover:bg-zinc-100 transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function StudentLeavesView({
  data,
  onRefresh,
}: {
  data: StudentDashboardData;
  onRefresh: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await submitStudentLeave(data.student, {
        startDate,
        endDate,
        reason,
        file: documentFile,
      });

      setModalOpen(false);
      setStartDate('');
      setEndDate('');
      setReason('');
      setDocumentFile(null);
      setSuccess('Leave application submitted to your Class Adviser.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave request.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Leave Applications"
        description="Submit leave requests to your Class Adviser and track approval remarks."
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
            <span>Apply for Leave</span>
          </button>
        }
      />

      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {data.leaves.length === 0 ? (
        <EmptyState
          title="No leave applications submitted."
          description="Submit a leave request whenever you need authorized absence approval from your Class Adviser."
          icon={<Send className="w-5 h-5" />}
        />
      ) : (
        <div className="space-y-3">
          {data.leaves.map((l) => (
            <div key={l.id} className="bg-white border border-zinc-200 rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <div className="text-sm font-mono font-medium text-zinc-950 tabular-nums">
                  {l.startDate} → {l.endDate}
                </div>
                <StatusText
                  tone={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'}
                  label={l.status === 'APPROVED' ? 'Approved' : l.status === 'REJECTED' ? 'Rejected' : 'Pending Review'}
                />
              </div>
              <p className="mt-3 text-sm text-zinc-700 leading-relaxed">{l.reason}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                <span>Submitted {l.createdAt.slice(0, 10)}</span>
                {l.documentName && l.documentFileId && (
                  <button
                    type="button"
                    onClick={() => void downloadAuthorizedFile(l.documentFileId!, l.documentName!)}
                    className="inline-flex items-center gap-1 text-zinc-900 font-medium underline underline-offset-2"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{l.documentName}</span>
                  </button>
                )}
              </div>
              {(l.adviserRemarks || l.reviewedAt) && (
                <div className="mt-3 pt-3 border-t border-zinc-100 text-xs text-zinc-600">
                  <span className="font-medium text-zinc-900">Adviser Remarks:</span>{' '}
                  {l.adviserRemarks || 'No remarks added.'}{' '}
                  {l.reviewedByName && <span className="text-zinc-400">({l.reviewedByName})</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Leave Application"
        description="Your Class Adviser will review and respond to this request."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Reason for Leave</label>
            <textarea
              required
              rows={4}
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the dates and reason clearly..."
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Supporting Document (Optional — PDF, JPG, PNG)
            </label>
            <input
              type="file"
              onChange={(e) => setDocumentFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-zinc-300 file:bg-zinc-50 file:text-zinc-900 file:font-medium hover:file:bg-zinc-100"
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
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StudentFeesView({ data }: { data: StudentDashboardData }) {
  const [err, setErr] = useState<string | null>(null);

  const totalPayable = data.fees.reduce((s, f) => s + f.totalPayable, 0);
  const totalPaid = data.fees.reduce((s, f) => s + f.totalPaid, 0);
  const pendingBalance = data.fees.reduce((s, f) => s + f.pendingBalance, 0);

  async function handleDownloadReceipt(fileId: string | null | undefined, name: string) {
    setErr(null);
    if (!fileId) {
      setErr('Receipt file is unavailable.');
      return;
    }
    try {
      await downloadAuthorizedFile(fileId, name);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Unable to download receipt.');
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Fee Information"
        description="Official semester fee records, payment history, and authorized receipts."
      />

      {err && <ErrorBanner message={err} />}

      {data.fees.length === 0 ? (
        <EmptyState
          title="No fee records available."
          description="Semester fee details entered by your Class Adviser will appear here."
          icon={<CreditCard className="w-5 h-5" />}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatTile label="Total Payable" value={formatCurrency(totalPayable)} />
            <StatTile label="Amount Paid" value={formatCurrency(totalPaid)} tone="success" />
            <StatTile
              label="Pending Balance"
              value={formatCurrency(pendingBalance)}
              tone={pendingBalance > 0 ? 'warning' : 'success'}
            />
          </div>

          <div className="space-y-4">
            {data.fees.map((fee) => (
              <div key={fee.id} className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100">
                  <div>
                    <h3 className="text-base font-semibold text-zinc-950">{fee.feeTitle}</h3>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      Semester {fee.semester} · {fee.academicYear}
                      {fee.dueDate ? ` · Due ${fee.dueDate}` : ''}
                    </div>
                  </div>
                  <StatusText
                    tone={fee.pendingBalance === 0 ? 'success' : 'warning'}
                    label={fee.pendingBalance === 0 ? 'Paid in Full' : `Balance: ${formatCurrency(fee.pendingBalance)}`}
                  />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-zinc-500">Total Payable</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-950">
                      {formatCurrency(fee.totalPayable)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500">Paid</div>
                    <div className="mt-0.5 font-mono font-medium text-emerald-700">
                      {formatCurrency(fee.totalPaid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500">Pending</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-950">
                      {formatCurrency(fee.pendingBalance)}
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-zinc-100">
                  <div className="text-xs font-semibold text-zinc-700 mb-2">Payment History</div>
                  {fee.payments.length === 0 ? (
                    <div className="text-xs text-zinc-500">No payments recorded yet for this fee statement.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="text-zinc-500 border-b border-zinc-100">
                            <th className="py-2 pr-4">Date</th>
                            <th className="py-2 pr-4">Method</th>
                            <th className="py-2 pr-4">Reference</th>
                            <th className="py-2 pr-4 text-right">Amount</th>
                            <th className="py-2 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {fee.payments.map((p) => (
                            <tr key={p.id}>
                              <td className="py-2.5 pr-4 font-mono tabular-nums">{p.paymentDate}</td>
                              <td className="py-2.5 pr-4">{p.paymentMethod}</td>
                              <td className="py-2.5 pr-4 font-mono text-zinc-500">{p.transactionRef ?? '—'}</td>
                              <td className="py-2.5 pr-4 text-right font-mono font-medium text-zinc-950">
                                {formatCurrency(p.amountPaid)}
                              </td>
                              <td className="py-2.5 text-right">
                                {p.receiptName && p.receiptFileId ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleDownloadReceipt(p.receiptFileId, p.receiptName!)}
                                    className="inline-flex items-center gap-1 text-zinc-950 font-medium underline underline-offset-2"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Receipt</span>
                                  </button>
                                ) : (
                                  <span className="text-zinc-400">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function StudentAssignmentsView({
  data,
  searchQuery,
  onRefresh,
}: {
  data: StudentDashboardData;
  searchQuery: string;
  onRefresh: () => Promise<void>;
}) {
  const [activeAssignment, setActiveAssignment] = useState<AssignmentItem | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.assignments;
    return data.assignments.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subjectName.toLowerCase().includes(q) ||
        a.subjectCode.toLowerCase().includes(q),
    );
  }, [data.assignments, searchQuery]);

  async function handleSubmitAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAssignment) return;
    setError(null);
    setSaving(true);
    try {
      await submitStudentAssignment(data.student, activeAssignment, {
        submissionText,
        file,
      });

      setActiveAssignment(null);
      setSubmissionText('');
      setFile(null);
      setSuccess('Assignment submission saved.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to submit assignment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Assignments & Deadlines"
        description="Published coursework, reference materials, deadlines, and your submission status."
      />

      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {filtered.length === 0 ? (
        <EmptyState
          title="No assignments published."
          description="Assignments and deadlines posted by your Subject Faculty will appear here."
          icon={<FileCheck className="w-5 h-5" />}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((a) => {
            const isOverdue = !a.submission && Date.parse(a.dueDate) < Date.now();
            return (
              <div key={a.id} className="bg-white border border-zinc-200 rounded-xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-zinc-100">
                  <div>
                    <div className="text-xs text-zinc-500">
                      <span className="font-mono">{a.subjectCode}</span> · {a.subjectName} · {a.facultyName}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-zinc-950">{a.title}</h3>
                  </div>
                  <StatusText
                    tone={a.submission ? 'success' : isOverdue ? 'danger' : 'warning'}
                    label={a.submission ? 'Submitted' : isOverdue ? 'Past Deadline' : 'Pending Submission'}
                  />
                </div>

                <p className="mt-3 text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">
                  {a.instructions}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
                    <span className="font-mono tabular-nums">Deadline: {a.dueDate}</span>
                    {a.attachmentName && a.attachmentFileId && (
                      <button
                        type="button"
                        onClick={() =>
                          void downloadAuthorizedFile(a.attachmentFileId!, a.attachmentName!)
                        }
                        className="inline-flex items-center gap-1 text-zinc-950 font-medium underline underline-offset-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{a.attachmentName}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSubmissionText(a.submission?.submissionText ?? '');
                      setFile(null);
                      setActiveAssignment(a);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>{a.submission ? 'Update Submission' : 'Submit Work'}</span>
                  </button>
                </div>

                {a.submission && (
                  <div className="mt-3 pt-3 border-t border-zinc-100 text-xs text-zinc-600 space-y-1">
                    <div>
                      <span className="font-medium text-zinc-900">Submitted:</span>{' '}
                      <span className="font-mono">{a.submission.submittedAt}</span>
                      {a.submission.fileName && a.submission.fileId && (
                        <>
                          {' · '}
                          <button
                            type="button"
                            onClick={() =>
                              void downloadAuthorizedFile(
                                a.submission!.fileId!,
                                a.submission!.fileName!,
                              )
                            }
                            className="text-zinc-950 font-medium underline underline-offset-2"
                          >
                            {a.submission.fileName}
                          </button>
                        </>
                      )}
                    </div>
                    {a.submission.facultyRemarks && (
                      <div>
                        <span className="font-medium text-zinc-900">Faculty Remarks:</span>{' '}
                        {a.submission.facultyRemarks}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activeAssignment)}
        onClose={() => setActiveAssignment(null)}
        title={activeAssignment ? `Submit: ${activeAssignment.title}` : 'Submit Assignment'}
        description="Provide submission notes and/or upload your assignment file."
      >
        <form onSubmit={handleSubmitAssignment} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Submission Notes</label>
            <textarea
              rows={4}
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              placeholder="Add any explanation or link notes..."
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Attachment File (Optional — PDF, DOCX, ZIP not allowed; max 10 MB)
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-zinc-300 file:bg-zinc-50 file:text-zinc-900 file:font-medium hover:file:bg-zinc-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveAssignment(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? 'Submitting...' : 'Save Submission'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function StudentNotificationsView({
  data,
  searchQuery,
}: {
  data: StudentDashboardData;
  searchQuery: string;
}) {
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.notifications.filter((n) => {
      if (catFilter !== 'ALL' && n.category !== catFilter) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
    });
  }, [data.notifications, catFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="University & Class Notifications"
        description="Announcements, examination updates, assignment alerts, and timetable notices."
        action={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-950"
          >
            <option value="ALL">All Categories</option>
            <option value="ANNOUNCEMENT">Announcement</option>
            <option value="EXAM">Examination</option>
            <option value="ASSIGNMENT">Assignment</option>
            <option value="TIMETABLE">Timetable</option>
            <option value="ATTENDANCE">Attendance</option>
            <option value="GENERAL">General</option>
          </select>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications available."
          description="Announcements published by your Class Adviser or Subject Faculty will appear here."
          icon={<Bell className="w-5 h-5" />}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => (
            <div key={n.id} className="bg-white border border-zinc-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                <span className="font-medium text-zinc-700">{n.category}</span>
                <span className="font-mono tabular-nums">{n.createdAt.slice(0, 16)}</span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold text-zinc-950">{n.title}</h3>
              <p className="mt-1.5 text-sm text-zinc-700 whitespace-pre-wrap leading-relaxed">{n.message}</p>
              <div className="mt-3 text-xs text-zinc-400">Posted by {n.createdByName}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
