import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  changeCurrentPassword,
  isPasswordAuthUser,
  isSyntheticStudentEmail,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmailPassword,
  srnToAuthEmail,
} from '../lib/firebase';
import {
  claimProvisionedAccount,
  loadUserProfile,
  registerClassAdviserAccount,
  type RegisterAdviserInput,
} from '../services/firestoreService';
import type { AuthUser, UserRole } from '../types/academic';

export type RoleSignInResult =
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'unlinked'; firebaseUser: FirebaseUser };

interface AuthContextValue {
  user: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  canChangePassword: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  connectGoogle: () => Promise<FirebaseUser>;
  signInWithCredentials: (
    expectedRole: UserRole,
    identifier: string,
    password: string,
  ) => Promise<AuthUser>;
  activateAccountWithPassword: (
    role: 'STUDENT' | 'SUBJECT_FACULTY',
    loginId: string,
    temporaryPassword: string,
    newPassword: string,
  ) => Promise<AuthUser>;
  setupAdviserWithPassword: (
    email: string,
    password: string,
    payload: RegisterAdviserInput,
  ) => Promise<AuthUser>;
  signInForRole: (expectedRole: UserRole) => Promise<RoleSignInResult>;
  activateAccount: (
    role: 'STUDENT' | 'SUBJECT_FACULTY',
    loginId: string,
    activationCode: string,
  ) => Promise<AuthUser>;
  setupAdviser: (payload: RegisterAdviserInput) => Promise<AuthUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function roleLabel(role: UserRole): string {
  if (role === 'STUDENT') return 'Student';
  if (role === 'CLASS_ADVISER') return 'Class Adviser';
  return 'Subject Faculty';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await loadUserProfile(fbUser.uid);
        if (profile && !profile.isActive) {
          setSessionNotice(
            'Your account has been deactivated by your Class Adviser. Contact them to restore access.',
          );
          await signOutFirebase();
          setUser(null);
        } else {
          setUser(profile);
        }
      } catch (err) {
        console.error('Failed to resolve Firebase profile:', err);
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const connectGoogle = useCallback(async () => {
    const fbUser = await signInWithGoogle();
    setFirebaseUser(fbUser);
    return fbUser;
  }, []);

  const signInWithCredentials = useCallback(
    async (expectedRole: UserRole, identifier: string, password: string): Promise<AuthUser> => {
      setSessionNotice(null);
      const authEmail =
        expectedRole === 'STUDENT'
          ? srnToAuthEmail(identifier)
          : identifier.trim().toLowerCase();

      const fbUser = await signInWithEmailPassword(authEmail, password);
      setFirebaseUser(fbUser);

      const profile = await loadUserProfile(fbUser.uid);
      if (!profile) {
        await signOutFirebase();
        setUser(null);
        throw new Error(
          'No active Academia One profile was found for these credentials. Please check with your Class Adviser.',
        );
      }
      if (!profile.isActive) {
        await signOutFirebase();
        setUser(null);
        throw new Error(
          'Your account has been deactivated by your Class Adviser. Contact them to restore access.',
        );
      }
      if (profile.role !== expectedRole) {
        await signOutFirebase();
        setUser(null);
        throw new Error(
          `This account is registered as ${roleLabel(profile.role)}. Please use the ${roleLabel(profile.role)} login portal.`,
        );
      }

      setUser(profile);
      return profile;
    },
    [],
  );

  const activateAccountWithPassword = useCallback(
    async (
      role: 'STUDENT' | 'SUBJECT_FACULTY',
      loginId: string,
      temporaryPassword: string,
      newPassword: string,
    ): Promise<AuthUser> => {
      setSessionNotice(null);
      if (newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters long.');
      }
      const authEmail =
        role === 'STUDENT' ? srnToAuthEmail(loginId) : loginId.trim().toLowerCase();

      const fbUser = await signUpWithEmailPassword(authEmail, newPassword);
      setFirebaseUser(fbUser);

      try {
        const storedEmail = isSyntheticStudentEmail(fbUser.email) ? '' : fbUser.email || '';
        const activated = await claimProvisionedAccount(
          fbUser.uid,
          storedEmail,
          role,
          loginId,
          temporaryPassword,
        );
        setUser(activated);
        return activated;
      } catch (err) {
        // Atomic rollback so a mistyped SRN/email or temporary password never strands the Auth account
        try {
          await fbUser.delete();
        } catch {
          await signOutFirebase();
        }
        setFirebaseUser(null);
        setUser(null);
        throw err;
      }
    },
    [],
  );

  const setupAdviserWithPassword = useCallback(
    async (
      email: string,
      password: string,
      payload: RegisterAdviserInput,
    ): Promise<AuthUser> => {
      setSessionNotice(null);
      if (password.length < 8) {
        throw new Error('Password must be at least 8 characters long.');
      }
      const cleanEmail = email.trim().toLowerCase();
      const fbUser = await signUpWithEmailPassword(cleanEmail, password);
      setFirebaseUser(fbUser);

      try {
        const created = await registerClassAdviserAccount(fbUser.uid, cleanEmail, {
          ...payload,
          email: cleanEmail,
        });
        setUser(created);
        return created;
      } catch (err) {
        try {
          await fbUser.delete();
        } catch {
          await signOutFirebase();
        }
        setFirebaseUser(null);
        setUser(null);
        throw err;
      }
    },
    [],
  );

  const signInForRole = useCallback(async (expectedRole: UserRole): Promise<RoleSignInResult> => {
    setSessionNotice(null);
    const fbUser = await signInWithGoogle();
    setFirebaseUser(fbUser);

    if (!fbUser.emailVerified) {
      await signOutFirebase();
      throw new Error('A verified Google email address is required to access Academia One.');
    }

    const profile = await loadUserProfile(fbUser.uid);
    if (!profile) {
      return { status: 'unlinked', firebaseUser: fbUser };
    }
    if (!profile.isActive) {
      await signOutFirebase();
      throw new Error(
        'Your account has been deactivated by your Class Adviser. Contact them to restore access.',
      );
    }
    if (profile.role !== expectedRole) {
      throw new Error(
        `This Google account is registered as ${roleLabel(profile.role)}. Please use the ${roleLabel(profile.role)} login portal.`,
      );
    }

    setUser(profile);
    return { status: 'authenticated', user: profile };
  }, []);

  const activateAccount = useCallback(
    async (
      role: 'STUDENT' | 'SUBJECT_FACULTY',
      loginId: string,
      activationCode: string,
    ): Promise<AuthUser> => {
      setSessionNotice(null);
      let fbUser = auth.currentUser;
      if (!fbUser) {
        fbUser = await signInWithGoogle();
        setFirebaseUser(fbUser);
      }
      if (!fbUser.email || !fbUser.emailVerified) {
        throw new Error('A verified Google email address is required to activate your account.');
      }
      const activated = await claimProvisionedAccount(
        fbUser.uid,
        fbUser.email,
        role,
        loginId,
        activationCode,
      );
      setUser(activated);
      return activated;
    },
    [],
  );

  const setupAdviser = useCallback(async (payload: RegisterAdviserInput): Promise<AuthUser> => {
    setSessionNotice(null);
    let fbUser = auth.currentUser;
    if (!fbUser) {
      fbUser = await signInWithGoogle();
      setFirebaseUser(fbUser);
    }
    if (!fbUser.email || !fbUser.emailVerified) {
      throw new Error('A verified Google email address is required to register as Class Adviser.');
    }
    const created = await registerClassAdviserAccount(fbUser.uid, fbUser.email, payload);
    setUser(created);
    return created;
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await changeCurrentPassword(currentPassword, newPassword);
  }, []);

  const refreshUser = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return null;
    try {
      const profile = await loadUserProfile(fbUser.uid);
      if (profile && !profile.isActive) {
        setSessionNotice('Your account has been deactivated by your Class Adviser.');
        await signOutFirebase();
        setUser(null);
        return null;
      }
      setUser(profile);
      return profile;
    } catch {
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    await signOutFirebase();
    setFirebaseUser(null);
    setUser(null);
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        canChangePassword: isPasswordAuthUser(firebaseUser),
        sessionNotice,
        clearSessionNotice,
        connectGoogle,
        signInWithCredentials,
        activateAccountWithPassword,
        setupAdviserWithPassword,
        signInForRole,
        activateAccount,
        setupAdviser,
        changePassword,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
