import { useState, useEffect, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Badge,
  Modal,
  Form,
  Table,
  Alert,
  ProgressBar,
  Nav,
  Spinner,
} from 'react-bootstrap';
import {
  subscribeSardProjects,
  saveSardProject,
  deleteSardProject,
  subscribeUsers,
  saveUserProfile,
  saveNotification,
} from '../services/firestoreService';
import { getEffectiveRole, updateUserProfile } from '../features/auth/authSlice';
import { formatWhatsAppPhone } from '../utils/competitionExport';

const RATING_BADGES = {
  'ممتاز': { bg: 'success' },
  'جيد جداً': { bg: 'primary' },
  'جيد': { bg: 'info' },
  'يحتاج مراجعة': { bg: 'warning', text: 'dark' },
};

const TARGET_PRESETS = [
  { value: 1, label: 'سرد جزء واحد' },
  { value: 3, label: 'سرد 3 أجزاء' },
  { value: 5, label: 'سرد 5 أجزاء' },
  { value: 10, label: 'سرد 10 أجزاء' },
  { value: 15, label: 'سرد نصف القرآن (15 جزءاً)' },
  { value: 30, label: 'سرد القرآن الكريم كاملاً (30 جزءاً)' },
];

const emptyTrack = () => ({
  supervisorId: '',
  supervisorName: '',
  participants: [],
  recitations: [],
});

const buildSardWhatsAppUrl = ({ phone, projectTitle, reciterName, heardByName, recitation, trackLabel }) => {
  const formatted = formatWhatsAppPhone(phone);
  if (!formatted) return null;
  const lines = [
    'السلام عليكم ورحمة الله وبركاته 🌿',
    '*دار الصديق أبي بكر — جمعية دعوة الحق (فرع الزرقا)*',
    '',
    `📖 *تقرير جلسة سرد (${trackLabel})*`,
    `🏆 *المشروع:* ${projectTitle}`,
    `👤 *المحفظ المُسمِّع:* ${reciterName}`,
    `🎙️ *بإشراف:* ${heardByName}`,
    `📚 *مقدار السرد:* ${recitation.partsCount} ${Number(recitation.partsCount) === 1 ? 'جزء' : 'أجزاء'}${recitation.scope ? ` (${recitation.scope})` : ''}`,
    `📅 *التاريخ:* ${recitation.date}`,
    `⭐ *التقييم:* ${recitation.rating}`,
    `✏️ *الفتح (الأخطاء):* ${recitation.mistakesCount || 0} | *التنبيهات:* ${recitation.alertsCount || 0}`,
  ];
  if (recitation.notes && recitation.notes.trim()) {
    lines.push(`📝 *ملاحظات المشرف:* ${recitation.notes.trim()}`);
  }
  lines.push('');
  lines.push('تقبل الله منكم وثبت القرآن في صدوركم 🤍');
  return `https://api.whatsapp.com/send?phone=${formatted}&text=${encodeURIComponent(lines.join('\n'))}`;
};

const SardProjects = () => {
  const dispatch = useDispatch();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const isAdmin = effectiveRole === 'admin';

  const [projects, setProjects] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Active track per project for Admin ('men' | 'women')
  const [activeTrackByProject, setActiveTrackByProject] = useState({});

  // Create / Edit Project Modal
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [savingProject, setSavingProject] = useState(false);
  const [projectForm, setProjectForm] = useState({
    title: '',
    description: '',
    targetParts: 5,
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    status: 'active',
    menSupervisorId: '',
    menParticipantIds: [],
    womenSupervisorId: '',
    womenParticipantIds: [],
  });

  // Manage Track Participants Modal (for Admin or Track Supervisor)
  const [participantsModal, setParticipantsModal] = useState({
    show: false,
    project: null,
    trackKey: 'menTrack', // 'menTrack' | 'womenTrack'
    selectedIds: [],
  });

  // Record Recitation Modal (for Admin or Track Supervisor)
  const [recitationModal, setRecitationModal] = useState({
    show: false,
    project: null,
    trackKey: 'menTrack',
  });
  const [savingRecitation, setSavingRecitation] = useState(false);
  const [recitationForm, setRecitationForm] = useState({
    reciterId: '',
    date: new Date().toISOString().split('T')[0],
    partsCount: 1,
    scope: '',
    mistakesCount: 0,
    alertsCount: 0,
    rating: 'ممتاز',
    notes: '',
  });

  // Quick Gender Selection for Teacher whose gender is not yet set
  const [savingGender, setSavingGender] = useState(false);

  // Real-time subscriptions — never re-enter loading spinner after initial load
  useEffect(() => {
    const ready = { projects: false, users: false };
    const markReady = (key) => {
      ready[key] = true;
      if (ready.projects && ready.users) {
        setLoading(false);
      }
    };

    const unsubProjects = subscribeSardProjects(
      (list) => {
        setProjects(list);
        markReady('projects');
      },
      (error) => {
        console.error('Error subscribing to Sard projects:', error);
        setFeedback({ type: 'danger', message: 'تعذر تحميل مشاريع السرد من قاعدة البيانات.' });
        markReady('projects');
      }
    );

    const unsubUsers = subscribeUsers(
      (list) => {
        setAllUsers(list);
        markReady('users');
      },
      (error) => {
        console.error('Error subscribing to users in SardProjects:', error);
        markReady('users');
      }
    );

    return () => {
      unsubProjects();
      unsubUsers();
    };
  }, []);

  const staffUsers = useMemo(
    () =>
      allUsers.filter(
        (u) =>
          (u.role === 'teacher' || u.role === 'admin') &&
          (u.accessStatus || 'approved') === 'approved'
      ),
    [allUsers]
  );

  // Separate staff strictly by gender
  const maleStaff = useMemo(
    () => staffUsers.filter((u) => u.gender === 'male'),
    [staffUsers]
  );
  const femaleStaff = useMemo(
    () => staffUsers.filter((u) => u.gender === 'female'),
    [staffUsers]
  );
  const unassignedGenderStaff = useMemo(
    () => staffUsers.filter((u) => u.gender !== 'male' && u.gender !== 'female'),
    [staffUsers]
  );

  // Current user's gender (fresh from staffUsers if loaded, else Redux user)
  const currentUserRecord = useMemo(
    () => staffUsers.find((u) => String(u.id) === String(user?.id)) || user,
    [staffUsers, user]
  );
  const myGender = currentUserRecord?.gender === 'female'
    ? 'female'
    : currentUserRecord?.gender === 'male'
      ? 'male'
      : '';

  const handleSetMyGender = async (genderValue) => {
    if (!user?.id) return;
    setSavingGender(true);
    setFeedback({ type: '', message: '' });
    try {
      await saveUserProfile(user.id, {
        gender: genderValue,
        updatedAt: new Date().toISOString(),
      });
      dispatch(updateUserProfile({ gender: genderValue }));
      setFeedback({
        type: 'success',
        message:
          genderValue === 'female'
            ? 'تم تسجيلك في قسم النساء لمشاريع السرد بنجاح.'
            : 'تم تسجيلك في قسم الرجال لمشاريع السرد بنجاح.',
      });
    } catch (error) {
      console.error('Error setting user gender:', error);
      setFeedback({ type: 'danger', message: 'تعذر حفظ القسم، يرجى المحاولة مرة أخرى.' });
    } finally {
      setSavingGender(false);
    }
  };

  const handleQuickAssignStaffGender = async (staffId, genderValue) => {
    try {
      await saveUserProfile(staffId, {
        gender: genderValue,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error assigning staff gender:', error);
    }
  };

  const openCreateProjectModal = () => {
    setEditingProject(null);
    const defaultMenSup = !isAdmin && myGender === 'male' ? String(user?.id || '') : '';
    const defaultWomenSup = !isAdmin && myGender === 'female' ? String(user?.id || '') : '';
    setProjectForm({
      title: '',
      description: '',
      targetParts: 5,
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      status: 'active',
      menSupervisorId: defaultMenSup,
      menParticipantIds: defaultMenSup ? [defaultMenSup] : [],
      womenSupervisorId: defaultWomenSup,
      womenParticipantIds: defaultWomenSup ? [defaultWomenSup] : [],
    });
    setShowProjectModal(true);
  };

  const openEditProjectModal = (project) => {
    setEditingProject(project);
    const men = project.menTrack || emptyTrack();
    const women = project.womenTrack || emptyTrack();
    setProjectForm({
      title: project.title || '',
      description: project.description || '',
      targetParts: Number(project.targetParts) || 5,
      startDate: project.startDate || new Date().toISOString().split('T')[0],
      endDate: project.endDate || '',
      status: project.status || 'active',
      menSupervisorId: men.supervisorId || '',
      menParticipantIds: (men.participants || []).map((p) => String(p.id)),
      womenSupervisorId: women.supervisorId || '',
      womenParticipantIds: (women.participants || []).map((p) => String(p.id)),
    });
    setShowProjectModal(true);
  };

  const toggleProjectParticipant = (field, staffId) => {
    const idStr = String(staffId);
    setProjectForm((prev) => {
      const exists = prev[field].includes(idStr);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== idStr) : [...prev[field], idStr],
      };
    });
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!projectForm.title.trim()) return;

    setSavingProject(true);
    setFeedback({ type: '', message: '' });

    try {
      const now = new Date().toISOString();
      const mapParticipants = (ids, pool) =>
        ids
          .map((idStr) => {
            const matched = pool.find((u) => String(u.id) === String(idStr));
            if (!matched) return null;
            return { id: String(matched.id), name: matched.name, phone: matched.phone || '' };
          })
          .filter(Boolean);

      const menSup = maleStaff.find((u) => String(u.id) === String(projectForm.menSupervisorId));
      const womenSup = femaleStaff.find((u) => String(u.id) === String(projectForm.womenSupervisorId));

      // Preserve existing recitations when editing
      const existingMen = editingProject?.menTrack || emptyTrack();
      const existingWomen = editingProject?.womenTrack || emptyTrack();

      const menIdsSet = new Set(projectForm.menParticipantIds.map(String));
      if (menSup) menIdsSet.add(String(menSup.id));

      const womenIdsSet = new Set(projectForm.womenParticipantIds.map(String));
      if (womenSup) womenIdsSet.add(String(womenSup.id));

      const payload = {
        id: editingProject?.id || `sard-${Date.now()}`,
        recordType: 'sard_project',
        title: projectForm.title.trim(),
        description: projectForm.description.trim(),
        targetParts: Math.max(0.5, Number(projectForm.targetParts) || 5),
        startDate: projectForm.startDate,
        endDate: projectForm.endDate,
        status: projectForm.status || 'active',
        createdBy: editingProject?.createdBy || user?.id || '',
        createdByName: editingProject?.createdByName || user?.name || '',
        menTrack: {
          ...existingMen,
          supervisorId: menSup ? String(menSup.id) : '',
          supervisorName: menSup ? menSup.name : '',
          participants: mapParticipants(Array.from(menIdsSet), maleStaff),
          recitations: Array.isArray(existingMen.recitations) ? existingMen.recitations : [],
        },
        womenTrack: {
          ...existingWomen,
          supervisorId: womenSup ? String(womenSup.id) : '',
          supervisorName: womenSup ? womenSup.name : '',
          participants: mapParticipants(Array.from(womenIdsSet), femaleStaff),
          recitations: Array.isArray(existingWomen.recitations) ? existingWomen.recitations : [],
        },
        createdAt: editingProject?.createdAt || now,
        updatedAt: now,
      };

      await saveSardProject(payload);
      setShowProjectModal(false);
      setFeedback({
        type: 'success',
        message: editingProject
          ? `تم تحديث مشروع السرد "${payload.title}" بنجاح.`
          : `تم إنشاء مشروع السرد "${payload.title}" بقسمي الرجال والنساء بنجاح!`,
      });
    } catch (error) {
      console.error('Error saving Sard project:', error);
      setFeedback({ type: 'danger', message: 'حدث خطأ أثناء حفظ مشروع السرد.' });
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (project) => {
    const ok = window.confirm(`هل أنت متأكد من حذف مشروع السرد "${project.title}" وجميع جلساته؟`);
    if (!ok) return;
    try {
      await deleteSardProject(project.id);
      setFeedback({ type: 'warning', message: `تم حذف مشروع السرد "${project.title}".` });
    } catch (error) {
      console.error('Error deleting Sard project:', error);
      setFeedback({ type: 'danger', message: 'تعذر حذف المشروع.' });
    }
  };

  // Manage participants inside a single gender track (by Admin or Track Supervisor)
  const openParticipantsModal = (project, trackKey) => {
    const track = project[trackKey] || emptyTrack();
    setParticipantsModal({
      show: true,
      project,
      trackKey,
      selectedIds: (track.participants || []).map((p) => String(p.id)),
    });
  };

  const handleSaveTrackParticipants = async () => {
    const { project, trackKey, selectedIds } = participantsModal;
    if (!project) return;
    const pool = trackKey === 'menTrack' ? maleStaff : femaleStaff;
    const track = project[trackKey] || emptyTrack();

    const participants = selectedIds
      .map((idStr) => {
        const m = pool.find((u) => String(u.id) === String(idStr));
        return m ? { id: String(m.id), name: m.name, phone: m.phone || '' } : null;
      })
      .filter(Boolean);

    const updatedProject = {
      ...project,
      [trackKey]: {
        ...track,
        participants,
      },
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveSardProject(updatedProject);
      setParticipantsModal({ show: false, project: null, trackKey: 'menTrack', selectedIds: [] });
      setFeedback({ type: 'success', message: 'تم تحديث قائمة المحفظين المشاركين في القسم بنجاح.' });
    } catch (error) {
      console.error('Error updating track participants:', error);
      setFeedback({ type: 'danger', message: 'تعذر تحديث قائمة المشاركين.' });
    }
  };

  // Record a Sard Recitation heard by the Supervisor (or Admin)
  const openRecitationModal = (project, trackKey) => {
    const track = project[trackKey] || emptyTrack();
    const pool = trackKey === 'menTrack' ? maleStaff : femaleStaff;
    const eligible = (track.participants?.length > 0 ? track.participants : pool);
    const defaultReciter =
      eligible.find((p) => String(p.id) !== String(user?.id))?.id || eligible[0]?.id || '';

    setRecitationForm({
      reciterId: String(defaultReciter),
      date: new Date().toISOString().split('T')[0],
      partsCount: 1,
      scope: '',
      mistakesCount: 0,
      alertsCount: 0,
      rating: 'ممتاز',
      notes: '',
    });
    setRecitationModal({ show: true, project, trackKey });
  };

  const handleSaveRecitation = async (e) => {
    e.preventDefault();
    const { project, trackKey } = recitationModal;
    if (!project || !recitationForm.reciterId) return;

    const pool = trackKey === 'menTrack' ? maleStaff : femaleStaff;
    const reciter = pool.find((u) => String(u.id) === String(recitationForm.reciterId));
    if (!reciter) return;

    setSavingRecitation(true);
    try {
      const now = new Date().toISOString();
      const track = project[trackKey] || emptyTrack();
      const newRecitation = {
        id: `rec-${Date.now()}`,
        reciterId: String(reciter.id),
        reciterName: reciter.name,
        reciterPhone: reciter.phone || '',
        heardById: String(user?.id || ''),
        heardByName: user?.name || (track.supervisorName || 'مشرف السرد'),
        date: recitationForm.date,
        partsCount: Math.max(0.25, Number(recitationForm.partsCount) || 1),
        scope: recitationForm.scope.trim(),
        mistakesCount: Math.max(0, parseInt(recitationForm.mistakesCount, 10) || 0),
        alertsCount: Math.max(0, parseInt(recitationForm.alertsCount, 10) || 0),
        rating: recitationForm.rating || 'ممتاز',
        notes: recitationForm.notes.trim(),
        createdAt: now,
      };

      // Ensure reciter is listed in track participants
      const existingParticipants = Array.isArray(track.participants) ? track.participants : [];
      const alreadyParticipant = existingParticipants.some(
        (p) => String(p.id) === String(reciter.id)
      );
      const updatedParticipants = alreadyParticipant
        ? existingParticipants
        : [...existingParticipants, { id: String(reciter.id), name: reciter.name, phone: reciter.phone || '' }];

      const updatedProject = {
        ...project,
        [trackKey]: {
          ...track,
          participants: updatedParticipants,
          recitations: [newRecitation, ...(track.recitations || [])],
        },
        updatedAt: now,
      };

      await saveSardProject(updatedProject);

      // In-app notification
      try {
        await saveNotification({
          id: `sard-rec-${newRecitation.id}`,
          title: `تسميع سرد جديد — ${project.title}`,
          message: `سمّع ${reciter.name} مقدار ${newRecitation.partsCount} جزء${newRecitation.scope ? ` (${newRecitation.scope})` : ''} على ${newRecitation.heardByName} بتقييم: ${newRecitation.rating}.`,
          type: 'sard_recitation',
          read: false,
          date: now,
        });
      } catch {
        // Non-blocking
      }

      setRecitationModal({ show: false, project: null, trackKey: 'menTrack' });
      setFeedback({
        type: 'success',
        message: `تم تسجيل جلسة السرد لـ "${reciter.name}" (${newRecitation.partsCount} جزء — ${newRecitation.rating}) بنجاح!`,
      });
    } catch (error) {
      console.error('Error saving Sard recitation:', error);
      setFeedback({ type: 'danger', message: 'حدث خطأ أثناء حفظ جلسة السرد.' });
    } finally {
      setSavingRecitation(false);
    }
  };

  const handleDeleteRecitation = async (project, trackKey, recitationId) => {
    const ok = window.confirm('هل تريد حذف تسجيل جلسة السرد هذه؟');
    if (!ok) return;
    const track = project[trackKey] || emptyTrack();
    const updatedProject = {
      ...project,
      [trackKey]: {
        ...track,
        recitations: (track.recitations || []).filter((r) => r.id !== recitationId),
      },
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveSardProject(updatedProject);
    } catch (error) {
      console.error('Error deleting recitation:', error);
    }
  };

  // Render a single gender track panel (strictly men OR strictly women)
  const renderTrackView = (project, trackKey) => {
    const isMen = trackKey === 'menTrack';
    const trackLabel = isMen ? 'قسم الرجال' : 'قسم النساء';
    const supervisorTitle = isMen ? 'مشرف السرد (رجال)' : 'مشرفة السرد (نساء)';
    const track = project[trackKey] || emptyTrack();
    const pool = isMen ? maleStaff : femaleStaff;
    const participants = Array.isArray(track.participants) ? track.participants : [];
    const recitations = Array.isArray(track.recitations) ? track.recitations : [];
    const targetParts = Number(project.targetParts) || 5;

    const isTrackSupervisor = Boolean(track.supervisorId && String(track.supervisorId) === String(user?.id));
    const canManageTrack = isAdmin || isTrackSupervisor;

    // Progress per participant
    const participantProgress = participants.map((p) => {
      const freshStaff = pool.find((u) => String(u.id) === String(p.id));
      const pRecs = recitations.filter((r) => String(r.reciterId) === String(p.id));
      const totalRecited = pRecs.reduce((sum, r) => sum + (Number(r.partsCount) || 0), 0);
      const pct = Math.min(100, Math.round((totalRecited / targetParts) * 100));
      return {
        ...p,
        phone: freshStaff?.phone || p.phone || '',
        sessionsCount: pRecs.length,
        totalRecited: Number(totalRecited.toFixed(2)),
        pct,
        completed: totalRecited >= targetParts,
      };
    });

    const totalTrackParts = recitations.reduce((sum, r) => sum + (Number(r.partsCount) || 0), 0);

    return (
      <div className="pt-2">
        {/* Track Supervisor & Controls Header */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 rounded border bg-body-tertiary mb-3">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Badge bg={isMen ? 'success' : 'warning'} text={isMen ? undefined : 'dark'} className="px-3 py-2">
              <i className={`bi ${isMen ? 'bi-person-standing' : 'bi-person-standing-dress'} me-1`}></i>
              {trackLabel}
            </Badge>
            <div>
              <span className="text-muted small me-1">{supervisorTitle}:</span>
              {track.supervisorName ? (
                <strong className="text-body">{track.supervisorName}</strong>
              ) : (
                <span className="text-muted">لم يتم التعيين بعد</span>
              )}
            </div>
            {isTrackSupervisor && (
              <Badge bg="warning" text="dark">
                <i className="bi bi-star-fill me-1"></i>
                أنت المسؤول عن هذا القسم
              </Badge>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2">
            {canManageTrack && (
              <>
                <Button
                  size="sm"
                  variant="outline-primary"
                  onClick={() => openParticipantsModal(project, trackKey)}
                >
                  <i className="bi bi-people me-1"></i>
                  المشاركون ({participants.length})
                </Button>
                <Button
                  size="sm"
                  variant="success"
                  onClick={() => openRecitationModal(project, trackKey)}
                >
                  <i className="bi bi-mic-fill me-1"></i>
                  تسجيل تسميع سرد لزميل
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Track KPI Mini-Summary */}
        <Row className="g-2 mb-3">
          <Col xs={4}>
            <div className="p-2 rounded border text-center">
              <div className="small text-muted">المحفظون المشاركون</div>
              <div className="fs-5 fw-bold">{participants.length}</div>
            </div>
          </Col>
          <Col xs={4}>
            <div className="p-2 rounded border text-center">
              <div className="small text-muted">جلسات السرد</div>
              <div className="fs-5 fw-bold text-primary">{recitations.length}</div>
            </div>
          </Col>
          <Col xs={4}>
            <div className="p-2 rounded border text-center">
              <div className="small text-muted">إجمالي الأجزاء المسرودة</div>
              <div className="fs-5 fw-bold text-success">{Number(totalTrackParts.toFixed(2))} جزء</div>
            </div>
          </Col>
        </Row>

        {/* Participants Progress */}
        {participantProgress.length > 0 && (
          <div className="mb-3">
            <h6 className="fw-bold mb-2 small text-muted">
              <i className="bi bi-bar-chart-line me-1"></i>
              تقدم المحفظين في {trackLabel} (الهدف: {targetParts} {targetParts === 1 ? 'جزء' : 'أجزاء'})
            </h6>
            <Row className="g-2">
              {participantProgress.map((p) => (
                <Col md={6} lg={4} key={p.id}>
                  <div className="p-2 px-3 rounded border h-100">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-semibold small">
                        {p.name}
                        {String(p.id) === String(track.supervisorId) && (
                          <Badge bg="warning" text="dark" className="ms-1" style={{ fontSize: '0.65rem' }}>
                            مشرف
                          </Badge>
                        )}
                      </span>
                      <Badge bg={p.completed ? 'success' : 'secondary'}>
                        {p.totalRecited} / {targetParts} جزء
                      </Badge>
                    </div>
                    <ProgressBar
                      now={p.pct}
                      variant={p.completed ? 'success' : 'info'}
                      style={{ height: '7px' }}
                    />
                    <div className="d-flex justify-content-between small text-muted mt-1">
                      <span>{p.sessionsCount} جلسة</span>
                      <span>{p.pct}%</span>
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
          </div>
        )}

        {/* Recitation Log Table */}
        <h6 className="fw-bold mb-2 small text-muted">
          <i className="bi bi-journal-text me-1"></i>
          سجل جلسات السرد ({trackLabel})
        </h6>
        {recitations.length === 0 ? (
          <div className="text-center py-3 border rounded text-muted small">
            لا توجد جلسات سرد مسجلة في {trackLabel} حتى الآن.
            {canManageTrack && (
              <div className="mt-2">
                <Button
                  size="sm"
                  variant="outline-success"
                  onClick={() => openRecitationModal(project, trackKey)}
                >
                  <i className="bi bi-mic-fill me-1"></i>
                  سجّل أول جلسة سرد
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Table responsive hover size="sm" className="align-middle mb-0">
            <thead>
              <tr>
                <th>المحفظ المُسمِّع</th>
                <th>المقدار والنطاق</th>
                <th>المُستمع (المشرف)</th>
                <th>التاريخ</th>
                <th className="text-center">الفتح / التنبيه</th>
                <th className="text-center">التقييم</th>
                <th>ملاحظات</th>
                <th className="text-center">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {recitations.map((rec) => {
                const ratingStyle = RATING_BADGES[rec.rating] || { bg: 'secondary' };
                const freshReciter = pool.find((u) => String(u.id) === String(rec.reciterId));
                const waUrl = buildSardWhatsAppUrl({
                  phone: freshReciter?.phone || rec.reciterPhone,
                  projectTitle: project.title,
                  reciterName: rec.reciterName,
                  heardByName: rec.heardByName,
                  recitation: rec,
                  trackLabel,
                });

                return (
                  <tr key={rec.id}>
                    <td className="fw-bold">{rec.reciterName}</td>
                    <td>
                      <Badge bg="success" className="me-1">
                        {rec.partsCount} {Number(rec.partsCount) === 1 ? 'جزء' : 'أجزاء'}
                      </Badge>
                      {rec.scope && <small className="text-muted d-block">{rec.scope}</small>}
                    </td>
                    <td className="small">{rec.heardByName}</td>
                    <td className="small">{rec.date}</td>
                    <td className="text-center small">
                      <Badge bg="danger" className="me-1" title="الفتح (الأخطاء)">
                        {rec.mistakesCount || 0}
                      </Badge>
                      <Badge bg="warning" text="dark" title="التنبيهات">
                        {rec.alertsCount || 0}
                      </Badge>
                    </td>
                    <td className="text-center">
                      <Badge bg={ratingStyle.bg} text={ratingStyle.text}>
                        {rec.rating}
                      </Badge>
                    </td>
                    <td className="small text-muted">{rec.notes || '-'}</td>
                    <td className="text-center">
                      <div className="d-flex justify-content-center gap-1">
                        {waUrl && canManageTrack && (
                          <Button
                            size="sm"
                            variant="outline-success"
                            as="a"
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="إرسال تقرير السرد عبر الواتساب"
                          >
                            <i className="bi bi-whatsapp"></i>
                          </Button>
                        )}
                        {canManageTrack && (
                          <Button
                            size="sm"
                            variant="outline-danger"
                            onClick={() => handleDeleteRecitation(project, trackKey, rec.id)}
                            title="حذف الجلسة"
                          >
                            <i className="bi bi-trash"></i>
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
      </div>
    );
  };

  return (
    <Container fluid className="py-3">
      {/* Header */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="bi bi-book-half text-gold me-2"></i>
            مشاريع السرد القرآني للمحفظين
          </h2>
          <p className="text-muted mb-0">
            إدارة مشاريع السرد وتسميع المحفظين لزملائهم مع فصل تام بين <strong>قسم الرجال</strong> و<strong>قسم النساء</strong> داخل نفس المشروع
          </p>
        </div>

        {(isAdmin || myGender) && (
          <Button variant="primary" onClick={openCreateProjectModal}>
            <i className="bi bi-plus-circle me-2"></i>
            {isAdmin ? 'إنشاء مشروع سرد جديد' : 'إنشاء مشروع سرد لقسمي'}
          </Button>
        )}
      </div>

      {feedback.message && (
        <Alert
          variant={feedback.type}
          dismissible
          onClose={() => setFeedback({ type: '', message: '' })}
          className="mb-4"
        >
          {feedback.message}
        </Alert>
      )}

      {/* Teacher without gender yet -> prompt to pick track once */}
      {!isAdmin && !myGender && !loading && (
        <Card className="dashboard-card shadow border-0 mb-4">
          <Card.Body className="text-center py-4">
            <i className="bi bi-shield-check fs-1 text-gold d-block mb-2"></i>
            <h5 className="fw-bold mb-2">حدد قسمك في مشاريع السرد</h5>
            <p className="text-muted mb-3">
              مشاريع السرد تفصل تلقائياً بين <strong>قسم الرجال</strong> و<strong>قسم النساء</strong>؛ اختر قسمك مرة واحدة لعرض جلسات وزملاء قسمك فقط:
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <Button
                variant="success"
                size="lg"
                disabled={savingGender}
                onClick={() => handleSetMyGender('male')}
              >
                <i className="bi bi-person-standing me-2"></i>
                قسم الرجال
              </Button>
              <Button
                variant="warning"
                size="lg"
                disabled={savingGender}
                onClick={() => handleSetMyGender('female')}
              >
                <i className="bi bi-person-standing-dress me-2"></i>
                قسم النساء
              </Button>
            </div>
          </Card.Body>
        </Card>
      )}

      {/* Admin helper strip if any teachers still need gender classification */}
      {isAdmin && unassignedGenderStaff.length > 0 && (
        <Alert variant="warning" className="mb-4">
          <div className="fw-bold mb-2">
            <i className="bi bi-exclamation-triangle-fill me-2"></i>
            يوجد {unassignedGenderStaff.length} محفظ/مدير لم يُحدد قسمه بعد (رجال / نساء) — حدد القسم ليظهر في قسمه الصحيح بمشاريع السرد:
          </div>
          <div className="d-flex flex-wrap gap-2">
            {unassignedGenderStaff.map((u) => (
              <div
                key={u.id}
                className="d-inline-flex align-items-center gap-2 bg-body px-2 py-1 rounded border small"
              >
                <span className="fw-semibold">{u.name}</span>
                <Button
                  size="sm"
                  variant="outline-success"
                  className="py-0 px-2"
                  onClick={() => handleQuickAssignStaffGender(u.id, 'male')}
                >
                  رجال
                </Button>
                <Button
                  size="sm"
                  variant="outline-warning"
                  className="py-0 px-2"
                  onClick={() => handleQuickAssignStaffGender(u.id, 'female')}
                >
                  نساء
                </Button>
              </div>
            ))}
          </div>
        </Alert>
      )}

      {/* Projects List */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="text-muted mt-3">جاري تحميل مشاريع السرد...</p>
        </div>
      ) : !isAdmin && !myGender ? null : projects.length === 0 ? (
        <Card className="dashboard-card shadow-sm border-0">
          <Card.Body className="text-center py-5">
            <i className="bi bi-book-half display-4 text-muted d-block mb-3"></i>
            <h5 className="fw-bold">لا توجد مشاريع سرد حالياً</h5>
            <p className="text-muted mb-3">
              ابدأ بإنشاء أول مشروع سرد (مثل سرد 5 أجزاء أو سرد القرآن كاملاً) وعيّن مشرفاً للرجال ومشرفة للنساء داخل نفس المشروع.
            </p>
            <Button variant="primary" onClick={openCreateProjectModal}>
              <i className="bi bi-plus-circle me-2"></i>
              إنشاء أول مشروع سرد
            </Button>
          </Card.Body>
        </Card>
      ) : (
        projects.map((project) => {
          const currentAdminTab = activeTrackByProject[project.id] || 'menTrack';
          const visibleTrackKey = isAdmin
            ? currentAdminTab
            : myGender === 'female'
              ? 'womenTrack'
              : 'menTrack';

          const menCount = project.menTrack?.participants?.length || 0;
          const womenCount = project.womenTrack?.participants?.length || 0;

          return (
            <Card key={project.id} className="dashboard-card shadow border-0 mb-4">
              <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                <div>
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-award-fill text-gold me-2"></i>
                      {project.title}
                    </h5>
                    <Badge bg={project.status === 'completed' ? 'secondary' : 'success'}>
                      {project.status === 'completed' ? 'مكتمل' : 'جارٍ'}
                    </Badge>
                    <Badge bg="primary">
                      الهدف: {project.targetParts || 5}{' '}
                      {Number(project.targetParts) === 1 ? 'جزء' : 'أجزاء'}
                    </Badge>
                  </div>
                  {project.description && (
                    <small className="text-muted d-block mt-1">{project.description}</small>
                  )}
                  <small className="text-muted">
                    <i className="bi bi-calendar3 me-1"></i>
                    من {project.startDate || '-'}
                    {project.endDate ? ` إلى ${project.endDate}` : ''}
                  </small>
                </div>

                {isAdmin && (
                  <div className="d-flex gap-2">
                    <Button
                      size="sm"
                      variant="outline-primary"
                      onClick={() => openEditProjectModal(project)}
                    >
                      <i className="bi bi-pencil me-1"></i>
                      تعديل المشروع
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-danger"
                      onClick={() => handleDeleteProject(project)}
                    >
                      <i className="bi bi-trash"></i>
                    </Button>
                  </div>
                )}
              </Card.Header>

              <Card.Body>
                {/* Admin sees separate tabs for Men & Women inside the same project;
                    Teachers ONLY see their own gender track */}
                {isAdmin && (
                  <Nav
                    variant="pills"
                    activeKey={currentAdminTab}
                    onSelect={(k) =>
                      setActiveTrackByProject((prev) => ({
                        ...prev,
                        [project.id]: k || 'menTrack',
                      }))
                    }
                    className="gap-2 mb-3"
                  >
                    <Nav.Item>
                      <Nav.Link eventKey="menTrack" className="py-2 px-3">
                        <i className="bi bi-person-standing me-1"></i>
                        قسم الرجال ({menCount})
                      </Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                      <Nav.Link eventKey="womenTrack" className="py-2 px-3">
                        <i className="bi bi-person-standing-dress me-1"></i>
                        قسم النساء ({womenCount})
                      </Nav.Link>
                    </Nav.Item>
                  </Nav>
                )}

                {renderTrackView(project, visibleTrackKey)}
              </Card.Body>
            </Card>
          );
        })
      )}

      {/* Modal 1: Create / Edit Sard Project */}
      <Modal
        show={showProjectModal}
        onHide={() => !savingProject && setShowProjectModal(false)}
        size="lg"
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">
            <i className="bi bi-book-half text-success me-2"></i>
            {editingProject ? 'تعديل مشروع السرد' : 'إنشاء مشروع سرد جديد'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSaveProject}>
          <Modal.Body>
            <Row className="g-3 mb-3">
              <Col md={7}>
                <Form.Group>
                  <Form.Label className="fw-semibold">اسم مشروع السرد *</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="مثال: مشروع سرد 5 أجزاء للمحفظين"
                    value={projectForm.title}
                    onChange={(e) =>
                      setProjectForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col md={5}>
                <Form.Group>
                  <Form.Label className="fw-semibold">الهدف (عدد الأجزاء) *</Form.Label>
                  <Form.Select
                    value={projectForm.targetParts}
                    onChange={(e) =>
                      setProjectForm((prev) => ({
                        ...prev,
                        targetParts: Number(e.target.value),
                      }))
                    }
                  >
                    {TARGET_PRESETS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label>وصف المشروع (اختياري)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    placeholder="تفاصيل ضوابط السرد ومواعيده..."
                    value={projectForm.description}
                    onChange={(e) =>
                      setProjectForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>تاريخ البداية</Form.Label>
                  <Form.Control
                    type="date"
                    value={projectForm.startDate}
                    onChange={(e) =>
                      setProjectForm((prev) => ({ ...prev, startDate: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>تاريخ النهاية (اختياري)</Form.Label>
                  <Form.Control
                    type="date"
                    value={projectForm.endDate}
                    onChange={(e) =>
                      setProjectForm((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>حالة المشروع</Form.Label>
                  <Form.Select
                    value={projectForm.status}
                    onChange={(e) =>
                      setProjectForm((prev) => ({ ...prev, status: e.target.value }))
                    }
                  >
                    <option value="active">جارٍ</option>
                    <option value="completed">مكتمل</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <hr />

            <Row className="g-3">
              {/* Men Track Configuration (shown to Admin OR Male Teacher) */}
              {(isAdmin || myGender === 'male') && (
                <Col md={isAdmin ? 6 : 12}>
                  <div className="p-3 rounded border bg-body-tertiary h-100">
                    <h6 className="fw-bold text-success mb-2">
                      <i className="bi bi-person-standing me-1"></i>
                      قسم الرجال (منفصل)
                    </h6>
                    <Form.Group className="mb-3">
                      <Form.Label className="small fw-semibold">
                        مشرف السرد للرجال (المُستمع لزملائه)
                      </Form.Label>
                      <Form.Select
                        size="sm"
                        value={projectForm.menSupervisorId}
                        disabled={!isAdmin}
                        onChange={(e) =>
                          setProjectForm((prev) => ({
                            ...prev,
                            menSupervisorId: e.target.value,
                          }))
                        }
                      >
                        <option value="">-- اختر مشرف السرد --</option>
                        {maleStaff.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.role === 'admin' ? 'مدير' : 'محفظ'})
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>

                    <div className="small fw-semibold mb-1">المحفظون المشاركون (رجال):</div>
                    {maleStaff.length === 0 ? (
                      <small className="text-muted">
                        لا يوجد محفظون مصنفون ضمن قسم الرجال بعد.
                      </small>
                    ) : (
                      <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                        {maleStaff.map((u) => (
                          <Form.Check
                            key={u.id}
                            type="checkbox"
                            id={`men-part-${u.id}`}
                            label={u.name}
                            checked={projectForm.menParticipantIds.includes(String(u.id))}
                            onChange={() =>
                              toggleProjectParticipant('menParticipantIds', u.id)
                            }
                            className="small mb-1"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </Col>
              )}

              {/* Women Track Configuration (shown to Admin OR Female Teacher) */}
              {(isAdmin || myGender === 'female') && (
                <Col md={isAdmin ? 6 : 12}>
                  <div className="p-3 rounded border bg-body-tertiary h-100">
                    <h6 className="fw-bold text-warning mb-2">
                      <i className="bi bi-person-standing-dress me-1"></i>
                      قسم النساء (منفصل)
                    </h6>
                    <Form.Group className="mb-3">
                      <Form.Label className="small fw-semibold">
                        مشرفة السرد للنساء (المُستمعة لزميلاتها)
                      </Form.Label>
                      <Form.Select
                        size="sm"
                        value={projectForm.womenSupervisorId}
                        disabled={!isAdmin}
                        onChange={(e) =>
                          setProjectForm((prev) => ({
                            ...prev,
                            womenSupervisorId: e.target.value,
                          }))
                        }
                      >
                        <option value="">-- اختر مشرفة السرد --</option>
                        {femaleStaff.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.role === 'admin' ? 'مديرة' : 'محفظة'})
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>

                    <div className="small fw-semibold mb-1">المحفظات المشاركات (نساء):</div>
                    {femaleStaff.length === 0 ? (
                      <small className="text-muted">
                        لا توجد محفظات مصنفات ضمن قسم النساء بعد.
                      </small>
                    ) : (
                      <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                        {femaleStaff.map((u) => (
                          <Form.Check
                            key={u.id}
                            type="checkbox"
                            id={`women-part-${u.id}`}
                            label={u.name}
                            checked={projectForm.womenParticipantIds.includes(String(u.id))}
                            onChange={() =>
                              toggleProjectParticipant('womenParticipantIds', u.id)
                            }
                            className="small mb-1"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </Col>
              )}
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowProjectModal(false)}
              disabled={savingProject}
            >
              إلغاء
            </Button>
            <Button variant="primary" type="submit" disabled={savingProject}>
              {savingProject ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  جاري الحفظ...
                </>
              ) : (
                <>
                  <i className="bi bi-check-circle me-2"></i>
                  {editingProject ? 'حفظ التعديلات' : 'إنشاء مشروع السرد'}
                </>
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal 2: Manage Participants for One Gender Track */}
      <Modal
        show={participantsModal.show}
        onHide={() =>
          setParticipantsModal({ show: false, project: null, trackKey: 'menTrack', selectedIds: [] })
        }
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">
            المشاركون في{' '}
            {participantsModal.trackKey === 'menTrack' ? 'قسم الرجال' : 'قسم النساء'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {(() => {
            const pool =
              participantsModal.trackKey === 'menTrack' ? maleStaff : femaleStaff;
            if (pool.length === 0) {
              return (
                <p className="text-muted text-center mb-0">
                  لا يوجد محفظون مسجلون في هذا القسم بعد.
                </p>
              );
            }
            return pool.map((u) => {
              const idStr = String(u.id);
              const checked = participantsModal.selectedIds.includes(idStr);
              return (
                <Form.Check
                  key={u.id}
                  type="checkbox"
                  id={`track-member-${u.id}`}
                  label={`${u.name} (${u.email})`}
                  checked={checked}
                  onChange={() =>
                    setParticipantsModal((prev) => ({
                      ...prev,
                      selectedIds: checked
                        ? prev.selectedIds.filter((x) => x !== idStr)
                        : [...prev.selectedIds, idStr],
                    }))
                  }
                  className="mb-2"
                />
              );
            });
          })()}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() =>
              setParticipantsModal({
                show: false,
                project: null,
                trackKey: 'menTrack',
                selectedIds: [],
              })
            }
          >
            إلغاء
          </Button>
          <Button variant="primary" onClick={handleSaveTrackParticipants}>
            حفظ المشاركين
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Modal 3: Record Sard Recitation (Supervisor hears colleague) */}
      <Modal
        show={recitationModal.show}
        onHide={() => !savingRecitation && setRecitationModal({ show: false, project: null, trackKey: 'menTrack' })}
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">
            <i className="bi bi-mic-fill text-success me-2"></i>
            تسجيل جلسة سرد ({recitationModal.trackKey === 'menTrack' ? 'قسم الرجال' : 'قسم النساء'})
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSaveRecitation}>
          <Modal.Body>
            {(() => {
              const pool =
                recitationModal.trackKey === 'menTrack' ? maleStaff : femaleStaff;
              return (
                <>
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-semibold">
                      {recitationModal.trackKey === 'menTrack'
                        ? 'المحفظ المُسمِّع (الزميل) *'
                        : 'المحفظة المُسمِّعة (الزميلة) *'}
                    </Form.Label>
                    <Form.Select
                      required
                      value={recitationForm.reciterId}
                      onChange={(e) =>
                        setRecitationForm((prev) => ({
                          ...prev,
                          reciterId: e.target.value,
                        }))
                      }
                    >
                      <option value="">-- اختر --</option>
                      {pool.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>

                  <Row className="g-2 mb-3">
                    <Col xs={6}>
                      <Form.Group>
                        <Form.Label className="fw-semibold">عدد الأجزاء المسرودة *</Form.Label>
                        <Form.Control
                          type="number"
                          step="0.5"
                          min="0.5"
                          max="30"
                          required
                          value={recitationForm.partsCount}
                          onChange={(e) =>
                            setRecitationForm((prev) => ({
                              ...prev,
                              partsCount: e.target.value,
                            }))
                          }
                        />
                      </Form.Group>
                    </Col>
                    <Col xs={6}>
                      <Form.Group>
                        <Form.Label className="fw-semibold">تاريخ السرد *</Form.Label>
                        <Form.Control
                          type="date"
                          required
                          value={recitationForm.date}
                          onChange={(e) =>
                            setRecitationForm((prev) => ({
                              ...prev,
                              date: e.target.value,
                            }))
                          }
                        />
                      </Form.Group>
                    </Col>
                  </Row>

                  <Form.Group className="mb-3">
                    <Form.Label>نطاق السرد (الأجزاء أو السور)</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="مثال: من الجزء الأول إلى الخامس / سورة البقرة"
                      value={recitationForm.scope}
                      onChange={(e) =>
                        setRecitationForm((prev) => ({ ...prev, scope: e.target.value }))
                      }
                    />
                  </Form.Group>

                  <Row className="g-2 mb-3">
                    <Col xs={4}>
                      <Form.Group>
                        <Form.Label className="small">الفتح (الأخطاء)</Form.Label>
                        <Form.Control
                          type="number"
                          min="0"
                          value={recitationForm.mistakesCount}
                          onChange={(e) =>
                            setRecitationForm((prev) => ({
                              ...prev,
                              mistakesCount: e.target.value,
                            }))
                          }
                        />
                      </Form.Group>
                    </Col>
                    <Col xs={4}>
                      <Form.Group>
                        <Form.Label className="small">التنبيهات</Form.Label>
                        <Form.Control
                          type="number"
                          min="0"
                          value={recitationForm.alertsCount}
                          onChange={(e) =>
                            setRecitationForm((prev) => ({
                              ...prev,
                              alertsCount: e.target.value,
                            }))
                          }
                        />
                      </Form.Group>
                    </Col>
                    <Col xs={4}>
                      <Form.Group>
                        <Form.Label className="small">التقييم</Form.Label>
                        <Form.Select
                          value={recitationForm.rating}
                          onChange={(e) =>
                            setRecitationForm((prev) => ({
                              ...prev,
                              rating: e.target.value,
                            }))
                          }
                        >
                          <option value="ممتاز">ممتاز</option>
                          <option value="جيد جداً">جيد جداً</option>
                          <option value="جيد">جيد</option>
                          <option value="يحتاج مراجعة">يحتاج مراجعة</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>

                  <Form.Group className="mb-2">
                    <Form.Label>ملاحظات المشرف (اختياري)</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={2}
                      placeholder="ما شاء الله سرد متقن وأداء متميز..."
                      value={recitationForm.notes}
                      onChange={(e) =>
                        setRecitationForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                    />
                  </Form.Group>
                </>
              );
            })()}
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() =>
                setRecitationModal({ show: false, project: null, trackKey: 'menTrack' })
              }
              disabled={savingRecitation}
            >
              إلغاء
            </Button>
            <Button variant="success" type="submit" disabled={savingRecitation}>
              {savingRecitation ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  جاري التسجيل...
                </>
              ) : (
                <>
                  <i className="bi bi-check-circle me-2"></i>
                  حفظ جلسة السرد
                </>
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
};

export default SardProjects;
