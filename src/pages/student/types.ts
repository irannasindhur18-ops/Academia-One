import type {
  AcademicCalendarEvent,
  AssignmentItem,
  AuthUser,
  FeeRecord,
  LeaveApplication,
  MarkEntry,
  NotificationItem,
  OverallAttendanceSummary,
  StudyMaterial,
  SubjectAttendanceSummary,
  TimetableEntry,
} from '../../types/academic';

export interface StudentDashboardData {
  student: AuthUser;
  overallAttendance: OverallAttendanceSummary;
  subjectAttendance: SubjectAttendanceSummary[];
  marks: MarkEntry[];
  semesterProgress: Array<{
    semester: string;
    percentage: number;
    assessments: number;
  }>;
  subjectMarksChart: Array<{
    subjectCode: string;
    subjectName: string;
    percentage: number;
    internalPercentage: number | null;
  }>;
  timetable: TimetableEntry[];
  studyMaterials: StudyMaterial[];
  leaves: LeaveApplication[];
  fees: FeeRecord[];
  assignments: AssignmentItem[];
  notifications: NotificationItem[];
  calendarEvents: AcademicCalendarEvent[];
}
