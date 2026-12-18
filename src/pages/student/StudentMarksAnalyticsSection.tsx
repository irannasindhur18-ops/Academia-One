import { useMemo, useState } from 'react';
import { Award, BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StudentDashboardData } from './types';
import { EmptyState, SectionHeader, StatTile } from '../../components/ui/Primitives';

export function StudentMarksAnalyticsSection({
  data,
  mode,
  searchQuery,
}: {
  data: StudentDashboardData;
  mode: 'marks' | 'analytics';
  searchQuery: string;
}) {
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INTERNAL' | 'SEMESTER'>('ALL');

  const filteredMarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.marks.filter((m) => {
      if (typeFilter !== 'ALL' && m.assessmentType !== typeFilter) return false;
      if (!q) return true;
      return (
        m.subjectName.toLowerCase().includes(q) ||
        m.subjectCode.toLowerCase().includes(q) ||
        m.assessmentTitle.toLowerCase().includes(q)
      );
    });
  }, [data.marks, typeFilter, searchQuery]);

  const totalObtained = filteredMarks.reduce((s, m) => s + m.marksObtained, 0);
  const totalMax = filteredMarks.reduce((s, m) => s + m.maxMarks, 0);
  const overallPct = totalMax > 0 ? (totalObtained / totalMax) * 100 : null;

  const internalMarks = data.marks.filter((m) => m.assessmentType === 'INTERNAL');

  if (mode === 'analytics') {
    return (
      <div className="space-y-8">
        <SectionHeader
          title="Academic Progress Analytics"
          description="Visualizations generated strictly from your persisted assessment records."
        />

        {data.marks.length === 0 ? (
          <EmptyState
            title="No marks available yet."
            description="Semester trends, subject comparisons, and internal assessment progress charts will render automatically once faculty enter your assessment marks."
            icon={<BarChart3 className="w-5 h-5" />}
          />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Semester-wise performance */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-zinc-950">Semester-Wise Performance</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Aggregate percentage across recorded semesters
                </p>
                <div className="mt-5 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.semesterProgress} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                      <XAxis dataKey="semester" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <Tooltip
                        formatter={(v: unknown) => [`${Number(v).toFixed(2)}%`, 'Average']}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #E4E4E7', fontSize: '12px' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="percentage"
                        stroke="#09090B"
                        strokeWidth={2}
                        dot={{ r: 4, fill: '#09090B' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Subject-wise marks */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-zinc-950">Subject-Wise Marks</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Percentage achieved per recorded subject</p>
                <div className="mt-5 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.subjectMarksChart} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                      <XAxis dataKey="subjectCode" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <Tooltip
                        formatter={(v: unknown) => [`${Number(v).toFixed(2)}%`, 'Score']}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #E4E4E7', fontSize: '12px' }}
                      />
                      <Bar dataKey="percentage" fill="#09090B" radius={[4, 4, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Internal assessment progress */}
            <div className="bg-white border border-zinc-200 rounded-xl p-6">
              <h3 className="text-sm font-semibold text-zinc-950">Internal Assessment Progression</h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Individual internal assessment scores ordered chronologically
              </p>
              {internalMarks.length === 0 ? (
                <div className="py-10 text-center text-sm text-zinc-500">
                  No internal assessment marks recorded yet.
                </div>
              ) : (
                <div className="mt-5 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[...internalMarks].reverse().map((m) => ({
                        label: `${m.subjectCode} · ${m.assessmentTitle}`,
                        percentage: m.percentage,
                      }))}
                      margin={{ top: 10, right: 16, left: 0, bottom: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#52525B' }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#52525B' }} />
                      <Tooltip
                        formatter={(v: unknown) => [`${Number(v).toFixed(2)}%`, 'Internal Score']}
                        contentStyle={{ borderRadius: '8px', border: '1px solid #E4E4E7', fontSize: '12px' }}
                      />
                      <Bar dataKey="percentage" fill="#3F3F46" radius={[4, 4, 0, 0]} maxBarSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Examination & Internal Marks"
        description="Official internal assessment and semester examination results recorded by Subject Faculty."
        action={
          <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
            {(['ALL', 'INTERNAL', 'SEMESTER'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  typeFilter === tab
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab === 'ALL' ? 'All Assessments' : tab === 'INTERNAL' ? 'Internal' : 'Semester Exam'}
              </button>
            ))}
          </div>
        }
      />

      {data.marks.length === 0 ? (
        <EmptyState
          title="No marks available yet."
          description="Your internal assessment and semester examination marks will appear here once published by faculty."
          icon={<Award className="w-5 h-5" />}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatTile label="Assessments Shown" value={String(filteredMarks.length)} />
            <StatTile
              label="Total Marks"
              value={`${totalObtained} / ${totalMax}`}
              subtext="Sum across filtered assessments"
            />
            <StatTile
              label="Aggregate Percentage"
              value={overallPct !== null ? `${overallPct.toFixed(2)}%` : '—'}
              tone={overallPct === null ? 'neutral' : overallPct >= 60 ? 'success' : overallPct >= 40 ? 'warning' : 'danger'}
            />
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Assessment</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Marks</th>
                    <th className="py-3 px-4 text-right">Percentage</th>
                    <th className="py-3 px-4 text-center">Grade</th>
                    <th className="py-3 px-4">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {filteredMarks.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/60">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-950">{m.subjectName}</div>
                        <div className="text-xs font-mono text-zinc-500">
                          {m.subjectCode} · Sem {m.semester}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-zinc-900">{m.assessmentTitle}</div>
                        {m.remarks && <div className="text-xs text-zinc-500 mt-0.5">{m.remarks}</div>}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-600">
                        {m.assessmentType === 'INTERNAL' ? 'Internal' : 'Semester Exam'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-950">
                        {m.marksObtained} / {m.maxMarks}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-900">
                        {m.percentage.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-semibold text-zinc-950">
                        {m.grade ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-zinc-500">
                        {m.updatedAt.slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
