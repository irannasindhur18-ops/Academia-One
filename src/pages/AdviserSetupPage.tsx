import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FIREBASE_PROJECT_ID, getCurrentAuthDomain } from '../lib/firebase';
import {
  isAdviserSecretConfigured,
  isFirestorePermissionDenied,
} from '../services/firestoreService';
import { ErrorBanner } from '../components/ui/Primitives';
import { AcademiaLogoBadge, PlatformBrandLockup } from '../components/SapthagiriLogo';

export function AdviserSetupPage() {
  const navigate = useNavigate();
  const { firebaseUser, user, connectGoogle, setupAdviser, setupAdviserWithPassword } = useAuth();

  const secretInputRef = useRef<HTMLInputElement | null>(null);
  const [secretKey, setSecretKey] = useState('');
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [secretConfigured, setSecretConfigured] = useState<boolean | null>(null);

  const [authMethod, setAuthMethod] = useState<'password' | 'google'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('Class Adviser');

  const [className, setClassName] = useState('');
  const [semester, setSemester] = useState('1');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [attendanceThreshold, setAttendanceThreshold] = useState('75');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authMethod === 'google' && firebaseUser?.displayName && !fullName) {
      setFullName(firebaseUser.displayName);
    }
  }, [authMethod, firebaseUser, fullName]);

  useEffect(() => {
    if (!firebaseUser) {
      setSecretConfigured(null);
      return;
    }
    const hasVerifiedAuth =
      firebaseUser.emailVerified ||
      firebaseUser.providerData.some((p) => p.providerId === 'password');
    if (!hasVerifiedAuth) return;

    let cancelled = false;
    isAdviserSecretConfigured()
      .then((configured) => {
        if (!cancelled) setSecretConfigured(configured);
      })
      .catch(() => {
        if (!cancelled) setSecretConfigured(null);
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  useEffect(() => {
    if (user?.role === 'CLASS_ADVISER') {
      navigate('/adviser', { replace: true });
    }
  }, [user, navigate]);

  async function handleConnectGoogle() {
    setError(null);
    if (!secretKey.trim()) {
      setError('Please enter the Class Adviser Secret Key before connecting your Google account.');
      secretInputRef.current?.focus();
      return;
    }
    if (secretConfigured === false && secretKey.trim().length < 6) {
      setError('Initial setup requires a Class Adviser Secret Key of at least 6 characters.');
      secretInputRef.current?.focus();
      return;
    }
    try {
      const fbUser = await connectGoogle();
      if (fbUser.displayName && !fullName) {
        setFullName(fbUser.displayName);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google account.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!secretKey.trim()) {
      setError('Please enter the Class Adviser Secret Key to register a Class Adviser account.');
      return;
    }

    if (secretConfigured === false && secretKey.trim().length < 6) {
      setError('Initial setup requires a Class Adviser Secret Key of at least 6 characters.');
      return;
    }

    if (authMethod === 'password') {
      if (!email.trim()) {
        setError('Please enter your official adviser email address.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Password and confirmation do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        secretKey: secretKey.trim(),
        fullName,
        email: authMethod === 'password' ? email.trim().toLowerCase() : firebaseUser?.email || '',
        phone,
        employeeId,
        department,
        designation,
        className,
        semester: Number(semester),
        section,
        academicYear,
        attendanceThreshold: Number(attendanceThreshold),
      };

      if (authMethod === 'password') {
        await setupAdviserWithPassword(email.trim(), password, payload);
      } else {
        await setupAdviser(payload);
      }
      navigate('/adviser', { replace: true });
    } catch (err: unknown) {
      if (isFirestorePermissionDenied(err)) {
        setError(
          'Invalid Class Adviser Secret Key. Please enter the correct institutional secret key.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to complete registration.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const needsEmailProviderNotice = Boolean(
    error && error.includes('Email/Password sign-in is not enabled'),
  );
  const needsAuthorizedDomainNotice = Boolean(
    error && (error.includes('Authorized domains') || error.includes('unauthorized-domain')),
  );
  const currentHost = getCurrentAuthDomain();

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
      <header className="bg-white border-b border-zinc-200">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <PlatformBrandLockup />
          </Link>
          <Link to="/login/adviser" className="text-xs font-medium text-zinc-600 hover:text-zinc-950">
            Already registered? Adviser Login
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Portal Gateway</span>
        </Link>

        <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
          <div className="mb-5 pb-5 border-b border-zinc-100 flex items-center gap-4">
            <AcademiaLogoBadge size="md" />
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-zinc-950 font-display">
                Academia One
              </div>
              <div className="text-xs font-medium text-zinc-500 truncate">
                Sapthagiri NPS University
              </div>
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            Class Adviser & Class Registration
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Create your Class Adviser account and configure your assigned class at Sapthagiri NPS
            University. Once registered, you can create Student (SRN) and Subject Faculty accounts
            with temporary passwords.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {error && <ErrorBanner message={error} />}
            {needsEmailProviderNotice && (
              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-xs text-zinc-700 space-y-1.5">
                <div className="font-semibold text-zinc-950">One-Time Firebase Setup Required</div>
                <p>
                  Enable <strong>Email/Password</strong> in Firebase Console → Authentication →
                  Sign-in method, then submit this form again (or switch to Google Sign-In below).
                </p>
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-medium text-zinc-950 underline underline-offset-2"
                >
                  Open Firebase Authentication Providers →
                </a>
              </div>
            )}
            {needsAuthorizedDomainNotice && (
              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-xs text-zinc-700 space-y-2">
                <div className="font-semibold text-zinc-950">
                  Authorize This Domain for Google Sign-In
                </div>
                <p>
                  In Firebase Console, open <strong>Authentication → Settings → Authorized domains</strong>,
                  click <strong>Add domain</strong>, and add:
                </p>
                {currentHost && (
                  <div className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded font-mono text-[11px] text-zinc-950 select-all break-all">
                    {currentHost}
                  </div>
                )}
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-medium text-zinc-950 underline underline-offset-2"
                >
                  Open Firebase Authorized Domains →
                </a>
              </div>
            )}

            {/* Step 0: Class Adviser Secret Key */}
            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 sm:p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
                <KeyRound className="w-4 h-4 text-zinc-700" />
                <span>Class Adviser Secret Key</span>
              </div>
              <p className="mt-1 text-xs text-zinc-600 leading-relaxed">
                {secretConfigured === false
                  ? 'Initial setup: enter the fixed Class Adviser Secret Key (minimum 6 characters) to lock all future adviser registrations.'
                  : 'Enter the fixed Class Adviser Secret Key to authorize creating a Class Adviser account (required for both Email & Google Sign-In).'}
              </p>
              <div className="mt-3 relative">
                <input
                  ref={secretInputRef}
                  type={showSecretKey ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  placeholder="Enter Class Adviser Secret Key"
                  className="w-full pl-3 pr-10 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowSecretKey((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-950"
                  aria-label={showSecretKey ? 'Hide secret key' : 'Show secret key'}
                >
                  {showSecretKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Step 1: Account Credentials */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100">
                <h2 className="text-sm font-semibold text-zinc-900">1. Adviser Account Credentials</h2>
                <div className="inline-flex p-0.5 bg-zinc-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('password');
                      setError(null);
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      authMethod === 'password'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    Email & Password
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('google');
                      setError(null);
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      authMethod === 'google'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    Google Account
                  </button>
                </div>
              </div>

              {authMethod === 'password' ? (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Official Adviser Email
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="adviser@snpsu.edu.in"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Password (min 8 characters)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="w-full pl-3 pr-9 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-950"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  {firebaseUser ? (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-900">
                            Google Account Connected
                          </div>
                          <div className="text-xs font-mono text-zinc-600 truncate">
                            {firebaseUser.email}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleConnectGoogle}
                        className="text-xs font-medium text-zinc-700 hover:text-zinc-950 underline underline-offset-2 shrink-0"
                      >
                        Switch Account
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGoogle}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Connect Google Account</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Adviser Profile */}
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
                2. Adviser Profile
              </h2>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. / Prof. Full Name"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Employee ID</label>
                  <input
                    type="text"
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="e.g. FAC-CSE-01"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Department</label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Phone (Optional)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Assigned Engineering Class */}
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
                3. Assigned Engineering Class
              </h2>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Class Name</label>
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="e.g. B.E. CSE Semester 5 - Section A"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Semester (1–8)</label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        Semester {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Section</label>
                  <input
                    type="text"
                    required
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="A"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Academic Year</label>
                  <input
                    type="text"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026-2027"
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Minimum Attendance Threshold (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    step="0.5"
                    required
                    value={attendanceThreshold}
                    onChange={(e) => setAttendanceThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                to="/"
                className="px-4 py-2.5 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
              >
                {submitting
                  ? 'Registering Class...'
                  : authMethod === 'password'
                    ? 'Create Adviser Account & Class'
                    : firebaseUser
                      ? 'Complete Adviser Registration'
                      : 'Sign In with Google & Register'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
