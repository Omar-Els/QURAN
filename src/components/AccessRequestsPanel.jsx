import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Card,
  Table,
  Button,
  Badge,
  Form,
  Alert,
  Nav,
  Spinner,
  Modal,
  Row,
  Col,
  InputGroup,
} from 'react-bootstrap';
import { toast } from 'react-toastify';
import {
  subscribeUsers,
  subscribeStudents,
  saveStudent,
  saveUserProfile,
} from '../services/firestoreService';
import {
  grantUserAccess,
  revokeUserAccess,
  createUserWithRole,
  activateStudentProfileAccount,
} from '../services/authService';
import {
  pickPhoneFromContacts,
  cleanPhoneNumber,
} from '../utils/mobileHelpers';

const STATUS_BADGE = {
  approved: { bg: 'success', text: undefined, label: 'مفعّل' },
  pending: { bg: 'warning', text: 'dark', label: 'بانتظار التفعيل' },
  profile_only: { bg: 'secondary', text: undefined, label: 'ملف طالب (بدون دخول)' },
  rejected: { bg: 'danger', text: undefined, label: 'مرفوض' },
  suspended: { bg: 'danger', text: undefined, label: 'موقوف' },
};

const ROLE_META = {
  admin: { label: 'مدير', bg: 'danger', icon: 'bi-shield-lock-fill' },
  teacher: { label: 'محفظ', bg: 'success', icon: 'bi-person-badge-fill' },
  student: { label: 'طالب', bg: 'info', icon: 'bi-mortarboard-fill' },
};

const ROLE_ORDER = { admin: 0, teacher: 1, student: 2 };

const normalizeRole = (role) => (role === 'user' ? 'student' : role || 'student');

const AccessRequestsPanel = ({
  mode = 'admin', // 'admin' | 'teacher'
  currentUser,
  teachers = [],
}) => {
  const [rawUsers, setRawUsers] = useState([]);
  const [rawStudents, setRawStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [rowStatus, setRowStatus] = useState({}); // { [id]: 'saving' | 'saved' | 'error' }
  const [activeTab, setActiveTab] = useState(mode === 'admin' ? 'all' : 'pending');
  const [hasInitializedTab, setHasInitializedTab] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingRoleMap, setPendingRoleMap] = useState({});
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const statusTimersRef = useRef({});

  // Activate / Promote a profile-only student (assign email + password)
  const [activateModal, setActivateModal] = useState({
    show: false,
    targetEntry: null,
    targetRole: 'student',
    teacherId: '',
    gender: '',
    email: '',
    password: '',
    submitting: false,
    error: '',
  });

  // Direct Add User Modal (Admin only: create Admin / Teacher / Student directly)
  const [showAddModal, setShowAddModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [addError, setAddError] = useState('');
  const [addFeedback, setAddFeedback] = useState('');
  const [newAccount, setNewAccount] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    gender: 'male',
    role: 'admin',
    teacherId: '',
  });

  const isAdminMode = mode === 'admin';
  const currentUserId = currentUser?.id;

  const markRowStatus = useCallback((id, status) => {
    if (statusTimersRef.current[id]) {
      clearTimeout(statusTimersRef.current[id]);
      delete statusTimersRef.current[id];
    }
    setRowStatus((prev) => ({ ...prev, [id]: status }));
    if (status === 'saved' || status === 'error') {
      statusTimersRef.current[id] = setTimeout(() => {
        setRowStatus((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        delete statusTimersRef.current[id];
      }, 2500);
    }
  }, []);

  useEffect(() => {
    const timers = statusTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  // Real-time subscriptions — NEVER call setLoading(true) after initial snapshots arrive
  useEffect(() => {
    let usersReady = false;
    let studentsReady = false;

    const markReady = () => {
      if (usersReady && studentsReady) {
        setLoading(false);
      }
    };

    const unsubUsers = subscribeUsers(
      (list) => {
        const filtered = isAdminMode ? list : list.filter((u) => normalizeRole(u.role) !== 'admin');
        setRawUsers(filtered);
        usersReady = true;
        markReady();
      },
      (error) => {
        console.error('Error subscribing to users in access panel:', error);
        usersReady = true;
        markReady();
      }
    );

    const unsubStudents = subscribeStudents(
      (list) => {
        setRawStudents(list);
        studentsReady = true;
        markReady();
      },
      (error) => {
        console.error('Error subscribing to students in access panel:', error);
        studentsReady = true;
        markReady();
      }
    );

    return () => {
      unsubUsers();
      unsubStudents();
    };
  }, [isAdminMode]);

  // Merge user accounts and unlinked profile-only students seamlessly
  const users = useMemo(() => {
    const userIdsSet = new Set(rawUsers.map((u) => String(u.id)));
    const userEmailsSet = new Set(
      rawUsers.map((u) => (u.email || '').trim().toLowerCase()).filter(Boolean)
    );

    // Enrich student accounts with latest memorizedParts / teacher / gender from `students`
    const enrichedUsers = rawUsers.map((u) => {
      if (normalizeRole(u.role) !== 'student') return u;
      const matchedStudent = rawStudents.find(
        (st) =>
          (st.userId && String(st.userId) === String(u.id)) ||
          (st.email && u.email && st.email.toLowerCase() === u.email.toLowerCase())
      );
      if (!matchedStudent) return u;
      return {
        ...u,
        studentRecord: matchedStudent,
        studentDocId: matchedStudent.id,
        memorizedParts:
          matchedStudent.memorizedParts !== undefined
            ? Number(matchedStudent.memorizedParts) || 0
            : Number(u.memorizedParts) || 0,
        teacherId: matchedStudent.teacherId || u.teacherId || '',
        teacherName: matchedStudent.teacherName || u.teacherName || '',
        gender: u.gender || matchedStudent.gender || '',
      };
    });

    // Include profile-only students (added without login accounts) so ALL students show up!
    const unlinkedStudents = rawStudents
      .filter((st) => {
        if (st.userId && userIdsSet.has(String(st.userId))) return false;
        const stEmail = (st.email || '').trim().toLowerCase();
        if (stEmail && userEmailsSet.has(stEmail)) return false;
        return true;
      })
      .map((st) => ({
        id: `student-profile:${st.id}`,
        studentDocId: st.id,
        studentRecord: st,
        isProfileOnly: true,
        name: st.name || 'طالب',
        email: st.email || '',
        phone: st.phone || '',
        role: 'student',
        accessStatus: 'profile_only',
        gender: st.gender || '',
        teacherId: st.teacherId || '',
        teacherName: st.teacherName || '',
        memorizedParts: Number(st.memorizedParts) || 0,
        level: st.level || 'مبتدئ',
      }));

    return [...enrichedUsers, ...unlinkedStudents];
  }, [rawUsers, rawStudents]);

  // Scope accounts based on role governance:
  // - Admin manages ALL accounts + ALL registered students (with or without login).
  // - Teacher manages ONLY Students (assigned to them or unassigned pending requests).
  const scopedUsers = useMemo(() => {
    const base = isAdminMode
      ? users
      : users.filter((u) => {
          const r = normalizeRole(u.role);
          if (r !== 'student') return false;
          const status = u.accessStatus || 'approved';
          if (status === 'pending') {
            return !u.teacherId || String(u.teacherId) === String(currentUserId);
          }
          return (
            String(u.teacherId) === String(currentUserId) ||
            String(u.approvedBy) === String(currentUserId)
          );
        });

    return [...base].sort((a, b) => {
      const aPending = (a.accessStatus || 'approved') === 'pending' ? 0 : 1;
      const bPending = (b.accessStatus || 'approved') === 'pending' ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      const aOrder = ROLE_ORDER[normalizeRole(a.role)] ?? 3;
      const bOrder = ROLE_ORDER[normalizeRole(b.role)] ?? 3;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (a.name || '').localeCompare(b.name || '', 'ar');
    });
  }, [users, isAdminMode, currentUserId]);

  // Live approved teachers list derived from all users + passed teachers prop
  const availableTeachers = useMemo(() => {
    const map = new Map();
    teachers.forEach((tr) => map.set(String(tr.id), tr));
    rawUsers
      .filter(
        (u) =>
          normalizeRole(u.role) === 'teacher' &&
          (u.accessStatus || 'approved') === 'approved'
      )
      .forEach((u) => map.set(String(u.id), u));
    return Array.from(map.values());
  }, [teachers, rawUsers]);

  const counts = useMemo(() => {
    const pending = scopedUsers.filter((u) => (u.accessStatus || 'approved') === 'pending').length;
    const admins = scopedUsers.filter((u) => normalizeRole(u.role) === 'admin').length;
    const teachersCount = scopedUsers.filter((u) => normalizeRole(u.role) === 'teacher').length;
    const studentsCount = scopedUsers.filter((u) => normalizeRole(u.role) === 'student').length;
    return {
      all: scopedUsers.length,
      pending,
      admin: admins,
      teacher: teachersCount,
      student: studentsCount,
    };
  }, [scopedUsers]);

  // Auto-select pending tab once on initial load if pending requests exist
  useEffect(() => {
    if (!loading && !hasInitializedTab) {
      if (counts.pending > 0) {
        setActiveTab('pending');
      } else {
        setActiveTab(isAdminMode ? 'all' : 'pending');
      }
      setHasInitializedTab(true);
    }
  }, [loading, hasInitializedTab, counts.pending, isAdminMode]);

  const displayedUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedUsers.filter((u) => {
      const role = normalizeRole(u.role);
      const status = u.accessStatus || 'approved';

      if (activeTab === 'pending' && status !== 'pending') return false;
      if (activeTab === 'admin' && role !== 'admin') return false;
      if (activeTab === 'teacher' && role !== 'teacher') return false;
      if (activeTab === 'student' && role !== 'student') return false;

      if (q) {
        const hay = `${u.name || ''} ${u.email || ''} ${u.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedUsers, activeTab, searchTerm]);

  const translateAuthError = (error) => {
    switch (error?.message) {
      case 'TEACHER_STUDENT_ONLY':
        return 'المحفظ يملك صلاحية تفعيل وإدارة حسابات الطلاب فقط.';
      case 'SELF_ROLE_CHANGE_BLOCKED':
        return 'لا يمكنك تغيير دور حسابك الحالي حمايةً للنظام من فقدان صلاحية الإدارة.';
      case 'SELF_REVOKE_BLOCKED':
        return 'لا يمكنك إيقاف حسابك الحالي.';
      case 'LAST_ADMIN_PROTECTED':
        return 'لا يمكن تغيير دور أو إيقاف آخر مدير نشط في النظام. يرجى ترقية مدير آخر أولاً.';
      case 'EMAIL_IN_USE':
        return 'البريد الإلكتروني مستخدم بالفعل لحساب آخر.';
      default:
        return 'تعذر تحديث صلاحية الحساب، يرجى المحاولة مرة أخرى.';
    }
  };

  const openActivateModal = (entry, targetRole = 'student') => {
    setActivateModal({
      show: true,
      targetEntry: entry,
      targetRole,
      teacherId: entry.teacherId || '',
      gender: entry.gender || '',
      email: entry.email || '',
      password: '',
      submitting: false,
      error: '',
    });
  };

  const handleActivateProfileSubmit = async (e) => {
    e.preventDefault();
    const { targetEntry, targetRole, teacherId, gender, email, password } = activateModal;
    if (!targetEntry?.studentRecord) return;

    if (!email.trim() || password.length < 6) {
      setActivateModal((prev) => ({
        ...prev,
        error: 'يرجى إدخال بريد إلكتروني صالح وكلمة مرور من 6 أحرف على الأقل.',
      }));
      return;
    }

    setActivateModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      let chosenTeacherId = '';
      let chosenTeacherName = '';
      if (targetRole === 'student') {
        if (isAdminMode) {
          const matched = availableTeachers.find((t) => String(t.id) === String(teacherId));
          chosenTeacherId = matched ? matched.id : '';
          chosenTeacherName = matched ? matched.name : '';
        } else {
          chosenTeacherId = currentUser?.id || '';
          chosenTeacherName = currentUser?.name || '';
        }
      }

      await activateStudentProfileAccount(targetEntry.studentRecord, {
        email,
        password,
        role: targetRole,
        gender,
        teacherId: chosenTeacherId,
        teacherName: chosenTeacherName,
        approver: currentUser,
      });

      const roleAr = ROLE_META[targetRole]?.label || 'طالب';
      setActivateModal({
        show: false,
        targetEntry: null,
        targetRole: 'student',
        teacherId: '',
        gender: '',
        email: '',
        password: '',
        submitting: false,
        error: '',
      });
      toast.success(`تم تفعيل حساب "${targetEntry.name}" بصلاحية (${roleAr}) تلقائياً.`);
    } catch (error) {
      console.error('Error activating student profile account:', error);
      setActivateModal((prev) => ({
        ...prev,
        submitting: false,
        error: translateAuthError(error),
      }));
    }
  };

  // Auto-save Section (رجال / نساء) immediately without Save click
  const handleAutoSaveGender = async (targetUser, nextGender) => {
    setFeedback({ type: '', message: '' });
    if (String(nextGender || '') === String(targetUser.gender || '')) return;

    markRowStatus(targetUser.id, 'saving');
    try {
      const now = new Date().toISOString();
      if (targetUser.isProfileOnly) {
        await saveStudent({
          ...targetUser.studentRecord,
          gender: nextGender,
          updatedAt: now,
        });
      } else {
        await saveUserProfile(targetUser.id, {
          gender: nextGender,
          updatedAt: now,
        });
        if (targetUser.studentRecord) {
          await saveStudent({
            ...targetUser.studentRecord,
            gender: nextGender,
            updatedAt: now,
          });
        }
      }
      markRowStatus(targetUser.id, 'saved');
      const label = nextGender === 'male' ? 'رجال' : nextGender === 'female' ? 'نساء' : 'غير محدد';
      toast.success(`تم حفظ قسم "${targetUser.name}" (${label}) تلقائياً`);
    } catch (error) {
      console.error('Error auto-saving gender:', error);
      markRowStatus(targetUser.id, 'error');
      toast.error('تعذر حفظ القسم، يرجى المحاولة مرة أخرى');
    }
  };

  // Auto-save Assigned Teacher immediately without Save click
  const handleAutoSaveTeacher = async (targetUser, nextTeacherId) => {
    setFeedback({ type: '', message: '' });
    if (String(nextTeacherId || '') === String(targetUser.teacherId || '')) return;

    const matched = availableTeachers.find((t) => String(t.id) === String(nextTeacherId));
    const chosenTeacherId = matched ? matched.id : '';
    const chosenTeacherName = matched ? matched.name : '';

    markRowStatus(targetUser.id, 'saving');
    try {
      if (targetUser.isProfileOnly) {
        await saveStudent({
          ...targetUser.studentRecord,
          teacherId: chosenTeacherId,
          teacherName: chosenTeacherName,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await grantUserAccess(targetUser, {
          role: 'student',
          teacherId: chosenTeacherId,
          teacherName: chosenTeacherName,
          gender: targetUser.gender || '',
          approver: currentUser,
        });
      }
      markRowStatus(targetUser.id, 'saved');
      toast.success(
        matched
          ? `تم تعيين "${targetUser.name}" للمحفظ "${matched.name}" تلقائياً`
          : `تم إلغاء تعيين المحفظ لـ "${targetUser.name}"`
      );
    } catch (error) {
      console.error('Error auto-saving assigned teacher:', error);
      markRowStatus(targetUser.id, 'error');
      toast.error(translateAuthError(error));
    }
  };

  // Auto-save Role (طالب / محفظ / مدير) immediately for approved & profile-only rows
  const handleAutoSaveRole = async (targetUser, nextRole) => {
    setFeedback({ type: '', message: '' });
    const currentRole = normalizeRole(targetUser.role);
    const status = targetUser.accessStatus || 'approved';

    // For pending/rejected/suspended rows, store selection until user clicks Activate
    if (!targetUser.isProfileOnly && status !== 'approved') {
      setPendingRoleMap((prev) => ({ ...prev, [targetUser.id]: nextRole }));
      return;
    }

    if (nextRole === currentRole) return;

    const isSelf = String(targetUser.id) === String(currentUserId);
    if (isSelf && nextRole !== 'admin') {
      toast.warning('لا يمكنك تخفيض صلاحية حسابك الحالي.');
      return;
    }

    if (targetUser.isProfileOnly) {
      if (nextRole !== 'student') {
        openActivateModal(targetUser, nextRole);
      }
      return;
    }

    // Confirm sensitive admin role promotions / demotions
    if (isAdminMode && nextRole === 'admin' && currentRole !== 'admin') {
      const ok = window.confirm(
        `هل أنت متأكد من منح "${targetUser.name}" صلاحية (مدير) كاملة على النظام؟`
      );
      if (!ok) return;
    } else if (isAdminMode && currentRole === 'admin' && nextRole !== 'admin') {
      const ok = window.confirm(
        `هل أنت متأكد من تحويل المدير "${targetUser.name}" إلى (${ROLE_META[nextRole]?.label})؟`
      );
      if (!ok) return;
    }

    setBusyId(targetUser.id);
    markRowStatus(targetUser.id, 'saving');
    try {
      await grantUserAccess(targetUser, {
        role: nextRole,
        teacherId: nextRole === 'student' ? targetUser.teacherId || '' : '',
        teacherName: nextRole === 'student' ? targetUser.teacherName || '' : '',
        gender: targetUser.gender || '',
        approver: currentUser,
      });
      markRowStatus(targetUser.id, 'saved');
      const roleAr = ROLE_META[nextRole]?.label || 'طالب';
      toast.success(`تم تحديث "${targetUser.name}" إلى (${roleAr}) وحفظ التغيير تلقائياً`);
    } catch (error) {
      console.error('Error auto-saving role:', error);
      markRowStatus(targetUser.id, 'error');
      const msg = translateAuthError(error);
      setFeedback({ type: 'danger', message: msg });
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  // Explicit Activate for pending / rejected / suspended accounts
  const handleActivateExisting = async (targetUser, explicitRole = null) => {
    setFeedback({ type: '', message: '' });
    const chosenRole =
      explicitRole || pendingRoleMap[targetUser.id] || normalizeRole(targetUser.role);

    setBusyId(targetUser.id);
    markRowStatus(targetUser.id, 'saving');
    try {
      await grantUserAccess(targetUser, {
        role: chosenRole,
        teacherId:
          chosenRole === 'student'
            ? isAdminMode
              ? targetUser.teacherId || ''
              : currentUser?.id || ''
            : '',
        teacherName:
          chosenRole === 'student'
            ? isAdminMode
              ? targetUser.teacherName || ''
              : currentUser?.name || ''
            : '',
        gender: targetUser.gender || '',
        approver: currentUser,
      });
      setPendingRoleMap((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
      markRowStatus(targetUser.id, 'saved');
      const roleAr = ROLE_META[chosenRole]?.label || 'طالب';
      toast.success(`تم تفعيل حساب "${targetUser.name}" بصلاحية (${roleAr}) بنجاح`);
    } catch (error) {
      console.error('Error activating account:', error);
      markRowStatus(targetUser.id, 'error');
      const msg = translateAuthError(error);
      setFeedback({ type: 'danger', message: msg });
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (targetUser, status = 'rejected') => {
    setFeedback({ type: '', message: '' });

    if (normalizeRole(targetUser.role) === 'admin') {
      const ok = window.confirm(
        `هل أنت متأكد من إيقاف حساب المدير "${targetUser.name}"؟`
      );
      if (!ok) return;
    }

    setBusyId(targetUser.id);
    markRowStatus(targetUser.id, 'saving');
    try {
      await revokeUserAccess(targetUser, { approver: currentUser, status });
      markRowStatus(targetUser.id, 'saved');
      toast.info(
        status === 'suspended'
          ? `تم إيقاف صلاحية الدخول للحساب "${targetUser.name}".`
          : `تم رفض طلب الحساب "${targetUser.name}".`
      );
    } catch (error) {
      console.error('Error revoking access:', error);
      markRowStatus(targetUser.id, 'error');
      const msg = translateAuthError(error);
      setFeedback({ type: 'danger', message: msg });
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handlePickContactForNew = async () => {
    setAddError('');
    setAddFeedback('');
    const result = await pickPhoneFromContacts();
    if (result.cancelled) return;
    if (result.phone) {
      setNewAccount((prev) => ({
        ...prev,
        phone: result.phone,
        name: !prev.name.trim() && result.name ? result.name : prev.name,
      }));
      setAddFeedback(`تم استيراد الرقم (${result.phone}) من جهات اتصال الموبايل.`);
    } else if (result.message) {
      setAddFeedback(result.message);
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setAddError('');
    setAddFeedback('');

    if (!newAccount.name.trim() || !newAccount.email.trim() || newAccount.password.length < 6) {
      setAddError('يرجى إدخال الاسم والبريد الإلكتروني وكلمة مرور من 6 أحرف على الأقل.');
      return;
    }

    setCreating(true);
    try {
      const matchedTeacher = availableTeachers.find(
        (tr) => String(tr.id) === String(newAccount.teacherId)
      );
      const createdName = newAccount.name.trim();
      const roleAr = ROLE_META[newAccount.role]?.label || 'طالب';
      await createUserWithRole({
        name: newAccount.name,
        email: newAccount.email,
        password: newAccount.password,
        phone: cleanPhoneNumber(newAccount.phone),
        gender: newAccount.gender,
        role: newAccount.role,
        teacherId: newAccount.role === 'student' ? matchedTeacher?.id || '' : '',
        teacherName: newAccount.role === 'student' ? matchedTeacher?.name || '' : '',
        approver: currentUser,
      });

      setShowAddModal(false);
      setNewAccount({
        name: '',
        email: '',
        password: '',
        phone: '',
        gender: 'male',
        role: 'admin',
        teacherId: '',
      });
      toast.success(`تم إنشاء حساب "${createdName}" بصلاحية (${roleAr}) وتفعيله بنجاح.`);
    } catch (error) {
      console.error('Error creating user account:', error);
      setAddError(translateAuthError(error));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <Card className="dashboard-card shadow border-0 mb-4">
        <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h5 className="mb-0 fw-bold">
              <i className="bi bi-shield-lock-fill text-gold me-2"></i>
              {isAdminMode
                ? 'إدارة الأدوار والصلاحيات (مدير / محفظ / طالب)'
                : 'طلبات ومنح صلاحيات الطلاب'}
            </h5>
            {counts.pending > 0 && (
              <Badge bg="warning" text="dark" pill>
                {counts.pending} بانتظار التفعيل
              </Badge>
            )}
            {isAdminMode && (
              <div className="d-flex gap-1 flex-wrap">
                <Badge bg="danger" pill>مدراء: {counts.admin}</Badge>
                <Badge bg="success" pill>محفظون: {counts.teacher}</Badge>
                <Badge bg="info" pill>طلاب: {counts.student}</Badge>
              </div>
            )}
          </div>

          {isAdminMode && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setAddError('');
                setAddFeedback('');
                setShowAddModal(true);
              }}
            >
              <i className="bi bi-person-plus-fill me-1"></i>
              إضافة مدير / محفظ / طالب
            </Button>
          )}
        </Card.Header>

        <Card.Body>
          {feedback.message && (
            <Alert
              variant={feedback.type}
              dismissible
              onClose={() => setFeedback({ type: '', message: '' })}
              className="mb-3"
            >
              {feedback.message}
            </Alert>
          )}

          <div className="small text-muted mb-3">
            <i className="bi bi-lightning-charge-fill text-success me-1"></i>
            {isAdminMode
              ? 'أي تعديل في الدور أو القسم أو المحفظ يُحفظ تلقائياً وفورياً بدون تحديث الصفحة، وتظهر التحديثات لحظياً.'
              : 'بصفتك محفظاً يمكنك تفعيل طلبات الطلاب ليصبحوا طلاباً معتمدين تحت إشرافك وإدارة صلاحية دخولهم لحظياً.'}
          </div>

          {/* Filter Tabs + Search */}
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <Nav
              variant="pills"
              activeKey={activeTab}
              onSelect={(k) => setActiveTab(k || 'all')}
              className="gap-1 flex-wrap"
            >
              {isAdminMode && (
                <Nav.Item>
                  <Nav.Link eventKey="all" className="py-1 px-3 small">
                    الجميع ({counts.all})
                  </Nav.Link>
                </Nav.Item>
              )}
              <Nav.Item>
                <Nav.Link eventKey="pending" className="py-1 px-3 small">
                  طلبات التفعيل ({counts.pending})
                </Nav.Link>
              </Nav.Item>
              {isAdminMode ? (
                <>
                  <Nav.Item>
                    <Nav.Link eventKey="admin" className="py-1 px-3 small">
                      المدراء ({counts.admin})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="teacher" className="py-1 px-3 small">
                      المحفظون ({counts.teacher})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="student" className="py-1 px-3 small">
                      الطلاب ({counts.student})
                    </Nav.Link>
                  </Nav.Item>
                </>
              ) : (
                <Nav.Item>
                  <Nav.Link eventKey="all" className="py-1 px-3 small">
                    طلاب تحت صلاحيتي ({counts.all})
                  </Nav.Link>
                </Nav.Item>
              )}
            </Nav>

            <InputGroup size="sm" style={{ maxWidth: '280px' }}>
              <InputGroup.Text>
                <i className="bi bi-search"></i>
              </InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="بحث بالاسم أو البريد أو الهاتف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </div>

          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" size="sm" variant="success" />
              <span className="ms-2 text-muted small">جاري تحميل الحسابات والصلاحيات...</span>
            </div>
          ) : displayedUsers.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <i className="bi bi-check2-circle fs-2 d-block mb-2 text-success"></i>
              {activeTab === 'pending'
                ? 'لا توجد طلبات صلاحيات بانتظار التفعيل حالياً'
                : 'لا توجد حسابات مطابقة في هذه القائمة'}
            </div>
          ) : (
            <Table responsive hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>المستخدم</th>
                  <th>الحالة</th>
                  <th>{isAdminMode ? 'الدور (طالب / محفظ / مدير)' : 'الصفة'}</th>
                  {isAdminMode && <th>القسم (رجال / نساء)</th>}
                  {isAdminMode && <th>المحفظ المسؤول (للطالب)</th>}
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {displayedUsers.map((u) => {
                  const savedRole = normalizeRole(u.role);
                  const status = u.accessStatus || 'approved';
                  const isPendingLike = !u.isProfileOnly && status !== 'approved';
                  const selectedRole = isPendingLike
                    ? pendingRoleMap[u.id] || savedRole
                    : savedRole;
                  const roleMeta = ROLE_META[savedRole] || ROLE_META.student;
                  const statusMeta = STATUS_BADGE[status] || STATUS_BADGE.approved;
                  const isBusy = busyId === u.id || rowStatus[u.id] === 'saving';
                  const isSelf = String(u.id) === String(currentUserId);
                  const rStatus = rowStatus[u.id];

                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          <span className="fw-bold">{u.name}</span>
                          {isSelf && (
                            <Badge bg="warning" text="dark" className="small">
                              أنت
                            </Badge>
                          )}
                          {Number(u.memorizedParts) > 0 && (
                            <Badge bg="success" className="small">
                              <i className="bi bi-book-half me-1"></i>
                              {u.memorizedParts} جزء
                            </Badge>
                          )}
                        </div>
                        {u.email && <small className="text-muted d-block">{u.email}</small>}
                        {u.phone && (
                          <small className="text-muted" dir="ltr">
                            {u.phone}
                          </small>
                        )}
                      </td>

                      <td>
                        <Badge bg={statusMeta.bg} text={statusMeta.text}>
                          {statusMeta.label}
                        </Badge>
                        {u.approvedByName && status === 'approved' && (
                          <small className="text-muted d-block mt-1">
                            بواسطة: {u.approvedByName}
                          </small>
                        )}
                        {rStatus === 'saving' && (
                          <small className="text-primary d-block mt-1">
                            <Spinner animation="border" size="sm" style={{ width: '0.65rem', height: '0.65rem' }} className="me-1" />
                            جاري الحفظ...
                          </small>
                        )}
                        {rStatus === 'saved' && (
                          <small className="text-success d-block mt-1">
                            <i className="bi bi-check2-circle me-1"></i>
                            محفوظ تلقائياً
                          </small>
                        )}
                        {rStatus === 'error' && (
                          <small className="text-danger d-block mt-1">
                            <i className="bi bi-exclamation-circle me-1"></i>
                            فشل الحفظ
                          </small>
                        )}
                      </td>

                      <td style={{ minWidth: isAdminMode ? '160px' : '90px' }}>
                        {isAdminMode ? (
                          <div>
                            <Form.Select
                              size="sm"
                              aria-label={`دور ${u.name}`}
                              value={selectedRole}
                              disabled={isSelf || isBusy}
                              onChange={(e) => handleAutoSaveRole(u, e.target.value)}
                            >
                              <option value="student">طالب</option>
                              <option value="teacher">محفظ</option>
                              <option value="admin">مدير</option>
                            </Form.Select>
                            <div className="mt-1">
                              <Badge bg={roleMeta.bg} className="small">
                                <i className={`bi ${roleMeta.icon} me-1`}></i>
                                الحالي: {roleMeta.label}
                              </Badge>
                            </div>
                          </div>
                        ) : (
                          <Badge bg={roleMeta.bg}>
                            <i className={`bi ${roleMeta.icon} me-1`}></i>
                            {roleMeta.label}
                          </Badge>
                        )}
                      </td>

                      {isAdminMode && (
                        <td style={{ minWidth: '135px' }}>
                          <Form.Select
                            size="sm"
                            aria-label={`قسم ${u.name}`}
                            value={u.gender || ''}
                            disabled={isBusy}
                            onChange={(e) => handleAutoSaveGender(u, e.target.value)}
                          >
                            <option value="">-- غير محدد --</option>
                            <option value="male">رجال</option>
                            <option value="female">نساء</option>
                          </Form.Select>
                        </td>
                      )}

                      {isAdminMode && (
                        <td style={{ minWidth: '175px' }}>
                          {savedRole === 'student' ? (
                            <Form.Select
                              size="sm"
                              aria-label={`محفظ ${u.name}`}
                              value={u.teacherId || ''}
                              disabled={isBusy}
                              onChange={(e) => handleAutoSaveTeacher(u, e.target.value)}
                            >
                              <option value="">-- بدون محفظ --</option>
                              {availableTeachers.map((tr) => (
                                <option key={tr.id} value={tr.id}>
                                  {tr.name}
                                </option>
                              ))}
                            </Form.Select>
                          ) : (
                            <span className="text-muted small">—</span>
                          )}
                        </td>
                      )}

                      <td>
                        <div className="d-flex flex-wrap gap-1 align-items-center">
                          {u.isProfileOnly ? (
                            <Button
                              size="sm"
                              variant="outline-success"
                              disabled={isBusy}
                              onClick={() => openActivateModal(u, isAdminMode ? selectedRole : 'student')}
                            >
                              <i className="bi bi-key me-1"></i>
                              {isAdminMode ? 'إنشاء حساب دخول' : 'منح حساب دخول'}
                            </Button>
                          ) : isAdminMode ? (
                            isSelf ? (
                              <Badge bg="secondary" className="py-2 px-2">
                                <i className="bi bi-shield-check me-1"></i>
                                حسابك محمي
                              </Badge>
                            ) : status !== 'approved' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={isBusy}
                                  onClick={() => handleActivateExisting(u, selectedRole)}
                                >
                                  <i className="bi bi-check-circle me-1"></i>
                                  تفعيل كـ {ROLE_META[selectedRole]?.label}
                                </Button>
                                {status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={isBusy}
                                    onClick={() => handleRevoke(u, 'rejected')}
                                  >
                                    رفض
                                  </Button>
                                )}
                              </>
                            ) : (
                              <>
                                <Badge bg="body-tertiary" text="success" className="border small py-1 px-2">
                                  <i className="bi bi-check2-all me-1"></i>
                                  حفظ تلقائي
                                </Badge>
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  disabled={isBusy}
                                  onClick={() => handleRevoke(u, 'suspended')}
                                >
                                  إيقاف
                                </Button>
                              </>
                            )
                          ) : status !== 'approved' ? (
                            <>
                              <Button
                                size="sm"
                                variant="success"
                                disabled={isBusy}
                                onClick={() => handleActivateExisting(u, 'student')}
                              >
                                <i className="bi bi-check-circle me-1"></i>
                                منح صلاحية طالب
                              </Button>
                              {status === 'pending' && (
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  disabled={isBusy}
                                  onClick={() => handleRevoke(u, 'rejected')}
                                >
                                  رفض
                                </Button>
                              )}
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline-danger"
                              disabled={isBusy}
                              onClick={() => handleRevoke(u, 'suspended')}
                            >
                              إيقاف الدخول
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      {/* Admin Modal: Create New Account with Any Role (Admin / Teacher / Student) */}
      {isAdminMode && (
        <Modal
          show={showAddModal}
          onHide={() => !creating && setShowAddModal(false)}
          centered
          backdrop="static"
        >
          <Modal.Header closeButton>
            <Modal.Title className="fw-bold">
              <i className="bi bi-person-plus-fill text-success me-2"></i>
              إضافة حساب جديد وتحديد دوره
            </Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateAccount}>
            <Modal.Body>
              {addError && (
                <Alert variant="danger" dismissible onClose={() => setAddError('')}>
                  {addError}
                </Alert>
              )}
              {addFeedback && (
                <Alert variant="info" dismissible onClose={() => setAddFeedback('')}>
                  {addFeedback}
                </Alert>
              )}

              <Form.Group className="mb-3">
                <Form.Label className="fw-semibold">اختر الدور / الصلاحية *</Form.Label>
                <Row className="g-2">
                  {[
                    { id: 'admin', label: 'مدير', icon: 'bi-shield-lock-fill', desc: 'صلاحيات كاملة' },
                    { id: 'teacher', label: 'محفظ', icon: 'bi-person-badge-fill', desc: 'إدارة طلابه وحلقاته' },
                    { id: 'student', label: 'طالب', icon: 'bi-mortarboard-fill', desc: 'بوابة الطالب' },
                  ].map((opt) => {
                    const active = newAccount.role === opt.id;
                    return (
                      <Col xs={4} key={opt.id}>
                        <button
                          type="button"
                          onClick={() => setNewAccount((prev) => ({ ...prev, role: opt.id }))}
                          className={`btn w-100 py-2 px-1 d-flex flex-column align-items-center ${
                            active ? 'btn-success text-white shadow-sm' : 'btn-outline-success'
                          }`}
                        >
                          <i className={`bi ${opt.icon} fs-5 mb-1`}></i>
                          <span className="fw-bold small">{opt.label}</span>
                          <small style={{ fontSize: '0.7rem', opacity: active ? 0.92 : 0.78 }}>
                            {opt.desc}
                          </small>
                        </button>
                      </Col>
                    );
                  })}
                </Row>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>الاسم الكامل *</Form.Label>
                <Form.Control
                  type="text"
                  required
                  placeholder="أدخل الاسم الكامل"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount((prev) => ({ ...prev, name: e.target.value }))}
                />
              </Form.Group>

              <Row className="g-2 mb-3">
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>البريد الإلكتروني *</Form.Label>
                    <Form.Control
                      type="email"
                      required
                      dir="ltr"
                      placeholder="name@example.com"
                      value={newAccount.email}
                      onChange={(e) =>
                        setNewAccount((prev) => ({ ...prev, email: e.target.value }))
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>كلمة المرور *</Form.Label>
                    <Form.Control
                      type="password"
                      required
                      minLength={6}
                      placeholder="6 أحرف على الأقل"
                      value={newAccount.password}
                      onChange={(e) =>
                        setNewAccount((prev) => ({ ...prev, password: e.target.value }))
                      }
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Form.Group className="mb-3">
                <Form.Label>رقم الهاتف (اختياري)</Form.Label>
                <InputGroup>
                  <Form.Control
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    placeholder="01xxxxxxxxx"
                    value={newAccount.phone}
                    onChange={(e) => setNewAccount((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="outline-success"
                    onClick={handlePickContactForNew}
                  >
                    <i className="bi bi-person-lines-fill me-1"></i>
                    من الموبايل
                  </Button>
                </InputGroup>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>القسم (لمشاريع السرد والحلقات)</Form.Label>
                <Row className="g-2">
                  {[
                    { id: 'male', label: 'قسم الرجال', icon: 'bi-person-standing' },
                    { id: 'female', label: 'قسم النساء', icon: 'bi-person-standing-dress' },
                  ].map((g) => (
                    <Col xs={6} key={g.id}>
                      <button
                        type="button"
                        onClick={() => setNewAccount((prev) => ({ ...prev, gender: g.id }))}
                        className={`btn btn-sm w-100 py-2 ${
                          newAccount.gender === g.id ? 'btn-success text-white' : 'btn-outline-success'
                        }`}
                      >
                        <i className={`bi ${g.icon} me-1`}></i>
                        {g.label}
                      </button>
                    </Col>
                  ))}
                </Row>
              </Form.Group>

              {newAccount.role === 'student' && (
                <Form.Group className="mb-2">
                  <Form.Label>المحفظ المسؤول (اختياري)</Form.Label>
                  <Form.Select
                    value={newAccount.teacherId}
                    onChange={(e) =>
                      setNewAccount((prev) => ({ ...prev, teacherId: e.target.value }))
                    }
                  >
                    <option value="">-- بدون محفظ (تعيين لاحقاً) --</option>
                    {availableTeachers.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => setShowAddModal(false)}
                disabled={creating}
              >
                إلغاء
              </Button>
              <Button variant="primary" type="submit" disabled={creating}>
                {creating ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    جاري الإنشاء...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-circle me-2"></i>
                    إنشاء وتفعيل الحساب
                  </>
                )}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      )}

      {/* Modal: Activate Login / Promote a Profile-Only Student */}
      <Modal
        show={activateModal.show}
        onHide={() =>
          !activateModal.submitting &&
          setActivateModal((prev) => ({ ...prev, show: false }))
        }
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">
            <i className="bi bi-key-fill text-success me-2"></i>
            {activateModal.targetRole === 'student'
              ? `إنشاء حساب دخول للطالب: ${activateModal.targetEntry?.name || ''}`
              : `ترقية "${activateModal.targetEntry?.name || ''}" إلى ${ROLE_META[activateModal.targetRole]?.label}`}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleActivateProfileSubmit}>
          <Modal.Body>
            {activateModal.error && (
              <Alert
                variant="danger"
                dismissible
                onClose={() => setActivateModal((prev) => ({ ...prev, error: '' }))}
              >
                {activateModal.error}
              </Alert>
            )}
            <Alert variant="info" className="small">
              <i className="bi bi-info-circle me-1"></i>
              أدخل البريد الإلكتروني وكلمة المرور لتفعيل الدخول لهذا الحساب
              {activateModal.targetRole !== 'student'
                ? ' — سيتم نقل كامل ملفه (الأجزاء المحفوظة والمستوى) وإزالته من جدول الطلاب تلقائياً.'
                : ' وربطه بملفه الحالي كما هو.'}
            </Alert>

            <Form.Group className="mb-3">
              <Form.Label>البريد الإلكتروني *</Form.Label>
              <Form.Control
                type="email"
                required
                dir="ltr"
                placeholder="name@example.com"
                value={activateModal.email}
                onChange={(e) =>
                  setActivateModal((prev) => ({ ...prev, email: e.target.value }))
                }
              />
            </Form.Group>

            <Form.Group className="mb-2">
              <Form.Label>كلمة المرور *</Form.Label>
              <Form.Control
                type="password"
                required
                minLength={6}
                placeholder="6 أحرف على الأقل"
                value={activateModal.password}
                onChange={(e) =>
                  setActivateModal((prev) => ({ ...prev, password: e.target.value }))
                }
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              disabled={activateModal.submitting}
              onClick={() => setActivateModal((prev) => ({ ...prev, show: false }))}
            >
              إلغاء
            </Button>
            <Button variant="success" type="submit" disabled={activateModal.submitting}>
              {activateModal.submitting ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  جاري التفعيل...
                </>
              ) : (
                <>
                  <i className="bi bi-check-circle me-2"></i>
                  تأكيد وتفعيل الحساب
                </>
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
};

export default AccessRequestsPanel;
