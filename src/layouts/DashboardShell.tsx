import React, { useState } from 'react';
import { Bell, KeyRound, LogOut, Menu, Search, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NotificationItem } from '../types/academic';
import { ACADEMIA_LOGO_SRC, AcademiaLogoBadge } from '../components/SapthagiriLogo';
import { ErrorBanner, Modal, SuccessBanner } from '../components/ui/Primitives';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

export function DashboardShell({
  roleTitle,
  contextSubtitle,
  navItems,
  activeSection,
  onSelectSection,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  notifications = [],
  children,
}: {
  roleTitle: string;
  contextSubtitle: string;
  navItems: NavItem[];
  activeSection: string;
  onSelectSection: (id: string) => void;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  notifications?: NotificationItem[];
  children: React.ReactNode;
}) {
  const { user, canChangePassword, changePassword, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);
    if (newPwd.length < 8) {
      setPwdError('New password must be at least 8 characters long.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New password and confirmation do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await changePassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdSuccess('Your password has been updated securely.');
    } catch (err: unknown) {
      setPwdError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwdSaving(false);
    }
  }

  const activeNav = navItems.find((n) => n.id === activeSection);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-zinc-200">
      <div className="px-4 py-4 border-b border-zinc-200">
        <div className="bg-[#040B1D] border border-[#162442] rounded-xl px-3 py-2.5 flex items-center justify-center shadow-xs">
          <img
            src={ACADEMIA_LOGO_SRC}
            alt="Academia One"
            referrerPolicy="no-referrer"
            className="h-20 w-auto object-contain"
          />
        </div>
        <div className="mt-3 text-sm font-bold tracking-tight text-zinc-950 font-display">
          Academia One
        </div>
        <div className="mt-0.5 text-[11px] font-medium text-zinc-500 truncate">
          Sapthagiri NPS University · {roleTitle}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary navigation">
        {navItems.map((item) => {
          const isActive = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-zinc-950 text-white font-medium'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badgeCount !== undefined && item.badgeCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isActive ? 'text-zinc-300' : 'text-zinc-500'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-zinc-200 bg-zinc-50/60">
        <div className="text-xs font-medium text-zinc-900 truncate">{user?.fullName}</div>
        <div className="mt-0.5 text-xs font-mono text-zinc-500 truncate">{user?.loginId}</div>
        <div className="mt-1 text-xs text-zinc-500 truncate">{contextSubtitle}</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-zinc-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="inline-flex lg:hidden items-center gap-2 font-display font-bold text-zinc-950 whitespace-nowrap">
                <AcademiaLogoBadge size="xs" />
                <span>Academia One</span>
              </span>
              <span className="text-zinc-300 lg:hidden">/</span>
              <span className="text-zinc-500 hidden sm:inline whitespace-nowrap">{roleTitle}</span>
              <span className="text-zinc-300 hidden sm:inline">/</span>
              <span className="font-semibold text-zinc-950 truncate">
                {activeNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {onSearchChange && (
              <div className="relative hidden md:block w-56 lg:w-64">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder || 'Search records...'}
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:bg-white focus:border-zinc-950 transition-colors"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              className="relative p-2 rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="sr-only">{notifications.length} notifications</span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-50 transition-colors text-sm"
                aria-label="Account menu"
              >
                <User className="w-4 h-4 text-zinc-600" />
                <span className="hidden sm:inline font-medium text-zinc-900 max-w-[140px] truncate">
                  {user?.fullName}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-zinc-200 rounded-xl shadow-lg py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-zinc-100">
                    <div className="text-sm font-semibold text-zinc-950 truncate">{user?.fullName}</div>
                    <div className="text-xs font-mono text-zinc-500 truncate">{user?.loginId}</div>
                    {user?.email && user.email !== user.loginId && (
                      <div className="mt-0.5 text-xs text-zinc-400 truncate">{user.email}</div>
                    )}
                  </div>
                  {canChangePassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setPwdError(null);
                        setPwdSuccess(null);
                        setPwdModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 text-left"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Change Password</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-700 hover:bg-red-50 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Notification Slide-Over Panel */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/30" onClick={() => setNotifOpen(false)} />
          <div className="relative w-full max-w-md bg-white h-full border-l border-zinc-200 shadow-xl flex flex-col z-10">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950">Notifications</h3>
                <p className="text-xs text-zinc-500">Latest updates for your class</p>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-500">No notifications available.</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span className="font-medium text-zinc-700">{n.category}</span>
                      <span className="font-mono tabular-nums">{n.createdAt.slice(0, 10)}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-zinc-950">{n.title}</div>
                    <p className="mt-1 text-xs text-zinc-600 leading-relaxed whitespace-pre-wrap">
                      {n.message}
                    </p>
                    <div className="mt-2 text-xs text-zinc-400">Posted by {n.createdByName}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title="Change Account Password"
        description="Update your password securely via Firebase Authentication."
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwdError && <ErrorBanner message={pwdError} />}
          {pwdSuccess && <SuccessBanner message={pwdSuccess} />}
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              New Password (minimum 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwdModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={pwdSaving}
              className="px-4 py-2 text-xs font-medium text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 disabled:opacity-50"
            >
              {pwdSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
