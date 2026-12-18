import type {
  AcademicCalendarEvent,
  FeeRecord,
  LeaveApplication,
  NotificationItem,
  TimetableEntry,
} from '../../types/academic';
import type { AttendanceCalculationResult } from '../../utils/attendance';

export interface AdviserStudentRow {
  id: string;
  srn: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  department: string;
  semester: number;
  section: string;
  academicStatus: string;
  guardianContact: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  attendance: AttendanceCalculationResult;
  marksSummary: {
    assessmentsCount: number;
    averagePercentage: number | null;
  };
}

export interface AdviserFacultyRow {
  id: string;
  fullName: string;
  email: string | null;
  loginId: string;
  phone: string | null;
  employeeId: string;
  department: string;
  designation: string;
  isActive: boolean;
  mustChangePassword: boolean;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  createdAt: string;
}

export interface AdviserSubjectRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  semester: number;
  facultyId: string | null;
  facultyName: string | null;
  facultyEmployeeId: string | null;
}

export interface AdviserOverviewData {
  classInfo: {
    id: string;
    name: string;
    department: string;
    semester: number;
    section: string;
    academicYear: string;
    attendanceThreshold: number;
  };
  subjects: AdviserSubjectRow[];
  students: AdviserStudentRow[];
  faculty: AdviserFacultyRow[];
  timetable: TimetableEntry[];
  notifications: NotificationItem[];
  calendarEvents: AcademicCalendarEvent[];
  leaves: LeaveApplication[];
  fees: FeeRecord[];
  subjectAttendanceReport: Array<{
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    sessionsConducted: number;
    averageAttendance: number | null;
  }>;
}
