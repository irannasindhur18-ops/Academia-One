import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './types/academic';
import { PortalGateway } from './pages/PortalGateway';
import { RoleLoginPage } from './pages/RoleLoginPage';
import { AdviserSetupPage } from './pages/AdviserSetupPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { AdviserDashboard } from './pages/adviser/AdviserDashboard';
import { FacultyDashboard } from './pages/faculty/FacultyDashboard';

function roleHomePath(role: UserRole): string {
  if (role === 'STUDENT') return '/student';
  if (role === 'CLASS_ADVISER') return '/adviser';
  return '/faculty';
}

function RequireRoleRoute({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center px-6">
        <div className="text-sm text-zinc-500">Verifying session...</div>
      </div>
    );
  }

  if (!user) {
    const loginPath =
      role === 'STUDENT'
        ? '/login/student'
        : role === 'CLASS_ADVISER'
          ? '/login/adviser'
          : '/login/faculty';
    return <Navigate to={loginPath} replace />;
  }
  if (user.role !== role) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route path="/" element={<PortalGateway />} />
            <Route path="/login/student" element={<RoleLoginPage role="STUDENT" />} />
            <Route path="/login/adviser" element={<RoleLoginPage role="CLASS_ADVISER" />} />
            <Route path="/login/faculty" element={<RoleLoginPage role="SUBJECT_FACULTY" />} />
            <Route path="/setup-adviser" element={<AdviserSetupPage />} />

            <Route
              path="/student/*"
              element={
                <RequireRoleRoute role="STUDENT">
                  <StudentDashboard />
                </RequireRoleRoute>
              }
            />
            <Route
              path="/adviser/*"
              element={
                <RequireRoleRoute role="CLASS_ADVISER">
                  <AdviserDashboard />
                </RequireRoleRoute>
              }
            />
            <Route
              path="/faculty/*"
              element={
                <RequireRoleRoute role="SUBJECT_FACULTY">
                  <FacultyDashboard />
                </RequireRoleRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
