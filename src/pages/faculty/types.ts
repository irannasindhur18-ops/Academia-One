import type { AssessmentType, AttendanceStatus, MaterialCategory } from '../../types/academic';
import type { AttendanceCalculationResult } from '../../utils/attendance';

export interface FacultyStudentItem {
  id: string;
  fullName: string;
  srn: string;
  academicStatus: string;
  attendance: AttendanceCalculationResult;
}

export interface FacultyAttendanceSession {
  id: string;
  sessionDate: string;
  sessionSlot: string;
  topic: string | null;
  createdAt: string;
  presentCount: number;
  totalCount: number;
  records: Array<{ studentId: string; status: AttendanceStatus }>;
}

export interface FacultyAssessment {
  id: string;
  title: string;
  assessmentType: AssessmentType;
  semester: number;
  maxMarks: number;
  entryDeadline: string | null;
  createdAt: string;
  marks: Array<{
    id: string;
    studentId: string;
    marksObtained: number;
    grade: string | null;
    remarks: string | null;
    updatedAt: string;
  }>;
}

export interface FacultyMaterial {
  id: string;
  title: string;
  category: MaterialCategory;
  description: string | null;
  fileName: string;
  fileId?: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface FacultyAssignment {
  id: string;
  title: string;
  instructions: string;
  dueDate: string;
  attachmentName: string | null;
  attachmentFileId?: string | null;
  createdAt: string;
  submissions: Array<{
    id: string;
    studentId: string;
    studentName: string;
    studentSrn: string;
    submissionText: string | null;
    fileName: string | null;
    fileId?: string | null;
    submittedAt: string;
    facultyRemarks: string | null;
  }>;
}

export interface FacultyWorkspaceData {
  scope: {
    classId: string;
    className: string;
    department: string;
    semester: number;
    section: string;
    academicYear: string;
    attendanceThreshold: number;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    credits: number;
  };
  students: FacultyStudentItem[];
  sessions: FacultyAttendanceSession[];
  assessments: FacultyAssessment[];
  materials: FacultyMaterial[];
  assignments: FacultyAssignment[];
}
