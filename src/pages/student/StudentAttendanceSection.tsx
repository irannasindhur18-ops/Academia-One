import { AlertTriangle, CalendarCheck } from 'lucide-react';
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
import type { StudentDashboardData } from './types';
import { EmptyState, SectionHeader, StatTile, StatusText } from '../../components/ui/Primitives';

export function StudentAttendanceSection({ data }: { data: StudentDashboardData }) {
  const oa = data.overallAttendance;
  const subjectsWithData = data.subjectAttendance.filter((s) => s.conducted > 0);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Attendance Monitoring"
        description={`Calculated strictly from recorded class sessions using (Classes Attended / Total Classes Conducted) × 100. Policy threshold: ${oa.threshold}%.`}
      />

      {/* SYSTEM 1: OVERALL ATTENDANCE */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-zinc-950">Overall Attendance</h3>
          {oa.meetsThreshold !== null && (
            <StatusText
              tone={oa.meetsThreshold ? 'success' : 'danger'}
              label={oa.meetsThreshold ? `Meets ${oa.threshold}% threshold` : 'Attendance shortage'}
            />
          )}
        </div>

        {oa.conducted === 0 ? (
          <EmptyState
            title="No attendance records found."
            description="Overall attendance statistics will appear automatically once your Subject Faculty record class sessions."
            icon={<CalendarCheck className="w-5 h-5" />}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatTile label="Total Classes Conducted" value={String(oa.conducted)} />
              <StatTile label="Total Classes Attended" value={String(oa.attended)} />
              <StatTile
                label="Overall Percentage"
                value={`${oa.percentage!.toFixed(2)}%`}
                subtext={`Required minimum: ${oa.threshold}%`}
                tone={oa.meetsThreshold ? 'success' : 'danger'}
              />
              <StatTile
                label="Recovery Status"
                value={
                  oa.meetsThreshold
                    ? 'On Track'
                    : oa.achievable && oa.classesNeededForThreshold !== null
                      ? `+${oa.classesNeededForThreshold} classes`
                      : 'Not Achievable'
                }
                subtext={
                  oa.meetsThreshold
                    ? `Above ${oa.threshold}% requirement`
                    : oa.achievable
                      ? `Consecutive classes needed for ${oa.threshold}%`
                      : `Cannot reach ${oa.threshold}% with current misses`
                }
                tone={oa.meetsThreshold ? 'success' : 'danger'}
              />
            </div>

            {oa.meetsThreshold === false && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="text-sm text-red-900">
                  <span className="font-semibold">Overall Attendance Shortage Warning:</span> Your current
                  overall attendance ({oa.percentage!.toFixed(2)}%) is below the {oa.threshold}% threshold.
                  {oa.achievable && oa.classesNeededForThreshold !== null
                    ? ` You need to attend at least ${oa.classesNeededForThreshold} consecutive upcoming class(es) without absence to meet ${oa.threshold}%.`
                    : ` Reaching ${oa.threshold}% is mathematically not achievable under the current policy threshold.`}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* SYSTEM 2: SUBJECT-WISE ATTENDANCE */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-950">Subject-Wise Attendance</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Individual subject standing, shortage warnings, and exact classes required to reach {oa.threshold}%.
          </p>
        </div>

        {data.subjectAttendance.length === 0 ? (
          <EmptyState
            title="No subjects configured for your class."
            description="Subjects added by your Class Adviser will appear here along with session attendance."
            icon={<CalendarCheck className="w-5 h-5" />}
          />
        ) : (
          <>
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                      <th className="py-3 px-4">Subject</th>
                      <th className="py-3 px-4">Faculty</th>
                      <th className="py-3 px-4 text-right">Conducted</th>
                      <th className="py-3 px-4 text-right">Attended</th>
                      <th className="py-3 px-4 text-right">Percentage</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Classes Needed for {oa.threshold}%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {data.subjectAttendance.map((s) => (
                      <tr key={s.subjectId} className="hover:bg-zinc-50/60 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-zinc-950">{s.subjectName}</div>
                          <div className="text-xs font-mono text-zinc-500">{s.subjectCode}</div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-600">{s.facultyName ?? 'Not assigned'}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-900">
                          {s.conducted}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-900">
                          {s.attended}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
                          {s.percentage !== null ? (
                            <span className={s.meetsThreshold ? 'text-emerald-700' : 'text-red-700'}>
                              {s.percentage.toFixed(2)}%
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {s.meetsThreshold === null ? (
                            <StatusText tone="neutral" label="No sessions yet" />
                          ) : s.meetsThreshold ? (
                            <StatusText tone="success" label="Meets threshold" />
                          ) : (
                            <StatusText tone="danger" label="Attendance shortage" />
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600 font-mono tabular-nums">
                          {s.conducted === 0
                            ? '—'
                            : s.meetsThreshold
                              ? '0 (Meets policy)'
                              : s.achievable && s.classesNeededForThreshold !== null
                                ? `${s.classesNeededForThreshold} consecutive class(es)`
                                : 'Not mathematically achievable'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Subject Attendance Bar Chart — rendered ONLY when real sessions exist */}
            {subjectsWithData.length > 0 && (
              <div className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="mb-4">
                  <h4 className="text-sm font-semibold text-zinc-950">Subject Attendance Comparison</h4>
                  <p className="text-xs text-zinc-500">
                    Dashed reference line indicates the {oa.threshold}% attendance requirement.
                  </p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subjectsWithData.map((s) => ({
                        code: s.subjectCode,
                        percentage: s.percentage ?? 0,
                      }))}
                      margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                      <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <Tooltip
                        formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, 'Attendance']}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E4E4E7',
                          fontSize: '12px',
                        }}
                      />
                      <ReferenceLine y={oa.threshold} stroke="#B91C1C" strokeDasharray="4 4" />
                      <Bar dataKey="percentage" fill="#09090B" radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
