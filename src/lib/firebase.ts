import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { RoleKey, UserRecord } from '../types/steamhub';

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const BOOTSTRAP_ADMIN_EMAIL = 'ntwanaenyani@gmail.com';

const app: FirebaseApp = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function buildUserRecordFromFirebase(
  fbUser: FirebaseUser,
  existing?: Partial<UserRecord>
): UserRecord {
  const email = (fbUser.email || '').toLowerCase();
  const isBootstrap = fbUser.emailVerified && email === BOOTSTRAP_ADMIN_EMAIL;
  const fallbackName = email ? email.split('@')[0].replace(/[._-]+/g, ' ') : 'SteamHub User';
  const usernameBase = (email.split('@')[0] || fbUser.uid.slice(0, 12))
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  const role: RoleKey = existing?.role || (isBootstrap ? 'super_admin' : 'learner');

  return {
    id: fbUser.uid,
    username: existing?.username || usernameBase || fbUser.uid.slice(0, 10),
    displayName: (existing?.displayName || fbUser.displayName || fallbackName).slice(0, 120),
    ...(existing?.nickname ? { nickname: existing.nickname.slice(0, 60) } : {}),
    email,
    role,
    status: existing?.status === 'disabled' ? 'disabled' : 'active',
    region: existing?.region || 'Gauteng North',
    avatarEmoji: existing?.avatarEmoji || (isBootstrap ? '🛡️' : '🚀'),
    avatarUrl: existing?.avatarUrl || fbUser.photoURL || undefined,
    bio: existing?.bio,
    points: typeof existing?.points === 'number' ? existing.points : 0,
    streakDays: typeof existing?.streakDays === 'number' ? existing.streakDays : 1,
    courseIds: existing?.courseIds || ['Coding Foundations'],
    appIds: existing?.appIds || ['makecode', 'scratch', 'tinkercad', 'codeorg'],
    linkedLearnerIds: existing?.linkedLearnerIds || [],
    lastActiveAt: new Date().toISOString(),
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
}

export async function syncFirebaseUserProfile(fbUser: FirebaseUser): Promise<UserRecord> {
  const path = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let existingData: Partial<UserRecord> | undefined;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const d = snap.data() as Record<string, unknown>;
      existingData = {
        displayName: typeof d.displayName === 'string' ? d.displayName : undefined,
        nickname: typeof d.nickname === 'string' ? d.nickname : undefined,
        role: typeof d.role === 'string' ? (d.role as RoleKey) : undefined,
        status: d.status === 'disabled' ? 'disabled' : 'active',
        region: typeof d.region === 'string' ? (d.region as UserRecord['region']) : undefined,
        avatarEmoji: typeof d.avatarEmoji === 'string' ? d.avatarEmoji : undefined,
        avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : undefined,
        bio: typeof d.bio === 'string' ? d.bio : undefined,
        points: typeof d.points === 'number' ? d.points : undefined,
        streakDays: typeof d.streakDays === 'number' ? d.streakDays : undefined,
        courseIds: Array.isArray(d.courseIds) ? (d.courseIds as string[]) : undefined,
        appIds: Array.isArray(d.appIds) ? (d.appIds as string[]) : undefined,
        linkedLearnerIds: Array.isArray(d.linkedLearnerIds)
          ? (d.linkedLearnerIds as string[])
          : undefined,
      };
    }
  } catch (error) {
    // Surface permission diagnostics cleanly without blocking sign-in offline
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  const record = buildUserRecordFromFirebase(fbUser, existingData);

  // Only create profile doc on first sign-in (matching firestore.rules schema)
  if (!existingData && fbUser.emailVerified) {
    try {
      await setDoc(userRef, {
        uid: record.id,
        displayName: record.displayName.slice(0, 120),
        role: record.role,
        status: record.status,
        region: record.region,
        avatarEmoji: (record.avatarEmoji || '🚀').slice(0, 16),
        ...(record.avatarUrl ? { avatarUrl: record.avatarUrl.slice(0, 500) } : {}),
        points: record.points,
        streakDays: record.streakDays,
        courseIds: record.courseIds.slice(0, 30),
        appIds: record.appIds.slice(0, 30),
        linkedLearnerIds: record.linkedLearnerIds.slice(0, 15),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', fbUser.uid, 'private', 'account'), {
        email: record.email.slice(0, 160),
        pushEnabled: false,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }
  }

  return record;
}

export async function signInWithGoogle(): Promise<UserRecord> {
  const credential = await signInWithPopup(auth, googleProvider);
  return syncFirebaseUserProfile(credential.user);
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

// Run startup connection check safely
void testConnection();
