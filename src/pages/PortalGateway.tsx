import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AcademiaLogoBadge, PlatformBrandLockup } from '../components/SapthagiriLogo';

export function PortalGateway() {
  const { user, authReady } = useAuth();

  const activeDashboardPath =
    user?.role === 'STUDENT'
      ? '/student'
      : user?.role === 'CLASS_ADVISER'
        ? '/adviser'
        : user?.role === 'SUBJECT_FACULTY'
          ? '/faculty'
          : null;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0">
            <PlatformBrandLockup />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600">
            <Link to="/login/student" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              Student
            </Link>
            <Link to="/login/adviser" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              Class Adviser
            </Link>
            <Link to="/login/faculty" className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0">
              Subject Faculty
            </Link>
          </nav>

          <div className="shrink-0">
            {authReady && activeDashboardPath ? (
              <Link
                to={activeDashboardPath}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                to="/setup-adviser"
                className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                Register Class Adviser
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-14 sm:py-20">
        {/* Hero */}
        <section className="max-w-4xl flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-8">
          <AcademiaLogoBadge size="lg" className="shadow-md" />
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-zinc-500">
              Academia One · Sapthagiri NPS University · Role-Isolated Academic Platform
            </div>
            <h1 className="mt-2.5 text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950 leading-[1.12]">
              Your College. Your Academics. One Place.
            </h1>
            <p className="mt-4 text-base text-zinc-600 leading-relaxed">
              Academia One unifies attendance tracking, internal and semester assessments, study materials,
              timetables, leave workflows, fee ledgers, and assignments under three strictly separated academic roles.
            </p>
          </div>
        </section>

        {/* Class Adviser Onboarding Banner */}
        <section className="mt-10 bg-white border border-zinc-300 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-zinc-950 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                Starting a New Class at Sapthagiri NPS University?
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                Academia One starts with zero pre-populated academic data. Register as a Class Adviser to
                configure your class and issue verified Student (SRN) and Subject Faculty access codes.
              </p>
            </div>
          </div>
          <Link
            to="/setup-adviser"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Create Adviser & Class</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>

        {/* Three Strictly Separated Role Login Portals */}
        <section className="mt-12">
          <h2 className="text-sm font-semibold text-zinc-900">Select Your Portal</h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              to="/login/student"
              className="group bg-white border border-zinc-200 rounded-xl p-6 hover:border-zinc-950 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-zinc-100 text-zinc-900 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-zinc-950">Student Portal</h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Activate your SRN with the temporary code from your Class Adviser or sign in to view attendance,
                  marks, analytics, study materials, assignments, fees, and leave status.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-sm font-medium text-zinc-950">
                <span>Student Login</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>

            <Link
              to="/login/adviser"
              className="group bg-white border border-zinc-200 rounded-xl p-6 hover:border-zinc-950 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-zinc-100 text-zinc-900 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-zinc-950">Class Adviser Portal</h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Provision student SRN accounts, assign one subject per faculty member, maintain timetables
                  and notifications, approve leaves, record fee payments, and track class performance.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-sm font-medium text-zinc-950">
                <span>Class Adviser Login</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>

            <Link
              to="/login/faculty"
              className="group bg-white border border-zinc-200 rounded-xl p-6 hover:border-zinc-950 transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-zinc-100 text-zinc-900 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-zinc-950">Subject Faculty Portal</h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Dedicated to your single assigned subject and class: record session attendance, enter assessment
                  marks before deadlines, publish assignments, and upload subject study materials.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-zinc-100 flex items-center justify-between text-sm font-medium text-zinc-950">
                <span>Subject Faculty Login</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <span>Academia One · Sapthagiri NPS University</span>
          <span>Three-Role Architecture · Student · Class Adviser · Subject Faculty</span>
        </div>
      </footer>
    </div>
  );
}
