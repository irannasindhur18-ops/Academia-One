import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, LogIn } from 'lucide-react';
import type { UserRole } from '../types/academic';
import { useAuth } from '../context/AuthContext';
import { FIREBASE_PROJECT_ID, getCurrentAuthDomain } from '../lib/firebase';
import { ErrorBanner, InfoBanner } from '../components/ui/Primitives';
import { AcademiaLogoBadge, PlatformBrandLockup } from '../components/SapthagiriLogo';

const ROLE_CONFIG: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    signInButton: string;
    dashboardPath: string;
    helperNote: string;
  }
> = {
  STUDENT: {
    title: 'Student Login',
    subtitle:
      'Access your attendance, marks, timetable, study materials, assignments, fees, and leave status.',
    identifierLabel: 'Student Registration Number (SRN)',
    identifierPlaceholder: 'Enter your assigned SRN',
    signInButton: 'Sign In to Student Portal',
    dashboardPath: '/student',
    helperNote:
      'Student accounts are created by your Class Adviser. Use the First-Time Login tab with your SRN and temporary password to set your own password.',
  },
  CLASS_ADVISER: {
    title: 'Class Adviser Login',
    subtitle:
      'Manage student accounts, subject faculty assignments, timetables, leaves, fees, and class reports.',
    identifierLabel: 'Adviser Email Address',
    identifierPlaceholder: 'adviser@snpsu.edu.in',
    signInButton: 'Sign In to Adviser Portal',
    dashboardPath: '/adviser',
    helperNote: 'Class Advisers manage their assigned class exclusively. Setting up a new class?',
  },
  SUBJECT_FACULTY: {
    title: 'Subject Faculty Login',
    subtitle:
      'Record session attendance, enter assessment marks, publish assignments, and upload study materials.',
    identifierLabel: 'Registered Faculty Email',
    identifierPlaceholder: 'faculty@snpsu.edu.in',
    signInButton: 'Sign In to Faculty Portal',
    dashboardPath: '/faculty',
    helperNote:
      'Faculty accounts are provisioned by the Class Adviser for one subject and one class. Use the First-Time Login tab with your temporary password to activate your account.',
  },
};

export function RoleLoginPage({ role }: { role: UserRole }) {
  const cfg = ROLE_CONFIG[role];
  const navigate = useNavigate();
  const {
    signInWithCredentials,
    activateAccountWithPassword,
    signInForRole,
    logout,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'activate'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  // Reset form errors and mode whenever switching between /login/student, /login/adviser, /login/faculty
  useEffect(() => {
    setMode('signin');
    setIdentifier('');
    setPassword('');
    setTempPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setInfo(null);
  }, [role]);

  async function handleCredentialSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    clearSessionNotice();

    if (!identifier.trim() || !password) {
      setError(`Please enter your ${cfg.identifierLabel.toLowerCase()} and password.`);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithCredentials(role, identifier.trim(), password);
      navigate(cfg.dashboardPath, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFirstTimeActivate(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'CLASS_ADVISER') return;
    setError(null);
    setInfo(null);
    clearSessionNotice();

    if (!identifier.trim() || !tempPassword.trim()) {
      setError('Please enter both your login identifier and temporary password from your Class Adviser.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Your new password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await activateAccountWithPassword(role, identifier.trim(), tempPassword.trim(), newPassword);
      navigate(cfg.dashboardPath, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to activate account.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setInfo(null);
    clearSessionNotice();
    setGoogleSubmitting(true);
    try {
      const result = await signInForRole(role);
      if (result.status === 'authenticated') {
        navigate(cfg.dashboardPath, { replace: true });
      } else if (role === 'CLASS_ADVISER') {
        const attemptedEmail = result.firebaseUser.email || 'this Google account';
        await logout();
        setInfo(
          `No Class Adviser profile is registered for ${attemptedEmail}. Click "Register New Class Adviser & Class" below and enter the Class Adviser Secret Key to create one.`,
        );
      } else {
        setInfo(
          `No ${role === 'STUDENT' ? 'student' : 'faculty'} account is linked to ${result.firebaseUser.email || 'this Google account'}. Use the First-Time Login tab with your SRN/email and temporary password from your Class Adviser.`,
        );
        setMode('activate');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setGoogleSubmitting(false);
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
          <div className="flex items-center gap-4 sm:gap-5 text-xs font-medium text-zinc-600">
            <Link
              to="/login/student"
              className={`whitespace-nowrap ${role === 'STUDENT' ? 'text-zinc-950 font-semibold' : 'hover:text-zinc-950'}`}
            >
              Student
            </Link>
            <Link
              to="/login/adviser"
              className={`whitespace-nowrap ${role === 'CLASS_ADVISER' ? 'text-zinc-950 font-semibold' : 'hover:text-zinc-950'}`}
            >
              Class Adviser
            </Link>
            <Link
              to="/login/faculty"
              className={`whitespace-nowrap ${role === 'SUBJECT_FACULTY' ? 'text-zinc-950 font-semibold' : 'hover:text-zinc-950'}`}
            >
              Subject Faculty
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 mb-5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Portals</span>
          </Link>

          <div className="bg-white border border-zinc-200 rounded-xl p-7 sm:p-8">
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
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
              <Lock className="w-3.5 h-3.5" />
              <span>Role-Based Portal Access</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">{cfg.title}</h1>
            <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">{cfg.subtitle}</p>

            {role !== 'CLASS_ADVISER' && (
              <div className="mt-5 grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('activate');
                    setError(null);
                  }}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    mode === 'activate'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  First-Time Login
                </button>
              </div>
            )}

            <div className="mt-5 space-y-4">
              {sessionNotice && <ErrorBanner message={sessionNotice} />}
              {error && <ErrorBanner message={error} />}
              {needsEmailProviderNotice && (
                <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 text-xs text-zinc-700 space-y-1.5">
                  <div className="font-semibold text-zinc-950">One-Time Firebase Setup Required</div>
                  <p>
                    Open Firebase Console, turn on <strong>Email/Password</strong> under
                    Authentication → Sign-in method, and try again:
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
              {info && <InfoBanner message={info} />}

              {role === 'CLASS_ADVISER' || mode === 'signin' ? (
                <form onSubmit={handleCredentialSignIn} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      {cfg.identifierLabel}
                    </label>
                    <input
                      id="login-identifier"
                      type={role === 'STUDENT' ? 'text' : 'email'}
                      required
                      autoComplete={role === 'STUDENT' ? 'username' : 'email'}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={cfg.identifierPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-950"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || googleSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50 transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{submitting ? 'Signing in...' : cfg.signInButton}</span>
                  </button>

                  {role !== 'CLASS_ADVISER' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('activate');
                        setError(null);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg hover:bg-zinc-100 transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>First time logging in? Set password with temporary code</span>
                    </button>
                  )}

                  {role === 'CLASS_ADVISER' && (
                    <Link
                      to="/setup-adviser"
                      className="w-full inline-flex items-center justify-center py-2.5 px-4 text-sm font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors"
                    >
                      Register New Class Adviser & Class
                    </Link>
                  )}
                </form>
              ) : (
                <form onSubmit={handleFirstTimeActivate} className="space-y-4">
                  <div className="px-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-600 leading-relaxed">
                    Enter your assigned {role === 'STUDENT' ? 'SRN' : 'faculty email'} and the
                    temporary password issued by your Class Adviser, then choose your permanent
                    password.
                  </div>

                  <div>
                    <label
                      htmlFor="activate-identifier"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      {cfg.identifierLabel}
                    </label>
                    <input
                      id="activate-identifier"
                      type={role === 'STUDENT' ? 'text' : 'email'}
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={cfg.identifierPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="activate-code"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      Temporary Password (from Class Adviser)
                    </label>
                    <input
                      id="activate-code"
                      type="text"
                      required
                      value={tempPassword}
                      onChange={(e) => setTempPassword(e.target.value)}
                      placeholder="Enter temporary password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors font-mono"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="activate-new-password"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      New Password (minimum 8 characters)
                    </label>
                    <input
                      id="activate-new-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="activate-confirm-password"
                      className="block text-xs font-medium text-zinc-700 mb-1.5"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="activate-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950 transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || googleSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50 transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{submitting ? 'Activating Account...' : 'Activate Account & Set Password'}</span>
                  </button>
                </form>
              )}

              {/* Optional secondary Google Sign-In for already linked Google accounts */}
              <div className="pt-2">
                <div className="relative flex items-center justify-center">
                  <div className="border-t border-zinc-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-zinc-400 uppercase tracking-wider whitespace-nowrap">
                    Optional
                  </span>
                  <div className="border-t border-zinc-200 w-full" />
                </div>
                <button
                  type="button"
                  disabled={submitting || googleSubmitting}
                  onClick={handleGoogleSignIn}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-50 transition-colors"
                >
                  <span>{googleSubmitting ? 'Connecting Google...' : 'Continue with Google Account'}</span>
                </button>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-100 text-xs text-zinc-500 leading-relaxed">
              {cfg.helperNote}
              {role === 'CLASS_ADVISER' && (
                <>
                  {' '}
                  <Link
                    to="/setup-adviser"
                    className="text-zinc-950 font-medium underline underline-offset-2"
                  >
                    Register Class Adviser
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
