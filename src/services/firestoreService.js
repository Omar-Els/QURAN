import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Recursively strips `undefined` fields because Firestore rejects `undefined` values.
 */
export const sanitizeForFirestore = (value) => {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item));
  }
  const cleaned = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) {
      cleaned[k] = sanitizeForFirestore(v);
    }
  }
  return cleaned;
};

// ---------------- Users ----------------

export const getUserProfile = async (uid) => {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', String(uid)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

export const getUserByEmail = async (email) => {
  if (!email) return null;
  const q = query(collection(db, 'users'), where('email', '==', email));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const first = snap.docs[0];
  return { id: first.id, ...first.data() };
};

export const getUsers = async () => {
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map((d) => {
    const data = d.data();
    const copy = { id: d.id, ...data };
    delete copy.password;
    delete copy.passwordHash;
    return copy;
  });
};

export const getTeachers = async () => {
  const users = await getUsers();
  return users.filter(
    (u) => u.role === 'teacher' && (u.accessStatus || 'approved') === 'approved'
  );
};

export const getPendingUsers = async () => {
  const users = await getUsers();
  return users.filter((u) => u.accessStatus === 'pending');
};

export const getManageableUsers = async () => {
  const users = await getUsers();
  return users.filter((u) => u.role !== 'admin');
};

export const saveUserProfile = async (uid, data) => {
  const docId = String(uid);
  const payload = sanitizeForFirestore({ ...data, id: docId });
  await setDoc(doc(db, 'users', docId), payload, { merge: true });
  return payload;
};

export const deleteUserProfile = async (uid) => {
  await deleteDoc(doc(db, 'users', String(uid)));
};

// ---------------- Students ----------------

export const getStudents = async () => {
  const snap = await getDocs(collection(db, 'students'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const getStudentById = async (id) => {
  const snap = await getDoc(doc(db, 'students', String(id)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

export const getStudentByUser = async (user) => {
  if (!user) return null;
  const students = await getStudents();
  return (
    students.find((s) => s.userId && String(s.userId) === String(user.id)) ||
    students.find((s) => s.email && user.email && s.email.toLowerCase() === user.email.toLowerCase()) ||
    students.find((s) => s.name && user.name && s.name.trim() === user.name.trim()) ||
    null
  );
};

export const saveStudent = async (student) => {
  const docId = String(student.id);
  const payload = sanitizeForFirestore({ ...student, id: docId });
  await setDoc(doc(db, 'students', docId), payload, { merge: true });
  return payload;
};

export const deleteStudentCascade = async (id) => {
  const studentId = String(id);
  const batch = writeBatch(db);

  batch.delete(doc(db, 'students', studentId));
  batch.delete(doc(db, 'studentDetails', studentId));

  // Delete related sessions
  const sessionsSnap = await getDocs(collection(db, 'sessions'));
  sessionsSnap.docs.forEach((d) => {
    const data = d.data();
    if (String(data.studentId) === studentId || String(data.student?.id) === studentId) {
      batch.delete(d.ref);
    }
  });

  // Delete related reviews (if linked to student)
  const reviewsSnap = await getDocs(collection(db, 'reviews'));
  reviewsSnap.docs.forEach((d) => {
    const data = d.data();
    if (String(data.studentId) === studentId) {
      batch.delete(d.ref);
    }
  });

  // Remove student from competitions
  const competitionsSnap = await getDocs(collection(db, 'competitions'));
  competitionsSnap.docs.forEach((d) => {
    const data = d.data();
    if (Array.isArray(data.participants) && data.participants.includes(studentId)) {
      batch.update(d.ref, {
        participants: data.participants.filter((pid) => pid !== studentId),
      });
    }
  });

  // Remove related notifications
  const notificationsSnap = await getDocs(collection(db, 'notifications'));
  notificationsSnap.docs.forEach((d) => {
    const data = d.data();
    if (String(data.studentId) === studentId) {
      batch.delete(d.ref);
    }
  });

  await batch.commit();
};

// ---------------- Student Details (sub-records per student) ----------------

export const getStudentDetails = async (studentId) => {
  const snap = await getDoc(doc(db, 'studentDetails', String(studentId)));
  return snap.exists() ? snap.data() : null;
};

export const saveStudentDetails = async (studentId, partialDetails) => {
  const docId = String(studentId);
  const payload = sanitizeForFirestore(partialDetails);
  await setDoc(doc(db, 'studentDetails', docId), payload, { merge: true });
  return payload;
};

// ---------------- Sessions (Schedule) ----------------

export const getSessions = async () => {
  const snap = await getDocs(collection(db, 'sessions'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const saveSession = async (session) => {
  const docId = String(session.id);
  const payload = sanitizeForFirestore({ ...session, id: docId });
  await setDoc(doc(db, 'sessions', docId), payload, { merge: true });
  return payload;
};

export const deleteSession = async (id) => {
  await deleteDoc(doc(db, 'sessions', String(id)));
};

// ---------------- Reviews ----------------

export const getReviews = async () => {
  const snap = await getDocs(collection(db, 'reviews'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const saveReview = async (review) => {
  const docId = String(review.id);
  const payload = sanitizeForFirestore({ ...review, id: docId });
  await setDoc(doc(db, 'reviews', docId), payload, { merge: true });
  return payload;
};

export const deleteReview = async (id) => {
  await deleteDoc(doc(db, 'reviews', String(id)));
};

// ---------------- Competitions ----------------

export const getCompetitions = async () => {
  const snap = await getDocs(collection(db, 'competitions'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const saveCompetition = async (competition) => {
  const docId = String(competition.id);
  const payload = sanitizeForFirestore({ ...competition, id: docId });
  await setDoc(doc(db, 'competitions', docId), payload, { merge: true });
  return payload;
};

export const deleteCompetition = async (id) => {
  await deleteDoc(doc(db, 'competitions', String(id)));
};

// ---------------- Notifications ----------------

export const getNotifications = async () => {
  const snap = await getDocs(collection(db, 'notifications'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const saveNotification = async (notification) => {
  const docId = String(notification.id);
  const payload = sanitizeForFirestore({ ...notification, id: docId });
  await setDoc(doc(db, 'notifications', docId), payload, { merge: true });
  return payload;
};

export const saveNotificationsBatch = async (notifications) => {
  if (!notifications.length) return;
  const batch = writeBatch(db);
  notifications.forEach((n) => {
    const docId = String(n.id);
    batch.set(doc(db, 'notifications', docId), sanitizeForFirestore({ ...n, id: docId }), { merge: true });
  });
  await batch.commit();
};

export const deleteNotificationDoc = async (id) => {
  await deleteDoc(doc(db, 'notifications', String(id)));
};

export const clearAllNotifications = async () => {
  const snap = await getDocs(collection(db, 'notifications'));
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
};

// ---------------- Contact Messages ----------------

export const saveContactMessage = async (message) => {
  const docId = String(message.id);
  const payload = sanitizeForFirestore({ ...message, id: docId });
  await setDoc(doc(db, 'contactMessages', docId), payload);
  return payload;
};
