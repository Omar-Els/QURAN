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
  getUsers,
  getUserByEmail,
  getUserProfile,
  saveUserProfile,
  saveStudent,
  getStudentByUser,
  deleteStudentRecordOnly,
  unassignTeacherStudents,
  getStudentDetails,
  saveStudentDetails,
  saveNotification,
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
  const copy = {
    ...user,
    role: normalizeRole(user.role),
    accessStatus: user.accessStatus || 'approved',
  };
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
    accessStatus: 'approved',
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

  // 1. If user record exists in Firestore with a stored password hash, verify directly
  if (firestoreUser && (firestoreUser.passwordHash || firestoreUser.password)) {
    const incomingHash = await hashPassword(password);
    const matches =
      (firestoreUser.passwordHash && firestoreUser.passwordHash === incomingHash) ||
      (firestoreUser.password && firestoreUser.password === password);
    if (!matches) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const normalizedUserRole = normalizeRole(firestoreUser.role);
    const accessStatus = firestoreUser.accessStatus || 'approved';

    if (accessStatus === 'rejected' || accessStatus === 'suspended') {
      throw new Error('ACCESS_REVOKED');
    }
    if (normalizedUserRole !== 'admin' && accessStatus === 'pending') {
      throw new Error(`ACCESS_PENDING:${normalizedUserRole}`);
    }

    if (expectedRole && normalizedUserRole !== expectedRole && normalizedUserRole !== 'admin') {
      throw new Error(`ROLE_MISMATCH:${normalizedUserRole}`);
    }

    const updated = {
      ...firestoreUser,
      role: normalizedUserRole,
      accessStatus,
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
      const accessStatus = existing?.accessStatus || 'approved';
      if (resolvedRole !== 'admin' && accessStatus === 'pending') {
        throw new Error(`ACCESS_PENDING:${resolvedRole}`);
      }
      if (resolvedRole !== 'admin' && (accessStatus === 'rejected' || accessStatus === 'suspended')) {
        throw new Error('ACCESS_REVOKED');
      }
      if (expectedRole && resolvedRole !== expectedRole && resolvedRole !== 'admin') {
        throw new Error(`ROLE_MISMATCH:${resolvedRole}`);
      }
      const profile = existing
        ? { ...existing, role: resolvedRole, accessStatus, createdAt: existing.createdAt || now, lastLogin: now }
        : {
            id: cred.user.uid,
            name: cred.user.displayName || normalizedEmail.split('@')[0],
            email: normalizedEmail,
            role: resolvedRole,
            accessStatus: 'approved',
            authProvider: 'firebase_auth',
            createdAt: now,
            updatedAt: now,
            lastLogin: now,
          };
      await saveUserProfile(cred.user.uid, profile);
      return stripSensitive(profile);
    } catch (err) {
      if (
        err?.message?.startsWith('ROLE_MISMATCH:') ||
        err?.message?.startsWith('ACCESS_PENDING:') ||
        err?.message === 'ACCESS_REVOKED'
      ) {
        throw err;
      }
      throw new Error('INVALID_CREDENTIALS');
    }
  }

  throw new Error('INVALID_CREDENTIALS');
};

/**
 * Public self-registration: only 'student' (default) or 'teacher' (request).
 * Accounts start in 'pending' status until granted access:
 * - Admin grants access to both Teachers and Students.
 * - Teacher grants access to Students.
 */
export const registerWithFirebase = async ({
  name,
  email,
  password,
  role = 'student',
  phone = '',
  age = '',
  gender = '',
  teacherId = '',
  teacherName = '',
  position = '',
}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const safeRole = role === 'teacher' ? 'teacher' : 'student';
  const now = new Date().toISOString();

  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const uid = `${safeRole}-${Date.now()}`;
  const passwordHash = await hashPassword(password);
  const newUser = {
    id: uid,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: safeRole,
    requestedRole: safeRole,
    accessStatus: 'pending',
    approvedBy: '',
    approvedByName: '',
    approvedAt: null,
    phone: phone || '',
    age: age ? parseInt(age, 10) : '',
    gender: gender === 'female' ? 'female' : gender === 'male' ? 'male' : '',
    bio: '',
    position:
      position || (safeRole === 'teacher' ? 'محفظ قرآن كريم' : 'طالب تحفيظ'),
    teacherId: safeRole === 'student' ? teacherId : '',
    teacherName: safeRole === 'student' ? teacherName : '',
    profileImage: null,
    createdAt: now,
    updatedAt: now,
    lastLogin: null,
  };

  await saveUserProfile(uid, newUser);

  // Notify Admin / Teacher about the pending access request
  try {
    await saveNotification({
      id: `req-${Date.now()}`,
      title: safeRole === 'teacher' ? 'طلب صلاحية محفظ جديد' : 'طلب صلاحية طالب جديد',
      message:
        safeRole === 'teacher'
          ? `تقدّم ${name.trim()} بطلب تسجيل كمحفظ وبانتظار موافقة المدير.`
          : `تقدّم ${name.trim()} بطلب تسجيل كطالب${teacherName ? ` (المحفظ المطلوب: ${teacherName})` : ''} وبانتظار تفعيل الحساب.`,
      type: 'access_request',
      targetUserId: uid,
      read: false,
      date: now,
    });
  } catch {
    // Non-blocking notification failure
  }

  return { ...stripSensitive(newUser), requiresApproval: true };
};

export const createTeacherAccount = async ({
  name,
  email,
  password,
  phone = '',
  gender = '',
  position = 'محفظ قرآن كريم',
  bio = '',
  approver = null,
}) => {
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
    requestedRole: 'teacher',
    accessStatus: 'approved',
    approvedBy: approver?.id || 'admin',
    approvedByName: approver?.name || 'مدير النظام',
    approvedAt: now,
    phone,
    age: '',
    gender: gender === 'female' ? 'female' : gender === 'male' ? 'male' : '',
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

export const createStudentAccount = async ({
  name,
  email,
  password,
  phone = '',
  age = '',
  gender = '',
  level = 'مبتدئ',
  memorizedParts = 0,
  teacherId = '',
  teacherName = '',
  profileImage = null,
  approver = null,
}) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const now = new Date().toISOString();
  const uid = `student-${Date.now()}`;
  const passwordHash = await hashPassword(password);
  const parts = Math.min(30, Math.max(0, parseInt(memorizedParts, 10) || 0));
  const safeGender = gender === 'female' ? 'female' : gender === 'male' ? 'male' : '';

  const newUser = {
    id: uid,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'student',
    requestedRole: 'student',
    accessStatus: 'approved',
    approvedBy: approver?.id || '',
    approvedByName: approver?.name || '',
    approvedAt: now,
    phone: phone || '',
    age: age ? parseInt(age, 10) : '',
    gender: safeGender,
    level: level || 'مبتدئ',
    memorizedParts: parts,
    progress: Math.round((parts / 30) * 100),
    bio: '',
    position: 'طالب تحفيظ',
    teacherId: teacherId || '',
    teacherName: teacherName || '',
    profileImage: profileImage || null,
    createdAt: now,
    updatedAt: now,
    lastLogin: null,
  };

  const newStudent = {
    id: `st-${Date.now()}`,
    userId: uid,
    name: name.trim(),
    email: normalizedEmail,
    phone: phone || '',
    age: age ? parseInt(age, 10) : '',
    gender: safeGender,
    level: level || 'مبتدئ',
    memorizedParts: parts,
    progress: Math.round((parts / 30) * 100),
    teacherId: teacherId || '',
    teacherName: teacherName || '',
    lastSession: '-',
    nextSession: '-',
    joinDate: now.split('T')[0],
    profileImage: profileImage || null,
    createdAt: now,
    updatedAt: now,
  };

  await saveUserProfile(uid, newUser);
  await saveStudent(newStudent);

  return { user: stripSensitive(newUser), student: newStudent };
};

/**
 * Creates a new approved account directly with any role ('admin' | 'teacher' | 'student').
 * Only an Admin may create 'admin' or 'teacher' accounts.
 */
export const createUserWithRole = async ({
  name,
  email,
  password,
  role = 'student',
  phone = '',
  gender = '',
  position = '',
  teacherId = '',
  teacherName = '',
  approver = null,
}) => {
  const approverRole = normalizeRole(approver?.role);
  const targetRole =
    role === 'admin' || role === 'teacher' || role === 'student' ? role : 'student';

  if (approverRole === 'teacher' && targetRole !== 'student') {
    throw new Error('TEACHER_STUDENT_ONLY');
  }
  if (approverRole !== 'admin' && approverRole !== 'teacher') {
    throw new Error('UNAUTHORIZED');
  }

  if (targetRole === 'student') {
    return createStudentAccount({
      name,
      email,
      password,
      phone,
      gender,
      teacherId: approverRole === 'teacher' ? approver?.id || '' : teacherId,
      teacherName: approverRole === 'teacher' ? approver?.name || '' : teacherName,
      approver,
    });
  }

  if (targetRole === 'teacher') {
    const teacher = await createTeacherAccount({
      name,
      email,
      password,
      phone,
      gender,
      position: position || 'محفظ قرآن كريم',
      approver,
    });
    return { user: teacher, student: null };
  }

  // Creating an additional Admin account (unlimited admins supported)
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const now = new Date().toISOString();
  const uid = `admin-${Date.now()}`;
  const passwordHash = await hashPassword(password);

  const newAdmin = {
    id: uid,
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    requestedRole: 'admin',
    accessStatus: 'approved',
    approvedBy: approver?.id || 'admin',
    approvedByName: approver?.name || 'مدير النظام',
    approvedAt: now,
    phone: phone || '',
    age: '',
    gender: gender === 'female' ? 'female' : gender === 'male' ? 'male' : '',
    bio: '',
    position: position || 'مدير النظام',
    teacherId: '',
    teacherName: '',
    profileImage: null,
    createdAt: now,
    updatedAt: now,
    lastLogin: null,
  };

  await saveUserProfile(uid, newAdmin);
  return { user: stripSensitive(newAdmin), student: null };
};

const ensureAnotherActiveAdminExists = async (excludeUserId) => {
  const allUsers = await getUsers();
  const otherActiveAdmins = allUsers.filter(
    (u) =>
      String(u.id) !== String(excludeUserId) &&
      normalizeRole(u.role) === 'admin' &&
      (u.accessStatus || 'approved') === 'approved'
  );
  if (otherActiveAdmins.length === 0) {
    throw new Error('LAST_ADMIN_PROTECTED');
  }
};

/**
 * Grants or changes role/access for a user account:
 * - Admin can assign 'admin', 'teacher', or 'student' (unlimited admins).
 * - Admin cannot demote themselves or leave the system without an active admin.
 * - Teacher can ONLY grant 'student' access (and links the student to themselves).
 */
export const grantUserAccess = async (
  targetUser,
  { role = null, teacherId = undefined, teacherName = undefined, gender = undefined, approver }
) => {
  if (!approver || !targetUser) {
    throw new Error('UNAUTHORIZED');
  }

  const approverRole = normalizeRole(approver.role);
  const currentTargetRole = normalizeRole(targetUser.role);

  if (approverRole === 'teacher') {
    if (currentTargetRole !== 'student' || (role && role !== 'student')) {
      throw new Error('TEACHER_STUDENT_ONLY');
    }
  } else if (approverRole !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }

  const finalRole =
    approverRole === 'admin'
      ? role === 'admin'
        ? 'admin'
        : role === 'teacher'
          ? 'teacher'
          : 'student'
      : 'student';

  // Safety guardrails for admin accounts
  if (currentTargetRole === 'admin' && finalRole !== 'admin') {
    if (String(targetUser.id) === String(approver.id)) {
      throw new Error('SELF_ROLE_CHANGE_BLOCKED');
    }
    await ensureAnotherActiveAdminExists(targetUser.id);
  }

  const resolvedTeacherId =
    finalRole === 'student'
      ? teacherId !== undefined
        ? teacherId
        : approverRole === 'teacher'
          ? approver.id
          : targetUser.teacherId || ''
      : '';

  const resolvedTeacherName =
    finalRole === 'student'
      ? teacherName !== undefined
        ? teacherName
        : approverRole === 'teacher'
          ? approver.name
          : targetUser.teacherName || ''
      : '';

  const resolvedGender =
    gender !== undefined
      ? gender === 'female'
        ? 'female'
        : gender === 'male'
          ? 'male'
          : ''
      : targetUser.gender || '';

  const positionLabel =
    finalRole === 'admin'
      ? 'مدير النظام'
      : finalRole === 'teacher'
        ? 'محفظ قرآن كريم'
        : 'طالب تحفيظ';

  const now = new Date().toISOString();

  // 1. Check if the user currently has a record in `students` collection
  const existingStudent = await getStudentByUser(targetUser);

  // Build transferred profile fields so NOTHING is lost when moving roles
  let carriedFields = {
    memorizedParts: Number(targetUser.memorizedParts) || 0,
    progress: Number(targetUser.progress) || 0,
    level: targetUser.level || 'مبتدئ',
    joinDate: targetUser.joinDate || (targetUser.createdAt || now).split('T')[0],
    age: targetUser.age || '',
    phone: targetUser.phone || '',
    profileImage: targetUser.profileImage || null,
    archivedStudentDetails: targetUser.archivedStudentDetails || null,
  };

  if (existingStudent) {
    const existingDetails = await getStudentDetails(existingStudent.id).catch(() => null);
    carriedFields = {
      memorizedParts:
        existingStudent.memorizedParts !== undefined
          ? Number(existingStudent.memorizedParts) || 0
          : carriedFields.memorizedParts,
      progress:
        existingStudent.progress !== undefined
          ? Number(existingStudent.progress) || 0
          : carriedFields.progress,
      level: existingStudent.level || carriedFields.level,
      joinDate: existingStudent.joinDate || carriedFields.joinDate,
      age: existingStudent.age || carriedFields.age,
      phone: existingStudent.phone || carriedFields.phone,
      profileImage: existingStudent.profileImage || carriedFields.profileImage,
      archivedStudentDetails: existingDetails || carriedFields.archivedStudentDetails,
    };
  }

  // 2. If leaving Teacher role (Teacher -> Student or Teacher -> Admin), unassign former students
  if (currentTargetRole === 'teacher' && finalRole !== 'teacher') {
    await unassignTeacherStudents(targetUser.id);
  }

  // 3. Save updated user profile with full carried-over data
  const updatedProfile = {
    ...targetUser,
    ...carriedFields,
    role: finalRole,
    gender: resolvedGender,
    accessStatus: 'approved',
    position: positionLabel,
    teacherId: resolvedTeacherId,
    teacherName: resolvedTeacherName,
    approvedBy: approver.id,
    approvedByName: approver.name || (approverRole === 'admin' ? 'مدير النظام' : 'محفظ'),
    approvedAt: now,
    updatedAt: now,
  };

  await saveUserProfile(targetUser.id, updatedProfile);

  // 4. Sync `students` collection cleanly based on destination role:
  //    - If destination is 'student': create/update their student doc + restore details
  //    - If destination is 'teacher' or 'admin': REMOVE from `students` so they don't appear under Students or Teacher Assignment!
  if (finalRole === 'student') {
    const studentDocId = existingStudent?.id || `st-${Date.now()}`;
    const studentPayload = {
      ...(existingStudent || {}),
      id: studentDocId,
      userId: targetUser.id,
      name: targetUser.name,
      email: targetUser.email || existingStudent?.email || '',
      phone: carriedFields.phone || '',
      age: carriedFields.age || '',
      gender: resolvedGender,
      level: carriedFields.level || 'مبتدئ',
      memorizedParts: carriedFields.memorizedParts || 0,
      progress:
        carriedFields.progress ||
        Math.round(((carriedFields.memorizedParts || 0) / 30) * 100),
      teacherId: resolvedTeacherId,
      teacherName: resolvedTeacherName,
      lastSession: existingStudent?.lastSession || '-',
      nextSession: existingStudent?.nextSession || '-',
      joinDate: carriedFields.joinDate || now.split('T')[0],
      profileImage: carriedFields.profileImage || null,
      createdAt: existingStudent?.createdAt || now,
      updatedAt: now,
    };

    await saveStudent(studentPayload);

    if (!existingStudent && carriedFields.archivedStudentDetails) {
      await saveStudentDetails(studentDocId, carriedFields.archivedStudentDetails);
    }
  } else if (existingStudent) {
    // Promoted / moved out of Student role -> remove cleanly from `students` & `studentDetails`
    await deleteStudentRecordOnly(existingStudent.id);
  }

  return stripSensitive(updatedProfile);
};

/**
 * Converts a profile-only student (exists in `students` without a `users` login account)
 * into a full login account with role 'student', 'teacher', or 'admin', transferring their
 * entire memorization profile cleanly.
 */
export const activateStudentProfileAccount = async (
  studentRecord,
  {
    email,
    password,
    role = 'student',
    gender = undefined,
    teacherId = undefined,
    teacherName = undefined,
    approver = null,
  }
) => {
  if (!approver || !studentRecord) {
    throw new Error('UNAUTHORIZED');
  }

  const approverRole = normalizeRole(approver.role);
  const finalRole =
    approverRole === 'admin'
      ? role === 'admin'
        ? 'admin'
        : role === 'teacher'
          ? 'teacher'
          : 'student'
      : 'student';

  if (approverRole === 'teacher' && role && role !== 'student') {
    throw new Error('TEACHER_STUDENT_ONLY');
  }
  if (approverRole !== 'admin' && approverRole !== 'teacher') {
    throw new Error('UNAUTHORIZED');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('INVALID_EMAIL');
  }
  const existing = await getUserByEmail(normalizedEmail);
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const now = new Date().toISOString();
  const uid = `${finalRole}-${Date.now()}`;
  const passwordHash = await hashPassword(password);
  const existingDetails = await getStudentDetails(studentRecord.id).catch(() => null);

  const resolvedGender =
    gender !== undefined
      ? gender === 'female'
        ? 'female'
        : gender === 'male'
          ? 'male'
          : ''
      : studentRecord.gender || '';

  const resolvedTeacherId =
    finalRole === 'student'
      ? teacherId !== undefined
        ? teacherId
        : approverRole === 'teacher'
          ? approver.id
          : studentRecord.teacherId || ''
      : '';

  const resolvedTeacherName =
    finalRole === 'student'
      ? teacherName !== undefined
        ? teacherName
        : approverRole === 'teacher'
          ? approver.name
          : studentRecord.teacherName || ''
      : '';

  const positionLabel =
    finalRole === 'admin'
      ? 'مدير النظام'
      : finalRole === 'teacher'
        ? 'محفظ قرآن كريم'
        : 'طالب تحفيظ';

  const parts = Number(studentRecord.memorizedParts) || 0;
  const progress =
    studentRecord.progress !== undefined
      ? Number(studentRecord.progress) || 0
      : Math.round((parts / 30) * 100);

  const newUser = {
    id: uid,
    name: (studentRecord.name || '').trim(),
    email: normalizedEmail,
    passwordHash,
    role: finalRole,
    requestedRole: finalRole,
    accessStatus: 'approved',
    approvedBy: approver.id,
    approvedByName: approver.name || (approverRole === 'admin' ? 'مدير النظام' : 'محفظ'),
    approvedAt: now,
    phone: studentRecord.phone || '',
    age: studentRecord.age || '',
    gender: resolvedGender,
    level: studentRecord.level || 'مبتدئ',
    memorizedParts: parts,
    progress,
    joinDate: studentRecord.joinDate || now.split('T')[0],
    bio: '',
    position: positionLabel,
    teacherId: resolvedTeacherId,
    teacherName: resolvedTeacherName,
    profileImage: studentRecord.profileImage || null,
    archivedStudentDetails: existingDetails || null,
    createdAt: studentRecord.createdAt || now,
    updatedAt: now,
    lastLogin: null,
  };

  await saveUserProfile(uid, newUser);

  if (finalRole === 'student') {
    await saveStudent({
      ...studentRecord,
      userId: uid,
      email: normalizedEmail,
      gender: resolvedGender,
      teacherId: resolvedTeacherId,
      teacherName: resolvedTeacherName,
      updatedAt: now,
    });
  } else {
    // Promoted to Teacher or Admin -> remove from `students` cleanly!
    await deleteStudentRecordOnly(studentRecord.id);
  }

  return stripSensitive(newUser);
};

export const revokeUserAccess = async (targetUser, { approver, status = 'rejected' }) => {
  if (!approver || !targetUser) {
    throw new Error('UNAUTHORIZED');
  }

  const approverRole = normalizeRole(approver.role);
  const currentTargetRole = normalizeRole(targetUser.role);

  if (approverRole === 'teacher' && currentTargetRole !== 'student') {
    throw new Error('TEACHER_STUDENT_ONLY');
  }

  if (approverRole !== 'admin' && approverRole !== 'teacher') {
    throw new Error('UNAUTHORIZED');
  }

  if (String(targetUser.id) === String(approver.id)) {
    throw new Error('SELF_REVOKE_BLOCKED');
  }

  if (currentTargetRole === 'admin') {
    await ensureAnotherActiveAdminExists(targetUser.id);
  }

  const now = new Date().toISOString();
  const updatedProfile = {
    ...targetUser,
    accessStatus: status,
    revokedBy: approver.id,
    revokedByName: approver.name || '',
    updatedAt: now,
  };

  await saveUserProfile(targetUser.id, updatedProfile);
  return stripSensitive(updatedProfile);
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
