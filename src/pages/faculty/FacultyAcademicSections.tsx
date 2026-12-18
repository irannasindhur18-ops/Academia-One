import React, { useMemo, useState } from 'react';
import { Award, CalendarCheck, Edit3, Plus, Save } from 'lucide-react';
import type { AttendanceStatus } from '../../types/academic';
import type { FacultyAssessment, FacultyAttendanceSession, FacultyWorkspaceData } from './types';
import { useAuth } from '../../context/AuthContext';
import {
  createFacultyAssessment,
  recordFacultyAttendanceSession,
  saveFacultyAssessmentMarks,
  updateFacultyAttendanceSession,
} from '../../services/firestoreService';
import { computeLetterGrade } from '../../utils/attendance';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  SectionHeader,
  StatTile,
  StatusText,
  SuccessBanner,
} from '../../components/ui/Primitives';

export function FacultyAttendanceSection({
  data,
  searchQuery,
  onRefresh,
}: {
  data: FacultyWorkspaceData;
  searchQuery: string;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<FacultyAttendanceSession | null>(null);

  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionSlot, setSessionSlot] = useState('Hour 1 (09:00)');
  const [topic, setTopic] = useState('');
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      (s) => s.srn.toLowerCase().includes(q) || s.fullName.toLowerCase().includes(q),
    );
  }, [data.students, searchQuery]);

  function openNewSession() {
    setError(null);
    const initial: Record<string, AttendanceStatus> = {};
    for (const s of data.students) {
      initial[s.id] = 'PRESENT';
    }
    setStatusMap(initial);
    setTopic('');
    setNewModalOpen(true);
  }

  function openEditSession(session: FacultyAttendanceSession) {
    setError(null);
    const initial: Record<string, AttendanceStatus> = {};
    for (const s of data.students) {
      initial[s.id] = 'ABSENT';
    }
    for (const rec of session.records) {
      initial[rec.studentId] = rec.status;
    }
    setStatusMap(initial);
    setTopic(session.topic ?? '');
    setEditingSession(session);
  }

  function setAll(status: AttendanceStatus) {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of data.students) next[s.id] = status;
    setStatusMap(next);
  }

  async function handleSaveNewSession(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const records = data.students.map((s) => ({
        studentId: s.id,
        status: statusMap[s.id] ?? 'PRESENT',
      }));
      await recordFacultyAttendanceSession(user, data.scope, {
        sessionDate,
        sessionSlot,
        topic,
        records,
      });
      setNewModalOpen(false);
      setSuccess('Attendance session recorded.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save attendance session.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSession || !user) return;
    setError(null);
    setBusy(true);
    try {
      const records = data.students.map((s) => ({
        studentId: s.id,
        status: statusMap[s.id] ?? 'ABSENT',
      }));
      await updateFacultyAttendanceSession(user, data.scope, editingSession, {
        sessionDate: editingSession.sessionDate,
        sessionSlot: editingSession.sessionSlot,
        topic,
        records,
      });
      setEditingSession(null);
      setSuccess('Attendance session updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update session.');
    } finally {
      setBusy(false);
    }
  }

  const shortageCount = data.students.filter((s) => s.attendance.meetsThreshold === false).length;

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Subject Attendance"
        description={`${data.scope.subjectCode} — ${data.scope.subjectName} · ${data.scope.className} (Minimum policy: ${data.scope.attendanceThreshold}%)`}
        action={
          <button
            type="button"
            disabled={data.students.length === 0}
            onClick={openNewSession}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Record Session</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile label="Assigned Students" value={String(data.students.length)} />
        <StatTile label="Sessions Conducted" value={String(data.sessions.length)} />
        <StatTile
          label="Students Below Threshold"
          value={String(shortageCount)}
          subtext={`Below ${data.scope.attendanceThreshold}% in this subject`}
          tone={shortageCount > 0 ? 'danger' : 'neutral'}
        />
      </div>

      {/* Subject Attendance Report per Student */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900">Student Attendance Report</h3>
        {filteredStudents.length === 0 ? (
          <EmptyState
            title="No enrolled students found."
            description="Students added to this class by the Class Adviser will appear here automatically."
            icon={<CalendarCheck className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">SRN</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4 text-right">Conducted</th>
                    <th className="py-3 px-4 text-right">Attended</th>
                    <th className="py-3 px-4 text-right">Percentage</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {filteredStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono text-zinc-900">{s.srn}</td>
                      <td className="py-3 px-4 font-medium text-zinc-950">{s.fullName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{s.attendance.conducted}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{s.attendance.attended}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                        {s.attendance.percentage !== null ? (
                          <span className={s.attendance.meetsThreshold ? 'text-emerald-700' : 'text-red-700'}>
                            {s.attendance.percentage.toFixed(2)}%
                          </span>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {s.attendance.meetsThreshold === null ? (
                          <StatusText tone="neutral" label="No records" />
                        ) : s.attendance.meetsThreshold ? (
                          <StatusText tone="success" label="Meets threshold" />
                        ) : (
                          <StatusText tone="danger" label="Shortage" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Attendance Session History */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900">Recorded Sessions History</h3>
        {data.sessions.length === 0 ? (
          <EmptyState
            title="No attendance sessions recorded yet."
            description="Click 'Record Session' to log attendance for a class hour."
            icon={<CalendarCheck className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Slot</th>
                    <th className="py-3 px-4">Topic</th>
                    <th className="py-3 px-4 text-right">Present / Total</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {data.sessions.map((sess) => (
                    <tr key={sess.id}>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-900">{sess.sessionDate}</td>
                      <td className="py-3 px-4 text-zinc-700">{sess.sessionSlot}</td>
                      <td className="py-3 px-4 text-zinc-600">{sess.topic ?? '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-950">
                        {sess.presentCount} / {sess.totalCount}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditSession(sess)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-700 border border-zinc-200 rounded-md hover:bg-zinc-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Record New Session Modal */}
      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Record Class Attendance Session"
        description={`${data.scope.subjectCode} — ${data.scope.className}`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveNewSession} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Session Date</label>
              <input
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Session Slot / Hour</label>
              <input
                type="text"
                required
                value={sessionSlot}
                onChange={(e) => setSessionSlot(e.target.value)}
                placeholder="e.g. Hour 1 (09:00-10:00)"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Topic Covered (Optional)</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Process Scheduling Algorithms"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-semibold text-zinc-700">Student Roll Call ({data.students.length})</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAll('PRESENT')}
                className="px-2.5 py-1 text-xs border border-zinc-300 rounded-md hover:bg-zinc-50"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => setAll('ABSENT')}
                className="px-2.5 py-1 text-xs border border-zinc-300 rounded-md hover:bg-zinc-50"
              >
                Mark All Absent
              </button>
            </div>
          </div>

          <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-100 max-h-72 overflow-y-auto">
            {data.students.map((st) => {
              const cur = statusMap[st.id] ?? 'PRESENT';
              return (
                <div key={st.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-zinc-950">{st.fullName}</div>
                    <div className="text-xs font-mono text-zinc-500">{st.srn}</div>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: 'PRESENT' }))}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        cur === 'PRESENT' ? 'bg-zinc-950 text-white' : 'text-zinc-600'
                      }`}
                    >
                      Present
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: 'ABSENT' }))}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        cur === 'ABSENT' ? 'bg-red-700 text-white' : 'text-zinc-600'
                      }`}
                    >
                      Absent
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Existing Session Modal */}
      <Modal
        open={Boolean(editingSession)}
        onClose={() => setEditingSession(null)}
        title={
          editingSession
            ? `Update Attendance (${editingSession.sessionDate} · ${editingSession.sessionSlot})`
            : 'Update Attendance'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleUpdateSession} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Topic Covered</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-100 max-h-72 overflow-y-auto">
            {data.students.map((st) => {
              const cur = statusMap[st.id] ?? 'ABSENT';
              return (
                <div key={st.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-zinc-950">{st.fullName}</div>
                    <div className="text-xs font-mono text-zinc-500">{st.srn}</div>
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: 'PRESENT' }))}
                      className={`px-3 py-1 text-xs font-medium rounded-md ${
                        cur === 'PRESENT' ? 'bg-zinc-950 text-white' : 'text-zinc-600'
                      }`}
                    >
                      Present
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: 'ABSENT' }))}
                      className={`px-3 py-1 text-xs font-medium rounded-md ${
                        cur === 'ABSENT' ? 'bg-red-700 text-white' : 'text-zinc-600'
                      }`}
                    >
                      Absent
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingSession(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Updating...' : 'Update Session'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function FacultyMarksSection({
  data,
  onRefresh,
}: {
  data: FacultyWorkspaceData;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(data.assessments[0]?.id ?? '');

  const [title, setTitle] = useState('');
  const [assessmentType, setAssessmentType] = useState<'INTERNAL' | 'SEMESTER'>('INTERNAL');
  const [maxMarks, setMaxMarks] = useState('30');
  const [entryDeadline, setEntryDeadline] = useState('');

  const [draftScores, setDraftScores] = useState<Record<string, { marks: string; remarks: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedAssessment: FacultyAssessment | undefined =
    data.assessments.find((a) => a.id === selectedAssessmentId) ?? data.assessments[0];

  function selectAssessment(a: FacultyAssessment) {
    setSelectedAssessmentId(a.id);
    setError(null);
    setSuccess(null);
    const next: Record<string, { marks: string; remarks: string }> = {};
    for (const m of a.marks) {
      next[m.studentId] = { marks: String(m.marksObtained), remarks: m.remarks ?? '' };
    }
    setDraftScores(next);
  }

  // Build effective input value falling back to saved record
  function getDraftValue(studentId: string): { marks: string; remarks: string } {
    if (draftScores[studentId]) return draftScores[studentId];
    const saved = selectedAssessment?.marks.find((m) => m.studentId === studentId);
    return {
      marks: saved ? String(saved.marksObtained) : '',
      remarks: saved?.remarks ?? '',
    };
  }

  async function handleCreateAssessment(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const res = await createFacultyAssessment(user, data.scope, {
        title,
        assessmentType,
        semester: data.scope.semester,
        maxMarks: Number(maxMarks),
        entryDeadline: entryDeadline || undefined,
      });
      setCreateOpen(false);
      setTitle('');
      setEntryDeadline('');
      setSelectedAssessmentId(res.id);
      setDraftScores({});
      setSuccess('Assessment created. Enter student marks below.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create assessment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveMarks() {
    if (!selectedAssessment || !user) return;
    setError(null);
    setSuccess(null);

    const entries: Array<{ studentId: string; marksObtained: number; remarks?: string }> = [];
    for (const s of data.students) {
      const val = getDraftValue(s.id);
      if (val.marks.trim() === '') continue;
      const num = Number(val.marks);
      if (Number.isNaN(num) || num < 0 || num > selectedAssessment.maxMarks) {
        setError(`Invalid score for ${s.srn}: must be between 0 and ${selectedAssessment.maxMarks}.`);
        return;
      }
      entries.push({ studentId: s.id, marksObtained: num, remarks: val.remarks });
    }

    if (entries.length === 0) {
      setError('Enter marks for at least one student before saving.');
      return;
    }

    setBusy(true);
    try {
      await saveFacultyAssessmentMarks(user, data.scope, selectedAssessment, entries);
      setSuccess(`Saved marks for ${entries.length} student(s).`);
      setDraftScores({});
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save marks.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Internal & Exam Marks"
        description={`Enter and update student marks for ${data.scope.subjectCode} — ${data.scope.subjectName}.`}
        action={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Assessment</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {data.assessments.length === 0 ? (
        <EmptyState
          title="No assessments created yet."
          description="Create an Internal Assessment (IA-1, IA-2, Lab Test) or Semester Exam to record student marks."
          icon={<Award className="w-5 h-5" />}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {data.assessments.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => selectAssessment(a)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  selectedAssessment?.id === a.id
                    ? 'bg-zinc-950 text-white border-zinc-950'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400'
                }`}
              >
                {a.title} ({a.assessmentType === 'INTERNAL' ? 'Internal' : 'Semester'} · Max {a.maxMarks})
              </button>
            ))}
          </div>

          {selectedAssessment && (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950">{selectedAssessment.title}</h3>
                  <div className="text-xs text-zinc-500 mt-0.5">
                    Max Marks: <span className="font-mono">{selectedAssessment.maxMarks}</span>
                    {selectedAssessment.entryDeadline
                      ? ` · Entry Deadline: ${selectedAssessment.entryDeadline}`
                      : ' · No entry deadline set'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || data.students.length === 0}
                  onClick={() => void handleSaveMarks()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{busy ? 'Saving...' : 'Save Marks'}</span>
                </button>
              </div>

              {data.students.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500">
                  No students enrolled in this class yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                        <th className="py-3 px-4">SRN</th>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4">Marks (0 – {selectedAssessment.maxMarks})</th>
                        <th className="py-3 px-4 text-center">Grade</th>
                        <th className="py-3 px-4">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-sm">
                      {data.students.map((st) => {
                        const val = getDraftValue(st.id);
                        const num = val.marks.trim() !== '' ? Number(val.marks) : null;
                        const previewGrade =
                          num !== null && !Number.isNaN(num)
                            ? computeLetterGrade(num, selectedAssessment.maxMarks)
                            : '—';
                        return (
                          <tr key={st.id}>
                            <td className="py-3 px-4 font-mono text-zinc-900">{st.srn}</td>
                            <td className="py-3 px-4 font-medium text-zinc-950">{st.fullName}</td>
                            <td className="py-3 px-4">
                              <input
                                type="number"
                                min={0}
                                max={selectedAssessment.maxMarks}
                                step="0.5"
                                value={val.marks}
                                onChange={(e) =>
                                  setDraftScores((prev) => ({
                                    ...prev,
                                    [st.id]: { ...getDraftValue(st.id), marks: e.target.value },
                                  }))
                                }
                                placeholder="—"
                                className="w-28 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-zinc-300 rounded-md focus:outline-none focus:border-zinc-950"
                              />
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-semibold text-zinc-900">
                              {previewGrade}
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={val.remarks}
                                onChange={(e) =>
                                  setDraftScores((prev) => ({
                                    ...prev,
                                    [st.id]: { ...getDraftValue(st.id), remarks: e.target.value },
                                  }))
                                }
                                placeholder="Optional remarks"
                                className="w-full max-w-xs px-2.5 py-1.5 text-xs border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-950"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Subject Assessment"
        description={`Create an internal or semester assessment for ${data.scope.subjectCode}.`}
      >
        <form onSubmit={handleCreateAssessment} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Assessment Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Internal Assessment 1"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Type</label>
              <select
                value={assessmentType}
                onChange={(e) => setAssessmentType(e.target.value as 'INTERNAL' | 'SEMESTER')}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
              >
                <option value="INTERNAL">Internal Assessment</option>
                <option value="SEMESTER">Semester Examination</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Maximum Marks</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Authorized Entry Deadline (Optional)
            </label>
            <input
              type="datetime-local"
              value={entryDeadline}
              onChange={(e) => setEntryDeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Creating...' : 'Create Assessment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
