import { useEffect, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Table,
  Badge,
  ProgressBar,
  Form,
  Alert,
  ButtonGroup,
  Spinner,
} from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  FadeIn,
  FadeInUp,
  GradientText,
  HoverElement,
  ParticleEffect,
  FloatingElement,
} from '../components/animations/AnimationUtils';
import {
  subscribeUsers,
  subscribeStudents,
  subscribeSessions,
  subscribeReviews,
  subscribeCompetitions,
  subscribeStudentDetails,
} from '../services/firestoreService';
import { getEffectiveRole, setViewMode } from '../features/auth/authSlice';
import AccessRequestsPanel from '../components/AccessRequestsPanel';

const ROLE_META = {
  admin: { title: 'لوحة تحكم المدير', badge: 'مدير النظام', variant: 'danger', icon: 'bi-shield-lock-fill' },
  teacher: { title: 'لوحة تحكم المحفظ', badge: 'محفظ قرآن كريم', variant: 'success', icon: 'bi-person-badge-fill' },
  student: { title: 'بوابة الطالب', badge: 'طالب تحفيظ', variant: 'info', icon: 'bi-mortarboard-fill' },
};

const Dashboard = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const userId = user?.id;
  const userEmail = user?.email;
  const userName = user?.name;
  const effectiveRole = getEffectiveRole(authState);
  const isRealAdmin = user?.role === 'admin';

  const [loading, setLoading] = useState(true);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [competitions, setCompetitions] = useState([]);
  const [studentExtraDetails, setStudentExtraDetails] = useState(null);
  const [selectedTeacherFilter, setSelectedTeacherFilter] = useState('all');
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Real-time listeners for all dashboard collections — never re-enter loading on updates
  useEffect(() => {
    const ready = { users: false, students: false, sessions: false, reviews: false, competitions: false };
    const markReady = (key) => {
      ready[key] = true;
      if (Object.values(ready).every(Boolean)) {
        setLoading(false);
      }
    };

    const unsubUsers = subscribeUsers(
      (list) => {
        setTeachers(
          list.filter((u) => u.role === 'teacher' && (u.accessStatus || 'approved') === 'approved')
        );
        markReady('users');
      },
      (err) => {
        console.error('Dashboard users listener error:', err);
        markReady('users');
      }
    );

    const unsubStudents = subscribeStudents(
      (list) => {
        setStudents(list);
        markReady('students');
      },
      (err) => {
        console.error('Dashboard students listener error:', err);
        markReady('students');
      }
    );

    const unsubSessions = subscribeSessions(
      (list) => {
        setSessions(list);
        markReady('sessions');
      },
      (err) => {
        console.error('Dashboard sessions listener error:', err);
        markReady('sessions');
      }
    );

    const unsubReviews = subscribeReviews(
      (list) => {
        setReviews(list);
        markReady('reviews');
      },
      (err) => {
        console.error('Dashboard reviews listener error:', err);
        markReady('reviews');
      }
    );

    const unsubCompetitions = subscribeCompetitions(
      (list) => {
        setCompetitions(list);
        markReady('competitions');
      },
      (err) => {
        console.error('Dashboard competitions listener error:', err);
        markReady('competitions');
      }
    );

    return () => {
      unsubUsers();
      unsubStudents();
      unsubSessions();
      unsubReviews();
      unsubCompetitions();
    };
  }, [userId, effectiveRole, isRealAdmin]);

  // Derive linked student profile live from students snapshot
  const studentProfile = useMemo(() => {
    if (effectiveRole !== 'student') return null;
    const emailLower = (userEmail || '').trim().toLowerCase();
    const nameTrim = (userName || '').trim();
    let linked =
      students.find((s) => s.userId && userId && String(s.userId) === String(userId)) ||
      (emailLower
        ? students.find((s) => s.email && s.email.trim().toLowerCase() === emailLower)
        : null) ||
      (nameTrim ? students.find((s) => s.name && s.name.trim() === nameTrim) : null) ||
      null;
    if (!linked && isRealAdmin && students.length > 0) {
      linked = students[0];
    }
    return linked;
  }, [effectiveRole, students, userId, userEmail, userName, isRealAdmin]);

  const studentProfileId = studentProfile?.id;

  useEffect(() => {
    if (effectiveRole !== 'student' || !studentProfileId) {
      setStudentExtraDetails(null);
      return undefined;
    }
    return subscribeStudentDetails(
      studentProfileId,
      (extra) => setStudentExtraDetails(extra),
      (err) => console.error('Dashboard studentDetails listener error:', err)
    );
  }, [effectiveRole, studentProfileId]);

  // Scoped datasets depending on role (admin sees all; teacher sees own students or preview fallback)
  const scopedData = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];

    const normalizedSessions = sessions.map((s) => {
      const studentObj =
        students.find((st) => String(st.id) === String(s.studentId || s.student?.id)) ||
        s.student || { id: s.studentId || '', name: 'طالب' };
      const sessionDate = new Date(s.date);
      return {
        ...s,
        student: studentObj,
        time:
          s.time ||
          (!Number.isNaN(sessionDate.getTime())
            ? sessionDate.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
            : '-'),
      };
    });

    const isTeacherPreviewFallback =
      effectiveRole === 'teacher' &&
      isRealAdmin &&
      !students.some((s) => String(s.teacherId) === String(user?.id));

    const visibleStudents =
      effectiveRole === 'teacher' && !isTeacherPreviewFallback
        ? students.filter((s) => String(s.teacherId) === String(user?.id))
        : students;

    const visibleStudentIds = new Set(visibleStudents.map((s) => String(s.id)));

    const visibleSessions =
      effectiveRole === 'teacher' && !isTeacherPreviewFallback
        ? normalizedSessions.filter(
            (s) =>
              String(s.teacherId) === String(user?.id) ||
              visibleStudentIds.has(String(s.studentId || s.student?.id))
          )
        : normalizedSessions;

    const visibleReviews =
      effectiveRole === 'teacher' && !isTeacherPreviewFallback
        ? reviews.filter(
            (r) => String(r.teacherId) === String(user?.id) || String(r.userId) === String(user?.id)
          )
        : reviews;

    const todaySessionsList = visibleSessions.filter(
      (s) => typeof s.date === 'string' && s.date.startsWith(todayStr)
    );

    const todaySessionsCount = todaySessionsList.filter((s) => s.status !== 'completed').length;
    const upcomingSessionsCount = visibleSessions.filter(
      (s) => !(typeof s.date === 'string' && s.date.startsWith(todayStr)) && s.status !== 'completed'
    ).length;
    const completedSessionsCount = visibleSessions.filter((s) => s.status === 'completed').length;

    const totalQuranParts = visibleStudents.reduce(
      (total, student) => total + (Number(student.memorizedParts) || 0),
      0
    );

    const totalPossibleParts = visibleStudents.length * 30;
    const studentsProgress =
      totalPossibleParts > 0 ? Math.round((totalQuranParts / totalPossibleParts) * 100) : 0;

    // Recent activity feed
    const activities = [];
    visibleStudents.slice(0, 5).forEach((student) => {
      activities.push({
        id: `student-${student.id}`,
        type: 'student',
        date: student.createdAt || new Date().toISOString(),
        description: `الطالب ${student.name}${student.teacherName ? ` (المحفظ: ${student.teacherName})` : ''}`,
      });
    });

    visibleSessions.slice(0, 5).forEach((session) => {
      activities.push({
        id: `session-${session.id}`,
        type: 'session',
        date: session.date || new Date().toISOString(),
        description:
          session.status === 'completed'
            ? `اكتملت جلسة مع ${session.student.name}`
            : `جلسة مجدولة مع ${session.student.name}`,
      });
    });

    visibleReviews.slice(0, 5).forEach((review) => {
      activities.push({
        id: `review-${review.id}`,
        type: 'review',
        date: review.date || new Date().toISOString(),
        description: `مراجعة سورة ${review.surahName || review.surah?.name || ''} (الآيات ${review.fromVerse}-${review.toVerse})`,
      });
    });

    activities.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Per-teacher performance breakdown (for Admin Dashboard)
    const teacherRows = teachers.map((teacher) => {
      const tStudents = students.filter((s) => String(s.teacherId) === String(teacher.id));
      const tStudentIds = new Set(tStudents.map((s) => String(s.id)));
      const tSessions = normalizedSessions.filter(
        (s) =>
          String(s.teacherId) === String(teacher.id) ||
          tStudentIds.has(String(s.studentId || s.student?.id))
      );
      const tParts = tStudents.reduce((acc, s) => acc + (Number(s.memorizedParts) || 0), 0);
      const tAvgProgress =
        tStudents.length > 0 ? Math.round((tParts / (tStudents.length * 30)) * 100) : 0;

      return {
        ...teacher,
        studentsCount: tStudents.length,
        totalParts: tParts,
        avgProgress: tAvgProgress,
        sessionsCount: tSessions.length,
        completedSessions: tSessions.filter((s) => s.status === 'completed').length,
      };
    });

    return {
      isTeacherPreviewFallback,
      visibleStudents,
      visibleSessions,
      todaySessionsList,
      recentActivity: activities.slice(0, 8),
      teacherRows,
      stats: {
        totalTeachers: teachers.length,
        totalStudents: visibleStudents.length,
        unassignedStudents: students.filter((s) => !s.teacherId).length,
        todaySessions: todaySessionsCount,
        upcomingSessions: upcomingSessionsCount,
        completedSessions: completedSessionsCount,
        totalQuranParts,
        studentsProgress,
        totalReviews: visibleReviews.length,
      },
    };
  }, [teachers, students, sessions, reviews, effectiveRole, isRealAdmin, user?.id]);

  // Admin students table filtered by teacher dropdown
  const adminFilteredStudents = useMemo(() => {
    if (selectedTeacherFilter === 'all') return students;
    if (selectedTeacherFilter === 'unassigned') return students.filter((s) => !s.teacherId);
    return students.filter((s) => String(s.teacherId) === String(selectedTeacherFilter));
  }, [students, selectedTeacherFilter]);

  const roleMeta = ROLE_META[effectiveRole] || ROLE_META.student;

  const handleSwitchMode = (mode) => {
    dispatch(setViewMode(mode === 'admin' ? null : mode));
  };

  // Student Portal Derived Data
  const studentPortalData = useMemo(() => {
    if (effectiveRole !== 'student') return null;

    const stId = studentProfile ? String(studentProfile.id) : null;
    const assignedTeacher =
      teachers.find((t) => String(t.id) === String(studentProfile?.teacherId || user?.teacherId)) || null;

    const mySessions = stId
      ? sessions
          .filter((s) => String(s.studentId || s.student?.id) === stId)
          .sort((a, b) => new Date(b.date) - new Date(a.date))
      : [];

    const myCompetitions = stId
      ? competitions.filter(
          (c) =>
            Array.isArray(c.participants) &&
            c.participants.some((p) => String(typeof p === 'object' && p !== null ? p.id : p) === stId)
        )
      : [];

    const myReviews = reviews.filter((r) => String(r.userId) === String(user?.id));

    const memorizedParts = Number(studentProfile?.memorizedParts) || 0;
    const progressPct = Math.min(100, Math.round((memorizedParts / 30) * 100));

    const attendanceRecords = studentExtraDetails?.attendance || [];
    const presentCount = attendanceRecords.filter((a) => a.status === 'حاضر' || a.status === 'present').length;
    const attendanceRate =
      attendanceRecords.length > 0 ? Math.round((presentCount / attendanceRecords.length) * 100) : 100;

    return {
      assignedTeacher,
      mySessions,
      myCompetitions,
      myReviews,
      memorizedParts,
      progressPct,
      attendanceRate,
      strengths: studentExtraDetails?.strengths || [],
      weaknesses: studentExtraDetails?.weaknesses || [],
    };
  }, [effectiveRole, studentProfile, teachers, sessions, competitions, reviews, studentExtraDetails, user]);

  return (
    <Container fluid>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}>
        <ParticleEffect
          count={6}
          color="rgba(76, 175, 80, 0.18)"
          style={{ position: 'absolute', pointerEvents: 'none' }}
        />

        {/* Top Header + Mode Switcher for Admin */}
        <FadeIn>
          <Row className="mb-4 align-items-center g-3">
            <Col lg={7}>
              <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                <Badge bg={roleMeta.variant} className="px-3 py-2">
                  <i className={`bi ${roleMeta.icon} me-1`}></i>
                  {roleMeta.title}
                </Badge>
                {isRealAdmin && effectiveRole !== 'admin' && (
                  <Badge bg="warning" text="dark" className="px-3 py-2">
                    <i className="bi bi-eye me-1"></i>
                    وضع المعاينة
                  </Badge>
                )}
              </div>
              <GradientText element="h2" className="mb-2 display-6">
                {t('dashboard.welcome')} {user?.name || ''}
              </GradientText>
              <p className="text-muted mb-0">
                <i className="bi bi-calendar-check me-2 text-success"></i>
                {currentTime.toLocaleDateString('ar-SA', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
                <span className="mx-3">|</span>
                <i className="bi bi-clock me-2 text-success"></i>
                <span>{currentTime.toLocaleTimeString('ar-SA')}</span>
              </p>
            </Col>

            <Col lg={5} className="text-lg-end">
              {isRealAdmin && (
                <div className="mb-2">
                  <small className="text-muted d-block mb-1">تبديل الوضع السريع:</small>
                  <ButtonGroup size="sm">
                    <Button
                      variant={effectiveRole === 'admin' ? 'danger' : 'outline-danger'}
                      onClick={() => handleSwitchMode('admin')}
                    >
                      <i className="bi bi-shield-lock me-1"></i>
                      المدير
                    </Button>
                    <Button
                      variant={effectiveRole === 'teacher' ? 'success' : 'outline-success'}
                      onClick={() => handleSwitchMode('teacher')}
                    >
                      <i className="bi bi-person-badge me-1"></i>
                      المحفظ
                    </Button>
                    <Button
                      variant={effectiveRole === 'student' ? 'info' : 'outline-info'}
                      onClick={() => handleSwitchMode('student')}
                    >
                      <i className="bi bi-mortarboard me-1"></i>
                      الطالب
                    </Button>
                  </ButtonGroup>
                </div>
              )}

              {user && (
                <div
                  className="d-inline-flex align-items-center p-2 px-3 rounded-3 mt-1"
                  style={{
                    background: 'linear-gradient(145deg, rgba(198, 161, 71, 0.14), rgba(20, 62, 32, 0.12))',
                    border: '1px solid rgba(198, 161, 71, 0.4)',
                  }}
                >
                  <div className="me-3">
                    {user.profileImage ? (
                      <img
                        src={user.profileImage}
                        alt={user.name}
                        className="rounded-circle"
                        style={{ width: '44px', height: '44px', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center text-white"
                        style={{
                          width: '44px',
                          height: '44px',
                          background: 'linear-gradient(145deg, #194825, #143E20)',
                          border: '2px solid #C6A147',
                        }}
                      >
                        <i className="bi bi-person-fill fs-4"></i>
                      </div>
                    )}
                  </div>
                  <div className="text-start">
                    <h6 className="mb-0 fw-bold text-body">{user.name}</h6>
                    <small className="text-success">{roleMeta.badge}</small>
                  </div>
                </div>
              )}
            </Col>
          </Row>
        </FadeIn>

        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="success" />
            <p className="text-muted mt-3">جاري تحميل بيانات لوحة التحكم...</p>
          </div>
        ) : effectiveRole === 'student' ? (
          /* ================= STUDENT PORTAL VIEW ================= */
          <>
            {isRealAdmin && (
              <Alert variant="info" className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>
                  <i className="bi bi-info-circle me-2"></i>
                  أنت تعاين <strong>بوابة الطالب</strong> بصفتك مدير النظام
                  {studentProfile ? ` (عرض تجريبي لملف الطالب: ${studentProfile.name})` : ''}.
                </span>
                <Button size="sm" variant="outline-danger" onClick={() => handleSwitchMode('admin')}>
                  العودة لوضع المدير
                </Button>
              </Alert>
            )}

            {/* Student Hero Profile Summary */}
            <Card className="dashboard-card shadow-sm border-0 mb-4">
              <Card.Body className="p-4">
                <Row className="align-items-center g-3">
                  <Col md={8}>
                    <h4 className="fw-bold mb-2">
                      <i className="bi bi-mortarboard-fill text-info me-2"></i>
                      {studentProfile?.name || user?.name}
                    </h4>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <Badge bg="primary">المستوى: {studentProfile?.level || 'مبتدئ'}</Badge>
                      <Badge bg="success">
                        <i className="bi bi-person-badge me-1"></i>
                        المحفظ المسؤول:{' '}
                        {studentPortalData?.assignedTeacher?.name ||
                          studentProfile?.teacherName ||
                          user?.teacherName ||
                          'لم يتم التعيين بعد'}
                      </Badge>
                      {studentProfile?.joinDate && (
                        <Badge bg="secondary">تاريخ الانضمام: {studentProfile.joinDate}</Badge>
                      )}
                    </div>
                    <div className="mb-1 d-flex justify-content-between small">
                      <span>التقدم في حفظ القرآن الكريم</span>
                      <span className="fw-bold text-success">
                        {studentPortalData?.memorizedParts || 0} / 30 جزء ({studentPortalData?.progressPct || 0}%)
                      </span>
                    </div>
                    <ProgressBar
                      now={studentPortalData?.progressPct || 0}
                      variant="success"
                      animated
                      style={{ height: '12px' }}
                    />
                  </Col>
                  <Col md={4} className="text-md-end">
                    <div className="d-flex flex-wrap justify-content-md-end gap-2">
                      <Button as={Link} to="/review" variant="success" size="sm">
                        <i className="bi bi-journal-check me-1"></i>
                        تسجيل مراجعة
                      </Button>
                      <Button as={Link} to="/competitions" variant="outline-primary" size="sm">
                        <i className="bi bi-trophy me-1"></i>
                        المسابقات
                      </Button>
                      <Button as={Link} to="/settings" variant="outline-secondary" size="sm">
                        <i className="bi bi-gear me-1"></i>
                        الإعدادات
                      </Button>
                    </div>
                  </Col>
                </Row>
              </Card.Body>
            </Card>

            {/* Student KPI Cards */}
            <Row className="g-4 mb-4">
              <Col sm={6} lg={3}>
                <Card className="dashboard-card h-100 bg-success text-white shadow-sm border-0">
                  <Card.Body className="text-center p-4">
                    <i className="bi bi-book-half fs-1 mb-2 d-block"></i>
                    <Card.Title className="fs-6">الأجزاء المحفوظة</Card.Title>
                    <Card.Text className="fs-1 fw-bold mb-0">{studentPortalData?.memorizedParts || 0}</Card.Text>
                    <small className="opacity-75">من أصل 30 جزءاً</small>
                  </Card.Body>
                </Card>
              </Col>
              <Col sm={6} lg={3}>
                <Card className="dashboard-card h-100 bg-primary text-white shadow-sm border-0">
                  <Card.Body className="text-center p-4">
                    <i className="bi bi-graph-up-arrow fs-1 mb-2 d-block"></i>
                    <Card.Title className="fs-6">نسبة الإنجاز</Card.Title>
                    <Card.Text className="fs-1 fw-bold mb-0">{studentPortalData?.progressPct || 0}%</Card.Text>
                    <small className="opacity-75">تحديث فوري</small>
                  </Card.Body>
                </Card>
              </Col>
              <Col sm={6} lg={3}>
                <Card className="dashboard-card h-100 bg-warning text-dark shadow-sm border-0">
                  <Card.Body className="text-center p-4">
                    <i className="bi bi-calendar-event fs-1 mb-2 d-block"></i>
                    <Card.Title className="fs-6">جلساتي المسجلة</Card.Title>
                    <Card.Text className="fs-1 fw-bold mb-0">{studentPortalData?.mySessions.length || 0}</Card.Text>
                    <small className="opacity-75">
                      قادمة: {studentPortalData?.mySessions.filter((s) => s.status !== 'completed').length || 0}
                    </small>
                  </Card.Body>
                </Card>
              </Col>
              <Col sm={6} lg={3}>
                <Card className="dashboard-card h-100 bg-info text-white shadow-sm border-0">
                  <Card.Body className="text-center p-4">
                    <i className="bi bi-check2-circle fs-1 mb-2 d-block"></i>
                    <Card.Title className="fs-6">معدل الحضور والمراجعات</Card.Title>
                    <Card.Text className="fs-1 fw-bold mb-0">{studentPortalData?.attendanceRate || 100}%</Card.Text>
                    <small className="opacity-75">مراجعاتي: {studentPortalData?.myReviews.length || 0}</small>
                  </Card.Body>
                </Card>
              </Col>
            </Row>

            {/* Student Sessions + Strengths & Competitions */}
            <Row className="g-4">
              <Col lg={7}>
                <Card className="dashboard-card shadow-sm border-0 h-100">
                  <Card.Header className="bg-body-tertiary">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-calendar-week text-success me-2"></i>
                      جدول جلساتي القادمة والسابقة
                    </h5>
                  </Card.Header>
                  <Card.Body>
                    {studentPortalData?.mySessions.length > 0 ? (
                      <Table responsive hover className="align-middle mb-0">
                        <thead>
                          <tr>
                            <th>التاريخ والوقت</th>
                            <th>المحفظ</th>
                            <th>الحالة</th>
                            <th>الملاحظات</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentPortalData.mySessions.map((sess) => (
                            <tr key={sess.id}>
                              <td>{sess.date ? new Date(sess.date).toLocaleString('ar-SA') : '-'}</td>
                              <td>{sess.teacherName || studentProfile?.teacherName || '-'}</td>
                              <td>
                                <Badge
                                  bg={sess.status === 'completed' ? 'success' : 'warning'}
                                  text={sess.status === 'completed' ? undefined : 'dark'}
                                >
                                  {sess.status === 'completed' ? 'مكتملة' : 'قادمة'}
                                </Badge>
                              </td>
                              <td className="small text-muted">{sess.notes || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    ) : (
                      <div className="text-center py-4 text-muted">
                        <i className="bi bi-calendar-x fs-1 d-block mb-2"></i>
                        لا توجد جلسات مجدولة لك حالياً
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </Col>

              <Col lg={5}>
                <Card className="dashboard-card shadow-sm border-0 mb-4">
                  <Card.Header className="bg-body-tertiary">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-stars text-warning me-2"></i>
                      تقييم المحفظ والملاحظات
                    </h5>
                  </Card.Header>
                  <Card.Body>
                    <h6 className="text-success fw-bold small mb-2">نقاط القوة:</h6>
                    {studentPortalData?.strengths.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1 mb-3">
                        {studentPortalData.strengths.map((item, idx) => (
                          <Badge key={idx} bg="success" className="bg-opacity-75">
                            {typeof item === 'string' ? item : item.text || item.title}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted small mb-3">لا توجد ملاحظات مسجلة بعد</p>
                    )}

                    <h6 className="text-warning fw-bold small mb-2">مجالات التحسين:</h6>
                    {studentPortalData?.weaknesses.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1">
                        {studentPortalData.weaknesses.map((item, idx) => (
                          <Badge key={idx} bg="warning" text="dark">
                            {typeof item === 'string' ? item : item.text || item.title}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted small mb-0">ممتاز! لا توجد نقاط ضعف مسجلة</p>
                    )}
                  </Card.Body>
                </Card>

                <Card className="dashboard-card shadow-sm border-0">
                  <Card.Header className="bg-body-tertiary">
                    <h5 className="mb-0 fw-bold">
                      <i className="bi bi-trophy text-primary me-2"></i>
                      المسابقات المشارك بها ({studentPortalData?.myCompetitions.length || 0})
                    </h5>
                  </Card.Header>
                  <Card.Body>
                    {studentPortalData?.myCompetitions.length > 0 ? (
                      <ul className="list-unstyled mb-0">
                        {studentPortalData.myCompetitions.map((comp) => {
                          const myRes = Array.isArray(comp.results)
                            ? comp.results.find((r) => String(r.studentId) === String(studentProfile?.id))
                            : null;
                          return (
                            <li key={comp.id} className="d-flex justify-content-between align-items-center py-2 border-bottom flex-wrap gap-1">
                              <div>
                                <span className="fw-semibold d-block">{comp.title}</span>
                                <small className="text-muted">{comp.date || 'قريباً'}</small>
                              </div>
                              {myRes ? (
                                <Badge bg="success">
                                  {myRes.rawScore !== undefined && myRes.maxScore
                                    ? `${myRes.rawScore}/${myRes.maxScore} (${myRes.percentage}%)`
                                    : `${myRes.score}%`}
                                  {myRes.grade ? ` — ${myRes.grade}` : ''}
                                </Badge>
                              ) : (
                                <Badge bg="info">قريباً</Badge>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-muted small text-center mb-0 py-2">
                        لست مشاركاً في مسابقات حالياً —{' '}
                        <Link to="/competitions">استعرض المسابقات</Link>
                      </p>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </>
        ) : (
          /* ================= ADMIN & TEACHER DASHBOARD VIEW ================= */
          <>
            {scopedData.isTeacherPreviewFallback && (
              <Alert variant="info" className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span>
                  <i className="bi bi-info-circle me-2"></i>
                  أنت تعاين <strong>لوحة المحفظ</strong> بصفتك مدير النظام — تُعرض بيانات جميع الطلاب للمعاينة.
                </span>
                <Button size="sm" variant="outline-danger" onClick={() => handleSwitchMode('admin')}>
                  العودة لوضع المدير
                </Button>
              </Alert>
            )}

            {/* Top 4 KPI Cards */}
            <Row className="g-4 mb-4">
              {effectiveRole === 'admin' ? (
                <Col md={6} lg={3}>
                  <FadeInUp delay={0.1}>
                    <HoverElement>
                      <Card className="dashboard-card h-100 bg-success text-white shadow">
                        <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                          <FloatingElement>
                            <i className="bi bi-person-badge-fill fs-1 mb-2"></i>
                          </FloatingElement>
                          <Card.Title className="fs-5 text-center">إجمالي المحفظين</Card.Title>
                          <Card.Text className="fs-1 fw-bold">{scopedData.stats.totalTeachers}</Card.Text>
                          <Button as={Link} to="/teachers" variant="outline-light" size="sm">
                            إدارة المحفظين
                          </Button>
                        </Card.Body>
                      </Card>
                    </HoverElement>
                  </FadeInUp>
                </Col>
              ) : (
                <Col md={6} lg={3}>
                  <FadeInUp delay={0.1}>
                    <HoverElement>
                      <Card className="dashboard-card h-100 bg-success text-white shadow">
                        <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                          <FloatingElement>
                            <i className="bi bi-calendar-check fs-1 mb-2"></i>
                          </FloatingElement>
                          <Card.Title className="fs-5 text-center">{t('dashboard.todaySessions')}</Card.Title>
                          <Card.Text className="fs-1 fw-bold">{scopedData.stats.todaySessions}</Card.Text>
                          <Button as={Link} to="/schedule" variant="outline-light" size="sm">
                            {t('nav.schedule')}
                          </Button>
                        </Card.Body>
                      </Card>
                    </HoverElement>
                  </FadeInUp>
                </Col>
              )}

              <Col md={6} lg={3}>
                <FadeInUp delay={0.15}>
                  <HoverElement>
                    <Card className="dashboard-card h-100 bg-primary text-white shadow">
                      <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                        <FloatingElement>
                          <i className="bi bi-people-fill fs-1 mb-2"></i>
                        </FloatingElement>
                        <Card.Title className="fs-5 text-center">
                          {effectiveRole === 'admin' ? t('dashboard.totalStudents') : 'طلابي'}
                        </Card.Title>
                        <Card.Text className="fs-1 fw-bold">{scopedData.stats.totalStudents}</Card.Text>
                        <Button as={Link} to="/students" variant="outline-light" size="sm">
                          {t('nav.students')}
                        </Button>
                      </Card.Body>
                    </Card>
                  </HoverElement>
                </FadeInUp>
              </Col>

              <Col md={6} lg={3}>
                <FadeInUp delay={0.2}>
                  <HoverElement>
                    <Card className="dashboard-card h-100 bg-warning text-dark shadow">
                      <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                        <FloatingElement>
                          <i className="bi bi-calendar-week fs-1 mb-2"></i>
                        </FloatingElement>
                        <Card.Title className="fs-5 text-center">الجلسات (قادمة / مكتملة)</Card.Title>
                        <Card.Text className="fs-2 fw-bold">
                          {scopedData.stats.upcomingSessions + scopedData.stats.todaySessions} /{' '}
                          {scopedData.stats.completedSessions}
                        </Card.Text>
                        <Button as={Link} to="/schedule" variant="outline-dark" size="sm">
                          {t('nav.schedule')}
                        </Button>
                      </Card.Body>
                    </Card>
                  </HoverElement>
                </FadeInUp>
              </Col>

              <Col md={6} lg={3}>
                <FadeInUp delay={0.25}>
                  <HoverElement>
                    <Card className="dashboard-card h-100 bg-info text-white shadow">
                      <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                        <FloatingElement>
                          <i className="bi bi-book-half fs-1 mb-2"></i>
                        </FloatingElement>
                        <Card.Title className="fs-5 text-center">الأجزاء المحفوظة والتقدم</Card.Title>
                        <Card.Text className="fs-2 fw-bold">
                          {scopedData.stats.totalQuranParts} جزء ({scopedData.stats.studentsProgress}%)
                        </Card.Text>
                        <Button as={Link} to="/review" variant="outline-light" size="sm">
                          {t('nav.review')}
                        </Button>
                      </Card.Body>
                    </Card>
                  </HoverElement>
                </FadeInUp>
              </Col>
            </Row>

            {/* ADMIN-ONLY: Access Grants + Teachers Performance Overview + Complete Students Directory */}
            {effectiveRole === 'admin' && (
              <>
                <FadeInUp delay={0.28}>
                  <AccessRequestsPanel
                    mode="admin"
                    currentUser={user}
                    teachers={teachers}
                  />
                </FadeInUp>

                <FadeInUp delay={0.3}>
                  <Card className="dashboard-card shadow mb-4 border-0">
                    <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                      <GradientText element="h5" className="mb-0">
                        <i className="bi bi-person-workspace me-2"></i>
                        حصر ومتابعة أعمال المحفظين ({scopedData.teacherRows.length})
                      </GradientText>
                      <Button as={Link} to="/teachers" variant="success" size="sm">
                        <i className="bi bi-plus-circle me-1"></i>
                        إدارة وإضافة محفظين
                      </Button>
                    </Card.Header>
                    <Card.Body>
                      {scopedData.teacherRows.length === 0 ? (
                        <div className="text-center py-4">
                          <p className="text-muted mb-2">لا يوجد محفظون مضافون حتى الآن</p>
                          <Button as={Link} to="/teachers" variant="outline-success" size="sm">
                            إضافة أول محفظ الآن
                          </Button>
                        </div>
                      ) : (
                        <Table responsive hover className="align-middle mb-0">
                          <thead>
                            <tr>
                              <th>المحفظ</th>
                              <th className="text-center">عدد الطلاب</th>
                              <th className="text-center">الأجزاء المحفوظة</th>
                              <th style={{ minWidth: '160px' }}>متوسط إنجاز طلابه</th>
                              <th className="text-center">الجلسات (إجمالي / مكتملة)</th>
                              <th>آخر دخول</th>
                            </tr>
                          </thead>
                          <tbody>
                            {scopedData.teacherRows.map((teacher) => (
                              <tr key={teacher.id}>
                                <td>
                                  <div className="fw-bold">{teacher.name}</div>
                                  <small className="text-muted">{teacher.email}</small>
                                </td>
                                <td className="text-center">
                                  <Badge bg="primary" pill className="px-3">
                                    {teacher.studentsCount}
                                  </Badge>
                                </td>
                                <td className="text-center fw-bold text-success">{teacher.totalParts} جزء</td>
                                <td>
                                  <div className="d-flex align-items-center gap-2">
                                    <ProgressBar
                                      now={teacher.avgProgress}
                                      variant={teacher.avgProgress >= 50 ? 'success' : 'info'}
                                      style={{ height: '8px', flex: 1 }}
                                    />
                                    <small className="fw-bold">{teacher.avgProgress}%</small>
                                  </div>
                                </td>
                                <td className="text-center">
                                  {teacher.sessionsCount} /{' '}
                                  <span className="text-success fw-bold">{teacher.completedSessions}</span>
                                </td>
                                <td>
                                  <small className="text-muted">
                                    {teacher.lastLogin
                                      ? new Date(teacher.lastLogin).toLocaleString('ar-SA')
                                      : 'لم يسجل دخول بعد'}
                                  </small>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      )}
                    </Card.Body>
                  </Card>
                </FadeInUp>

                <FadeInUp delay={0.35}>
                  <Card className="dashboard-card shadow mb-4 border-0">
                    <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
                      <GradientText element="h5" className="mb-0">
                        <i className="bi bi-people-fill me-2"></i>
                        حصر جميع الطلاب ({adminFilteredStudents.length})
                      </GradientText>
                      <div className="d-flex align-items-center gap-2">
                        <Form.Select
                          size="sm"
                          style={{ minWidth: '200px' }}
                          value={selectedTeacherFilter}
                          onChange={(e) => setSelectedTeacherFilter(e.target.value)}
                        >
                          <option value="all">جميع المحفظين ({students.length})</option>
                          <option value="unassigned">
                            بدون محفظ ({scopedData.stats.unassignedStudents})
                          </option>
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              المحفظ: {t.name}
                            </option>
                          ))}
                        </Form.Select>
                        <Button as={Link} to="/students" variant="outline-primary" size="sm">
                          إدارة الطلاب
                        </Button>
                      </div>
                    </Card.Header>
                    <Card.Body>
                      {adminFilteredStudents.length === 0 ? (
                        <p className="text-muted text-center py-3 mb-0">لا يوجد طلاب مطابقون لهذا التصنيف</p>
                      ) : (
                        <Table responsive hover className="align-middle mb-0">
                          <thead>
                            <tr>
                              <th>الطالب</th>
                              <th>المحفظ المسؤول</th>
                              <th>المستوى</th>
                              <th>الأجزاء</th>
                              <th style={{ minWidth: '150px' }}>نسبة التقدم</th>
                              <th>التفاصيل</th>
                            </tr>
                          </thead>
                          <tbody>
                            {adminFilteredStudents.slice(0, 12).map((st) => {
                              const pct = Math.min(
                                100,
                                Math.round(((Number(st.memorizedParts) || 0) / 30) * 100)
                              );
                              return (
                                <tr key={st.id}>
                                  <td className="fw-bold">{st.name}</td>
                                  <td>
                                    {st.teacherName ? (
                                      <Badge bg="success">{st.teacherName}</Badge>
                                    ) : (
                                      <Badge bg="warning" text="dark">
                                        غير معيّن
                                      </Badge>
                                    )}
                                  </td>
                                  <td>{st.level || 'مبتدئ'}</td>
                                  <td>{st.memorizedParts || 0} / 30</td>
                                  <td>
                                    <div className="d-flex align-items-center gap-2">
                                      <ProgressBar now={pct} style={{ height: '8px', flex: 1 }} />
                                      <small className="fw-bold">{pct}%</small>
                                    </div>
                                  </td>
                                  <td>
                                    <Button as={Link} to={`/students/${st.id}`} size="sm" variant="outline-info">
                                      عرض
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </Table>
                      )}
                    </Card.Body>
                  </Card>
                </FadeInUp>
              </>
            )}

            {/* TEACHER-ONLY: Student Access Grants + My Students Quick Table */}
            {effectiveRole === 'teacher' && (
              <>
                <FadeInUp delay={0.28}>
                  <AccessRequestsPanel
                    mode="teacher"
                    currentUser={user}
                    teachers={teachers}
                  />
                </FadeInUp>

                <FadeInUp delay={0.3}>
                  <Card className="dashboard-card shadow mb-4 border-0">
                  <Card.Header className="bg-body-tertiary d-flex justify-content-between align-items-center py-3">
                    <GradientText element="h5" className="mb-0">
                      <i className="bi bi-people-fill me-2"></i>
                      قائمة طلابي ({scopedData.visibleStudents.length})
                    </GradientText>
                    <Button as={Link} to="/students" variant="success" size="sm">
                      <i className="bi bi-person-plus me-1"></i>
                      إدارة / إضافة طالب
                    </Button>
                  </Card.Header>
                  <Card.Body>
                    {scopedData.visibleStudents.length === 0 ? (
                      <div className="text-center py-4">
                        <p className="text-muted mb-2">لا يوجد طلاب مسجلون تحت إشرافك حالياً</p>
                        <Button as={Link} to="/students" variant="outline-success" size="sm">
                          إضافة أول طالب
                        </Button>
                      </div>
                    ) : (
                      <Table responsive hover className="align-middle mb-0">
                        <thead>
                          <tr>
                            <th>الطالب</th>
                            <th>المستوى</th>
                            <th>الأجزاء المحفوظة</th>
                            <th style={{ minWidth: '150px' }}>نسبة التقدم</th>
                            <th>التفاصيل</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scopedData.visibleStudents.map((st) => {
                            const pct = Math.min(
                              100,
                              Math.round(((Number(st.memorizedParts) || 0) / 30) * 100)
                            );
                            return (
                              <tr key={st.id}>
                                <td className="fw-bold">{st.name}</td>
                                <td>{st.level || 'مبتدئ'}</td>
                                <td>{st.memorizedParts || 0} / 30</td>
                                <td>
                                  <div className="d-flex align-items-center gap-2">
                                    <ProgressBar now={pct} variant="success" style={{ height: '8px', flex: 1 }} />
                                    <small className="fw-bold">{pct}%</small>
                                  </div>
                                </td>
                                <td>
                                  <Button as={Link} to={`/students/${st.id}`} size="sm" variant="outline-primary">
                                    عرض الملف
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </Table>
                    )}
                  </Card.Body>
                </Card>
              </FadeInUp>
              </>
            )}

            {/* Quick Links */}
            <FadeInUp delay={0.4}>
              <Card className="dashboard-card shadow mb-4 border-0">
                <Card.Header className="bg-body-tertiary">
                  <GradientText element="h5" className="mb-0">
                    <i className="bi bi-link-45deg me-2"></i>
                    روابط سريعة
                  </GradientText>
                </Card.Header>
                <Card.Body>
                  <Row className="g-3">
                    {effectiveRole === 'admin' && (
                      <Col xs={6} md={3}>
                        <Link to="/teachers" className="text-decoration-none">
                          <Card className="text-center h-100 border-0 shadow-sm">
                            <Card.Body className="p-3">
                              <div className="rounded-circle bg-success bg-opacity-10 p-3 d-inline-flex mb-2">
                                <i className="bi bi-person-badge fs-3 text-success"></i>
                              </div>
                              <Card.Title className="fs-6 text-body mb-0">إدارة المحفظين</Card.Title>
                            </Card.Body>
                          </Card>
                        </Link>
                      </Col>
                    )}
                    <Col xs={6} md={effectiveRole === 'admin' ? 3 : 3}>
                      <Link to="/students" className="text-decoration-none">
                        <Card className="text-center h-100 border-0 shadow-sm">
                          <Card.Body className="p-3">
                            <div className="rounded-circle bg-primary bg-opacity-10 p-3 d-inline-flex mb-2">
                              <i className="bi bi-person-plus fs-3 text-primary"></i>
                            </div>
                            <Card.Title className="fs-6 text-body mb-0">إضافة طالب</Card.Title>
                          </Card.Body>
                        </Card>
                      </Link>
                    </Col>
                    <Col xs={6} md={3}>
                      <Link to="/schedule" className="text-decoration-none">
                        <Card className="text-center h-100 border-0 shadow-sm">
                          <Card.Body className="p-3">
                            <div className="rounded-circle bg-warning bg-opacity-10 p-3 d-inline-flex mb-2">
                              <i className="bi bi-calendar-plus fs-3 text-warning"></i>
                            </div>
                            <Card.Title className="fs-6 text-body mb-0">جدول الجلسات</Card.Title>
                          </Card.Body>
                        </Card>
                      </Link>
                    </Col>
                    <Col xs={6} md={3}>
                      <Link to="/sard-projects" className="text-decoration-none">
                        <Card className="text-center h-100 border-0 shadow-sm">
                          <Card.Body className="p-3">
                            <div className="rounded-circle bg-warning bg-opacity-10 p-3 d-inline-flex mb-2">
                              <i className="bi bi-book-half fs-3 text-warning"></i>
                            </div>
                            <Card.Title className="fs-6 text-body mb-0">مشاريع السرد</Card.Title>
                          </Card.Body>
                        </Card>
                      </Link>
                    </Col>
                    <Col xs={6} md={3}>
                      <Link to="/competitions" className="text-decoration-none">
                        <Card className="text-center h-100 border-0 shadow-sm">
                          <Card.Body className="p-3">
                            <div className="rounded-circle bg-info bg-opacity-10 p-3 d-inline-flex mb-2">
                              <i className="bi bi-trophy fs-3 text-info"></i>
                            </div>
                            <Card.Title className="fs-6 text-body mb-0">المسابقات</Card.Title>
                          </Card.Body>
                        </Card>
                      </Link>
                    </Col>
                    {effectiveRole === 'teacher' && (
                      <Col xs={6} md={3}>
                        <Link to="/review" className="text-decoration-none">
                          <Card className="text-center h-100 border-0 shadow-sm">
                            <Card.Body className="p-3">
                              <div className="rounded-circle bg-success bg-opacity-10 p-3 d-inline-flex mb-2">
                                <i className="bi bi-journal-check fs-3 text-success"></i>
                              </div>
                              <Card.Title className="fs-6 text-body mb-0">المراجعة الشخصية</Card.Title>
                            </Card.Body>
                          </Card>
                        </Link>
                      </Col>
                    )}
                  </Row>
                </Card.Body>
              </Card>
            </FadeInUp>

            {/* Bottom Activity & Today's Sessions */}
            <Row className="g-4">
              <Col lg={7}>
                <FadeInUp delay={0.45}>
                  <Card className="dashboard-card shadow border-0">
                    <Card.Header className="bg-body-tertiary">
                      <GradientText element="h5" className="mb-0">
                        {t('dashboard.recentActivity')}
                      </GradientText>
                    </Card.Header>
                    <Card.Body style={{ maxHeight: '340px', overflowY: 'auto' }}>
                      {scopedData.recentActivity.length > 0 ? (
                        <Table responsive hover className="align-middle mb-0">
                          <tbody>
                            {scopedData.recentActivity.map((activity) => (
                              <tr key={activity.id}>
                                <td style={{ width: '36px' }}>
                                  <i
                                    className={`bi ${
                                      activity.type === 'session'
                                        ? 'bi-calendar-check text-success'
                                        : activity.type === 'student'
                                          ? 'bi-person-plus text-primary'
                                          : 'bi-journal-text text-info'
                                    }`}
                                  ></i>
                                </td>
                                <td>{activity.description}</td>
                                <td className="text-end text-muted small">
                                  {new Date(activity.date).toLocaleString('ar-SA')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : (
                        <p className="text-muted text-center py-4 mb-0">لا يوجد نشاط مسجل بعد</p>
                      )}
                    </Card.Body>
                  </Card>
                </FadeInUp>
              </Col>

              <Col lg={5}>
                <FadeInUp delay={0.5}>
                  <Card className="dashboard-card shadow border-0">
                    <Card.Header className="bg-body-tertiary">
                      <GradientText element="h5" className="mb-0">
                        {t('dashboard.todaySessions')}
                      </GradientText>
                    </Card.Header>
                    <Card.Body style={{ maxHeight: '340px', overflowY: 'auto' }}>
                      {scopedData.todaySessionsList.length > 0 ? (
                        <Table responsive hover className="align-middle mb-0">
                          <thead>
                            <tr>
                              <th>{t('students.name')}</th>
                              <th>{t('schedule.time')}</th>
                              <th>الإجراء</th>
                            </tr>
                          </thead>
                          <tbody>
                            {scopedData.todaySessionsList.map((session) => (
                              <tr key={session.id}>
                                <td>
                                  <Link
                                    to={`/students/${session.student.id}`}
                                    className="text-decoration-none text-body fw-semibold"
                                  >
                                    {session.student.name}
                                  </Link>
                                </td>
                                <td>{session.time}</td>
                                <td>
                                  <Button as={Link} to="/schedule" variant="outline-primary" size="sm">
                                    <i className="bi bi-eye"></i>
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : (
                        <div className="text-center py-4">
                          <i className="bi bi-calendar-x fs-1 text-muted d-block mb-2"></i>
                          <p className="text-muted mb-2">
                            {t('schedule.noSessions') === 'schedule.noSessions'
                              ? 'لا توجد جلسات مجدولة لليوم'
                              : t('schedule.noSessions')}
                          </p>
                          <Button as={Link} to="/schedule" variant="outline-success" size="sm">
                            <i className="bi bi-plus-circle me-1"></i>
                            إضافة جلسة جديدة
                          </Button>
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </FadeInUp>
              </Col>
            </Row>
          </>
        )}
      </motion.div>
    </Container>
  );
};

export default Dashboard;
