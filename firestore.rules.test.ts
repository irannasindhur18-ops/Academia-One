/**
 * Academia One — Firestore Security Rules Verification Suite (Phase 0)
 * Documents the 12 adversarial "Dirty Dozen" assertions that MUST return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  actorRole: 'STUDENT' | 'CLASS_ADVISER' | 'SUBJECT_FACULTY' | 'UNVERIFIED';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Role Escalation to CLASS_ADVISER',
    actorRole: 'STUDENT',
    operation: 'create',
    path: '/classes/cls_1/members/stu_uid',
    payload: { uid: 'stu_uid', classId: 'cls_1', role: 'CLASS_ADVISER', isActive: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Subject Create',
    actorRole: 'CLASS_ADVISER',
    operation: 'create',
    path: '/classes/cls_1/subjects/sub_1',
    payload: { classId: 'cls_1', code: 'CS501', name: 'OS', credits: 4, semester: 5, isAdminOverride: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write Attempt',
    actorRole: 'UNVERIFIED',
    operation: 'create',
    path: '/classes/cls_2',
    payload: { name: 'Spoofed Class', adviserUid: 'unverified_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-Student PII Read',
    actorRole: 'STUDENT',
    operation: 'get',
    path: '/users/other_student_uid',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Subject Faculty Financial Records Read',
    actorRole: 'SUBJECT_FACULTY',
    operation: 'list',
    path: '/classes/cls_1/fee_records',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Subject Faculty Cross-Subject Assessment Write',
    actorRole: 'SUBJECT_FACULTY',
    operation: 'create',
    path: '/classes/cls_1/assessments/ass_x',
    payload: { classId: 'cls_1', subjectId: 'other_subject_id', title: 'Unauthorized Exam', maxMarks: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Student Self-Grading Attempt',
    actorRole: 'STUDENT',
    operation: 'create',
    path: '/classes/cls_1/marks/ass_1_stu_1',
    payload: { studentId: 'stu_1', marksObtained: 100, maxMarks: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Account Claim Replay Attack',
    actorRole: 'STUDENT',
    operation: 'update',
    path: '/account_claims/already_claimed_hash',
    payload: { claimed: true, claimedByUid: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning with Oversized Document ID',
    actorRole: 'CLASS_ADVISER',
    operation: 'create',
    path: `/classes/cls_1/notifications/${'a'.repeat(200)}`,
    payload: { title: 'Spam', message: 'Long ID injection' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client Backdated Timestamp Forgery',
    actorRole: 'CLASS_ADVISER',
    operation: 'create',
    path: '/classes/cls_1/notifications/notif_1',
    payload: { title: 'Backdated', message: 'Forged date', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Student Self-Approving Leave Application',
    actorRole: 'STUDENT',
    operation: 'update',
    path: '/classes/cls_1/leave_applications/leave_1',
    payload: { status: 'APPROVED', adviserRemarks: 'Self approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped Database Listing on Users & Account Claims',
    actorRole: 'STUDENT',
    operation: 'list',
    path: '/account_claims',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Class Adviser Registration Without Valid Secret Key',
    actorRole: 'CLASS_ADVISER',
    operation: 'create',
    path: '/classes/cls_rogue',
    payload: { name: 'Unauthorized Class', adviserUid: 'rogue_uid' },
    expected: 'PERMISSION_DENIED',
  },
];
