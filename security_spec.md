# Academia One — Firestore Security Specification (Phase 0)

## 1. Master Gate & Data Invariants

1. **Zero-Trust Default Deny**: Every unmatched path is denied (`allow read, write: if false;`).
2. **Verified Authentication**: All authenticated writes require `request.auth != null` with either `email_verified == true` or password sign-in (`sign_in_provider == 'password'`).
3. **No Self-Assigned Roles & Class Adviser Secret Key Gate**:
   - Creating a new `/classes/{classId}` and `CLASS_ADVISER` membership atomically requires a matching non-readable `/adviser_registrations/{classId}` proof whose `keyHash` matches `/system_config/adviser_security` (or atomically initializes `/system_config/adviser_security` + `/system_config/adviser_status` on first-time college setup). `/system_config/adviser_security` and `/adviser_registrations/{classId}` are permanently unreadable by clients (`allow read: if false`).
   - A `STUDENT` or `SUBJECT_FACULTY` member document can only be created when atomically claiming an unclaimed `/account_claims/{claimId}` issued by that class's adviser, matching the exact `role`, `classId`, `recordId`, and `subjectId` stored in the claim.
4. **Master Gate Revocation**: Every subcollection check verifies the caller is an active (`isActive == true`) member of `/classes/{classId}/members/{uid}`. Deactivating a member immediately revokes access to every subcollection.
5. **Strict Single-Subject Faculty Isolation**: Subject Faculty can only write attendance sessions, attendance records, assessments, marks, study materials, and assignments where `subjectId == member.subjectId`. Subject Faculty has ZERO read or write access to `fee_records`, `fee_payments`, or `leave_applications`.
6. **Student Ownership Isolation**: Students can only read their own `attendance_records`, `marks`, `leave_applications`, `fee_records`, `fee_payments`, and `assignment_submissions` (`studentUid == request.auth.uid` or matching `studentId == member.recordId`). Students cannot edit their SRN, marks, attendance, or fees.
7. **Temporal & Immutability Integrity**: All `createdAt` fields must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on updates.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Self-Role Escalation**: Student attempts to create `/classes/cls1/members/studentUid` with `role: "CLASS_ADVISER"` without being the class's `adviserUid`.
2. **Shadow Field Injection**: Class Adviser attempts to create `/classes/cls1/subjects/sub1` with an extra ghost field `isVerified: true`.
3. **Email Verification Spoof**: Unverified user (`email_verified: false`) attempts to create a class or write any academic record.
4. **Cross-Student PII Read**: Student A attempts `get` on `/users/studentB_uid` or `/classes/cls1/students/studentB`.
5. **Faculty Financial Snooping**: Subject Faculty attempts `list` or `get` on `/classes/cls1/fee_records` or `/classes/cls1/fee_payments`.
6. **Faculty Cross-Subject Tampering**: Faculty assigned to `subj_os` attempts to create an assessment or attendance session for `subj_dbms`.
7. **Student Self-Grading**: Student attempts to create or update `/classes/cls1/marks/mark1` to alter their own score.
8. **Claim Replay Attack**: Second attacker attempts to re-claim an already claimed `/account_claims/{claimId}` (`claimed: true`).
9. **ID Poisoning**: Authenticated user attempts to create a document with an invalid ID containing slashes/spaces or > 128 characters.
10. **Client Timestamp Forgery**: Adviser attempts to create a notification with a backdated client timestamp instead of `serverTimestamp()`.
11. **Leave Status Tampering**: Student attempts to update their own `leave_applications/{id}` to set `status: "APPROVED"`.
12. **Unscoped List Scraping**: Authenticated user attempts to `list` `/account_claims` or `/users` across the whole database.
13. **Unauthorized Class Adviser Registration**: Unapproved user attempts to create `/classes/cls_rogue` without a valid Class Adviser Secret Key matching `/system_config/adviser_security`.

