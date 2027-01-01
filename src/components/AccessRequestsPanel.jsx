import { useState, useEffect, useCallback, useMemo } from 'react';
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
import {
  getUsers,
  getManageableUsers,
  getStudents,
  saveStudent,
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
  onChanged,
}) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [activeTab, setActiveTab] = useState(mode === 'admin' ? 'all' : 'pending');
  const [hasInitializedTab, setHasInitializedTab] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleSelections, setRoleSelections] = useState({});
  const [teacherSelections, setTeacherSelections] = useState({});
  const [genderSelections, setGenderSelections] = useState({});
  const [feedback, setFeedback] = useState({ type: '', message: '' });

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

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, studentList] = await Promise.all([
        isAdminMode ? getUsers() : getManageableUsers(),
        getStudents(),
      ]);

      const userIdsSet = new Set(userList.map((u) => String(u.id)));
      const userEmailsSet = new Set(
        userList.map((u) => (u.email || '').trim().toLowerCase()).filter(Boolean)
      );

      // Enrich student accounts with latest memorizedParts / teacher from `students`
      const enrichedUsers = userList.map((u) => {
        if (normalizeRole(u.role) !== 'student') return u;
        const matchedStudent = studentList.find(
          (st) =>
            (st.userId && String(st.userId) === String(u.id)) ||
            (st.email && u.email && st.email.toLowerCase() === u.email.toLowerCase())
        );
        if (!matchedStudent) return u;
        return {
          ...u,
          memorizedParts:
            matchedStudent.memorizedParts !== undefined
              ? Number(matchedStudent.memorizedParts) || 0
              : Number(u.memorizedParts) || 0,
          teacherId: matchedStudent.teacherId || u.teacherId || '',
          teacherName: matchedStudent.teacherName || u.teacherName || '',
        };
      });

      // Include profile-only students (added without login accounts) so ALL students show up!
      const unlinkedStudents = studentList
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

      setUsers([...enrichedUsers, ...unlinkedStudents]);
    } catch (error) {
      console.error('Error loading users and students for access panel:', error);
    } finally {
      setLoading(false);
    }
  }, [isAdminMode]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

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
            return !u.teacherId || String(u.teacherId) === String(currentUser?.id);
          }
          return (
            String(u.teacherId) === String(currentUser?.id) ||
            String(u.approvedBy) === String(currentUser?.id)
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
  }, [users, isAdminMode, currentUser?.id]);

  // Live approved teachers list derived from all users + passed teachers prop
  const availableTeachers = useMemo(() => {
    const map = new Map();
    teachers.forEach((tr) => map.set(String(tr.id), tr));
    users
      .filter(
        (u) =>
          !u.isProfileOnly &&
          normalizeRole(u.role) === 'teacher' &&
          (u.accessStatus || 'approved') === 'approved'
      )
      .forEach((u) => map.set(String(u.id), u));
    return Array.from(map.values());
  }, [teachers, users]);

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

  // Auto-select pending tab once on load if pending requests exist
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
    const selTeacher =
      teacherSelections[entry.id] !== undefined
        ? teacherSelections[entry.id]
        : entry.teacherId || '';
    const selGender =
      genderSelections[entry.id] !== undefined
        ? genderSelections[entry.id]
        : entry.gender || '';

    setActivateModal({
      show: true,
      targetEntry: entry,
      targetRole,
      teacherId: selTeacher,
      gender: selGender,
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
      setRoleSelections((prev) => {
        const next = { ...prev };
        delete next[targetEntry.id];
        return next;
      });
      setFeedback({
        type: 'success',
        message: `تم تفعيل حساب "${targetEntry.name}" بصلاحية (${roleAr}) ونقل ملفه بالكامل بنجاح.`,
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (error) {
      console.error('Error activating student profile account:', error);
      setActivateModal((prev) => ({
        ...prev,
        submitting: false,
        error: translateAuthError(error),
      }));
    }
  };

  const handleApplyRole = async (targetUser, explicitRole = null) => {
    setFeedback({ type: '', message: '' });

    const currentRole = normalizeRole(targetUser.role);
    const chosenRole = explicitRole || roleSelections[targetUser.id] || currentRole;
    const isSelf = String(targetUser.id) === String(currentUser?.id);

    if (isSelf && chosenRole !== 'admin') {
      setFeedback({ type: 'warning', message: 'لا يمكنك تخفيض صلاحية حسابك الحالي.' });
      return;
    }

    // Handle profile-only students (no login email/password yet)
    if (targetUser.isProfileOnly) {
      if (chosenRole !== 'student') {
        // Promoting a profile-only student to Teacher or Admin requires login credentials
        openActivateModal(targetUser, chosenRole);
        return;
      }

      // Updating teacher assignment or gender section directly on the student profile
      setBusyId(targetUser.id);
      try {
        const selId =
          teacherSelections[targetUser.id] !== undefined
            ? teacherSelections[targetUser.id]
            : targetUser.teacherId || '';
        const matched = availableTeachers.find((t) => String(t.id) === String(selId));
        const chosenGender =
          genderSelections[targetUser.id] !== undefined
            ? genderSelections[targetUser.id]
            : targetUser.gender || '';

        await saveStudent({
          ...targetUser.studentRecord,
          teacherId: matched ? matched.id : '',
          teacherName: matched ? matched.name : '',
          gender: chosenGender,
          updatedAt: new Date().toISOString(),
        });

        setFeedback({
          type: 'success',
          message: `تم تحديث بيانات الطالب "${targetUser.name}" بنجاح.`,
        });
        setTeacherSelections((prev) => {
          const next = { ...prev };
          delete next[targetUser.id];
          return next;
        });
        setGenderSelections((prev) => {
          const next = { ...prev };
          delete next[targetUser.id];
          return next;
        });
        await loadUsers();
        if (typeof onChanged === 'function') {
          await onChanged();
        }
      } catch (error) {
        console.error('Error updating profile-only student:', error);
        setFeedback({ type: 'danger', message: 'تعذر تحديث بيانات الطالب.' });
      } finally {
        setBusyId(null);
      }
      return;
    }

    // Confirm sensitive admin role promotions / demotions
    if (isAdminMode && chosenRole === 'admin' && currentRole !== 'admin') {
      const ok = window.confirm(
        `هل أنت متأكد من منح "${targetUser.name}" صلاحية (مدير) كاملة على النظام؟`
      );
      if (!ok) return;
    } else if (isAdminMode && currentRole === 'admin' && chosenRole !== 'admin') {
      const ok = window.confirm(
        `هل أنت متأكد من تحويل المدير "${targetUser.name}" إلى (${ROLE_META[chosenRole]?.label})؟`
      );
      if (!ok) return;
    }

    setBusyId(targetUser.id);
    try {
      let chosenTeacherId;
      let chosenTeacherName;

      if (chosenRole === 'student') {
        if (isAdminMode) {
          const selId =
            teacherSelections[targetUser.id] !== undefined
              ? teacherSelections[targetUser.id]
              : targetUser.teacherId || '';
          const matched = availableTeachers.find((t) => String(t.id) === String(selId));
          chosenTeacherId = matched ? matched.id : '';
          chosenTeacherName = matched ? matched.name : '';
        } else {
          chosenTeacherId = currentUser?.id || '';
          chosenTeacherName = currentUser?.name || '';
        }
      }

      const chosenGender =
        genderSelections[targetUser.id] !== undefined
          ? genderSelections[targetUser.id]
          : targetUser.gender || '';

      await grantUserAccess(targetUser, {
        role: chosenRole,
        teacherId: chosenTeacherId,
        teacherName: chosenTeacherName,
        gender: chosenGender,
        approver: currentUser,
      });

      const roleAr = ROLE_META[chosenRole]?.label || 'طالب';
      setFeedback({
        type: 'success',
        message: `تم تحديث حساب "${targetUser.name}" بنجاح ليصبح بصلاحية (${roleAr}) ونقل ملفه بالكامل.`,
      });
      setRoleSelections((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
      setGenderSelections((prev) => {
        const next = { ...prev };
        delete next[targetUser.id];
        return next;
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (error) {
      console.error('Error updating role/access:', error);
      setFeedback({
        type: 'danger',
        message: translateAuthError(error),
      });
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
    try {
      await revokeUserAccess(targetUser, { approver: currentUser, status });
      setFeedback({
        type: 'warning',
        message:
          status === 'suspended'
            ? `تم إيقاف صلاحية الدخول للحساب "${targetUser.name}".`
            : `تم رفض طلب الحساب "${targetUser.name}".`,
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
    } catch (error) {
      console.error('Error revoking access:', error);
      setFeedback({
        type: 'danger',
        message: translateAuthError(error),
      });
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

      const roleAr = ROLE_META[newAccount.role]?.label || 'طالب';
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
      setFeedback({
        type: 'success',
        message: `تم إنشاء حساب "${newAccount.name.trim()}" بصلاحية (${roleAr}) وتفعيله بنجاح.`,
      });
      await loadUsers();
      if (typeof onChanged === 'function') {
        await onChanged();
      }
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
            <i className="bi bi-info-circle me-1"></i>
            {isAdminMode
              ? 'يمكنك من هنا تغيير دور أي مستخدم بين (طالب / محفظ / مدير) مباشرةً، وتعيين المحفظ المسؤول للطلاب، أو إضافة أي عدد من المدراء معك.'
              : 'بصفتك محفظاً يمكنك تفعيل طلبات الطلاب ليصبحوا طلاباً معتمدين تحت إشرافك وإدارة صلاحية دخولهم.'}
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
                  const selectedRole = roleSelections[u.id] || savedRole;
                  const roleMeta = ROLE_META[savedRole] || ROLE_META.student;
                  const status = u.accessStatus || 'approved';
                  const statusMeta = STATUS_BADGE[status] || STATUS_BADGE.approved;
                  const isBusy = busyId === u.id;
                  const isSelf = String(u.id) === String(currentUser?.id);
                  const currentSelTeacher =
                    teacherSelections[u.id] !== undefined
                      ? teacherSelections[u.id]
                      : u.teacherId || '';
                  const currentSelGender =
                    genderSelections[u.id] !== undefined
                      ? genderSelections[u.id]
                      : u.gender || '';
                  const roleChanged = selectedRole !== savedRole;
                  const teacherChanged =
                    selectedRole === 'student' &&
                    String(currentSelTeacher || '') !== String(u.teacherId || '');
                  const genderChanged = String(currentSelGender || '') !== String(u.gender || '');
                  const hasPendingChanges = roleChanged || teacherChanged || genderChanged;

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
                        <small className="text-muted d-block">{u.email}</small>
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
                      </td>

                      <td style={{ minWidth: isAdminMode ? '160px' : '90px' }}>
                        {isAdminMode ? (
                          <div>
                            <Form.Select
                              size="sm"
                              aria-label={`دور ${u.name}`}
                              value={selectedRole}
                              disabled={isSelf || isBusy}
                              onChange={(e) =>
                                setRoleSelections((prev) => ({
                                  ...prev,
                                  [u.id]: e.target.value,
                                }))
                              }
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
                            value={currentSelGender}
                            disabled={isBusy}
                            onChange={(e) =>
                              setGenderSelections((prev) => ({
                                ...prev,
                                [u.id]: e.target.value,
                              }))
                            }
                          >
                            <option value="">-- غير محدد --</option>
                            <option value="male">رجال</option>
                            <option value="female">نساء</option>
                          </Form.Select>
                        </td>
                      )}

                      {isAdminMode && (
                        <td style={{ minWidth: '175px' }}>
                          {selectedRole === 'student' ? (
                            <Form.Select
                              size="sm"
                              value={currentSelTeacher}
                              disabled={isBusy}
                              onChange={(e) =>
                                setTeacherSelections((prev) => ({
                                  ...prev,
                                  [u.id]: e.target.value,
                                }))
                              }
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
                            isAdminMode ? (
                              <>
                                {hasPendingChanges && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={isBusy}
                                    onClick={() => handleApplyRole(u, selectedRole)}
                                  >
                                    {isBusy ? (
                                      <Spinner animation="border" size="sm" />
                                    ) : (
                                      <>
                                        <i className="bi bi-check2-circle me-1"></i>
                                        {selectedRole !== 'student'
                                          ? `ترقية كـ ${ROLE_META[selectedRole]?.label}`
                                          : 'حفظ التغيير'}
                                      </>
                                    )}
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline-success"
                                  disabled={isBusy}
                                  onClick={() => openActivateModal(u, selectedRole)}
                                >
                                  <i className="bi bi-key me-1"></i>
                                  إنشاء حساب دخول
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline-success"
                                disabled={isBusy}
                                onClick={() => openActivateModal(u, 'student')}
                              >
                                <i className="bi bi-key me-1"></i>
                                منح حساب دخول
                              </Button>
                            )
                          ) : isAdminMode ? (
                            isSelf ? (
                              <>
                                {genderChanged ? (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={isBusy}
                                    onClick={() => handleApplyRole(u, 'admin')}
                                  >
                                    حفظ القسم
                                  </Button>
                                ) : (
                                  <Badge bg="secondary" className="py-2 px-2">
                                    <i className="bi bi-shield-check me-1"></i>
                                    حسابك محمي
                                  </Badge>
                                )}
                              </>
                            ) : status !== 'approved' ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={isBusy}
                                  onClick={() => handleApplyRole(u, selectedRole)}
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
                                <Button
                                  size="sm"
                                  variant={hasPendingChanges ? 'primary' : 'outline-secondary'}
                                  disabled={isBusy || !hasPendingChanges}
                                  onClick={() => handleApplyRole(u, selectedRole)}
                                >
                                  {isBusy ? (
                                    <Spinner animation="border" size="sm" />
                                  ) : (
                                    <>
                                      <i className="bi bi-check2-circle me-1"></i>
                                      {hasPendingChanges ? 'حفظ التغيير' : 'مطبّق'}
                                    </>
                                  )}
                                </Button>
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
                                onClick={() => handleApplyRole(u, 'student')}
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
