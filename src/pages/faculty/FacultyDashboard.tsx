import { useCallback, useEffect, useState } from 'react';
import { Award, BookOpen, CalendarCheck, FileCheck } from 'lucide-react';
import { DashboardShell, type NavItem } from '../../layouts/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import { fetchFacultyWorkspaceData } from '../../services/firestoreService';
import { ErrorBanner, LoadingSkeleton } from '../../components/ui/Primitives';
import type { FacultyWorkspaceData } from './types';
import { FacultyAttendanceSection, FacultyMarksSection } from './FacultyAcademicSections';
import { FacultyAssignmentsSection, FacultyMaterialsSection } from './FacultyResourcesSections';

export function FacultyDashboard() {
  const { user } = useAuth();
  const [section, setSection] = useState('attendance');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<FacultyWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const res = await fetchFacultyWorkspaceData(user);
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load faculty workspace.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const navItems: NavItem[] = [
    {
      id: 'attendance',
      label: 'Attendance',
      icon: <CalendarCheck className="w-4 h-4" />,
      badgeCount: data?.sessions.length,
    },
    {
      id: 'marks',
      label: 'Marks Entry',
      icon: <Award className="w-4 h-4" />,
      badgeCount: data?.assessments.length,
    },
    {
      id: 'materials',
      label: 'Study Materials',
      icon: <BookOpen className="w-4 h-4" />,
      badgeCount: data?.materials.length,
    },
    {
      id: 'assignments',
      label: 'Assignments',
      icon: <FileCheck className="w-4 h-4" />,
      badgeCount: data?.assignments.length,
    },
  ];

  return (
    <DashboardShell
      roleTitle="Subject Faculty Portal"
      contextSubtitle={
        data
          ? `${data.scope.subjectCode} (${data.scope.subjectName}) · ${data.scope.className}`
          : 'Single Subject & Class Scope'
      }
      navItems={navItems}
      activeSection={section}
      onSelectSection={setSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search student SRN or name..."
    >
      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void loadData()} />
      ) : data ? (
        <>
          {section === 'attendance' && (
            <FacultyAttendanceSection data={data} searchQuery={searchQuery} onRefresh={loadData} />
          )}
          {section === 'marks' && <FacultyMarksSection data={data} onRefresh={loadData} />}
          {section === 'materials' && <FacultyMaterialsSection data={data} onRefresh={loadData} />}
          {section === 'assignments' && <FacultyAssignmentsSection data={data} onRefresh={loadData} />}
        </>
      ) : null}
    </DashboardShell>
  );
}
