import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { uploadAcademicFile, deleteAcademicFile } from './api';
import { calculateAttendanceMetrics, computeLetterGrade } from '../utils/attendance';
import type {
  AcademicCalendarEvent,
  AssessmentType,
  AssignmentItem,
  AttendanceStatus,
  AuthUser,
  FeePayment,
  FeeRecord,
  LeaveApplication,
  LeaveStatus,
  MarkEntry,
  MaterialCategory,
  NotificationCategory,
  NotificationItem,
  StudyMaterial,
  SubjectAttendanceSummary,
  TimetableEntry,
  TimetableEntryType,
  UserRole,
} from '../types/academic';
import type { StudentDashboardData } from '../pages/student/types';
import type {
  AdviserFacultyRow,
  AdviserOverviewData,
  AdviserStudentRow,
  AdviserSubjectRow,
} from '../pages/adviser/types';
import type {
  FacultyAssessment,
  FacultyAssignment,
  FacultyAttendanceSession,
  FacultyMaterial,
  FacultyStudentItem,
  FacultyWorkspaceData,
} from '../pages/faculty/types';

// ============================================================================
// ID & CRYPTOGRAPHIC ACTIVATION CODE HELPERS
// ============================================================================

function generateId(prefix: string): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function generateReadableId(parts: string[], fallbackPrefix: string): string {
  const slug = parts
    .map((part) =>
      part
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, ''),
    )
    .filter(Boolean)
    .join('_')
    .slice(0, 64)
    .replace(/_+$/g, '');
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return slug ? `${slug}_${suffix}` : generateId(fallbackPrefix);
}

export function generateActivationCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < bytes.length; i++) {
    code += alphabet[bytes[i] % alphabet.length];
    if (i === 4) code += '-';
  }
  return code;
}

export async function computeClaimHash(
  role: 'STUDENT' | 'SUBJECT_FACULTY',
  loginId: string,
  activationCode: string,
): Promise<string> {
  const normalized = `${role}:${loginId.trim().toUpperCase()}:${activationCode.trim().toUpperCase()}`;
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeAdviserSecretHash(secretKey: string): Promise<string> {
  const normalized = `ACADEMIA_ONE_ADVISER_SECRET:${secretKey.trim()}`;
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isFirestorePermissionDenied(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied') ||
    msg.includes('PERMISSION_DENIED')
  );
}

export async function isAdviserSecretConfigured(): Promise<boolean> {
  const statusPath = 'system_config/adviser_status';
  try {
    const snap = await getDoc(doc(db, 'system_config', 'adviser_status'));
    return snap.exists() && snap.data()?.isConfigured === true;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, statusPath);
  }
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function classCol(classId: string, sub: string) {
  return collection(db, 'classes', classId, sub);
}

function classDoc(classId: string, sub: string, id: string) {
  return doc(db, 'classes', classId, sub, id);
}

// ============================================================================
// AUTHENTICATION, PROFILE RESOLUTION & ONBOARDING
// ============================================================================

export async function loadUserProfile(uid: string): Promise<AuthUser | null> {
  const userPath = `users/${uid}`;
  let userSnap;
  try {
    userSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }
  if (!userSnap.exists()) return null;

  const profile = userSnap.data() as DocumentData;
  const classId = String(profile.classId || '');
  const role = profile.role as UserRole;
  const recordId = String(profile.recordId || '');

  if (!classId) return null;

  const memberPath = `classes/${classId}/members/${uid}`;
  let memberSnap;
  try {
    memberSnap = await getDoc(classDoc(classId, 'members', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, memberPath);
  }
  if (!memberSnap.exists()) return null;

  const member = memberSnap.data() as DocumentData;
  if (member.isActive !== true) {
    return {
      id: uid,
      recordId,
      role,
      loginId: String(profile.loginId || ''),
      email: profile.email ? String(profile.email) : null,
      fullName: String(member.fullName || profile.fullName || ''),
      phone: profile.phone ? String(profile.phone) : null,
      isActive: false,
      mustChangePassword: false,
    };
  }

  let classSnap;
  try {
    classSnap = await getDoc(doc(db, 'classes', classId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}`);
  }
  const classData = classSnap.exists() ? (classSnap.data() as DocumentData) : null;

  const baseUser: AuthUser = {
    id: uid,
    recordId,
    role,
    loginId: String(profile.loginId || ''),
    email: profile.email ? String(profile.email) : null,
    fullName: String(member.fullName || profile.fullName || ''),
    phone: profile.phone ? String(profile.phone) : null,
    isActive: true,
    mustChangePassword: false,
  };

  if (role === 'CLASS_ADVISER') {
    baseUser.adviserProfile = {
      employeeId: String(profile.employeeId || ''),
      department: String(classData?.department || profile.department || ''),
      designation: String(profile.designation || 'Class Adviser'),
      classId,
      className: classData ? String(classData.name) : null,
      semester: classData ? Number(classData.semester) : null,
      section: classData ? String(classData.section) : null,
      academicYear: classData ? String(classData.academicYear) : null,
      attendanceThreshold: classData ? Number(classData.attendanceThreshold) : 75,
    };
    return baseUser;
  }

  if (role === 'STUDENT') {
    let studentData: DocumentData | null = null;
    if (recordId) {
      try {
        const sSnap = await getDoc(classDoc(classId, 'students', recordId));
        if (sSnap.exists()) studentData = sSnap.data();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `classes/${classId}/students/${recordId}`);
      }
    }
    baseUser.fullName = String(studentData?.fullName || baseUser.fullName);
    baseUser.phone = studentData?.phone ? String(studentData.phone) : baseUser.phone;
    baseUser.studentProfile = {
      srn: String(studentData?.srn || profile.srn || member.srn || ''),
      department: String(studentData?.department || classData?.department || profile.department || ''),
      semester: Number(studentData?.semester || classData?.semester || 1),
      section: String(studentData?.section || classData?.section || 'A'),
      academicStatus: String(studentData?.academicStatus || 'Active'),
      guardianContact: studentData?.guardianContact ? String(studentData.guardianContact) : null,
      classId,
      className: classData ? String(classData.name) : null,
      academicYear: classData ? String(classData.academicYear) : null,
      attendanceThreshold: classData ? Number(classData.attendanceThreshold) : 75,
    };
    return baseUser;
  }

  if (role === 'SUBJECT_FACULTY') {
    let facultyData: DocumentData | null = null;
    if (recordId) {
      try {
        const fSnap = await getDoc(classDoc(classId, 'faculty', recordId));
        if (fSnap.exists()) facultyData = fSnap.data();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `classes/${classId}/faculty/${recordId}`);
      }
    }
    const activeSubjectId = String(member.subjectId || facultyData?.subjectId || '');
    let subjectData: DocumentData | null = null;
    if (activeSubjectId) {
      try {
        const subjSnap = await getDoc(classDoc(classId, 'subjects', activeSubjectId));
        if (subjSnap.exists()) subjectData = subjSnap.data();
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `classes/${classId}/subjects/${activeSubjectId}`);
      }
    }
    baseUser.fullName = String(facultyData?.fullName || baseUser.fullName);
    baseUser.phone = facultyData?.phone ? String(facultyData.phone) : baseUser.phone;
    baseUser.facultyProfile = {
      employeeId: String(facultyData?.employeeId || profile.employeeId || ''),
      department: String(facultyData?.department || classData?.department || ''),
      designation: String(facultyData?.designation || 'Assistant Professor'),
      assignment:
        classData && activeSubjectId
          ? {
              assignmentId: recordId,
              classId,
              className: String(classData.name),
              classDepartment: String(classData.department),
              semester: Number(classData.semester),
              section: String(classData.section),
              academicYear: String(classData.academicYear),
              attendanceThreshold: Number(classData.attendanceThreshold),
              subjectId: activeSubjectId,
              subjectCode: String(subjectData?.code || facultyData?.subjectCode || ''),
              subjectName: String(subjectData?.name || facultyData?.subjectName || ''),
              credits: Number(subjectData?.credits || 3),
            }
          : null,
    };
    return baseUser;
  }

  return baseUser;
}

export interface RegisterAdviserInput {
  secretKey: string;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  department: string;
  designation: string;
  className: string;
  semester: number;
  section: string;
  academicYear: string;
  attendanceThreshold: number;
}

export async function registerClassAdviserAccount(
  uid: string,
  verifiedEmail: string,
  input: RegisterAdviserInput,
): Promise<AuthUser> {
  const existingUser = await loadUserProfile(uid);
  if (existingUser) {
    throw new Error(
      `This account is already registered as ${existingUser.role.replace('_', ' ')}. Please sign in through the corresponding portal.`,
    );
  }

  const secretKey = input.secretKey.trim();
  if (!secretKey) {
    throw new Error('Class Adviser Secret Key is required.');
  }

  const configured = await isAdviserSecretConfigured();
  if (!configured && secretKey.length < 6) {
    throw new Error('Initial setup requires a Class Adviser Secret Key of at least 6 characters.');
  }

  const keyHash = await computeAdviserSecretHash(secretKey);
  const email = verifiedEmail.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const department = input.department.trim();
  const className = input.className.trim();
  const section = input.section.trim().toUpperCase();
  const academicYear = input.academicYear.trim();
  const threshold = Math.min(100, Math.max(50, Number(input.attendanceThreshold) || 75));
  const semester = Math.min(12, Math.max(1, Math.floor(Number(input.semester) || 1)));
  const classId = generateReadableId([className, `Sem${semester}`, section], 'cls');

  const batch = writeBatch(db);
  batch.set(doc(db, 'classes', classId), {
    name: className,
    department,
    semester,
    section,
    academicYear,
    attendanceThreshold: threshold,
    adviserUid: uid,
    adviserName: fullName,
    adviserEmail: email,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'adviser_registrations', classId), {
    classId,
    adviserUid: uid,
    keyHash,
    createdAt: serverTimestamp(),
  });

  if (!configured) {
    batch.set(doc(db, 'system_config', 'adviser_security'), {
      keyHash,
      previousKeyHash: '',
      updatedByUid: uid,
      updatedByClassId: classId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'system_config', 'adviser_status'), {
      isConfigured: true,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(classDoc(classId, 'members', uid), {
    uid,
    classId,
    recordId: '',
    role: 'CLASS_ADVISER',
    subjectId: '',
    fullName,
    srn: '',
    isActive: true,
    claimId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', uid), {
    uid,
    role: 'CLASS_ADVISER',
    fullName,
    email,
    phone: input.phone.trim(),
    loginId: email,
    classId,
    recordId: '',
    subjectId: '',
    employeeId: input.employeeId.trim(),
    srn: '',
    department,
    designation: input.designation.trim() || 'Class Adviser',
    academicStatus: '',
    guardianContact: '',
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${classId}`);
  }

  const loaded = await loadUserProfile(uid);
  if (!loaded) {
    throw new Error('Class Adviser profile created, but could not be loaded.');
  }
  return loaded;
}

export async function claimProvisionedAccount(
  uid: string,
  verifiedEmail: string,
  expectedRole: 'STUDENT' | 'SUBJECT_FACULTY',
  loginId: string,
  activationCode: string,
): Promise<AuthUser> {
  const claimId = await computeClaimHash(expectedRole, loginId, activationCode);
  const claimRef = doc(db, 'account_claims', claimId);

  let claimSnap;
  try {
    claimSnap = await getDoc(claimRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `account_claims/${claimId}`);
  }

  if (!claimSnap.exists()) {
    throw new Error(
      expectedRole === 'STUDENT'
        ? 'Invalid SRN or temporary activation code. Verify the credentials issued by your Class Adviser.'
        : 'Invalid Faculty Email or temporary activation code. Verify the credentials issued by your Class Adviser.',
    );
  }

  const claim = claimSnap.data() as DocumentData;
  if (claim.claimed === true) {
    throw new Error(
      'This activation code has already been used. If you already activated your account, simply click Sign in with Google.',
    );
  }
  if (claim.role !== expectedRole) {
    throw new Error('This activation code belongs to a different portal role.');
  }

  const classId = String(claim.classId);
  const recordId = String(claim.recordId);
  const subjectId = String(claim.subjectId || '');
  const fullName = String(claim.fullName || '');
  const claimLoginId = String(claim.loginId || loginId.trim());
  const email = verifiedEmail.trim().toLowerCase();

  // Check if user already has a /users/{uid} doc (e.g. re-claiming with same Google account)
  let existingUserSnap;
  try {
    existingUserSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  const batch = writeBatch(db);
  batch.update(claimRef, {
    claimed: true,
    claimedByUid: uid,
    updatedAt: serverTimestamp(),
  });

  batch.set(classDoc(classId, 'members', uid), {
    uid,
    classId,
    recordId,
    role: expectedRole,
    subjectId,
    fullName,
    srn: expectedRole === 'STUDENT' ? claimLoginId : '',
    isActive: true,
    claimId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (expectedRole === 'STUDENT') {
    const studentUpdate: Record<string, unknown> = {
      authUid: uid,
      claimed: true,
      updatedAt: serverTimestamp(),
    };
    if (email && !email.toLowerCase().endsWith('@students.academiaone.app')) {
      studentUpdate.email = email;
    }
    batch.update(classDoc(classId, 'students', recordId), studentUpdate);
  } else {
    batch.update(classDoc(classId, 'faculty', recordId), {
      authUid: uid,
      claimed: true,
      email,
      updatedAt: serverTimestamp(),
    });
  }

  if (existingUserSnap.exists()) {
    const existingData = existingUserSnap.data() as DocumentData;
    if (
      existingData.classId !== classId ||
      existingData.role !== expectedRole ||
      existingData.recordId !== recordId
    ) {
      throw new Error(
        'This Google account is already linked to a different Academia One profile. Please sign in with another Google account.',
      );
    }
    batch.update(doc(db, 'users', uid), {
      fullName,
      email,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'users', uid), {
      uid,
      role: expectedRole,
      fullName,
      email,
      phone: '',
      loginId: claimLoginId,
      classId,
      recordId,
      subjectId,
      employeeId: '',
      srn: expectedRole === 'STUDENT' ? claimLoginId : '',
      department: '',
      designation: '',
      academicStatus: expectedRole === 'STUDENT' ? 'Active' : '',
      guardianContact: '',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${classId}/members/${uid}`);
  }

  const loaded = await loadUserProfile(uid);
  if (!loaded) {
    throw new Error('Account activated, but profile could not be loaded.');
  }
  return loaded;
}

// ============================================================================
// STUDENT DASHBOARD QUERIES & MUTATIONS
// ============================================================================

export async function fetchStudentDashboardData(user: AuthUser): Promise<StudentDashboardData> {
  const classId = user.studentProfile?.classId;
  const studentId = user.recordId;
  if (!classId || !studentId) {
    throw new Error('Student class assignment is missing.');
  }
  const threshold = user.studentProfile?.attendanceThreshold ?? 75;

  const safeList = async <T = DocumentData>(
    path: string,
    q: ReturnType<typeof query>,
  ): Promise<Array<{ id: string; data: T }>> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as T }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [
    subjectsDocs,
    attendanceDocs,
    assessmentsDocs,
    marksDocs,
    timetableDocs,
    materialsDocs,
    leavesDocs,
    feeRecordsDocs,
    feePaymentsDocs,
    assignmentsDocs,
    submissionsDocs,
    notificationsDocs,
    calendarDocs,
  ] = await Promise.all([
    safeList(`classes/${classId}/subjects`, query(classCol(classId, 'subjects'), limit(100))),
    safeList(
      `classes/${classId}/attendance_records`,
      query(classCol(classId, 'attendance_records'), where('studentId', '==', studentId), limit(1000)),
    ),
    safeList(`classes/${classId}/assessments`, query(classCol(classId, 'assessments'), limit(300))),
    safeList(
      `classes/${classId}/marks`,
      query(classCol(classId, 'marks'), where('studentId', '==', studentId), limit(500)),
    ),
    safeList(`classes/${classId}/timetable_entries`, query(classCol(classId, 'timetable_entries'), limit(200))),
    safeList(`classes/${classId}/study_materials`, query(classCol(classId, 'study_materials'), limit(300))),
    safeList(
      `classes/${classId}/leave_applications`,
      query(classCol(classId, 'leave_applications'), where('studentUid', '==', user.id), limit(100)),
    ),
    safeList(
      `classes/${classId}/fee_records`,
      query(classCol(classId, 'fee_records'), where('studentId', '==', studentId), limit(100)),
    ),
    safeList(
      `classes/${classId}/fee_payments`,
      query(classCol(classId, 'fee_payments'), where('studentId', '==', studentId), limit(200)),
    ),
    safeList(`classes/${classId}/assignments`, query(classCol(classId, 'assignments'), limit(200))),
    safeList(
      `classes/${classId}/assignment_submissions`,
      query(classCol(classId, 'assignment_submissions'), where('studentUid', '==', user.id), limit(200)),
    ),
    safeList(`classes/${classId}/notifications`, query(classCol(classId, 'notifications'), limit(100))),
    safeList(`classes/${classId}/calendar_events`, query(classCol(classId, 'calendar_events'), limit(100))),
  ]);

  const subjectMap = new Map(subjectsDocs.map((s) => [s.id, s.data]));
  const assessmentMap = new Map(assessmentsDocs.map((a) => [a.id, a.data]));

  // Attendance: Overall & Subject-wise
  let totalConducted = 0;
  let totalAttended = 0;
  const attBySubject = new Map<string, { conducted: number; attended: number }>();

  for (const rec of attendanceDocs) {
    totalConducted += 1;
    const isPresent = rec.data.status === 'PRESENT';
    if (isPresent) totalAttended += 1;
    const sid = String(rec.data.subjectId);
    const cur = attBySubject.get(sid) || { conducted: 0, attended: 0 };
    cur.conducted += 1;
    if (isPresent) cur.attended += 1;
    attBySubject.set(sid, cur);
  }

  const overallCalc = calculateAttendanceMetrics(totalAttended, totalConducted, threshold);
  const overallAttendance = { ...overallCalc, threshold };

  const subjectAttendance: SubjectAttendanceSummary[] = subjectsDocs
    .map((s) => {
      const counts = attBySubject.get(s.id) || { conducted: 0, attended: 0 };
      const calc = calculateAttendanceMetrics(counts.attended, counts.conducted, threshold);
      return {
        subjectId: s.id,
        subjectCode: String(s.data.code),
        subjectName: String(s.data.name),
        facultyName: s.data.facultyName ? String(s.data.facultyName) : null,
        ...calc,
      };
    })
    .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));

  // Marks & Progress Charts
  const marks: MarkEntry[] = marksDocs
    .map((m) => {
      const assess = assessmentMap.get(String(m.data.assessmentId));
      const subj = subjectMap.get(String(m.data.subjectId));
      const maxMarks = Number(m.data.maxMarks || assess?.maxMarks || 100);
      const obtained = Number(m.data.marksObtained || 0);
      const pct = maxMarks > 0 ? Math.round((obtained / maxMarks) * 10000) / 100 : 0;
      return {
        id: m.id,
        assessmentId: String(m.data.assessmentId),
        assessmentTitle: String(assess?.title || 'Assessment'),
        assessmentType: (assess?.assessmentType || 'INTERNAL') as AssessmentType,
        semester: Number(assess?.semester || user.studentProfile?.semester || 1),
        subjectId: String(m.data.subjectId),
        subjectCode: String(subj?.code || 'SUBJ'),
        subjectName: String(subj?.name || 'Subject'),
        maxMarks,
        marksObtained: obtained,
        percentage: pct,
        grade: m.data.grade ? String(m.data.grade) : computeLetterGrade(obtained, maxMarks),
        remarks: m.data.remarks ? String(m.data.remarks) : null,
        recordedAt: tsToIso(m.data.createdAt),
        updatedAt: tsToIso(m.data.updatedAt),
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const semAgg = new Map<number, { sumPct: number; count: number }>();
  const subjAgg = new Map<
    string,
    { code: string; name: string; sumPct: number; count: number; intSum: number; intCount: number }
  >();

  for (const m of marks) {
    const sItem = semAgg.get(m.semester) || { sumPct: 0, count: 0 };
    sItem.sumPct += m.percentage;
    sItem.count += 1;
    semAgg.set(m.semester, sItem);

    const subjItem = subjAgg.get(m.subjectId) || {
      code: m.subjectCode,
      name: m.subjectName,
      sumPct: 0,
      count: 0,
      intSum: 0,
      intCount: 0,
    };
    subjItem.sumPct += m.percentage;
    subjItem.count += 1;
    if (m.assessmentType === 'INTERNAL') {
      subjItem.intSum += m.percentage;
      subjItem.intCount += 1;
    }
    subjAgg.set(m.subjectId, subjItem);
  }

  const semesterProgress = Array.from(semAgg.entries())
    .sort(([a], [b]) => a - b)
    .map(([sem, agg]) => ({
      semester: `Sem ${sem}`,
      percentage: Math.round((agg.sumPct / agg.count) * 100) / 100,
      assessments: agg.count,
    }));

  const subjectMarksChart = Array.from(subjAgg.values())
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((item) => ({
      subjectCode: item.code,
      subjectName: item.name,
      percentage: Math.round((item.sumPct / item.count) * 100) / 100,
      internalPercentage:
        item.intCount > 0 ? Math.round((item.intSum / item.intCount) * 100) / 100 : null,
    }));

  const timetable: TimetableEntry[] = timetableDocs.map((t) => ({
    id: t.id,
    classId,
    subjectId: t.data.subjectId ? String(t.data.subjectId) : null,
    subjectCode: t.data.subjectCode ? String(t.data.subjectCode) : null,
    subjectName: t.data.subjectName ? String(t.data.subjectName) : null,
    facultyName: t.data.facultyName ? String(t.data.facultyName) : null,
    entryType: t.data.entryType as TimetableEntryType,
    dayOfWeek: t.data.dayOfWeek ? String(t.data.dayOfWeek) : null,
    examDate: t.data.examDate ? String(t.data.examDate) : null,
    startTime: String(t.data.startTime),
    endTime: String(t.data.endTime),
    room: String(t.data.room),
    notes: t.data.notes ? String(t.data.notes) : null,
  }));

  const studyMaterials: StudyMaterial[] = materialsDocs
    .map((m) => ({
      id: m.id,
      classId,
      subjectId: String(m.data.subjectId),
      subjectCode: String(m.data.subjectCode),
      subjectName: String(m.data.subjectName),
      uploadedBy: String(m.data.uploadedByUid),
      uploadedByName: String(m.data.uploadedByName),
      title: String(m.data.title),
      category: m.data.category as MaterialCategory,
      description: m.data.description ? String(m.data.description) : null,
      fileName: String(m.data.fileName),
      fileId: String(m.data.fileId),
      fileSize: Number(m.data.fileSize || 0),
      mimeType: String(m.data.mimeType || 'application/octet-stream'),
      createdAt: tsToIso(m.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const leaves: LeaveApplication[] = leavesDocs
    .map((l) => ({
      id: l.id,
      studentId: String(l.data.studentId),
      studentName: String(l.data.studentName),
      studentSrn: String(l.data.studentSrn),
      classId,
      startDate: String(l.data.startDate),
      endDate: String(l.data.endDate),
      reason: String(l.data.reason),
      documentName: l.data.documentName ? String(l.data.documentName) : null,
      documentFileId: l.data.documentFileId ? String(l.data.documentFileId) : null,
      status: l.data.status as LeaveStatus,
      adviserRemarks: l.data.adviserRemarks ? String(l.data.adviserRemarks) : null,
      reviewedByName: l.data.reviewedByName ? String(l.data.reviewedByName) : null,
      reviewedAt: l.data.reviewedAt ? String(l.data.reviewedAt) : null,
      createdAt: tsToIso(l.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const paymentsByFee = new Map<string, FeePayment[]>();
  for (const p of feePaymentsDocs) {
    const fid = String(p.data.feeRecordId);
    const list = paymentsByFee.get(fid) || [];
    list.push({
      id: p.id,
      feeRecordId: fid,
      amountPaid: Number(p.data.amountPaid || 0),
      paymentDate: String(p.data.paymentDate),
      paymentMethod: String(p.data.paymentMethod),
      transactionRef: p.data.transactionRef ? String(p.data.transactionRef) : null,
      receiptName: p.data.receiptName ? String(p.data.receiptName) : null,
      receiptFileId: p.data.receiptFileId ? String(p.data.receiptFileId) : null,
      createdAt: tsToIso(p.data.createdAt),
    });
    paymentsByFee.set(fid, list);
  }

  const fees: FeeRecord[] = feeRecordsDocs
    .map((f) => {
      const payments = (paymentsByFee.get(f.id) || []).sort((a, b) =>
        b.paymentDate.localeCompare(a.paymentDate),
      );
      const totalPayable = Number(f.data.totalPayable || 0);
      const totalPaid = payments.reduce((sum, p) => sum + p.amountPaid, 0);
      return {
        id: f.id,
        studentId: String(f.data.studentId),
        studentName: String(f.data.studentName),
        studentSrn: String(f.data.studentSrn),
        classId,
        semester: Number(f.data.semester || 1),
        academicYear: String(f.data.academicYear),
        feeTitle: String(f.data.feeTitle),
        totalPayable,
        totalPaid,
        pendingBalance: Math.max(0, totalPayable - totalPaid),
        dueDate: f.data.dueDate ? String(f.data.dueDate) : null,
        payments,
        createdAt: tsToIso(f.data.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const submissionByAssignment = new Map(
    submissionsDocs.map((s) => [
      String(s.data.assignmentId),
      {
        id: s.id,
        submissionText: s.data.submissionText ? String(s.data.submissionText) : null,
        fileName: s.data.fileName ? String(s.data.fileName) : null,
        fileId: s.data.fileId ? String(s.data.fileId) : null,
        submittedAt: tsToIso(s.data.updatedAt || s.data.createdAt),
        facultyRemarks: s.data.facultyRemarks ? String(s.data.facultyRemarks) : null,
      },
    ]),
  );

  const assignments: AssignmentItem[] = assignmentsDocs
    .map((a) => ({
      id: a.id,
      classId,
      subjectId: String(a.data.subjectId),
      subjectCode: String(a.data.subjectCode),
      subjectName: String(a.data.subjectName),
      facultyId: String(a.data.facultyUid),
      facultyName: String(a.data.facultyName),
      title: String(a.data.title),
      instructions: String(a.data.instructions),
      dueDate: String(a.data.dueDate),
      attachmentName: a.data.attachmentName ? String(a.data.attachmentName) : null,
      attachmentFileId: a.data.attachmentFileId ? String(a.data.attachmentFileId) : null,
      createdAt: tsToIso(a.data.createdAt),
      submission: submissionByAssignment.get(a.id) || null,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const notifications: NotificationItem[] = notificationsDocs
    .map((n) => ({
      id: n.id,
      classId,
      category: n.data.category as NotificationCategory,
      title: String(n.data.title),
      message: String(n.data.message),
      createdByName: String(n.data.createdByName),
      createdByRole: n.data.createdByRole as UserRole,
      createdAt: tsToIso(n.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const calendarEvents: AcademicCalendarEvent[] = calendarDocs
    .map((c) => ({
      id: c.id,
      classId,
      title: String(c.data.title),
      eventDate: String(c.data.eventDate),
      eventType: String(c.data.eventType),
      description: c.data.description ? String(c.data.description) : null,
      createdAt: tsToIso(c.data.createdAt),
    }))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  return {
    student: user,
    overallAttendance,
    subjectAttendance,
    marks,
    semesterProgress,
    subjectMarksChart,
    timetable,
    studyMaterials,
    leaves,
    fees,
    assignments,
    notifications,
    calendarEvents,
  };
}

export async function submitStudentLeave(
  user: AuthUser,
  payload: { startDate: string; endDate: string; reason: string; file?: File | null },
): Promise<void> {
  const classId = user.studentProfile?.classId;
  const studentId = user.recordId;
  if (!classId || !studentId) throw new Error('Student class assignment missing.');

  let documentName = '';
  let documentFileId = '';
  if (payload.file) {
    const uploaded = await uploadAcademicFile(payload.file, classId, 'LEAVE');
    documentName = uploaded.fileName;
    documentFileId = uploaded.fileId;
  }

  const leaveId = generateId('lv');
  try {
    await setDoc(classDoc(classId, 'leave_applications', leaveId), {
      classId,
      studentId,
      studentUid: user.id,
      studentName: user.fullName,
      studentSrn: user.studentProfile?.srn || user.loginId,
      startDate: payload.startDate,
      endDate: payload.endDate,
      reason: payload.reason.trim(),
      documentName,
      documentFileId,
      status: 'PENDING',
      adviserRemarks: '',
      reviewedByName: '',
      reviewedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/leave_applications/${leaveId}`);
  }
}

export async function submitStudentAssignment(
  user: AuthUser,
  assignment: AssignmentItem,
  payload: { submissionText: string; file?: File | null },
): Promise<void> {
  const classId = user.studentProfile?.classId;
  const studentId = user.recordId;
  if (!classId || !studentId) throw new Error('Student class assignment missing.');

  let fileName = assignment.submission?.fileName || '';
  let fileId = assignment.submission?.fileId || '';
  if (payload.file) {
    const uploaded = await uploadAcademicFile(payload.file, classId, 'ASSIGNMENT_SUBMISSION');
    fileName = uploaded.fileName;
    fileId = uploaded.fileId;
  }

  const submissionId = assignment.submission?.id || `${assignment.id}_${studentId}`;
  const ref = classDoc(classId, 'assignment_submissions', submissionId);

  try {
    if (assignment.submission?.id) {
      await updateDoc(ref, {
        submissionText: payload.submissionText.trim(),
        fileName,
        fileId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        classId,
        assignmentId: assignment.id,
        subjectId: assignment.subjectId,
        studentId,
        studentUid: user.id,
        studentName: user.fullName,
        studentSrn: user.studentProfile?.srn || user.loginId,
        submissionText: payload.submissionText.trim(),
        fileName,
        fileId,
        facultyRemarks: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      assignment.submission?.id ? OperationType.UPDATE : OperationType.CREATE,
      `classes/${classId}/assignment_submissions/${submissionId}`,
    );
  }
}

// ============================================================================
// CLASS ADVISER QUERIES & MUTATIONS
// ============================================================================

export async function fetchAdviserOverviewData(user: AuthUser): Promise<AdviserOverviewData> {
  const classId = user.adviserProfile?.classId;
  if (!classId) throw new Error('Adviser class assignment missing.');

  const safeList = async <T = DocumentData>(
    path: string,
    q: ReturnType<typeof query>,
  ): Promise<Array<{ id: string; data: T }>> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as T }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  let classSnap;
  try {
    classSnap = await getDoc(doc(db, 'classes', classId));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}`);
  }
  if (!classSnap.exists()) throw new Error('Assigned class record not found.');
  const cls = classSnap.data() as DocumentData;
  const threshold = Number(cls.attendanceThreshold || 75);

  const [
    subjectsDocs,
    studentsDocs,
    facultyDocs,
    sessionsDocs,
    attendanceDocs,
    marksDocs,
    timetableDocs,
    notificationsDocs,
    calendarDocs,
    leavesDocs,
    feeRecordsDocs,
    feePaymentsDocs,
  ] = await Promise.all([
    safeList(`classes/${classId}/subjects`, query(classCol(classId, 'subjects'), limit(100))),
    safeList(`classes/${classId}/students`, query(classCol(classId, 'students'), limit(300))),
    safeList(`classes/${classId}/faculty`, query(classCol(classId, 'faculty'), limit(100))),
    safeList(`classes/${classId}/attendance_sessions`, query(classCol(classId, 'attendance_sessions'), limit(500))),
    safeList(`classes/${classId}/attendance_records`, query(classCol(classId, 'attendance_records'), limit(2000))),
    safeList(`classes/${classId}/marks`, query(classCol(classId, 'marks'), limit(2000))),
    safeList(`classes/${classId}/timetable_entries`, query(classCol(classId, 'timetable_entries'), limit(200))),
    safeList(`classes/${classId}/notifications`, query(classCol(classId, 'notifications'), limit(100))),
    safeList(`classes/${classId}/calendar_events`, query(classCol(classId, 'calendar_events'), limit(100))),
    safeList(`classes/${classId}/leave_applications`, query(classCol(classId, 'leave_applications'), limit(200))),
    safeList(`classes/${classId}/fee_records`, query(classCol(classId, 'fee_records'), limit(300))),
    safeList(`classes/${classId}/fee_payments`, query(classCol(classId, 'fee_payments'), limit(500))),
  ]);

  // Aggregate student attendance and marks
  const attByStudent = new Map<string, { conducted: number; attended: number }>();
  const attBySubject = new Map<string, { conducted: number; attended: number }>();
  for (const r of attendanceDocs) {
    const stId = String(r.data.studentId);
    const sbId = String(r.data.subjectId);
    const present = r.data.status === 'PRESENT' ? 1 : 0;

    const st = attByStudent.get(stId) || { conducted: 0, attended: 0 };
    st.conducted += 1;
    st.attended += present;
    attByStudent.set(stId, st);

    const sb = attBySubject.get(sbId) || { conducted: 0, attended: 0 };
    sb.conducted += 1;
    sb.attended += present;
    attBySubject.set(sbId, sb);
  }

  const marksByStudent = new Map<string, { sumPct: number; count: number }>();
  for (const m of marksDocs) {
    const stId = String(m.data.studentId);
    const maxMarks = Number(m.data.maxMarks || 100);
    const obtained = Number(m.data.marksObtained || 0);
    const pct = maxMarks > 0 ? (obtained / maxMarks) * 100 : 0;
    const cur = marksByStudent.get(stId) || { sumPct: 0, count: 0 };
    cur.sumPct += pct;
    cur.count += 1;
    marksByStudent.set(stId, cur);
  }

  const students: AdviserStudentRow[] = studentsDocs
    .map((s) => {
      const att = attByStudent.get(s.id) || { conducted: 0, attended: 0 };
      const mk = marksByStudent.get(s.id);
      return {
        id: s.id,
        srn: String(s.data.srn),
        fullName: String(s.data.fullName),
        email: s.data.email ? String(s.data.email) : null,
        phone: s.data.phone ? String(s.data.phone) : null,
        department: String(s.data.department),
        semester: Number(s.data.semester || cls.semester),
        section: String(s.data.section || cls.section),
        academicStatus: String(s.data.academicStatus || 'Active'),
        guardianContact: s.data.guardianContact ? String(s.data.guardianContact) : null,
        isActive: s.data.isActive !== false,
        mustChangePassword: s.data.claimed !== true,
        createdAt: tsToIso(s.data.createdAt),
        attendance: calculateAttendanceMetrics(att.attended, att.conducted, threshold),
        marksSummary: {
          assessmentsCount: mk ? mk.count : 0,
          averagePercentage: mk && mk.count > 0 ? Math.round((mk.sumPct / mk.count) * 100) / 100 : null,
        },
      };
    })
    .sort((a, b) => a.srn.localeCompare(b.srn));

  const subjects: AdviserSubjectRow[] = subjectsDocs
    .map((s) => ({
      id: s.id,
      code: String(s.data.code),
      name: String(s.data.name),
      credits: Number(s.data.credits || 3),
      semester: Number(s.data.semester || cls.semester),
      facultyId: s.data.facultyId ? String(s.data.facultyId) : null,
      facultyName: s.data.facultyName ? String(s.data.facultyName) : null,
      facultyEmployeeId: s.data.facultyEmployeeId ? String(s.data.facultyEmployeeId) : null,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const faculty: AdviserFacultyRow[] = facultyDocs
    .map((f) => ({
      id: f.id,
      fullName: String(f.data.fullName),
      email: f.data.email ? String(f.data.email) : null,
      loginId: String(f.data.email || ''),
      phone: f.data.phone ? String(f.data.phone) : null,
      employeeId: String(f.data.employeeId),
      department: String(f.data.department),
      designation: String(f.data.designation || 'Assistant Professor'),
      isActive: f.data.isActive !== false,
      mustChangePassword: f.data.claimed !== true,
      subjectId: String(f.data.subjectId),
      subjectCode: String(f.data.subjectCode),
      subjectName: String(f.data.subjectName),
      createdAt: tsToIso(f.data.createdAt),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const sessionsBySubj = new Map<string, number>();
  for (const sess of sessionsDocs) {
    const sbId = String(sess.data.subjectId);
    sessionsBySubj.set(sbId, (sessionsBySubj.get(sbId) || 0) + 1);
  }

  const subjectAttendanceReport = subjects.map((subj) => {
    const agg = attBySubject.get(subj.id);
    const sessionsConducted = sessionsBySubj.get(subj.id) || 0;
    const avg =
      agg && agg.conducted > 0 ? Math.round((agg.attended / agg.conducted) * 10000) / 100 : null;
    return {
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectName: subj.name,
      sessionsConducted,
      averageAttendance: avg,
    };
  });

  const timetable: TimetableEntry[] = timetableDocs.map((t) => ({
    id: t.id,
    classId,
    subjectId: t.data.subjectId ? String(t.data.subjectId) : null,
    subjectCode: t.data.subjectCode ? String(t.data.subjectCode) : null,
    subjectName: t.data.subjectName ? String(t.data.subjectName) : null,
    facultyName: t.data.facultyName ? String(t.data.facultyName) : null,
    entryType: t.data.entryType as TimetableEntryType,
    dayOfWeek: t.data.dayOfWeek ? String(t.data.dayOfWeek) : null,
    examDate: t.data.examDate ? String(t.data.examDate) : null,
    startTime: String(t.data.startTime),
    endTime: String(t.data.endTime),
    room: String(t.data.room),
    notes: t.data.notes ? String(t.data.notes) : null,
  }));

  const notifications: NotificationItem[] = notificationsDocs
    .map((n) => ({
      id: n.id,
      classId,
      category: n.data.category as NotificationCategory,
      title: String(n.data.title),
      message: String(n.data.message),
      createdByName: String(n.data.createdByName),
      createdByRole: n.data.createdByRole as UserRole,
      createdAt: tsToIso(n.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const calendarEvents: AcademicCalendarEvent[] = calendarDocs
    .map((c) => ({
      id: c.id,
      classId,
      title: String(c.data.title),
      eventDate: String(c.data.eventDate),
      eventType: String(c.data.eventType),
      description: c.data.description ? String(c.data.description) : null,
      createdAt: tsToIso(c.data.createdAt),
    }))
    .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  const leaves: LeaveApplication[] = leavesDocs
    .map((l) => ({
      id: l.id,
      studentId: String(l.data.studentId),
      studentName: String(l.data.studentName),
      studentSrn: String(l.data.studentSrn),
      classId,
      startDate: String(l.data.startDate),
      endDate: String(l.data.endDate),
      reason: String(l.data.reason),
      documentName: l.data.documentName ? String(l.data.documentName) : null,
      documentFileId: l.data.documentFileId ? String(l.data.documentFileId) : null,
      status: l.data.status as LeaveStatus,
      adviserRemarks: l.data.adviserRemarks ? String(l.data.adviserRemarks) : null,
      reviewedByName: l.data.reviewedByName ? String(l.data.reviewedByName) : null,
      reviewedAt: l.data.reviewedAt ? String(l.data.reviewedAt) : null,
      createdAt: tsToIso(l.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const paymentsByFee = new Map<string, FeePayment[]>();
  for (const p of feePaymentsDocs) {
    const fid = String(p.data.feeRecordId);
    const list = paymentsByFee.get(fid) || [];
    list.push({
      id: p.id,
      feeRecordId: fid,
      amountPaid: Number(p.data.amountPaid || 0),
      paymentDate: String(p.data.paymentDate),
      paymentMethod: String(p.data.paymentMethod),
      transactionRef: p.data.transactionRef ? String(p.data.transactionRef) : null,
      receiptName: p.data.receiptName ? String(p.data.receiptName) : null,
      receiptFileId: p.data.receiptFileId ? String(p.data.receiptFileId) : null,
      createdAt: tsToIso(p.data.createdAt),
    });
    paymentsByFee.set(fid, list);
  }

  const fees: FeeRecord[] = feeRecordsDocs
    .map((f) => {
      const payments = (paymentsByFee.get(f.id) || []).sort((a, b) =>
        b.paymentDate.localeCompare(a.paymentDate),
      );
      const totalPayable = Number(f.data.totalPayable || 0);
      const totalPaid = payments.reduce((sum, p) => sum + p.amountPaid, 0);
      return {
        id: f.id,
        studentId: String(f.data.studentId),
        studentName: String(f.data.studentName),
        studentSrn: String(f.data.studentSrn),
        classId,
        semester: Number(f.data.semester || cls.semester),
        academicYear: String(f.data.academicYear),
        feeTitle: String(f.data.feeTitle),
        totalPayable,
        totalPaid,
        pendingBalance: Math.max(0, totalPayable - totalPaid),
        dueDate: f.data.dueDate ? String(f.data.dueDate) : null,
        payments,
        createdAt: tsToIso(f.data.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    classInfo: {
      id: classId,
      name: String(cls.name),
      department: String(cls.department),
      semester: Number(cls.semester),
      section: String(cls.section),
      academicYear: String(cls.academicYear),
      attendanceThreshold: threshold,
    },
    subjects,
    students,
    faculty,
    timetable,
    notifications,
    calendarEvents,
    leaves,
    fees,
    subjectAttendanceReport,
  };
}

export async function updateAdviserClassConfig(
  classId: string,
  payload: {
    name: string;
    department: string;
    semester: number;
    section: string;
    academicYear: string;
    attendanceThreshold: number;
  },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'classes', classId), {
      name: payload.name.trim(),
      department: payload.department.trim(),
      semester: Math.min(12, Math.max(1, Math.floor(Number(payload.semester)))),
      section: payload.section.trim().toUpperCase(),
      academicYear: payload.academicYear.trim(),
      attendanceThreshold: Math.min(100, Math.max(50, Number(payload.attendanceThreshold))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}`);
  }
}

export async function createAdviserStudent(
  adviserUid: string,
  classInfo: AdviserOverviewData['classInfo'],
  existingSrns: string[],
  payload: {
    srn: string;
    fullName: string;
    email?: string;
    phone?: string;
    guardianContact?: string;
    department?: string;
    semester?: number;
    section?: string;
    academicStatus?: string;
    temporaryPassword?: string;
  },
): Promise<{ srn: string; activationCode: string }> {
  const srn = payload.srn.trim().toUpperCase();
  if (existingSrns.some((s) => s.toUpperCase() === srn)) {
    throw new Error(`A student with SRN ${srn} already exists in this class.`);
  }

  const activationCode = (payload.temporaryPassword?.trim() || generateActivationCode()).toUpperCase();
  if (activationCode.length < 6) {
    throw new Error('Temporary activation code must be at least 6 characters.');
  }

  const studentId = generateReadableId([srn, payload.fullName], 'stu');
  const claimId = await computeClaimHash('STUDENT', srn, activationCode);

  const batch = writeBatch(db);
  batch.set(classDoc(classInfo.id, 'students', studentId), {
    classId: classInfo.id,
    srn,
    fullName: payload.fullName.trim(),
    email: (payload.email || '').trim().toLowerCase(),
    phone: (payload.phone || '').trim(),
    guardianContact: (payload.guardianContact || '').trim(),
    department: (payload.department || classInfo.department).trim(),
    semester: Math.min(12, Math.max(1, Math.floor(Number(payload.semester || classInfo.semester)))),
    section: (payload.section || classInfo.section).trim().toUpperCase(),
    academicStatus: (payload.academicStatus || 'Active').trim(),
    isActive: true,
    authUid: '',
    claimed: false,
    claimId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'account_claims', claimId), {
    classId: classInfo.id,
    recordId: studentId,
    role: 'STUDENT',
    subjectId: '',
    loginId: srn,
    fullName: payload.fullName.trim(),
    adviserUid,
    claimed: false,
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classInfo.id}/students/${studentId}`);
  }
  return { srn, activationCode };
}

export async function updateAdviserStudent(
  classId: string,
  studentId: string,
  payload: {
    fullName?: string;
    email?: string;
    phone?: string;
    guardianContact?: string;
    academicStatus?: string;
    isActive?: boolean;
  },
): Promise<void> {
  const studentRef = classDoc(classId, 'students', studentId);
  let snap;
  try {
    snap = await getDoc(studentRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}/students/${studentId}`);
  }
  if (!snap.exists()) throw new Error('Student record not found.');
  const current = snap.data() as DocumentData;

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.fullName !== undefined) updates.fullName = payload.fullName.trim();
  if (payload.email !== undefined) updates.email = payload.email.trim().toLowerCase();
  if (payload.phone !== undefined) updates.phone = payload.phone.trim();
  if (payload.guardianContact !== undefined) updates.guardianContact = payload.guardianContact.trim();
  if (payload.academicStatus !== undefined) updates.academicStatus = payload.academicStatus.trim();
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  const batch = writeBatch(db);
  batch.update(studentRef, updates);

  const authUid = String(current.authUid || '');
  if (authUid && (payload.isActive !== undefined || payload.fullName !== undefined)) {
    const memberUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.isActive !== undefined) memberUpdates.isActive = payload.isActive;
    if (payload.fullName !== undefined) memberUpdates.fullName = payload.fullName.trim();
    batch.update(classDoc(classId, 'members', authUid), memberUpdates);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}/students/${studentId}`);
  }
}

export async function resetAdviserStudentActivation(
  adviserUid: string,
  classId: string,
  studentId: string,
): Promise<{ loginId: string; activationCode: string }> {
  const studentRef = classDoc(classId, 'students', studentId);
  let snap;
  try {
    snap = await getDoc(studentRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}/students/${studentId}`);
  }
  if (!snap.exists()) throw new Error('Student record not found.');
  const st = snap.data() as DocumentData;

  const srn = String(st.srn);
  const activationCode = generateActivationCode();
  const newClaimId = await computeClaimHash('STUDENT', srn, activationCode);

  const batch = writeBatch(db);
  batch.set(doc(db, 'account_claims', newClaimId), {
    classId,
    recordId: studentId,
    role: 'STUDENT',
    subjectId: '',
    loginId: srn,
    fullName: String(st.fullName),
    adviserUid,
    claimed: false,
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (st.authUid) {
    batch.delete(classDoc(classId, 'members', String(st.authUid)));
  }

  batch.update(studentRef, {
    authUid: '',
    claimed: false,
    claimId: newClaimId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}/students/${studentId}`);
  }
  return { loginId: srn, activationCode };
}

export async function createAdviserSubject(
  classId: string,
  payload: { code: string; name: string; credits: number; semester: number },
): Promise<void> {
  const subjectId = generateReadableId([payload.code.toUpperCase(), payload.name], 'sub');
  try {
    await setDoc(classDoc(classId, 'subjects', subjectId), {
      classId,
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      credits: Math.min(10, Math.max(1, Math.floor(Number(payload.credits) || 3))),
      semester: Math.min(12, Math.max(1, Math.floor(Number(payload.semester) || 1))),
      facultyId: '',
      facultyName: '',
      facultyEmployeeId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/subjects/${subjectId}`);
  }
}

export async function deleteAdviserSubject(classId: string, subjectId: string): Promise<void> {
  try {
    await deleteDoc(classDoc(classId, 'subjects', subjectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}/subjects/${subjectId}`);
  }
}

export async function createAdviserFaculty(
  adviserUid: string,
  classInfo: AdviserOverviewData['classInfo'],
  subject: AdviserSubjectRow,
  existingFacultyEmails: string[],
  payload: {
    fullName: string;
    email: string;
    employeeId: string;
    phone?: string;
    designation?: string;
    department?: string;
    temporaryPassword?: string;
  },
): Promise<{ email: string; activationCode: string }> {
  const email = payload.email.trim().toLowerCase();
  if (existingFacultyEmails.some((e) => e.toLowerCase() === email)) {
    throw new Error('A Subject Faculty account with this email already exists in this class.');
  }
  if (subject.facultyId) {
    throw new Error(
      `Subject ${subject.code} already has an assigned faculty member (${subject.facultyName}).`,
    );
  }

  const activationCode = (payload.temporaryPassword?.trim() || generateActivationCode()).toUpperCase();
  if (activationCode.length < 6) {
    throw new Error('Temporary activation code must be at least 6 characters.');
  }

  const facultyId = generateReadableId([payload.employeeId, payload.fullName], 'fac');
  const claimId = await computeClaimHash('SUBJECT_FACULTY', email, activationCode);

  const batch = writeBatch(db);
  batch.set(classDoc(classInfo.id, 'faculty', facultyId), {
    classId: classInfo.id,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    fullName: payload.fullName.trim(),
    email,
    employeeId: payload.employeeId.trim(),
    phone: (payload.phone || '').trim(),
    designation: (payload.designation || 'Assistant Professor').trim(),
    department: (payload.department || classInfo.department).trim(),
    isActive: true,
    authUid: '',
    claimed: false,
    claimId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(classDoc(classInfo.id, 'subjects', subject.id), {
    facultyId,
    facultyName: payload.fullName.trim(),
    facultyEmployeeId: payload.employeeId.trim(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'account_claims', claimId), {
    classId: classInfo.id,
    recordId: facultyId,
    role: 'SUBJECT_FACULTY',
    subjectId: subject.id,
    loginId: email,
    fullName: payload.fullName.trim(),
    adviserUid,
    claimed: false,
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classInfo.id}/faculty/${facultyId}`);
  }
  return { email, activationCode };
}

export async function updateAdviserFaculty(
  classId: string,
  facultyId: string,
  subjects: AdviserSubjectRow[],
  payload: {
    fullName?: string;
    phone?: string;
    designation?: string;
    subjectId?: string;
    isActive?: boolean;
  },
): Promise<void> {
  const facultyRef = classDoc(classId, 'faculty', facultyId);
  let snap;
  try {
    snap = await getDoc(facultyRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}/faculty/${facultyId}`);
  }
  if (!snap.exists()) throw new Error('Faculty record not found.');
  const current = snap.data() as DocumentData;

  const batch = writeBatch(db);
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (payload.fullName !== undefined) updates.fullName = payload.fullName.trim();
  if (payload.phone !== undefined) updates.phone = payload.phone.trim();
  if (payload.designation !== undefined) updates.designation = payload.designation.trim();
  if (payload.isActive !== undefined) updates.isActive = payload.isActive;

  let nextSubjectId = String(current.subjectId);
  if (payload.subjectId && payload.subjectId !== current.subjectId) {
    const newSubj = subjects.find((s) => s.id === payload.subjectId);
    if (!newSubj) throw new Error('Target subject not found.');
    if (newSubj.facultyId && newSubj.facultyId !== facultyId) {
      throw new Error(`Subject ${newSubj.code} is already assigned to ${newSubj.facultyName}.`);
    }
    updates.subjectId = newSubj.id;
    updates.subjectCode = newSubj.code;
    updates.subjectName = newSubj.name;
    nextSubjectId = newSubj.id;

    // Clear previous subject's faculty link
    if (current.subjectId) {
      batch.update(classDoc(classId, 'subjects', String(current.subjectId)), {
        facultyId: '',
        facultyName: '',
        facultyEmployeeId: '',
        updatedAt: serverTimestamp(),
      });
    }
    // Set new subject's faculty link
    batch.update(classDoc(classId, 'subjects', newSubj.id), {
      facultyId,
      facultyName: String(payload.fullName?.trim() || current.fullName),
      facultyEmployeeId: String(current.employeeId),
      updatedAt: serverTimestamp(),
    });
  } else if (payload.fullName !== undefined && current.subjectId) {
    batch.update(classDoc(classId, 'subjects', String(current.subjectId)), {
      facultyName: payload.fullName.trim(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(facultyRef, updates);

  const authUid = String(current.authUid || '');
  if (authUid) {
    const memberUpdates: Record<string, unknown> = {
      subjectId: nextSubjectId,
      updatedAt: serverTimestamp(),
    };
    if (payload.isActive !== undefined) memberUpdates.isActive = payload.isActive;
    if (payload.fullName !== undefined) memberUpdates.fullName = payload.fullName.trim();
    batch.update(classDoc(classId, 'members', authUid), memberUpdates);
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}/faculty/${facultyId}`);
  }
}

export async function resetAdviserFacultyActivation(
  adviserUid: string,
  classId: string,
  facultyId: string,
): Promise<{ loginId: string; activationCode: string }> {
  const facultyRef = classDoc(classId, 'faculty', facultyId);
  let snap;
  try {
    snap = await getDoc(facultyRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${classId}/faculty/${facultyId}`);
  }
  if (!snap.exists()) throw new Error('Faculty record not found.');
  const fac = snap.data() as DocumentData;

  const email = String(fac.email).toLowerCase();
  const activationCode = generateActivationCode();
  const newClaimId = await computeClaimHash('SUBJECT_FACULTY', email, activationCode);

  const batch = writeBatch(db);
  batch.set(doc(db, 'account_claims', newClaimId), {
    classId,
    recordId: facultyId,
    role: 'SUBJECT_FACULTY',
    subjectId: String(fac.subjectId),
    loginId: email,
    fullName: String(fac.fullName),
    adviserUid,
    claimed: false,
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (fac.authUid) {
    batch.delete(classDoc(classId, 'members', String(fac.authUid)));
  }

  batch.update(facultyRef, {
    authUid: '',
    claimed: false,
    claimId: newClaimId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}/faculty/${facultyId}`);
  }
  return { loginId: email, activationCode };
}

export async function addAdviserTimetableEntry(
  classId: string,
  subject: AdviserSubjectRow | null,
  payload: {
    entryType: TimetableEntryType;
    dayOfWeek?: string;
    examDate?: string;
    startTime: string;
    endTime: string;
    room: string;
    notes?: string;
  },
): Promise<void> {
  const entryId = generateId('tt');
  try {
    await setDoc(classDoc(classId, 'timetable_entries', entryId), {
      classId,
      subjectId: subject?.id || '',
      subjectCode: subject?.code || '',
      subjectName: subject?.name || '',
      facultyName: subject?.facultyName || '',
      entryType: payload.entryType,
      dayOfWeek: payload.entryType === 'EXAM' ? '' : (payload.dayOfWeek || 'Monday'),
      examDate: payload.entryType === 'EXAM' ? (payload.examDate || '') : '',
      startTime: payload.startTime.trim(),
      endTime: payload.endTime.trim(),
      room: payload.room.trim(),
      notes: (payload.notes || '').trim(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/timetable_entries/${entryId}`);
  }
}

export async function deleteAdviserTimetableEntry(classId: string, entryId: string): Promise<void> {
  try {
    await deleteDoc(classDoc(classId, 'timetable_entries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}/timetable_entries/${entryId}`);
  }
}

export async function publishClassNotification(
  user: AuthUser,
  classId: string,
  payload: { category: NotificationCategory; title: string; message: string },
): Promise<void> {
  const id = generateId('ntf');
  try {
    await setDoc(classDoc(classId, 'notifications', id), {
      classId,
      category: payload.category,
      title: payload.title.trim(),
      message: payload.message.trim(),
      createdByUid: user.id,
      createdByName: user.fullName,
      createdByRole: user.role === 'CLASS_ADVISER' ? 'CLASS_ADVISER' : 'SUBJECT_FACULTY',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/notifications/${id}`);
  }
}

export async function deleteClassNotification(classId: string, id: string): Promise<void> {
  try {
    await deleteDoc(classDoc(classId, 'notifications', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}/notifications/${id}`);
  }
}

export async function addAdviserCalendarEvent(
  user: AuthUser,
  classId: string,
  payload: { title: string; eventDate: string; eventType: string; description?: string },
): Promise<void> {
  const id = generateId('cal');
  try {
    await setDoc(classDoc(classId, 'calendar_events', id), {
      classId,
      title: payload.title.trim(),
      eventDate: payload.eventDate,
      eventType: payload.eventType.trim() || 'Academic',
      description: (payload.description || '').trim(),
      createdByUid: user.id,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/calendar_events/${id}`);
  }
}

export async function deleteAdviserCalendarEvent(classId: string, id: string): Promise<void> {
  try {
    await deleteDoc(classDoc(classId, 'calendar_events', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classId}/calendar_events/${id}`);
  }
}

export async function decideLeaveApplication(
  user: AuthUser,
  classId: string,
  leaveId: string,
  decision: 'APPROVED' | 'REJECTED',
  adviserRemarks: string,
): Promise<void> {
  try {
    await updateDoc(classDoc(classId, 'leave_applications', leaveId), {
      status: decision,
      adviserRemarks: adviserRemarks.trim(),
      reviewedByName: user.fullName,
      reviewedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}/leave_applications/${leaveId}`);
  }
}

export async function createAdviserFeeRecord(
  user: AuthUser,
  classId: string,
  student: AdviserStudentRow,
  payload: {
    semester: number;
    academicYear: string;
    feeTitle: string;
    totalPayable: number;
    dueDate?: string;
  },
): Promise<void> {
  const feeId = generateId('fee');
  try {
    await setDoc(classDoc(classId, 'fee_records', feeId), {
      classId,
      studentId: student.id,
      studentUid: '',
      studentName: student.fullName,
      studentSrn: student.srn,
      semester: Math.min(12, Math.max(1, Math.floor(Number(payload.semester)))),
      academicYear: payload.academicYear.trim(),
      feeTitle: payload.feeTitle.trim(),
      totalPayable: Number(payload.totalPayable),
      dueDate: (payload.dueDate || '').trim(),
      createdByUid: user.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/fee_records/${feeId}`);
  }
}

export async function recordAdviserFeePayment(
  user: AuthUser,
  classId: string,
  fee: FeeRecord,
  payload: {
    amountPaid: number;
    paymentDate: string;
    paymentMethod: string;
    transactionRef?: string;
    receipt?: File | null;
  },
): Promise<void> {
  let receiptName = '';
  let receiptFileId = '';
  if (payload.receipt) {
    const uploaded = await uploadAcademicFile(payload.receipt, classId, 'FEE_RECEIPT');
    receiptName = uploaded.fileName;
    receiptFileId = uploaded.fileId;
  }

  const paymentId = generateId('pay');
  try {
    await setDoc(classDoc(classId, 'fee_payments', paymentId), {
      classId,
      feeRecordId: fee.id,
      studentId: fee.studentId,
      studentUid: '',
      amountPaid: Number(payload.amountPaid),
      paymentDate: payload.paymentDate,
      paymentMethod: payload.paymentMethod.trim(),
      transactionRef: (payload.transactionRef || '').trim(),
      receiptName,
      receiptFileId,
      recordedByUid: user.id,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${classId}/fee_payments/${paymentId}`);
  }
}

// ============================================================================
// SUBJECT FACULTY QUERIES & MUTATIONS (STRICTLY SCOPED TO 1 SUBJECT + 1 CLASS)
// ============================================================================

export async function fetchFacultyWorkspaceData(user: AuthUser): Promise<FacultyWorkspaceData> {
  const assignment = user.facultyProfile?.assignment;
  if (!assignment) {
    throw new Error('No subject and class assignment is active for this faculty account.');
  }
  const { classId, subjectId, attendanceThreshold } = assignment;

  const safeList = async <T = DocumentData>(
    path: string,
    q: ReturnType<typeof query>,
  ): Promise<Array<{ id: string; data: T }>> => {
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as T }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [
    studentsDocs,
    sessionsDocs,
    attendanceDocs,
    assessmentsDocs,
    marksDocs,
    materialsDocs,
    assignmentsDocs,
    submissionsDocs,
  ] = await Promise.all([
    safeList(`classes/${classId}/students`, query(classCol(classId, 'students'), limit(300))),
    safeList(
      `classes/${classId}/attendance_sessions`,
      query(classCol(classId, 'attendance_sessions'), where('subjectId', '==', subjectId), limit(300)),
    ),
    safeList(
      `classes/${classId}/attendance_records`,
      query(classCol(classId, 'attendance_records'), where('subjectId', '==', subjectId), limit(2000)),
    ),
    safeList(
      `classes/${classId}/assessments`,
      query(classCol(classId, 'assessments'), where('subjectId', '==', subjectId), limit(200)),
    ),
    safeList(
      `classes/${classId}/marks`,
      query(classCol(classId, 'marks'), where('subjectId', '==', subjectId), limit(2000)),
    ),
    safeList(
      `classes/${classId}/study_materials`,
      query(classCol(classId, 'study_materials'), where('subjectId', '==', subjectId), limit(200)),
    ),
    safeList(
      `classes/${classId}/assignments`,
      query(classCol(classId, 'assignments'), where('subjectId', '==', subjectId), limit(200)),
    ),
    safeList(
      `classes/${classId}/assignment_submissions`,
      query(classCol(classId, 'assignment_submissions'), where('subjectId', '==', subjectId), limit(1000)),
    ),
  ]);

  // Group attendance records by student & session
  const attByStudent = new Map<string, { conducted: number; attended: number }>();
  const recordsBySession = new Map<string, Array<{ studentId: string; status: AttendanceStatus }>>();

  for (const r of attendanceDocs) {
    const stId = String(r.data.studentId);
    const sessId = String(r.data.sessionId);
    const status = r.data.status as AttendanceStatus;

    const st = attByStudent.get(stId) || { conducted: 0, attended: 0 };
    st.conducted += 1;
    if (status === 'PRESENT') st.attended += 1;
    attByStudent.set(stId, st);

    const list = recordsBySession.get(sessId) || [];
    list.push({ studentId: stId, status });
    recordsBySession.set(sessId, list);
  }

  const students: FacultyStudentItem[] = studentsDocs
    .filter((s) => s.data.isActive !== false)
    .map((s) => {
      const att = attByStudent.get(s.id) || { conducted: 0, attended: 0 };
      return {
        id: s.id,
        fullName: String(s.data.fullName),
        srn: String(s.data.srn),
        academicStatus: String(s.data.academicStatus || 'Active'),
        attendance: calculateAttendanceMetrics(att.attended, att.conducted, attendanceThreshold),
      };
    })
    .sort((a, b) => a.srn.localeCompare(b.srn));

  const sessions: FacultyAttendanceSession[] = sessionsDocs
    .map((s) => ({
      id: s.id,
      sessionDate: String(s.data.sessionDate),
      sessionSlot: String(s.data.sessionSlot),
      topic: s.data.topic ? String(s.data.topic) : null,
      createdAt: tsToIso(s.data.createdAt),
      presentCount: Number(s.data.presentCount || 0),
      totalCount: Number(s.data.totalCount || 0),
      records: recordsBySession.get(s.id) || [],
    }))
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.createdAt.localeCompare(a.createdAt));

  const marksByAssessment = new Map<string, FacultyAssessment['marks']>();
  for (const m of marksDocs) {
    const aId = String(m.data.assessmentId);
    const list = marksByAssessment.get(aId) || [];
    list.push({
      id: m.id,
      studentId: String(m.data.studentId),
      marksObtained: Number(m.data.marksObtained || 0),
      grade: m.data.grade ? String(m.data.grade) : null,
      remarks: m.data.remarks ? String(m.data.remarks) : null,
      updatedAt: tsToIso(m.data.updatedAt),
    });
    marksByAssessment.set(aId, list);
  }

  const assessments: FacultyAssessment[] = assessmentsDocs
    .map((a) => ({
      id: a.id,
      title: String(a.data.title),
      assessmentType: a.data.assessmentType as AssessmentType,
      semester: Number(a.data.semester || assignment.semester),
      maxMarks: Number(a.data.maxMarks || 100),
      entryDeadline: a.data.entryDeadline ? String(a.data.entryDeadline) : null,
      createdAt: tsToIso(a.data.createdAt),
      marks: marksByAssessment.get(a.id) || [],
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const materials: FacultyMaterial[] = materialsDocs
    .map((m) => ({
      id: m.id,
      title: String(m.data.title),
      category: m.data.category as MaterialCategory,
      description: m.data.description ? String(m.data.description) : null,
      fileName: String(m.data.fileName),
      fileId: String(m.data.fileId),
      fileSize: Number(m.data.fileSize || 0),
      mimeType: String(m.data.mimeType || 'application/octet-stream'),
      uploadedBy: String(m.data.uploadedByUid),
      createdAt: tsToIso(m.data.createdAt),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const subsByAssignment = new Map<string, FacultyAssignment['submissions']>();
  for (const sub of submissionsDocs) {
    const aId = String(sub.data.assignmentId);
    const list = subsByAssignment.get(aId) || [];
    list.push({
      id: sub.id,
      studentId: String(sub.data.studentId),
      studentName: String(sub.data.studentName),
      studentSrn: String(sub.data.studentSrn),
      submissionText: sub.data.submissionText ? String(sub.data.submissionText) : null,
      fileName: sub.data.fileName ? String(sub.data.fileName) : null,
      fileId: sub.data.fileId ? String(sub.data.fileId) : null,
      submittedAt: tsToIso(sub.data.updatedAt || sub.data.createdAt),
      facultyRemarks: sub.data.facultyRemarks ? String(sub.data.facultyRemarks) : null,
    });
    subsByAssignment.set(aId, list);
  }

  const assignments: FacultyAssignment[] = assignmentsDocs
    .map((a) => ({
      id: a.id,
      title: String(a.data.title),
      instructions: String(a.data.instructions),
      dueDate: String(a.data.dueDate),
      attachmentName: a.data.attachmentName ? String(a.data.attachmentName) : null,
      attachmentFileId: a.data.attachmentFileId ? String(a.data.attachmentFileId) : null,
      createdAt: tsToIso(a.data.createdAt),
      submissions: (subsByAssignment.get(a.id) || []).sort((x, y) =>
        x.studentSrn.localeCompare(y.studentSrn),
      ),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    scope: {
      classId: assignment.classId,
      className: assignment.className,
      department: assignment.classDepartment,
      semester: assignment.semester,
      section: assignment.section,
      academicYear: assignment.academicYear,
      attendanceThreshold: assignment.attendanceThreshold,
      subjectId: assignment.subjectId,
      subjectCode: assignment.subjectCode,
      subjectName: assignment.subjectName,
      credits: assignment.credits,
    },
    students,
    sessions,
    assessments,
    materials,
    assignments,
  };
}

export async function recordFacultyAttendanceSession(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  payload: {
    sessionDate: string;
    sessionSlot: string;
    topic?: string;
    records: Array<{ studentId: string; status: AttendanceStatus }>;
  },
): Promise<void> {
  const sessionId = generateId('att');
  const presentCount = payload.records.filter((r) => r.status === 'PRESENT').length;
  const totalCount = payload.records.length;

  const batch = writeBatch(db);
  batch.set(classDoc(scope.classId, 'attendance_sessions', sessionId), {
    classId: scope.classId,
    subjectId: scope.subjectId,
    facultyUid: user.id,
    sessionDate: payload.sessionDate,
    sessionSlot: payload.sessionSlot.trim(),
    topic: (payload.topic || '').trim(),
    presentCount,
    totalCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const rec of payload.records) {
    const recId = `${sessionId}_${rec.studentId}`;
    batch.set(classDoc(scope.classId, 'attendance_records', recId), {
      classId: scope.classId,
      sessionId,
      subjectId: scope.subjectId,
      studentId: rec.studentId,
      studentUid: '',
      status: rec.status,
      markedByUid: user.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `classes/${scope.classId}/attendance_sessions/${sessionId}`,
    );
  }
}

export async function updateFacultyAttendanceSession(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  session: FacultyAttendanceSession,
  payload: {
    sessionDate: string;
    sessionSlot: string;
    topic?: string;
    records: Array<{ studentId: string; status: AttendanceStatus }>;
  },
): Promise<void> {
  const presentCount = payload.records.filter((r) => r.status === 'PRESENT').length;
  const totalCount = payload.records.length;
  const existingSet = new Set(session.records.map((r) => r.studentId));

  const batch = writeBatch(db);
  batch.update(classDoc(scope.classId, 'attendance_sessions', session.id), {
    sessionDate: payload.sessionDate,
    sessionSlot: payload.sessionSlot.trim(),
    topic: (payload.topic || '').trim(),
    presentCount,
    totalCount,
    updatedAt: serverTimestamp(),
  });

  for (const rec of payload.records) {
    const recId = `${session.id}_${rec.studentId}`;
    const ref = classDoc(scope.classId, 'attendance_records', recId);
    if (existingSet.has(rec.studentId)) {
      batch.update(ref, {
        status: rec.status,
        markedByUid: user.id,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        classId: scope.classId,
        sessionId: session.id,
        subjectId: scope.subjectId,
        studentId: rec.studentId,
        studentUid: '',
        status: rec.status,
        markedByUid: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `classes/${scope.classId}/attendance_sessions/${session.id}`,
    );
  }
}

export async function createFacultyAssessment(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  payload: {
    title: string;
    assessmentType: AssessmentType;
    semester: number;
    maxMarks: number;
    entryDeadline?: string;
  },
): Promise<{ id: string }> {
  const id = generateId('asm');
  try {
    await setDoc(classDoc(scope.classId, 'assessments', id), {
      classId: scope.classId,
      subjectId: scope.subjectId,
      facultyUid: user.id,
      title: payload.title.trim(),
      assessmentType: payload.assessmentType,
      semester: Math.min(12, Math.max(1, Math.floor(Number(payload.semester || scope.semester)))),
      maxMarks: Number(payload.maxMarks),
      entryDeadline: (payload.entryDeadline || '').trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `classes/${scope.classId}/assessments/${id}`);
  }
  return { id };
}

export async function saveFacultyAssessmentMarks(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  assessment: FacultyAssessment,
  entries: Array<{ studentId: string; marksObtained: number; remarks?: string }>,
): Promise<void> {
  if (assessment.entryDeadline) {
    const deadlineMs = Date.parse(assessment.entryDeadline);
    if (!Number.isNaN(deadlineMs) && Date.now() > deadlineMs) {
      throw new Error('The mark entry deadline for this assessment has passed.');
    }
  }

  const existingMap = new Map(assessment.marks.map((m) => [m.studentId, m.id]));
  const batch = writeBatch(db);

  for (const entry of entries) {
    const obtained = Number(entry.marksObtained);
    if (Number.isNaN(obtained) || obtained < 0 || obtained > assessment.maxMarks) {
      throw new Error(`Marks must be between 0 and ${assessment.maxMarks}.`);
    }
    const existingMarkId = existingMap.get(entry.studentId);
    const markId = existingMarkId || `${assessment.id}_${entry.studentId}`;
    const ref = classDoc(scope.classId, 'marks', markId);
    const grade = computeLetterGrade(obtained, assessment.maxMarks);

    if (existingMarkId) {
      batch.update(ref, {
        marksObtained: obtained,
        maxMarks: assessment.maxMarks,
        grade,
        remarks: (entry.remarks || '').trim(),
        recordedByUid: user.id,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        classId: scope.classId,
        assessmentId: assessment.id,
        subjectId: scope.subjectId,
        studentId: entry.studentId,
        studentUid: '',
        marksObtained: obtained,
        maxMarks: assessment.maxMarks,
        grade,
        remarks: (entry.remarks || '').trim(),
        recordedByUid: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${scope.classId}/marks`);
  }
}

export async function uploadFacultyStudyMaterial(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  payload: { title: string; category: MaterialCategory; description?: string; file: File },
): Promise<void> {
  const uploaded = await uploadAcademicFile(payload.file, scope.classId, 'STUDY_MATERIAL');
  const materialId = generateId('mat');

  try {
    await setDoc(classDoc(scope.classId, 'study_materials', materialId), {
      classId: scope.classId,
      subjectId: scope.subjectId,
      subjectCode: scope.subjectCode,
      subjectName: scope.subjectName,
      uploadedByUid: user.id,
      uploadedByName: user.fullName,
      title: payload.title.trim(),
      category: payload.category,
      description: (payload.description || '').trim(),
      fileName: uploaded.fileName,
      fileId: uploaded.fileId,
      fileSize: uploaded.fileSize,
      mimeType: uploaded.mimeType,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `classes/${scope.classId}/study_materials/${materialId}`,
    );
  }
}

export async function updateFacultyStudyMaterial(
  scope: FacultyWorkspaceData['scope'],
  materialId: string,
  payload: { title: string; category: MaterialCategory; description?: string },
): Promise<void> {
  try {
    await updateDoc(classDoc(scope.classId, 'study_materials', materialId), {
      title: payload.title.trim(),
      category: payload.category,
      description: (payload.description || '').trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `classes/${scope.classId}/study_materials/${materialId}`,
    );
  }
}

export async function deleteFacultyStudyMaterial(
  scope: FacultyWorkspaceData['scope'],
  material: FacultyMaterial,
): Promise<void> {
  try {
    await deleteDoc(classDoc(scope.classId, 'study_materials', material.id));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `classes/${scope.classId}/study_materials/${material.id}`,
    );
  }
  if (material.fileId) {
    await deleteAcademicFile(material.fileId);
  }
}

export async function publishFacultyAssignment(
  user: AuthUser,
  scope: FacultyWorkspaceData['scope'],
  payload: { title: string; instructions: string; dueDate: string; file?: File | null },
): Promise<void> {
  let attachmentName = '';
  let attachmentFileId = '';
  if (payload.file) {
    const uploaded = await uploadAcademicFile(payload.file, scope.classId, 'ASSIGNMENT');
    attachmentName = uploaded.fileName;
    attachmentFileId = uploaded.fileId;
  }

  const assignmentId = generateId('asg');
  try {
    await setDoc(classDoc(scope.classId, 'assignments', assignmentId), {
      classId: scope.classId,
      subjectId: scope.subjectId,
      subjectCode: scope.subjectCode,
      subjectName: scope.subjectName,
      facultyUid: user.id,
      facultyName: user.fullName,
      title: payload.title.trim(),
      instructions: payload.instructions.trim(),
      dueDate: payload.dueDate,
      attachmentName,
      attachmentFileId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await publishClassNotification(user, scope.classId, {
      category: 'ASSIGNMENT',
      title: `New Assignment (${scope.subjectCode}): ${payload.title.trim()}`,
      message: `Submission deadline: ${payload.dueDate}. Check the Assignments tab for instructions.`,
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `classes/${scope.classId}/assignments/${assignmentId}`,
    );
  }
}

export async function deleteFacultyAssignment(
  scope: FacultyWorkspaceData['scope'],
  assignment: FacultyAssignment,
): Promise<void> {
  try {
    await deleteDoc(classDoc(scope.classId, 'assignments', assignment.id));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `classes/${scope.classId}/assignments/${assignment.id}`,
    );
  }
  if (assignment.attachmentFileId) {
    await deleteAcademicFile(assignment.attachmentFileId);
  }
}

export async function saveFacultySubmissionRemarks(
  scope: FacultyWorkspaceData['scope'],
  submissionId: string,
  facultyRemarks: string,
): Promise<void> {
  try {
    await updateDoc(classDoc(scope.classId, 'assignment_submissions', submissionId), {
      facultyRemarks: facultyRemarks.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `classes/${scope.classId}/assignment_submissions/${submissionId}`,
    );
  }
}
