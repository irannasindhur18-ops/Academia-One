export type UserRole = 'STUDENT' | 'CLASS_ADVISER' | 'SUBJECT_FACULTY';

export type AttendanceStatus = 'PRESENT' | 'ABSENT';
export type AssessmentType = 'INTERNAL' | 'SEMESTER';
export type TimetableEntryType = 'LECTURE' | 'LAB' | 'EXAM';
export type MaterialCategory = 'PDF' | 'NOTES' | 'QUESTION_PAPER' | 'SYLLABUS' | 'REFERENCE';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type NotificationCategory =
  | 'ANNOUNCEMENT'
  | 'EXAM'
  | 'ASSIGNMENT'
  | 'TIMETABLE'
  | 'ATTENDANCE'
  | 'GENERAL';

export interface AuthUser {
  id: string;
  recordId?: string;
  role: UserRole;
  loginId: string;
  email: string | null;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  // Role-specific context
  studentProfile?: {
    srn: string;
    department: string;
    semester: number;
    section: string;
    academicStatus: string;
    guardianContact: string | null;
    classId: string | null;
    className: string | null;
    academicYear: string | null;
    attendanceThreshold: number;
  };
  adviserProfile?: {
    employeeId: string;
    department: string;
    designation: string;
    classId: string | null;
    className: string | null;
    semester: number | null;
    section: string | null;
    academicYear: string | null;
    attendanceThreshold: number;
  };
  facultyProfile?: {
    employeeId: string;
    department: string;
    designation: string;
    assignment: {
      assignmentId: string;
      classId: string;
      className: string;
      classDepartment: string;
      semester: number;
      section: string;
      academicYear: string;
      attendanceThreshold: number;
      subjectId: string;
      subjectCode: string;
      subjectName: string;
      credits: number;
    } | null;
  };
}

export interface SubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string | null;
  conducted: number;
  attended: number;
  percentage: number | null;
  meetsThreshold: boolean | null;
  classesNeededForThreshold: number | null;
  achievable: boolean;
}

export interface OverallAttendanceSummary {
  conducted: number;
  attended: number;
  percentage: number | null;
  threshold: number;
  meetsThreshold: boolean | null;
  classesNeededForThreshold: number | null;
  achievable: boolean;
}

export interface MarkEntry {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  assessmentType: AssessmentType;
  semester: number;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  maxMarks: number;
  marksObtained: number;
  percentage: number;
  grade: string | null;
  remarks: string | null;
  recordedAt: string;
  updatedAt: string;
}

export interface TimetableEntry {
  id: string;
  classId: string;
  subjectId: string | null;
  subjectCode: string | null;
  subjectName: string | null;
  facultyName: string | null;
  entryType: TimetableEntryType;
  dayOfWeek: string | null;
  examDate: string | null;
  startTime: string;
  endTime: string;
  room: string;
  notes: string | null;
}

export interface StudyMaterial {
  id: string;
  classId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  uploadedBy: string;
  uploadedByName: string;
  title: string;
  category: MaterialCategory;
  description: string | null;
  fileName: string;
  fileId?: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
}

export interface LeaveApplication {
  id: string;
  studentId: string;
  studentName?: string;
  studentSrn?: string;
  classId: string;
  startDate: string;
  endDate: string;
  reason: string;
  documentName: string | null;
  documentFileId?: string | null;
  status: LeaveStatus;
  adviserRemarks: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface FeePayment {
  id: string;
  feeRecordId: string;
  amountPaid: number;
  paymentDate: string;
  paymentMethod: string;
  transactionRef: string | null;
  receiptName: string | null;
  receiptFileId?: string | null;
  createdAt: string;
}

export interface FeeRecord {
  id: string;
  studentId: string;
  studentName?: string;
  studentSrn?: string;
  classId: string;
  semester: number;
  academicYear: string;
  feeTitle: string;
  totalPayable: number;
  totalPaid: number;
  pendingBalance: number;
  dueDate: string | null;
  payments: FeePayment[];
  createdAt: string;
}

export interface AssignmentItem {
  id: string;
  classId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  title: string;
  instructions: string;
  dueDate: string;
  attachmentName: string | null;
  attachmentFileId?: string | null;
  createdAt: string;
  submission?: {
    id: string;
    submissionText: string | null;
    fileName: string | null;
    fileId?: string | null;
    submittedAt: string;
    facultyRemarks: string | null;
  } | null;
  submissionCount?: number;
}

export interface NotificationItem {
  id: string;
  classId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdByName: string;
  createdByRole: UserRole;
  createdAt: string;
}

export interface AcademicCalendarEvent {
  id: string;
  classId: string;
  title: string;
  eventDate: string;
  eventType: string;
  description: string | null;
  createdAt: string;
}
