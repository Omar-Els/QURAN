import {
  signInWithEmailAndPassword,
  signOut,
  updatePassword as firebaseUpdatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import { collection, getDocs } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  getUserByEmail,
  getUserProfile,
  saveUserProfile,
  saveStudent,
} from './firestoreService';

const normalizeRole = (role) => (role === 'user' ? 'student' : role || 'student');

const hashPassword = async (plain) => {
  const data = new TextEncoder().encode(String(plain));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

const isAuthDisabledError = (error) =>
  error?.code === 'auth/configuration-not-found' ||
  error?.code === 'auth/operation-not-allowed';

const stripSensitive = (user) => {
  if (!user) return null;
  const copy = { ...user, role: normalizeRole(user.role) };
  delete copy.password;
  delete copy.passwordHash;
  return copy;
};

/**
 * Ensures the default admin user exists in Firestore if the users collection is empty.
 */
const ensureDefaultAdmin = async () => {
  const snap = await getDocs(collection(db, 'users'));
  if (!snap.empty) return;

  const now = new Date().toISOString();
  const passwordHash = await hashPassword('admin123');
  await saveUserProfile('admin-1', {
    id: 'admin-1',
    name: 'مدير النظام',
    email: 'admin@example.com',
    passwordHash,
    role: 'admin',
    phone: '',
    age: '',
    bio: '',
    position: 'مدير النظام',
    profileImage: null,
    createdAt: now,
    updatedAt: now,
    lastLogin: now,
  });
};

export const loginWithFirebase = async (email, password, expectedRole = null) => {
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date().toISOString();

  await ensureDefaultAdmin();
  const firestoreUser = await getUserByEmail(normalizedEmail);

  // 1. If user record exists in Firestore with a stored password hash, verify directly (no 400 console noise)
  if (firestoreUser && (firestoreUser.passwordHash || firestoreUser.password)) {
    const incomingHash = await hashPassword(password);
    const matches =
      (firestoreUser.passwordHash && firestoreUser.passwordHash === incomingHash) ||
      (firestoreUser.password && firestoreUser.password === password);
    if (!matches) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const normalizedUserRole = normalizeRole(firestoreUser.role);
    if (expectedRole && normalizedUserRole !== expectedRole && normalizedUserRole !== 'admin') {
      throw new Error(`ROLE_MISMATCH:${normalizedUserRole}`);
    }
    const updated = {
      ...firestoreUser,
      role: normalizedUserRole,
      createdAt: firestoreUser.createdAt || now,
      lastLogin: now,
    };
    await saveUserProfile(firestoreUser.id, updated);
    return stripSensitive(updated);
  }

  // 2. Only try Firebase Auth if the account explicitly uses Firebase Auth provider
  if (firestoreUser?.authProvider === 'firebase_auth') {
    try {
      const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const existing = await getUserProfile(cred.user.uid);
      const resolvedRole = normalizeRole(
        existing?.role || (normalizedEmail === 'admin@example.com' ? 'admin' : 'student')
      );
      if (expectedRole && resolvedRole !== expectedRole && resolvedRole !== 'admin') {
        throw new Error(`ROLE_MISMATCH:${resolvedRole}`);
      }
      const profile = existing
        ? { ...existing, role: resolvedRole, createdAt: existing.createdAt || now, lastLogin: now }
        : {
            id: cred.user.uid,
            name: cred.user.displayName || normalizedEmail.split('@')[0],
            email: normalizedEmail,
            role: resolvedRole,
            authProvider: 'firebase_auth',
            createdAt: now,
            updatedAt: now,
            lastLogin: now,
          };
      await saveUserProfile(cred.user.uid, profile);
      return stripSensitive(profile);
    } catch (err) {
      if (err?.message?.startsWith('ROLE_MISMATCH:')) {
        throw err;
      }
      throw new Error('INVALID_CREDENTIALS');
    }
  }

  throw new Error('INVALID_CREDENTIALS');
};

export const registerWithFirebase = async ({
  name,
  email,
  password,
  role,
  phone,
  age,
  teacherId = '',
  teacherName = '',
  position = '',
}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedRole = normalizeRole(role || 'student');
  const now = new Date().toISOString();

  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const uid = `${normalizedRole}-${Date.now()}`;
  const passwordHash = await hashPassword(password);
  const newUser = {
    id: uid,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: normalizedRole,
    phone: phone || '',
    age: age ? parseInt(age, 10) : '',
    bio: '',
    position:
      position ||
      (normalizedRole === 'admin'
        ? 'مدير النظام'
        : normalizedRole === 'teacher'
          ? 'محفظ قرآن كريم'
          : 'طالب تحفيظ'),
    teacherId: normalizedRole === 'student' ? teacherId : '',
    teacherName: normalizedRole === 'student' ? teacherName : '',
    profileImage: null,
    createdAt: now,
    updatedAt: now,
    lastLogin: now,
  };

  await saveUserProfile(uid, newUser);

  // If registering as a student, automatically create a linked student record in Firestore
  if (normalizedRole === 'student') {
    await saveStudent({
      id: `st-${Date.now()}`,
      userId: uid,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone || '',
      age: age ? parseInt(age, 10) : '',
      level: 'مبتدئ',
      memorizedParts: 0,
      progress: 0,
      teacherId: teacherId || '',
      teacherName: teacherName || '',
      lastSession: '-',
      nextSession: '-',
      joinDate: now.split('T')[0],
      profileImage: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return stripSensitive(newUser);
};

export const createTeacherAccount = async ({ name, email, password, phone = '', position = 'محفظ قرآن كريم', bio = '' }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const now = new Date().toISOString();
  const uid = `teacher-${Date.now()}`;
  const passwordHash = await hashPassword(password || '123456');

  const newTeacher = {
    id: uid,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'teacher',
    phone,
    age: '',
    bio,
    position: position || 'محفظ قرآن كريم',
    profileImage: null,
    createdAt: now,
    updatedAt: now,
    lastLogin: null,
  };

  await saveUserProfile(uid, newTeacher);
  return stripSensitive(newTeacher);
};

export const changeUserPassword = async (uid, currentPassword, newPassword) => {
  const currentFirebaseUser = auth.currentUser;
  if (currentFirebaseUser && currentFirebaseUser.email) {
    try {
      const credential = EmailAuthProvider.credential(currentFirebaseUser.email, currentPassword);
      await reauthenticateWithCredential(currentFirebaseUser, credential);
      await firebaseUpdatePassword(currentFirebaseUser, newPassword);
      await saveUserProfile(uid, { updatedAt: new Date().toISOString() });
      return;
    } catch (error) {
      if (error?.code === 'auth/wrong-password' || error?.code === 'auth/invalid-credential') {
        throw new Error('WRONG_PASSWORD');
      }
      if (!isAuthDisabledError(error)) {
        throw error;
      }
    }
  }

  const profile = await getUserProfile(uid);
  if (!profile) {
    throw new Error('USER_NOT_FOUND');
  }
  const currentHash = await hashPassword(currentPassword);
  const matches =
    (profile.passwordHash && profile.passwordHash === currentHash) ||
    (profile.password && profile.password === currentPassword);
  if (!matches) {
    throw new Error('WRONG_PASSWORD');
  }

  const newHash = await hashPassword(newPassword);
  await saveUserProfile(uid, {
    passwordHash: newHash,
    updatedAt: new Date().toISOString(),
  });
};

export const logoutFromFirebase = async () => {
  try {
    await signOut(auth);
  } catch {
    // Ignore if Firebase Auth was not active
  }
};
