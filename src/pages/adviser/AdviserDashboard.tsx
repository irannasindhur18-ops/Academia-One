import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  Send,
  Users,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../../layouts/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import { fetchAdviserOverviewData } from '../../services/firestoreService';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/Primitives';
import type { AdviserOverviewData } from './types';
import { AdviserFacultySection, AdviserStudentsSection } from './AdviserPeopleSections';
import {
  AdviserClassReportsSection,
  AdviserLeavesFeesSection,
  AdviserTimetableNotificationsSection,
} from './AdviserOperationsSections';

export function AdviserDashboard() {
  const { user } = useAuth();
  const [section, setSection] = useState('class');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<AdviserOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const res = await fetchAdviserOverviewData(user);
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load class adviser records.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const pendingLeaves = data?.leaves.filter((l) => l.status === 'PENDING').length ?? 0;

  const navItems: NavItem[] = [
    { id: 'class', label: 'Class & Reports', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'students',
      label: 'Students',
      icon: <Users className="w-4 h-4" />,
      badgeCount: data?.students.length,
    },
    {
      id: 'faculty',
      label: 'Subjects & Faculty',
      icon: <BookOpen className="w-4 h-4" />,
      badgeCount: data?.faculty.length,
    },
    { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4" /> },
    {
      id: 'leaves',
      label: 'Leave Approvals',
      icon: <Send className="w-4 h-4" />,
      badgeCount: pendingLeaves,
    },
    { id: 'fees', label: 'Fee Management', icon: <CreditCard className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: data?.notifications.length,
    },
  ];

  return (
    <DashboardShell
      roleTitle="Class Adviser Console"
      contextSubtitle={
        data
          ? `${data.classInfo.name} · Sem ${data.classInfo.semester} Sec ${data.classInfo.section}`
          : 'Class Adviser'
      }
      navItems={navItems}
      activeSection={section}
      onSelectSection={setSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search student SRN or name..."
      notifications={data?.notifications ?? []}
    >
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      ) : data ? (
        <>
          {section === 'class' && <AdviserClassReportsSection data={data} onRefresh={loadData} />}
          {section === 'students' && (
            <AdviserStudentsSection data={data} searchQuery={searchQuery} onRefresh={loadData} />
          )}
          {section === 'faculty' && <AdviserFacultySection data={data} onRefresh={loadData} />}
          {section === 'timetable' && (
            <AdviserTimetableNotificationsSection data={data} mode="timetable" onRefresh={loadData} />
          )}
          {section === 'leaves' && (
            <AdviserLeavesFeesSection data={data} mode="leaves" onRefresh={loadData} />
          )}
          {section === 'fees' && (
            <AdviserLeavesFeesSection data={data} mode="fees" onRefresh={loadData} />
          )}
          {section === 'notifications' && (
            <AdviserTimetableNotificationsSection data={data} mode="notifications" onRefresh={loadData} />
          )}
        </>
      ) : null}
    </DashboardShell>
  );
}
