import { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import {
  Container,
  Row,
  Col,
  Card,
  Table,
  Button,
  Badge,
  Modal,
  Form,
  Alert,
  ProgressBar,
  InputGroup,
  Spinner,
} from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  subscribeTeachers,
  subscribeStudents,
  subscribeSessions,
  subscribeReviews,
  saveStudent,
  deleteUserProfile,
} from '../services/firestoreService';
import { createTeacherAccount } from '../services/authService';
import AccessRequestsPanel from '../components/AccessRequestsPanel';

const Teachers = () => {
  const { user } = useSelector((state) => state.auth);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Add teacher modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    position: 'محفظ قرآن كريم',
    bio: '',
  });

  // Inspect teacher work modal
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [showInspectModal, setShowInspectModal] = useState(false);

  // Delete confirmation modal
  const [teacherToDelete, setTeacherToDelete] = useState(null);

  // Auto-save inline status per student assignment row
  const [assignStatus, setAssignStatus] = useState({}); // { [studentId]: 'saving' | 'saved' | 'error' }
  const assignTimersRef = useRef({});

  useEffect(() => {
    const timers = assignTimersRef.current;
    return () => Object.values(timers).forEach((t) => clearTimeout(t));
  }, []);

  useEffect(() => {
    const ready = { teachers: false, students: false, sessions: false, reviews: false };
    const markReady = (k) => {
      ready[k] = true;
      if (Object.values(ready).every(Boolean)) {
        setLoading(false);
      }
    };

    const unsubTeachers = subscribeTeachers(
      (list) => {
        setTeachers(list);
        markReady('teachers');
      },
      (err) => {
        console.error('Teachers listener error:', err);
        markReady('teachers');
      }
    );

    const unsubStudents = subscribeStudents(
      (list) => {
        setStudents(list);
        markReady('students');
      },
      (err) => {
        console.error('Students listener error:', err);
        markReady('students');
      }
    );

    const unsubSessions = subscribeSessions(
      (list) => {
        setSessions(list);
        markReady('sessions');
      },
      (err) => {
        console.error('Sessions listener error:', err);
        markReady('sessions');
      }
    );

    const unsubReviews = subscribeReviews(
      (list) => {
        setReviews(list);
        markReady('reviews');
      },
      (err) => {
        console.error('Reviews listener error:', err);
        markReady('reviews');
      }
    );

    return () => {
      unsubTeachers();
      unsubStudents();
      unsubSessions();
      unsubReviews();
    };
  }, []);

  // Keep inspect modal synced live against Firestore teachers list
  const selectedTeacher = selectedTeacherId
    ? teachers.find((tr) => String(tr.id) === String(selectedTeacherId)) || null
    : null;

  // Compute rich work metrics per teacher
  const getTeacherMetrics = (teacher) => {
    const teacherStudents = students.filter((s) => String(s.teacherId) === String(teacher.id));
    const studentIdSet = new Set(teacherStudents.map((s) => String(s.id)));

    const teacherSessions = sessions.filter(
      (sess) =>
        String(sess.teacherId) === String(teacher.id) ||
        studentIdSet.has(String(sess.studentId || sess.student?.id))
    );

    const completedSessions = teacherSessions.filter((s) => s.status === 'completed').length;
    const upcomingSessions = teacherSessions.filter((s) => s.status !== 'completed').length;

    const teacherReviews = reviews.filter(
      (r) => String(r.teacherId) === String(teacher.id) || String(r.userId) === String(teacher.id)
    );

    const totalParts = teacherStudents.reduce((acc, s) => acc + (Number(s.memorizedParts) || 0), 0);
    const avgProgress =
      teacherStudents.length > 0
        ? Math.round((totalParts / (teacherStudents.length * 30)) * 100)
        : 0;

    return {
      students: teacherStudents,
      studentsCount: teacherStudents.length,
      sessions: teacherSessions,
      sessionsCount: teacherSessions.length,
      completedSessions,
      upcomingSessions,
      reviews: teacherReviews,
      reviewsCount: teacherReviews.length,
      totalParts,
      avgProgress,
    };
  };

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setFeedback({ type: 'danger', message: 'يرجى إدخال اسم المحفظ والبريد الإلكتروني وكلمة المرور' });
      return;
    }

    if (formData.password.length < 6) {
      setFeedback({ type: 'danger', message: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل' });
      return;
    }

    setSubmitting(true);
    try {
      await createTeacherAccount({ ...formData, approver: user });
      setShowAddModal(false);
      setFormData({
        name: '',
        email: '',
        password: '',
        phone: '',
        position: 'محفظ قرآن كريم',
        bio: '',
      });
      toast.success('تم إضافة حساب المحفظ بنجاح وتحديث القائمة تلقائياً');
    } catch (error) {
      if (error.message === 'EMAIL_IN_USE') {
        setFeedback({ type: 'danger', message: 'البريد الإلكتروني مستخدم بالفعل لحساب آخر' });
      } else {
        setFeedback({ type: 'danger', message: 'تعذر إضافة المحفظ، يرجى المحاولة مرة أخرى' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const markAssignStatus = (studentId, status) => {
    if (assignTimersRef.current[studentId]) {
      clearTimeout(assignTimersRef.current[studentId]);
      delete assignTimersRef.current[studentId];
    }
    setAssignStatus((prev) => ({ ...prev, [studentId]: status }));
    if (status === 'saved' || status === 'error') {
      assignTimersRef.current[studentId] = setTimeout(() => {
        setAssignStatus((prev) => {
          const next = { ...prev };
          delete next[studentId];
          return next;
        });
        delete assignTimersRef.current[studentId];
      }, 2500);
    }
  };

  const handleAssignStudent = async (student, targetTeacherId) => {
    if (String(targetTeacherId || '') === String(student.teacherId || '')) return;
    const teacher = teachers.find((t) => String(t.id) === String(targetTeacherId));
    markAssignStatus(student.id, 'saving');
    try {
      const updated = {
        ...student,
        teacherId: teacher ? teacher.id : '',
        teacherName: teacher ? teacher.name : '',
        updatedAt: new Date().toISOString(),
      };
      await saveStudent(updated);
      markAssignStatus(student.id, 'saved');
      toast.success(
        teacher
          ? `تم تعيين "${student.name}" للمحفظ "${teacher.name}" تلقائياً`
          : `تم إلغاء تعيين المحفظ للطالب "${student.name}"`
      );
    } catch (error) {
      console.error('Error assigning student to teacher:', error);
      markAssignStatus(student.id, 'error');
      toast.error('حدث خطأ أثناء تحديث تعيين الطالب');
    }
  };

  const handleDeleteTeacher = async () => {
    if (!teacherToDelete) return;
    try {
      const linkedStudents = students.filter((s) => String(s.teacherId) === String(teacherToDelete.id));
      await Promise.all(
        linkedStudents.map((s) =>
          saveStudent({ ...s, teacherId: '', teacherName: '', updatedAt: new Date().toISOString() })
        )
      );
      await deleteUserProfile(teacherToDelete.id);
      toast.success(`تم حذف المحفظ "${teacherToDelete.name}" بنجاح`);
      setTeacherToDelete(null);
    } catch (error) {
      console.error('Error deleting teacher:', error);
      toast.error('تعذر حذف المحفظ، يرجى المحاولة مرة أخرى');
    }
  };

  const filteredTeachers = teachers.filter((teacher) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (teacher.name || '').toLowerCase().includes(q) ||
      (teacher.email || '').toLowerCase().includes(q) ||
      (teacher.phone || '').toLowerCase().includes(q)
    );
  });

  const unassignedStudents = students.filter((s) => !s.teacherId);
  const totalMemorizedParts = students.reduce((sum, s) => sum + (Number(s.memorizedParts) || 0), 0);
  const avgAllProgress =
    students.length > 0 ? Math.round((totalMemorizedParts / (students.length * 30)) * 100) : 0;

  const selectedMetrics = selectedTeacher ? getTeacherMetrics(selectedTeacher) : null;

  const formatDate = (val) => {
    if (!val) return 'لم يسجل دخول بعد';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? 'غير محدد' : d.toLocaleString('ar-SA');
  };

  return (
    <Container fluid className="py-2">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="mb-1 fw-bold">
              <i className="bi bi-person-badge-fill text-success me-2"></i>
              إدارة المحفظين ومتابعة أعمالهم
            </h2>
            <p className="text-muted mb-0">
              متابعة شاملة لجميع المحفظين وطلابهم وجلساتهم ومستوى الإنجاز وتوزيع الطلاب
            </p>
          </div>
          <div className="d-flex gap-2">
            <Button as={Link} to="/dashboard" variant="outline-secondary">
              <i className="bi bi-speedometer2 me-1"></i>
              لوحة المدير
            </Button>
            <Button variant="success" onClick={() => setShowAddModal(true)}>
              <i className="bi bi-person-plus-fill me-1"></i>
              إضافة محفظ جديد
            </Button>
          </div>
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

        {/* Summary KPI Cards */}
        <Row className="g-3 mb-4">
          <Col sm={6} lg={3}>
            <Card className="border-0 shadow-sm h-100 bg-success text-white">
              <Card.Body className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small opacity-75">إجمالي المحفظين</div>
                  <div className="fs-2 fw-bold">{teachers.length}</div>
                </div>
                <i className="bi bi-person-badge fs-1 opacity-75"></i>
              </Card.Body>
            </Card>
          </Col>
          <Col sm={6} lg={3}>
            <Card className="border-0 shadow-sm h-100 bg-primary text-white">
              <Card.Body className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small opacity-75">إجمالي الطلاب</div>
                  <div className="fs-2 fw-bold">{students.length}</div>
                  {unassignedStudents.length > 0 && (
                    <div className="small opacity-75">غير معيّنين: {unassignedStudents.length}</div>
                  )}
                </div>
                <i className="bi bi-people-fill fs-1 opacity-75"></i>
              </Card.Body>
            </Card>
          </Col>
          <Col sm={6} lg={3}>
            <Card className="border-0 shadow-sm h-100 bg-info text-white">
              <Card.Body className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small opacity-75">إجمالي الأجزاء المحفوظة</div>
                  <div className="fs-2 fw-bold">{totalMemorizedParts}</div>
                  <div className="small opacity-75">متوسط الإنجاز: {avgAllProgress}%</div>
                </div>
                <i className="bi bi-book-half fs-1 opacity-75"></i>
              </Card.Body>
            </Card>
          </Col>
          <Col sm={6} lg={3}>
            <Card className="border-0 shadow-sm h-100 bg-warning text-dark">
              <Card.Body className="d-flex align-items-center justify-content-between">
                <div>
                  <div className="small opacity-75">إجمالي الجلسات المسجلة</div>
                  <div className="fs-2 fw-bold">{sessions.length}</div>
                  <div className="small opacity-75">
                    مكتملة: {sessions.filter((s) => s.status === 'completed').length}
                  </div>
                </div>
                <i className="bi bi-calendar-check fs-1 opacity-75"></i>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {/* Admin Access Control Panel for Teachers & Students */}
        <AccessRequestsPanel
          mode="admin"
          currentUser={user}
          teachers={teachers}
        />

        {/* Teachers Table */}
        <Card className="shadow-sm border-0 mb-4">
          <Card.Header className="bg-body-tertiary d-flex flex-wrap justify-content-between align-items-center gap-2 py-3">
            <h5 className="mb-0 fw-bold">
              <i className="bi bi-clipboard-data text-success me-2"></i>
              قائمة المحفظين وتقرير الأداء
            </h5>
            <InputGroup style={{ maxWidth: '300px' }}>
              <InputGroup.Text>
                <i className="bi bi-search"></i>
              </InputGroup.Text>
              <Form.Control
                placeholder="ابحث بالاسم أو البريد أو الهاتف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>
          </Card.Header>
          <Card.Body>
            {loading ? (
              <div className="text-center py-5">
                <Spinner animation="border" variant="success" />
                <p className="text-muted mt-2 mb-0">جاري تحميل بيانات المحفظين...</p>
              </div>
            ) : filteredTeachers.length === 0 ? (
              <div className="text-center py-5">
                <i className="bi bi-person-badge display-4 text-muted mb-3 d-block"></i>
                <h5>لا يوجد محفظون مسجلون حالياً</h5>
                <p className="text-muted">ابدأ بإضافة أول محفظ لمتابعة أعماله وتوزيع الطلاب عليه</p>
                <Button variant="success" onClick={() => setShowAddModal(true)}>
                  <i className="bi bi-person-plus-fill me-1"></i>
                  إضافة محفظ جديد
                </Button>
              </div>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>المحفظ</th>
                    <th>التواصل</th>
                    <th className="text-center">الطلاب</th>
                    <th className="text-center">الأجزاء المحفوظة</th>
                    <th style={{ minWidth: '150px' }}>متوسط الإنجاز</th>
                    <th className="text-center">الجلسات</th>
                    <th className="text-center">المراجعات</th>
                    <th>آخر نشاط</th>
                    <th className="text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTeachers.map((teacher) => {
                    const m = getTeacherMetrics(teacher);
                    return (
                      <tr key={teacher.id}>
                        <td>
                          <div className="d-flex align-items-center gap-1 flex-wrap">
                            <span className="fw-bold">{teacher.name}</span>
                            {teacher.gender === 'male' && (
                              <Badge bg="dark" className="small">رجال</Badge>
                            )}
                            {teacher.gender === 'female' && (
                              <Badge bg="warning" text="dark" className="small">نساء</Badge>
                            )}
                            {Number(teacher.memorizedParts) > 0 && (
                              <Badge bg="success" className="small">
                                حفظه: {teacher.memorizedParts} جزء
                              </Badge>
                            )}
                          </div>
                          <small className="text-muted">{teacher.position || 'محفظ قرآن كريم'}</small>
                        </td>
                        <td>
                          <div className="small">{teacher.email}</div>
                          {teacher.phone && <small className="text-muted">{teacher.phone}</small>}
                        </td>
                        <td className="text-center">
                          <Badge bg="primary" pill className="px-3">
                            {m.studentsCount}
                          </Badge>
                        </td>
                        <td className="text-center fw-bold text-success">{m.totalParts} جزء</td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <ProgressBar
                              now={m.avgProgress}
                              variant={m.avgProgress >= 60 ? 'success' : m.avgProgress >= 25 ? 'info' : 'warning'}
                              style={{ height: '8px', flex: 1 }}
                            />
                            <small className="fw-bold">{m.avgProgress}%</small>
                          </div>
                        </td>
                        <td className="text-center">
                          <Badge bg="success" className="me-1" title="مكتملة">
                            {m.completedSessions}
                          </Badge>
                          <Badge bg="warning" text="dark" title="قادمة">
                            {m.upcomingSessions}
                          </Badge>
                        </td>
                        <td className="text-center">
                          <Badge bg="secondary">{m.reviewsCount}</Badge>
                        </td>
                        <td>
                          <small className="text-muted">{formatDate(teacher.lastLogin)}</small>
                        </td>
                        <td className="text-center">
                          <div className="d-flex justify-content-center gap-1">
                            <Button
                              size="sm"
                              variant="outline-success"
                              onClick={() => {
                                setSelectedTeacherId(teacher.id);
                                setShowInspectModal(true);
                              }}
                            >
                              <i className="bi bi-eye me-1"></i>
                              عرض الأعمال
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              title="حذف المحفظ"
                              onClick={() => setTeacherToDelete(teacher)}
                            >
                              <i className="bi bi-trash"></i>
                            </Button>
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

        {/* Student-to-Teacher Distribution Card */}
        <Card className="shadow-sm border-0">
          <Card.Header className="bg-body-tertiary d-flex justify-content-between align-items-center py-3">
            <h5 className="mb-0 fw-bold">
              <i className="bi bi-diagram-3-fill text-primary me-2"></i>
              توزيع الطلاب على المحفظين
            </h5>
            <Badge bg={unassignedStudents.length > 0 ? 'warning' : 'success'} text={unassignedStudents.length > 0 ? 'dark' : undefined}>
              {unassignedStudents.length > 0
                ? `${unassignedStudents.length} طالب بدون محفظ`
                : 'جميع الطلاب موزّعون'}
            </Badge>
          </Card.Header>
          <Card.Body>
            {students.length === 0 ? (
              <p className="text-muted text-center mb-0 py-3">لا يوجد طلاب مسجلون حالياً</p>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>الطالب</th>
                    <th>المستوى</th>
                    <th>الأجزاء</th>
                    <th>المحفظ الحالي</th>
                    <th style={{ minWidth: '240px' }}>تعيين / تغيير المحفظ (حفظ تلقائي)</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const rowSt = assignStatus[student.id];
                    return (
                      <tr key={student.id}>
                        <td>
                          <Link to={`/students/${student.id}`} className="fw-bold text-decoration-none">
                            {student.name}
                          </Link>
                        </td>
                        <td>
                          <Badge bg="secondary">{student.level || 'مبتدئ'}</Badge>
                        </td>
                        <td>{student.memorizedParts || 0} جزء</td>
                        <td>
                          {student.teacherName ? (
                            <Badge bg="success">{student.teacherName}</Badge>
                          ) : (
                            <Badge bg="warning" text="dark">غير معيّن</Badge>
                          )}
                        </td>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Form.Select
                              size="sm"
                              aria-label={`تعيين محفظ للطالب ${student.name}`}
                              value={student.teacherId || ''}
                              disabled={rowSt === 'saving'}
                              onChange={(e) => handleAssignStudent(student, e.target.value)}
                            >
                              <option value="">-- بدون محفظ --</option>
                              {teachers.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </Form.Select>
                            {rowSt === 'saving' && (
                              <Spinner animation="border" size="sm" variant="primary" />
                            )}
                            {rowSt === 'saved' && (
                              <small className="text-success text-nowrap">
                                <i className="bi bi-check2-circle me-1"></i>
                                محفوظ
                              </small>
                            )}
                            {rowSt === 'error' && (
                              <small className="text-danger text-nowrap">فشل</small>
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

        {/* Add Teacher Modal */}
        <Modal show={showAddModal} onHide={() => setShowAddModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>
              <i className="bi bi-person-plus-fill text-success me-2"></i>
              إضافة محفظ جديد
            </Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateTeacher}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>الاسم الكامل للمحفظ *</Form.Label>
                <Form.Control
                  type="text"
                  required
                  placeholder="مثال: الشيخ محمود علي"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>البريد الإلكتروني *</Form.Label>
                <Form.Control
                  type="email"
                  required
                  placeholder="teacher@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>كلمة المرور *</Form.Label>
                <Form.Control
                  type="password"
                  required
                  minLength={6}
                  placeholder="6 أحرف على الأقل"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </Form.Group>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>رقم الهاتف</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="01xxxxxxxxx"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>التخصص / المسمى</Form.Label>
                    <Form.Control
                      type="text"
                      value={formData.position}
                      onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-2">
                <Form.Label>نبذة مختصرة</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  placeholder="إجازات أو خبرات المحفظ..."
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowAddModal(false)}>
                إلغاء
              </Button>
              <Button type="submit" variant="success" disabled={submitting}>
                {submitting ? 'جاري الحفظ...' : 'إضافة المحفظ'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Inspect Teacher Work Modal */}
        <Modal show={showInspectModal} onHide={() => setShowInspectModal(false)} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>
              <i className="bi bi-clipboard2-check text-success me-2"></i>
              تقرير أعمال المحفظ: {selectedTeacher?.name}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedTeacher && selectedMetrics && (
              <>
                <Row className="g-3 mb-4">
                  <Col xs={6} md={3}>
                    <Card className="bg-body-tertiary border-0 text-center p-2">
                      <div className="small text-muted">الطلاب</div>
                      <div className="fs-4 fw-bold text-primary">{selectedMetrics.studentsCount}</div>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="bg-body-tertiary border-0 text-center p-2">
                      <div className="small text-muted">إجمالي الأجزاء</div>
                      <div className="fs-4 fw-bold text-success">{selectedMetrics.totalParts}</div>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="bg-body-tertiary border-0 text-center p-2">
                      <div className="small text-muted">الجلسات</div>
                      <div className="fs-4 fw-bold text-warning">{selectedMetrics.sessionsCount}</div>
                    </Card>
                  </Col>
                  <Col xs={6} md={3}>
                    <Card className="bg-body-tertiary border-0 text-center p-2">
                      <div className="small text-muted">متوسط التقدم</div>
                      <div className="fs-4 fw-bold text-info">{selectedMetrics.avgProgress}%</div>
                    </Card>
                  </Col>
                </Row>

                <h6 className="fw-bold mb-2">
                  <i className="bi bi-people text-primary me-1"></i>
                  طلاب المحفظ ({selectedMetrics.studentsCount})
                </h6>
                {selectedMetrics.students.length === 0 ? (
                  <p className="text-muted small mb-4">لم يتم تعيين طلاب لهذا المحفظ بعد.</p>
                ) : (
                  <Table responsive size="sm" hover className="mb-4 align-middle">
                    <thead>
                      <tr>
                        <th>الطالب</th>
                        <th>المستوى</th>
                        <th>الأجزاء</th>
                        <th>التقدم</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedMetrics.students.map((st) => {
                        const pct = Math.min(100, Math.round(((Number(st.memorizedParts) || 0) / 30) * 100));
                        return (
                          <tr key={st.id}>
                            <td className="fw-semibold">{st.name}</td>
                            <td>{st.level || 'مبتدئ'}</td>
                            <td>{st.memorizedParts || 0} / 30</td>
                            <td style={{ minWidth: '120px' }}>
                              <ProgressBar now={pct} label={`${pct}%`} style={{ height: '16px' }} />
                            </td>
                            <td>
                              <Button
                                as={Link}
                                to={`/students/${st.id}`}
                                size="sm"
                                variant="outline-primary"
                                onClick={() => setShowInspectModal(false)}
                              >
                                التفاصيل
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                )}

                <h6 className="fw-bold mb-2">
                  <i className="bi bi-calendar-event text-success me-1"></i>
                  آخر الجلسات ({selectedMetrics.sessionsCount})
                </h6>
                {selectedMetrics.sessions.length === 0 ? (
                  <p className="text-muted small mb-0">لا توجد جلسات مسجلة لهذا المحفظ حتى الآن.</p>
                ) : (
                  <Table responsive size="sm" hover className="mb-0 align-middle">
                    <thead>
                      <tr>
                        <th>الطالب</th>
                        <th>التاريخ</th>
                        <th>الحالة</th>
                        <th>ملاحظات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedMetrics.sessions.slice(0, 8).map((sess) => {
                        const st = students.find((s) => String(s.id) === String(sess.studentId || sess.student?.id));
                        return (
                          <tr key={sess.id}>
                            <td>{st?.name || sess.student?.name || 'طالب'}</td>
                            <td>{sess.date ? new Date(sess.date).toLocaleString('ar-SA') : '-'}</td>
                            <td>
                              <Badge bg={sess.status === 'completed' ? 'success' : 'warning'} text={sess.status === 'completed' ? undefined : 'dark'}>
                                {sess.status === 'completed' ? 'مكتملة' : 'قادمة'}
                              </Badge>
                            </td>
                            <td className="small text-muted">{sess.notes || '-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                )}
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowInspectModal(false)}>
              إغلاق
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal show={!!teacherToDelete} onHide={() => setTeacherToDelete(null)} centered>
          <Modal.Header closeButton>
            <Modal.Title className="text-danger">تأكيد حذف المحفظ</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            هل أنت متأكد من حذف حساب المحفظ <strong>{teacherToDelete?.name}</strong>؟
            سيتم فك ارتباط طلابه تلقائياً دون حذف بيانات الطلاب.
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setTeacherToDelete(null)}>
              إلغاء
            </Button>
            <Button variant="danger" onClick={handleDeleteTeacher}>
              نعم، حذف المحفظ
            </Button>
          </Modal.Footer>
        </Modal>
      </motion.div>
    </Container>
  );
};

export default Teachers;
