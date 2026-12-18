import { AlertTriangle, ArrowRight, Bell, Calendar, FileText } from 'lucide-react';
import type { StudentDashboardData } from './types';
import { EmptyState, SectionHeader, StatTile, StatusText, formatCurrency } from '../../components/ui/Primitives';

export function StudentOverviewSection({
  data,
  onNavigate,
}: {
  data: StudentDashboardData;
  onNavigate: (section: string) => void;
}) {
  const sp = data.student.studentProfile;
  const oa = data.overallAttendance;

  const totalPendingFees = data.fees.reduce((sum, f) => sum + f.pendingBalance, 0);
  const pendingAssignments = data.assignments.filter((a) => !a.submission);
  const shortageSubjects = data.subjectAttendance.filter((s) => s.meetsThreshold === false);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Personal Overview"
        description="Your official academic profile and live summary from institutional records."
      />

      {/* Attendance Shortage Alert Banner (only shown when real records are below policy threshold) */}
      {(oa.meetsThreshold === false || shortageSubjects.length > 0) && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-900">
                Attendance Shortage Alert (Minimum Policy: {oa.threshold}%)
              </div>
              <p className="mt-0.5 text-xs text-red-800 leading-relaxed">
                {oa.meetsThreshold === false && oa.percentage !== null
                  ? `Your overall attendance is ${oa.percentage.toFixed(2)}%. ${
                      oa.achievable && oa.classesNeededForThreshold
                        ? `Attend the next ${oa.classesNeededForThreshold} consecutive class(es) to reach ${oa.threshold}%.`
                        : ''
                    }`
                  : `${shortageSubjects.length} subject(s) are currently below the ${oa.threshold}% attendance requirement.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="px-3.5 py-2 text-xs font-medium text-red-900 bg-white border border-red-300 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
          >
            Review Attendance
          </button>
        </div>
      )}

      {/* Profile Identity Strip */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div>
            <div className="text-xs font-mono text-zinc-500">{sp?.srn ?? data.student.loginId}</div>
            <h3 className="mt-1 text-xl font-bold text-zinc-950">{data.student.fullName}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span>{sp?.department ?? 'Unassigned Department'}</span>
              <span aria-hidden="true">·</span>
              <span>{sp ? `Semester ${sp.semester}` : '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{sp ? `Section ${sp.section}` : '—'}</span>
              {sp?.academicYear && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{sp.academicYear}</span>
                </>
              )}
            </div>
          </div>
          <StatusText
            tone={sp?.academicStatus === 'Active' ? 'success' : 'warning'}
            label={sp?.academicStatus ?? 'Active'}
          />
        </div>

        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <dt className="text-xs text-zinc-500">Assigned Class</dt>
            <dd className="mt-1 font-medium text-zinc-900">{sp?.className ?? 'Not enrolled'}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Email</dt>
            <dd className="mt-1 font-medium text-zinc-900 truncate">{data.student.email ?? 'Not provided'}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Phone</dt>
            <dd className="mt-1 font-mono text-zinc-900">{data.student.phone ?? 'Not provided'}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Guardian Contact</dt>
            <dd className="mt-1 font-mono text-zinc-900">{sp?.guardianContact ?? 'Not provided'}</dd>
          </div>
        </dl>
      </div>

      {/* Live Metrics strictly derived from real database records */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Overall Attendance"
          value={oa.percentage !== null ? `${oa.percentage.toFixed(1)}%` : '—'}
          subtext={
            oa.conducted > 0
              ? `${oa.attended} / ${oa.conducted} classes conducted`
              : 'No attendance records found.'
          }
          tone={
            oa.meetsThreshold === null
              ? 'neutral'
              : oa.meetsThreshold
                ? 'success'
                : 'danger'
          }
        />
        <StatTile
          label="Recorded Assessments"
          value={String(data.marks.length)}
          subtext={data.marks.length === 0 ? 'No marks available yet.' : 'Published internal & exam scores'}
        />
        <StatTile
          label="Pending Assignments"
          value={String(pendingAssignments.length)}
          subtext={
            data.assignments.length === 0
              ? 'No assignments published.'
              : `${data.assignments.length} total published`
          }
          tone={pendingAssignments.length > 0 ? 'warning' : 'neutral'}
        />
        <StatTile
          label="Pending Fee Balance"
          value={data.fees.length > 0 ? formatCurrency(totalPendingFees) : '—'}
          subtext={
            data.fees.length === 0
              ? 'No fee records entered.'
              : totalPendingFees === 0
                ? 'All recorded dues cleared'
                : `${data.fees.length} fee statement(s)`
          }
          tone={data.fees.length === 0 ? 'neutral' : totalPendingFees > 0 ? 'warning' : 'success'}
        />
      </div>

      {/* Two-Column Actionable Digest */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
            <h3 className="text-sm font-semibold text-zinc-950">Recent Notifications</h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-950 inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {data.notifications.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-500">
              <Bell className="w-5 h-5 mx-auto mb-2 text-zinc-400" />
              No notifications available.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {data.notifications.slice(0, 4).map((n) => (
                <div key={n.id} className="py-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>{n.category}</span>
                    <span className="font-mono tabular-nums">{n.createdAt.slice(0, 10)}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-zinc-950">{n.title}</div>
                  <p className="mt-0.5 text-xs text-zinc-600 line-clamp-2">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
            <h3 className="text-sm font-semibold text-zinc-950">Upcoming Assignments</h3>
            <button
              type="button"
              onClick={() => onNavigate('assignments')}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-950 inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {data.assignments.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-500">
              <FileText className="w-5 h-5 mx-auto mb-2 text-zinc-400" />
              No assignments published.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {data.assignments.slice(0, 4).map((a) => (
                <div key={a.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500">
                      <span className="font-mono">{a.subjectCode}</span> · {a.subjectName}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-zinc-950 truncate">{a.title}</div>
                    <div className="mt-0.5 text-xs font-mono text-zinc-500">Due {a.dueDate.slice(0, 10)}</div>
                  </div>
                  <StatusText
                    tone={a.submission ? 'success' : 'warning'}
                    label={a.submission ? 'Submitted' : 'Pending'}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Academic Calendar Strip */}
      {data.calendarEvents.length > 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center gap-2 pb-4 border-b border-zinc-100">
            <Calendar className="w-4 h-4 text-zinc-500" />
            <h3 className="text-sm font-semibold text-zinc-950">Academic Calendar Milestones</h3>
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.calendarEvents.slice(0, 6).map((ev) => (
              <div key={ev.id} className="border border-zinc-200 rounded-lg p-3.5">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>{ev.eventType}</span>
                  <span className="font-mono tabular-nums">{ev.eventDate}</span>
                </div>
                <div className="mt-1 text-sm font-medium text-zinc-950">{ev.title}</div>
                {ev.description && <p className="mt-1 text-xs text-zinc-600">{ev.description}</p>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState
          title="No academic calendar events scheduled."
          description="Upcoming institutional dates published by your Class Adviser will appear here."
          icon={<Calendar className="w-5 h-5" />}
        />
      )}
    </div>
  );
}
