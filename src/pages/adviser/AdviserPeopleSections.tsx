import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import type { AdviserFacultyRow, AdviserOverviewData, AdviserStudentRow } from './types';
import { useAuth } from '../../context/AuthContext';
import {
  createAdviserFaculty,
  createAdviserStudent,
  createAdviserSubject,
  deleteAdviserSubject,
  resetAdviserFacultyActivation,
  resetAdviserStudentActivation,
  updateAdviserFaculty,
  updateAdviserStudent,
} from '../../services/firestoreService';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  SectionHeader,
  StatusText,
  SuccessBanner,
} from '../../components/ui/Primitives';

interface CredentialReveal {
  title: string;
  loginLabel: string;
  loginId: string;
  temporaryPassword: string;
}

function CredentialsBanner({
  creds,
  onDismiss,
}: {
  creds: CredentialReveal;
  onDismiss: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(
        `${creds.loginLabel}: ${creds.loginId}\nTemporary Activation Code: ${creds.temporaryPassword}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in sandbox; user can select text directly
    }
  }

  return (
    <div className="bg-zinc-950 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="text-sm font-semibold">{creds.title}</div>
        <div className="text-xs text-zinc-300">
          Share this one-time temporary password securely. The recipient uses the First-Time Login
          tab on their portal to verify it and set their permanent password.
        </div>
        <div className="pt-2 flex flex-wrap gap-6 text-xs font-mono">
          <div>
            <span className="text-zinc-400">{creds.loginLabel}: </span>
            <span className="text-white font-semibold select-all">{creds.loginId}</span>
          </div>
          <div>
            <span className="text-zinc-400">Temporary Password: </span>
            <span className="text-white font-semibold select-all">{creds.temporaryPassword}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white text-zinc-950 rounded-lg hover:bg-zinc-200 whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy Credentials'}</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="px-3 py-2 text-xs font-medium text-zinc-300 border border-zinc-700 rounded-lg hover:bg-zinc-900 whitespace-nowrap"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

export function AdviserStudentsSection({
  data,
  searchQuery,
  onRefresh,
}: {
  data: AdviserOverviewData;
  searchQuery: string;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<AdviserStudentRow | null>(null);
  const [creds, setCreds] = useState<CredentialReveal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Create form state
  const [srn, setSrn] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guardianContact, setGuardianContact] = useState('');
  const [academicStatus, setAcademicStatus] = useState('Active');
  const [tempPassword, setTempPassword] = useState('');

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editGuardian, setEditGuardian] = useState('');
  const [editStatus, setEditStatus] = useState('Active');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      (s) =>
        s.srn.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        (s.email && s.email.toLowerCase().includes(q)),
    );
  }, [data.students, searchQuery]);

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const res = await createAdviserStudent(
        user.id,
        data.classInfo,
        data.students.map((s) => s.srn),
        {
          srn,
          fullName,
          email,
          phone,
          guardianContact,
          academicStatus,
          temporaryPassword: tempPassword || undefined,
        },
      );
      setCreateOpen(false);
      setSrn('');
      setFullName('');
      setEmail('');
      setPhone('');
      setGuardianContact('');
      setTempPassword('');
      setCreds({
        title: `Student Account Provisioned (${res.srn})`,
        loginLabel: 'Student SRN',
        loginId: res.srn,
        temporaryPassword: res.activationCode,
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create student account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    setError(null);
    setBusy(true);
    try {
      await updateAdviserStudent(data.classInfo.id, editingStudent.id, {
        fullName: editName,
        email: editEmail,
        phone: editPhone,
        guardianContact: editGuardian,
        academicStatus: editStatus,
      });
      setEditingStudent(null);
      setSuccess('Student profile updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update student.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(student: AdviserStudentRow) {
    setError(null);
    try {
      await updateAdviserStudent(data.classInfo.id, student.id, {
        isActive: !student.isActive,
      });
      setSuccess(
        student.isActive
          ? `${student.fullName} (${student.srn}) deactivated.`
          : `${student.fullName} (${student.srn}) reactivated.`,
      );
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  async function handleResetPassword(student: AdviserStudentRow) {
    if (!user) return;
    setError(null);
    try {
      const res = await resetAdviserStudentActivation(user.id, data.classInfo.id, student.id);
      setCreds({
        title: `Activation Code Reset — ${student.fullName}`,
        loginLabel: 'Student SRN',
        loginId: student.srn,
        temporaryPassword: res.activationCode,
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset activation code.');
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Student Management"
        description={`Create and manage SRN accounts enrolled in ${data.classInfo.name}.`}
        action={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Student</span>
          </button>
        }
      />

      {creds && <CredentialsBanner creds={creds} onDismiss={() => setCreds(null)} />}
      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {filtered.length === 0 ? (
        <EmptyState
          title={data.students.length === 0 ? 'No student accounts created yet.' : 'No matching students found.'}
          description={
            data.students.length === 0
              ? 'Provision your first student account with a unique SRN and temporary password.'
              : 'Try searching with a different SRN or student name.'
          }
          icon={<Users className="w-5 h-5" />}
        />
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                  <th className="py-3 px-4">SRN & Student</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4 text-right">Avg Marks</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-50/60">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-zinc-950">{s.fullName}</div>
                      <div className="text-xs font-mono text-zinc-500">
                        {s.srn} · {s.academicStatus}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-600">
                      <div>{s.email ?? 'No email'}</div>
                      <div className="font-mono text-zinc-400">{s.phone ?? '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {s.attendance.percentage !== null ? (
                        <span className={s.attendance.meetsThreshold ? 'text-emerald-700' : 'text-red-700'}>
                          {s.attendance.percentage.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-900">
                      {s.marksSummary.averagePercentage !== null
                        ? `${s.marksSummary.averagePercentage.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText
                        tone={!s.isActive ? 'danger' : s.mustChangePassword ? 'warning' : 'success'}
                        label={
                          !s.isActive
                            ? 'Deactivated'
                            : s.mustChangePassword
                              ? 'Awaiting Activation'
                              : 'Active'
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setEditName(s.fullName);
                            setEditEmail(s.email ?? '');
                            setEditPhone(s.phone ?? '');
                            setEditGuardian(s.guardianContact ?? '');
                            setEditStatus(s.academicStatus);
                            setEditingStudent(s);
                          }}
                          title="Edit permitted profile details"
                          className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100 hover:text-zinc-950"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(s)}
                          title="Reset temporary password"
                          className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100 hover:text-zinc-950"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(s)}
                          title={s.isActive ? 'Deactivate account' : 'Activate account'}
                          className={`p-1.5 border rounded-md ${
                            s.isActive
                              ? 'text-red-700 border-red-200 hover:bg-red-50'
                              : 'text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          {s.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Student Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Student Account"
        description="Student will log in using their SRN and must change the temporary password on first sign-in."
      >
        <form onSubmit={handleCreateStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">SRN (Unique Login ID)</label>
              <input
                type="text"
                required
                value={srn}
                onChange={(e) => setSrn(e.target.value)}
                placeholder="e.g. 1RV23CS001"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Student legal name"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Email (Optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Phone (Optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Guardian Contact</label>
              <input
                type="text"
                value={guardianContact}
                onChange={(e) => setGuardianContact(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Academic Status</label>
              <select
                value={academicStatus}
                onChange={(e) => setAcademicStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-zinc-950"
              >
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="Detained">Detained</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Temporary Password (Leave blank to auto-generate a secure password)
            </label>
            <input
              type="text"
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              placeholder="Auto-generated if left empty"
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create Student Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Student Modal */}
      <Modal
        open={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        title={editingStudent ? `Edit Student (${editingStudent.srn})` : 'Edit Student'}
        description="SRN is immutable. Update permitted contact and academic status fields."
      >
        <form onSubmit={handleUpdateStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Email</label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Phone</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Guardian Contact</label>
              <input
                type="text"
                value={editGuardian}
                onChange={(e) => setEditGuardian(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Academic Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-zinc-950"
              >
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="Detained">Detained</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingStudent(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AdviserFacultySection({
  data,
  onRefresh,
}: {
  data: AdviserOverviewData;
  onRefresh: () => Promise<void>;
}) {
  const { user } = useAuth();
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [reassignTarget, setReassignTarget] = useState<AdviserFacultyRow | null>(null);
  const [reassignSubjectId, setReassignSubjectId] = useState('');

  const [subjCode, setSubjCode] = useState('');
  const [subjName, setSubjName] = useState('');
  const [subjCredits, setSubjCredits] = useState('4');

  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facEmpId, setFacEmpId] = useState('');
  const [facPhone, setFacPhone] = useState('');
  const [facDesignation, setFacDesignation] = useState('Assistant Professor');
  const [facSubjectId, setFacSubjectId] = useState('');
  const [facTempPwd, setFacTempPwd] = useState('');

  const [creds, setCreds] = useState<CredentialReveal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const unassignedSubjects = data.subjects.filter((s) => !s.facultyId);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createAdviserSubject(data.classInfo.id, {
        code: subjCode,
        name: subjName,
        credits: Number(subjCredits),
        semester: data.classInfo.semester,
      });
      setSubjectModalOpen(false);
      setSubjCode('');
      setSubjName('');
      setSubjCredits('4');
      setSuccess('Subject added to your class.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add subject.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSubject(id: string) {
    setError(null);
    try {
      await deleteAdviserSubject(data.classInfo.id, id);
      setSuccess('Subject removed.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete subject.');
    }
  }

  async function handleCreateFaculty(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const targetSubject = data.subjects.find((s) => s.id === facSubjectId);
    if (!targetSubject) {
      setError('Please select an unassigned subject.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await createAdviserFaculty(
        user.id,
        data.classInfo,
        targetSubject,
        data.faculty.map((f) => f.email || f.loginId),
        {
          fullName: facName,
          email: facEmail,
          employeeId: facEmpId,
          phone: facPhone,
          designation: facDesignation,
          temporaryPassword: facTempPwd || undefined,
        },
      );
      setFacultyModalOpen(false);
      setFacName('');
      setFacEmail('');
      setFacEmpId('');
      setFacPhone('');
      setFacSubjectId('');
      setFacTempPwd('');
      setCreds({
        title: `Subject Faculty Account Created (${res.email})`,
        loginLabel: 'Faculty Email',
        loginId: res.email,
        temporaryPassword: res.activationCode,
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create faculty account.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReassignFaculty(e: React.FormEvent) {
    e.preventDefault();
    if (!reassignTarget) return;
    setError(null);
    setBusy(true);
    try {
      await updateAdviserFaculty(data.classInfo.id, reassignTarget.id, data.subjects, {
        subjectId: reassignSubjectId,
      });
      setReassignTarget(null);
      setSuccess('Faculty subject assignment updated.');
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update assignment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetFacultyPwd(f: AdviserFacultyRow) {
    if (!user) return;
    setError(null);
    try {
      const res = await resetAdviserFacultyActivation(user.id, data.classInfo.id, f.id);
      setCreds({
        title: `Faculty Activation Code Reset — ${f.fullName}`,
        loginLabel: 'Faculty Email',
        loginId: res.loginId,
        temporaryPassword: res.activationCode,
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset faculty activation code.');
    }
  }

  async function handleToggleFaculty(f: AdviserFacultyRow) {
    setError(null);
    try {
      await updateAdviserFaculty(data.classInfo.id, f.id, data.subjects, {
        isActive: !f.isActive,
      });
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to change status.');
    }
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Subjects & Subject Faculty"
        description="Define subjects for your class and assign strictly ONE subject and ONE class to each Subject Faculty account."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setSubjectModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-950 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subject</span>
            </button>
            <button
              type="button"
              disabled={unassignedSubjects.length === 0}
              onClick={() => {
                setError(null);
                setFacSubjectId(unassignedSubjects[0]?.id ?? '');
                setFacultyModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Faculty</span>
            </button>
          </div>
        }
      />

      {creds && <CredentialsBanner creds={creds} onDismiss={() => setCreds(null)} />}
      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />}

      {/* Class Subjects Table */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900">Class Subjects ({data.subjects.length})</h3>
        {data.subjects.length === 0 ? (
          <EmptyState
            title="No subjects defined yet."
            description="Add at least one subject to your class before creating Subject Faculty accounts."
            icon={<BookOpen className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Subject Name</th>
                    <th className="py-3 px-4 text-right">Credits</th>
                    <th className="py-3 px-4">Assigned Faculty</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {data.subjects.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-mono text-zinc-950">{s.code}</td>
                      <td className="py-3 px-4 font-medium text-zinc-950">{s.name}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-700">{s.credits}</td>
                      <td className="py-3 px-4 text-xs text-zinc-600">
                        {s.facultyName ? (
                          <span>
                            {s.facultyName}{' '}
                            <span className="font-mono text-zinc-400">({s.facultyEmployeeId})</span>
                          </span>
                        ) : (
                          <span className="text-amber-700">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteSubject(s.id)}
                          className="p-1.5 text-zinc-500 hover:text-red-700 rounded-md hover:bg-red-50"
                          title="Delete subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Faculty Assignments Table */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900">
          Assigned Subject Faculty ({data.faculty.length})
        </h3>
        {data.faculty.length === 0 ? (
          <EmptyState
            title="No faculty accounts assigned yet."
            description="Create a faculty account and bind it to one unassigned subject in your class."
            icon={<Users className="w-5 h-5" />}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/80 text-xs font-medium text-zinc-500">
                    <th className="py-3 px-4">Faculty Member</th>
                    <th className="py-3 px-4">Assigned Subject (1:1)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {data.faculty.map((f) => (
                    <tr key={f.id}>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-950">{f.fullName}</div>
                        <div className="text-xs text-zinc-500">
                          <span className="font-mono">{f.employeeId}</span> · {f.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-zinc-900">{f.subjectName}</div>
                        <div className="text-xs font-mono text-zinc-500">{f.subjectCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText
                          tone={!f.isActive ? 'danger' : f.mustChangePassword ? 'warning' : 'success'}
                          label={
                            !f.isActive
                              ? 'Inactive'
                              : f.mustChangePassword
                                ? 'Awaiting Activation'
                                : 'Active'
                          }
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={unassignedSubjects.length === 0}
                            onClick={() => {
                              setReassignSubjectId(unassignedSubjects[0]?.id ?? f.subjectId);
                              setReassignTarget(f);
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-200 rounded-md hover:bg-zinc-100 disabled:opacity-40 whitespace-nowrap"
                          >
                            Reassign
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResetFacultyPwd(f)}
                            title="Reset temporary password"
                            className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleFaculty(f)}
                            title={f.isActive ? 'Deactivate' : 'Activate'}
                            className="p-1.5 text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-100"
                          >
                            {f.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Add Subject Modal */}
      <Modal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title="Add Class Subject"
        description={`Subject will be added to ${data.classInfo.name} (Semester ${data.classInfo.semester}).`}
      >
        <form onSubmit={handleCreateSubject} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Subject Code</label>
              <input
                type="text"
                required
                value={subjCode}
                onChange={(e) => setSubjCode(e.target.value)}
                placeholder="e.g. CS501"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={subjCredits}
                onChange={(e) => setSubjCredits(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Subject Name</label>
              <input
                type="text"
                required
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                placeholder="e.g. Operating Systems"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubjectModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Adding...' : 'Add Subject'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Faculty Modal */}
      <Modal
        open={facultyModalOpen}
        onClose={() => setFacultyModalOpen(false)}
        title="Create Subject Faculty Account"
        description="Each faculty account is bound to exactly ONE subject and ONE class."
      >
        <form onSubmit={handleCreateFaculty} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={facName}
                onChange={(e) => setFacName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Employee ID</label>
              <input
                type="text"
                required
                value={facEmpId}
                onChange={(e) => setFacEmpId(e.target.value)}
                placeholder="e.g. FAC-104"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Email (Login ID)</label>
              <input
                type="email"
                required
                value={facEmail}
                onChange={(e) => setFacEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Designation</label>
              <input
                type="text"
                value={facDesignation}
                onChange={(e) => setFacDesignation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Phone (Optional)</label>
              <input
                type="tel"
                value={facPhone}
                onChange={(e) => setFacPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Assigned Subject (1 Only)</label>
              <select
                required
                value={facSubjectId}
                onChange={(e) => setFacSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-zinc-950"
              >
                {unassignedSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Temporary Password (Auto-generated if left blank)
            </label>
            <input
              type="text"
              value={facTempPwd}
              onChange={(e) => setFacTempPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFacultyModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Creating...' : 'Create & Assign Faculty'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reassign Faculty Modal */}
      <Modal
        open={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title={reassignTarget ? `Reassign ${reassignTarget.fullName}` : 'Reassign Faculty'}
        description="Select an unassigned subject in your class."
      >
        <form onSubmit={handleReassignFaculty} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">New Assigned Subject</label>
            <select
              required
              value={reassignSubjectId}
              onChange={(e) => setReassignSubjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-zinc-950"
            >
              {unassignedSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReassignTarget(null)}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {busy ? 'Updating...' : 'Update Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
