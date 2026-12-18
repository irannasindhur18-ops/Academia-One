import { initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
  type User as FirebaseUser,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(firebaseApp);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const STUDENT_AUTH_DOMAIN = 'students.academiaone.app';

export function srnToAuthEmail(srn: string): string {
  const clean = srn.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean.length < 2) {
    throw new Error('Please enter a valid Student Registration Number (SRN).');
  }
  return `srn.${clean}@${STUDENT_AUTH_DOMAIN}`;
}

export function isSyntheticStudentEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${STUDENT_AUTH_DOMAIN}`));
}

export function isPasswordAuthUser(fbUser: FirebaseUser | null): boolean {
  return Boolean(fbUser?.providerData.some((p) => p.providerId === 'password'));
}

export function getCurrentAuthDomain(): string {
  return typeof window !== 'undefined' ? window.location.hostname : '';
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/unauthorized-domain': {
      const host = getCurrentAuthDomain();
      return host
        ? `Google Sign-In is not authorized for "${host}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in with your SRN / Email & Password.`
        : 'Google Sign-In is not authorized for this domain. Add this domain under Firebase Console → Authentication → Settings → Authorized domains, or sign in with your SRN / Email & Password.';
    }
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid credentials. If this is your first time logging in with a temporary password from your Class Adviser, switch to the First-Time Login tab.';
    case 'auth/email-already-in-use':
      return 'This account is already activated. Please switch to the Sign In tab and log in with your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose a password with at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign in again before changing your password.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return 'Authentication failed. Please try again.';
  }
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  try {
    const result = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return result.user;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  try {
    const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return result.user;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function changeCurrentPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    throw new Error('You must be signed in with a password account to change your password.');
  }
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  try {
    const credential = EmailAuthProvider.credential(current.email, currentPassword);
    await reauthenticateWithCredential(current, credential);
    await updatePassword(current, newPassword);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      throw new Error('Current password is incorrect.');
    }
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
