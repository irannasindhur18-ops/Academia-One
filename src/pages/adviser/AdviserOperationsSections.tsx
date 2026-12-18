import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarDays,
  CreditCard,
  Download,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FeeRecord, LeaveApplication, NotificationCategory } from '../../types/academic';
import type { AdviserOverviewData } from './types';
import { useAuth } from '../../context/AuthContext';
import { downloadAuthorizedFile } from '../../services/api';
import {
  addAdviserCalendarEvent,
  addAdviserTimetableEntry,
  createAdviserFeeRecord,
  decideLeaveApplication,
  deleteAdviserCalendarEvent,
  deleteAdviserTimetableEntry,
  deleteClassNotification,
  publishClassNotification,
  recordAdviserFeePayment,
  updateAdviserClassConfig,
} from '../../services/firestoreService';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  SectionHeader,
  StatTile,
  StatusText,
  SuccessBanner,
  formatCurrency,
} from '../../components/ui/Primitives';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function AdviserClassReportsSection({
  data,
  onRefresh,
}: {
  data: AdviserOverviewData;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [name, setName] = useState(data.classInfo.name);
  const [semester, setSemester] = useState(String(data.classInfo.semester));
  const [section, setSection] = useState(data.classInfo.section);
  const [academicYear, setAcademicYear] = useState(data.classInfo.academicYear);
  const [threshold, setThreshold] = useState(String(data.classInfo.attendanceThreshold));

  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState('Academic');
  const [eventDesc, setEventDesc] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const studentsWithAtt = data.students.filter((s) => s.attendance.conducted > 0);
  const shortageStudents = studentsWithAtt.filter((s) => s.attendance.meetsThreshold === false);
  const chartSubjects = data.subjectAttendanceReport.filter((s) => s.averageAttendance !== null);

  async function handleSaveClass(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      await updateAdviserClassConfig(data.classInfo.id, {
        name,
        department: data.classInfo.department,
        semester: Number(semester),
        section,
        academicYear,
        attendanceThreshold: Number(threshold),
      });
      setSuccess('Class configuration and attendance policy updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save class settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      await addAdviserCalendarEvent(user, data.classInfo.id, {
        title: eventTitle,
        eventDate,
        eventType,
        description: eventDesc,
      });
      setEventTitle('');
      setEventDate('');
      setEventDesc('');
      setSuccess('Academic calendar event added.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add calendar event.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteEvent(id: string) {
    await deleteAdviserCalendarEvent(data.classInfo.id, id);
    await onRefresh();
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Class Management, Calendar & Reports"
        description="Configure class policy, track overall class attendance and student progress, and manage the academic calendar."
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Enrolled Students" value={String(data.students.length)} />
        <StatTile label="Configured Subjects" value={String(data.subjects.length)} />
        <StatTile
          label="Shortage Alerts"
          value={String(shortageStudents.length)}
          subtext={`Below ${data.classInfo.attendanceThreshold}% policy`}
          tone={shortageStudents.length > 0 ? 'danger' : 'neutral'}
        />
        <StatTile
          label="Pending Leaves"
          value={String(data.leaves.filter((l) => l.status === 'PENDING').length)}
          tone={data.leaves.some((l) => l.status === 'PENDING') ? 'warning' : 'neutral'}
        />
      </div>

      {/* Subject Attendance Chart */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-zinc-950">Class Attendance Report by Subject</h3>
        <p className="text-xs text-zinc-500 mt-0.5">
          Computed strictly from sessions recorded by Subject Faculty.
        </p>
        {chartSubjects.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-500">
            No attendance records found for this class yet.
          </div>
        ) : (
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartSubjects.map((s) => ({
                  code: s.subjectCode,
                  average: s.averageAttendance ?? 0,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#52525B' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#52525B' }} />
                <Tooltip
                  formatter={(v: unknown) => [`${Number(v).toFixed(2)}%`, 'Class Avg']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E4E4E7', fontSize: '12px' }}
                />
                <ReferenceLine y={data.classInfo.attendanceThreshold} stroke="#B91C1C" strokeDasharray="4 4" />
                <Bar dataKey="average" fill="#09090B" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Class Policy Settings + Academic Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveClass} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">
            Class Details & Attendance Threshold Policy
          </h3>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Class Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    Semester {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Section</label>
              <input
                type="text"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Academic Year</label>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Min Attendance (%)</label>
              <input
                type="number"
                min={1}
                max={100}
                step="0.5"
                required
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Update Class Configuration'}
            </button>
          </div>
        </form>

        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-zinc-950 pb-3 border-b border-zinc-100">
            Academic Calendar
          </h3>
          <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Milestone title"
              className="px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
            />
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              <option value="Academic">Academic</option>
              <option value="Internal Exam">Internal Exam</option>
              <option value="Semester Exam">Semester Exam</option>
              <option value="Holiday">Holiday</option>
            </select>
            <input
              type="text"
              value={eventDesc}
              onChange={(e) => setEventDesc(e.target.value)}
              placeholder="Short note (optional)"
              className="px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Calendar Event</span>
              </button>
            </div>
          </form>

          <div className="pt-2 divide-y divide-zinc-100 max-h-60 overflow-y-auto">
            {data.calendarEvents.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                <Calendar className="w-4 h-4 mx-auto mb-1 text-zinc-400" />
                No academic calendar dates added yet.
              </div>
            ) : (
              data.calendarEvents.map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium text-zinc-950">{ev.title}</div>
                    <div className="text-xs text-zinc-500">
                      <span className="font-mono">{ev.eventDate}</span> · {ev.eventType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteEvent(ev.id)}
                    className="p-1.5 text-zinc-400 hover:text-red-700"
                    aria-label="Delete event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdviserTimetableNotificationsSection({
  data,
  mode,
  onRefresh,
}: {
  data: AdviserOverviewData;
  mode: 'timetable' | 'notifications';
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [entryType, setEntryType] = useState<'LECTURE' | 'LAB' | 'EXAM'>('LECTURE');
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? '');
  const [dayOfWeek, setDayOfWeek] = useState('Monday');
  const [examDate, setExamDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');

  const [notifCategory, setNotifCategory] = useState<NotificationCategory>('ANNOUNCEMENT');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAddTimetable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const subject = data.subjects.find((s) => s.id === subjectId) ?? null;
      await addAdviserTimetableEntry(data.classInfo.id, subject, {
        entryType,
        dayOfWeek: entryType === 'EXAM' ? undefined : dayOfWeek,
        examDate: entryType === 'EXAM' ? examDate : undefined,
        startTime,
        endTime,
        room,
        notes,
      });
      setRoom('');
      setNotes('');
      setSuccess('Timetable entry published.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add timetable entry.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTimetable(id: string) {
    await deleteAdviserTimetableEntry(data.classInfo.id, id);
    await onRefresh();
  }

  async function handlePublishNotification(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      await publishClassNotification(user, data.classInfo.id, {
        category: notifCategory,
        title: notifTitle,
        message: notifMessage,
      });
      setNotifTitle('');
      setNotifMessage('');
      setSuccess('Notification published to all students in your class.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to publish notification.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteNotification(id: string) {
    await deleteClassNotification(data.classInfo.id, id);
    await onRefresh();
  }

  if (mode === 'notifications') {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Class Notifications"
          description="Publish official academic announcements, exam updates, and timetable notices to your class."
        />
        {error && <ErrorBanner message={error} />}
        {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

        <form onSubmit={handlePublishNotification} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Category</label>
              <select
                value={notifCategory}
                onChange={(e) => setNotifCategory(e.target.value as NotificationCategory)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
              >
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="EXAM">Examination Update</option>
                <option value="TIMETABLE">Timetable Change</option>
                <option value="ATTENDANCE">Attendance Warning</option>
                <option value="GENERAL">General Notice</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Title</label>
              <input
                type="text"
                required
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Announcement headline"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Message</label>
            <textarea
              required
              rows={3}
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              placeholder="Write clear instructions or announcement details..."
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Publishing...' : 'Publish Notification'}
            </button>
          </div>
        </form>

        {data.notifications.length === 0 ? (
          <EmptyState
            title="No notifications published yet."
            description="Notices published above will appear immediately in student dashboards."
            icon={<Bell className="w-5 h-5" />}
          />
        ) : (
          <div className="space-y-3">
            {data.notifications.map((n) => (
              <div key={n.id} className="bg-white border border-zinc-200 rounded-xl p-5 flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-500">
                    {n.category} · <span className="font-mono">{n.createdAt.slice(0, 16)}</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-zinc-950">{n.title}</div>
                  <p className="mt-1 text-sm text-zinc-600 whitespace-pre-wrap">{n.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteNotification(n.id)}
                  className="p-1.5 text-zinc-400 hover:text-red-700 shrink-0"
                  aria-label="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Timetable Management"
        description="Maintain daily lectures, lab schedules, and examination timetables for your class."
      />
      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      <form onSubmit={handleAddTimetable} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Entry Type</label>
            <select
              value={entryType}
              onChange={(e) => setEntryType(e.target.value as 'LECTURE' | 'LAB' | 'EXAM')}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              <option value="LECTURE">Lecture</option>
              <option value="LAB">Laboratory</option>
              <option value="EXAM">Examination</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              <option value="">General / Unlinked</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>
          {entryType === 'EXAM' ? (
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Exam Date</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Day of Week</label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Start Time</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">End Time</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Classroom / Lab Room</label>
            <input
              type="text"
              required
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. Room 304 / CS Lab 2"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (e.g. Batch B1, Open Book Exam)"
            className="flex-1 px-3 py-2 text-sm border border-zinc-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
          >
            {busy ? 'Saving...' : 'Add Schedule Entry'}
          </button>
        </div>
      </form>

      {data.timetable.length === 0 ? (
        <EmptyState
          title="No timetable entries configured."
          description="Add lectures, labs, or exam schedules above."
          icon={<CalendarDays className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                  <th className="py-3 px-4">Day / Date</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Subject & Faculty</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {data.timetable.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-mono text-zinc-900">
                      {t.entryType === 'EXAM' ? t.examDate : t.dayOfWeek}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-600">
                      {t.startTime}–{t.endTime}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">{t.entryType}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-zinc-950">{t.subjectName ?? 'General Session'}</div>
                      <div className="text-xs text-zinc-500">{t.facultyName ?? '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-800">{t.room}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDeleteTimetable(t.id)}
                        className="p-1.5 text-zinc-400 hover:text-red-700"
                        aria-label="Remove timetable entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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

export function AdviserLeavesFeesSection({
  data,
  mode,
  onRefresh,
}: {
  data: AdviserOverviewData;
  mode: 'leaves' | 'fees';
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [reviewingLeave, setReviewingLeave] = useState<LeaveApplication | null>(null);
  const [remarks, setRemarks] = useState('');
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<FeeRecord | null>(null);

  const [feeStudentId, setFeeStudentId] = useState(data.students[0]?.id ?? '');
  const [feeTitle, setFeeTitle] = useState('');
  const [feeTotal, setFeeTotal] = useState('');
  const [feeDueDate, setFeeDueDate] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('Bank Transfer / UPI');
  const [payRef, setPayRef] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLeaveDecision(status: 'APPROVED' | 'REJECTED') {
    if (!reviewingLeave || !user) return;
    setError(null);
    setBusy(true);
    try {
      await decideLeaveApplication(user, data.classInfo.id, reviewingLeave.id, status, remarks);
      setReviewingLeave(null);
      setRemarks('');
      setSuccess(`Leave application ${status.toLowerCase()}.`);
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update leave status.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFee(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const targetStudent = data.students.find((s) => s.id === feeStudentId);
    if (!targetStudent) {
      setError('Please select an enrolled student.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await createAdviserFeeRecord(user, data.classInfo.id, targetStudent, {
        semester: data.classInfo.semester,
        academicYear: data.classInfo.academicYear,
        feeTitle,
        totalPayable: Number(feeTotal),
        dueDate: feeDueDate || undefined,
      });
      setFeeModalOpen(false);
      setFeeTitle('');
      setFeeTotal('');
      setFeeDueDate('');
      setSuccess('Fee record created.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create fee record.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentTarget || !user) return;
    setError(null);
    setBusy(true);
    try {
      await recordAdviserFeePayment(user, data.classInfo.id, paymentTarget, {
        amountPaid: Number(payAmount),
        paymentDate: payDate,
        paymentMethod: payMethod,
        transactionRef: payRef || undefined,
        receipt: receiptFile,
      });

      setPaymentTarget(null);
      setPayAmount('');
      setPayRef('');
      setReceiptFile(null);
      setSuccess('Fee payment recorded.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'leaves') {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="Leave Management"
          description="Review student leave applications, approve or reject with remarks, and inspect history."
        />
        {error && <ErrorBanner message={error} />}
        {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

        {data.leaves.length === 0 ? (
          <EmptyState
            title="No leave applications received."
            description="Student leave requests submitted by your class will appear here for review."
            icon={<Send className="w-5 h-5" />}
          />
        ) : (
          <div className="space-y-3">
            {data.leaves.map((l) => (
              <div key={l.id} className="bg-white border border-zinc-200 rounded-xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                  <div>
                    <div className="text-sm font-semibold text-zinc-950">
                      {l.studentName}{' '}
                      <span className="font-mono text-xs font-normal text-zinc-500">({l.studentSrn})</span>
                    </div>
                    <div className="text-xs font-mono text-zinc-500 mt-0.5">
                      {l.startDate} → {l.endDate}
                    </div>
                  </div>
                  <StatusText
                    tone={l.status === 'APPROVED' ? 'success' : l.status === 'REJECTED' ? 'danger' : 'warning'}
                    label={l.status === 'APPROVED' ? 'Approved' : l.status === 'REJECTED' ? 'Rejected' : 'Pending'}
                  />
                </div>

                <p className="mt-3 text-sm text-zinc-700 leading-relaxed">{l.reason}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100">
                  <div className="flex items-center gap-4 text-xs text-zinc-500">
                    <span>Applied {l.createdAt.slice(0, 10)}</span>
                    {l.documentName && l.documentFileId && (
                      <button
                        type="button"
                        onClick={() => void downloadAuthorizedFile(l.documentFileId!, l.documentName!)}
                        className="inline-flex items-center gap-1 text-zinc-950 font-medium underline underline-offset-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{l.documentName}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setRemarks(l.adviserRemarks ?? '');
                      setReviewingLeave(l);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
                  >
                    {l.status === 'PENDING' ? 'Review Application' : 'Update Decision'}
                  </button>
                </div>

                {l.adviserRemarks && (
                  <div className="mt-3 text-xs text-zinc-600">
                    <span className="font-medium text-zinc-900">Remarks:</span> {l.adviserRemarks}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <Modal
          open={Boolean(reviewingLeave)}
          onClose={() => setReviewingLeave(null)}
          title={reviewingLeave ? `Review Leave — ${reviewingLeave.studentName}` : 'Review Leave'}
          description={reviewingLeave ? `${reviewingLeave.startDate} to ${reviewingLeave.endDate}` : undefined}
        >
          <div className="space-y-4">
            <div className="text-sm text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-lg p-3.5">
              {reviewingLeave?.reason}
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Adviser Remarks (Optional)</label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add approval conditions or reason for rejection..."
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLeaveDecision('REJECTED')}
                className="px-4 py-2 text-sm font-medium text-red-700 border border-red-300 rounded-lg hover:bg-red-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLeaveDecision('APPROVED')}
                className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
              >
                Approve Leave
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Fee Ledger & Receipts"
        description="Enter official semester fee obligations, record verified payments, and attach receipts."
        action={
          <button
            type="button"
            disabled={data.students.length === 0}
            onClick={() => {
              setFeeStudentId(data.students[0]?.id ?? '');
              setFeeModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Fee Record</span>
          </button>
        }
      />

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {data.fees.length === 0 ? (
        <EmptyState
          title="No fee records entered yet."
          description="Create semester fee entries for enrolled students and log verified payments with receipts."
          icon={<CreditCard className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Fee Title</th>
                  <th className="py-3 px-4 text-right">Payable</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {data.fees.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-950">{f.studentName}</div>
                      <div className="text-xs font-mono text-zinc-500">{f.studentSrn}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-zinc-900">{f.feeTitle}</div>
                      <div className="text-xs text-zinc-500">
                        Sem {f.semester} · {f.payments.length} payment(s)
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(f.totalPayable)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatCurrency(f.totalPaid)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
                      {formatCurrency(f.pendingBalance)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPayAmount(f.pendingBalance > 0 ? String(f.pendingBalance) : '');
                          setPaymentTarget(f);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-950 border border-zinc-300 rounded-lg hover:bg-zinc-100 whitespace-nowrap"
                      >
                        Record Payment
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Fee Modal */}
      <Modal
        open={feeModalOpen}
        onClose={() => setFeeModalOpen(false)}
        title="Add Student Fee Record"
        description="Assign an authorized semester fee obligation to an enrolled student."
      >
        <form onSubmit={handleCreateFee} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Student</label>
            <select
              required
              value={feeStudentId}
              onChange={(e) => setFeeStudentId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.srn} — {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Fee Title</label>
            <input
              type="text"
              required
              value={feeTitle}
              onChange={(e) => setFeeTitle(e.target.value)}
              placeholder="e.g. Semester 5 Tuition & Lab Fee"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Total Payable (INR)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={feeTotal}
                onChange={(e) => setFeeTotal(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Due Date (Optional)</label>
              <input
                type="date"
                value={feeDueDate}
                onChange={(e) => setFeeDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFeeModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Creating...' : 'Save Fee Record'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={paymentTarget ? `Record Payment — ${paymentTarget.studentName}` : 'Record Payment'}
        description={paymentTarget?.feeTitle}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Amount Paid (INR)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Payment Date</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Payment Method</label>
              <input
                type="text"
                required
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Transaction Ref</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UTR / Challan #"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Payment Receipt File (Optional — PDF, PNG, JPG)
            </label>
            <input
              type="file"
              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-zinc-300 file:bg-zinc-50 file:text-zinc-900 file:font-medium"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPaymentTarget(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800"
            >
              {busy ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
