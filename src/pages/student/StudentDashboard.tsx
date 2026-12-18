import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  FileCheck,
  LayoutDashboard,
  Send,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../../layouts/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import { fetchStudentDashboardData } from '../../services/firestoreService';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/Primitives';
import type { StudentDashboardData } from './types';
import { StudentOverviewSection } from './StudentOverviewSection';
import { StudentAttendanceSection } from './StudentAttendanceSection';
import { StudentMarksAnalyticsSection } from './StudentMarksAnalyticsSection';
import {
  StudentAssignmentsView,
  StudentFeesView,
  StudentLeavesView,
  StudentMaterialsView,
  StudentNotificationsView,
  StudentTimetableView,
} from './StudentOperationsSections';

export function StudentDashboard() {
  const { user } = useAuth();
  const [section, setSection] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const res = await fetchStudentDashboardData(user);
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load student academic records.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sp = data?.student.studentProfile;
  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'marks', label: 'Marks', icon: <Award className="w-4 h-4" /> },
    { id: 'analytics', label: 'Progress Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'materials', label: 'Study Materials', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'assignments',
      label: 'Assignments',
      icon: <FileCheck className="w-4 h-4" />,
      badgeCount: data?.assignments.filter((a) => !a.submission).length,
    },
    { id: 'leaves', label: 'Leave Applications', icon: <Send className="w-4 h-4" /> },
    { id: 'fees', label: 'Fee Information', icon: <CreditCard className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: data?.notifications.length,
    },
  ];

  return (
    <DashboardShell
      roleTitle="Student Portal"
      contextSubtitle={sp ? `${sp.department} · Sem ${sp.semester} · Sec ${sp.section}` : 'Student'}
      navItems={navItems}
      activeSection={section}
      onSelectSection={setSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Filter subjects, materials, notices..."
      notifications={data?.notifications ?? []}
    >
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      ) : data ? (
        <>
          {section === 'overview' && <StudentOverviewSection data={data} onNavigate={setSection} />}
          {section === 'attendance' && <StudentAttendanceSection data={data} />}
          {section === 'marks' && (
            <StudentMarksAnalyticsSection data={data} mode="marks" searchQuery={searchQuery} />
          )}
          {section === 'analytics' && (
            <StudentMarksAnalyticsSection data={data} mode="analytics" searchQuery={searchQuery} />
          )}
          {section === 'timetable' && <StudentTimetableView data={data} />}
          {section === 'materials' && <StudentMaterialsView data={data} searchQuery={searchQuery} />}
          {section === 'assignments' && (
            <StudentAssignmentsView data={data} searchQuery={searchQuery} onRefresh={loadData} />
          )}
          {section === 'leaves' && <StudentLeavesView data={data} onRefresh={loadData} />}
          {section === 'fees' && <StudentFeesView data={data} />}
          {section === 'notifications' && (
            <StudentNotificationsView data={data} searchQuery={searchQuery} />
          )}
        </>
      ) : null}
    </DashboardShell>
  );
}
