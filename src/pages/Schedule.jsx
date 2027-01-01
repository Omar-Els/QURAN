import { useState, useEffect, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Form, Modal, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  subscribeStudents,
  subscribeTeachers,
  subscribeSessions,
  saveSession,
  deleteSession,
  saveStudent,
} from '../services/firestoreService';
import { getEffectiveRole } from '../features/auth/authSlice';

const Schedule = () => {
  const { t } = useTranslation();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const isRealAdmin = user?.role === 'admin';

  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [rawSessions, setRawSessions] = useState([]);
  const [teacherFilter, setTeacherFilter] = useState('all');
  const syncedExpiredRef = useRef(new Set());

  // الاشتراك المباشر في الطلاب والمحفظين والجلسات من Cloud Firestore
  useEffect(() => {
    const unsubStudents = subscribeStudents(
      (data) => setStudents(data),
      (error) => console.error('Error subscribing to students in Schedule:', error)
    );
    const unsubTeachers = subscribeTeachers(
      (data) => setTeachers(data),
      (error) => console.error('Error subscribing to teachers in Schedule:', error)
    );
    const unsubSessions = subscribeSessions(
      (data) => setRawSessions(data),
      (error) => console.error('Error subscribing to sessions in Schedule:', error)
    );

    return () => {
      unsubStudents();
      unsubTeachers();
      unsubSessions();
    };
  }, []);

  const sessions = useMemo(() => {
    const now = new Date();
    return rawSessions
      .map((session) => {
        const sid = session.studentId || session.student?.id;
        const studentObj = students.find((st) => String(st.id) === String(sid));
        if (!studentObj) return null;

        const sessionDate = new Date(session.date);
        const isExpired =
          session.status === 'upcoming' &&
          !Number.isNaN(sessionDate.getTime()) &&
          sessionDate < now;

        return {
          ...session,
          studentId: studentObj.id,
          student: studentObj,
          status: isExpired ? 'completed' : session.status,
        };
      })
      .filter(Boolean);
  }, [rawSessions, students]);

  // تحديث الجلسات المنتهية تلقائياً في Firestore مرة واحدة فقط لكل جلسة
  useEffect(() => {
    if (students.length === 0 || rawSessions.length === 0) return;
    const now = new Date();
    const toComplete = [];

    rawSessions.forEach((session) => {
      if (session.status !== 'upcoming') return;
      if (syncedExpiredRef.current.has(session.id)) return;
      const sid = session.studentId || session.student?.id;
      const studentObj = students.find((st) => String(st.id) === String(sid));
      if (!studentObj) return;
      const sessionDate = new Date(session.date);
      if (!Number.isNaN(sessionDate.getTime()) && sessionDate < now) {
        syncedExpiredRef.current.add(session.id);
        toComplete.push({
          ...session,
          studentId: studentObj.id,
          student: { id: studentObj.id, name: studentObj.name },
          status: 'completed',
        });
      }
    });

    if (toComplete.length > 0) {
      Promise.all(toComplete.map((s) => saveSession(s))).catch((error) => {
        console.error('Error auto-completing expired sessions:', error);
      });
    }
  }, [rawSessions, students]);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedSession, setSelectedSession] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all', 'upcoming', 'completed', 'cancelled'

  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek;
    const weekStart = new Date(today);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    return weekStart;
  });

  const [formData, setFormData] = useState({
    studentId: '',
    date: new Date().toISOString().split('T')[0],
    time: '10:00',
    duration: 60,
    notes: '',
    status: 'upcoming',
    isWeekly: true,
  });

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedSession(null);
    setFormData({
      studentId: '',
      date: new Date().toISOString().split('T')[0],
      time: '10:00',
      duration: 60,
      notes: '',
      status: 'upcoming',
      isWeekly: true,
    });
  };

  const handleShowAddModal = () => {
    setModalMode('add');
    setShowModal(true);
  };

  const handleShowEditModal = (session) => {
    const sessionDate = new Date(session.date);
    const dateString = sessionDate.toISOString().split('T')[0];
    const timeString = sessionDate.toTimeString().split(' ')[0].substring(0, 5);

    setModalMode('edit');
    setSelectedSession(session);
    setFormData({
      studentId: session.student.id,
      date: dateString,
      time: timeString,
      duration: session.duration,
      notes: session.notes,
      status: session.status,
      isWeekly: session.isWeekly || false,
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const selectedStudent = students.find(student => String(student.id) === String(formData.studentId));
    if (!selectedStudent) {
      alert('الرجاء اختيار طالب صالح');
      return;
    }

    const sessionDateTime = new Date(`${formData.date}T${formData.time}`);
    const studentSummary = { id: selectedStudent.id, name: selectedStudent.name };
    const teacherId = selectedStudent.teacherId || (effectiveRole === 'teacher' ? user?.id || '' : '');
    const teacherName = selectedStudent.teacherName || (effectiveRole === 'teacher' ? user?.name || '' : '');

    try {
      if (modalMode === 'add') {
        const baseId = Date.now();
        const newSessions = [];

        const firstSession = {
          id: String(baseId),
          studentId: selectedStudent.id,
          student: selectedStudent,
          teacherId,
          teacherName,
          date: sessionDateTime.toISOString(),
          duration: parseInt(formData.duration, 10),
          status: formData.status,
          notes: formData.notes,
          isWeekly: formData.isWeekly,
        };
        newSessions.push(firstSession);

        if (formData.isWeekly && formData.status === 'upcoming') {
          for (let i = 1; i <= 8; i++) {
            const nextSessionDate = new Date(sessionDateTime);
            nextSessionDate.setDate(nextSessionDate.getDate() + (i * 7));
            newSessions.push({
              id: `${baseId}_${i}`,
              studentId: selectedStudent.id,
              student: selectedStudent,
              teacherId,
              teacherName,
              date: nextSessionDate.toISOString(),
              duration: parseInt(formData.duration, 10),
              status: 'upcoming',
              notes: formData.notes,
              isWeekly: formData.isWeekly,
            });
          }
        }

        await Promise.all(
          newSessions.map((s) => saveSession({ ...s, student: studentSummary }))
        );

        if (formData.status === 'upcoming') {
          await saveStudent({ ...selectedStudent, nextSession: formData.date, updatedAt: new Date().toISOString() });
        }
      } else {
        const updatedSession = {
          ...selectedSession,
          studentId: selectedStudent.id,
          student: selectedStudent,
          teacherId: teacherId || selectedSession.teacherId || '',
          teacherName: teacherName || selectedSession.teacherName || '',
          date: sessionDateTime.toISOString(),
          duration: parseInt(formData.duration, 10),
          status: formData.status,
          notes: formData.notes,
          isWeekly: formData.isWeekly,
        };

        await saveSession({ ...updatedSession, student: studentSummary });

        if (formData.status === 'completed' && selectedSession.status !== 'completed') {
          await saveStudent({ ...selectedStudent, lastSession: formData.date, updatedAt: new Date().toISOString() });
        }
      }

      handleCloseModal();
    } catch (error) {
      console.error('Error saving session to Firestore:', error);
      alert('حدث خطأ أثناء حفظ الموعد في قاعدة البيانات');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm(t('common.confirm'))) {
      try {
        await deleteSession(id);
      } catch (error) {
        console.error('Error deleting session from Firestore:', error);
      }
    }
  };

  const isTeacherPreviewFallback =
    effectiveRole === 'teacher' &&
    isRealAdmin &&
    !students.some((s) => String(s.teacherId) === String(user?.id));

  const selectableStudents =
    effectiveRole === 'teacher' && !isTeacherPreviewFallback
      ? students.filter((s) => String(s.teacherId) === String(user?.id))
      : students;

  const selectableStudentIds = new Set(selectableStudents.map((s) => String(s.id)));

  const roleScopedSessions =
    effectiveRole === 'teacher' && !isTeacherPreviewFallback
      ? sessions.filter(
          (sess) =>
            String(sess.teacherId) === String(user?.id) ||
            selectableStudentIds.has(String(sess.studentId || sess.student?.id))
        )
      : sessions;

  const filteredSessions = roleScopedSessions.filter((session) => {
    if (filter !== 'all' && session.status !== filter) return false;
    if (effectiveRole === 'admin' && teacherFilter !== 'all') {
      const sessTeacherId = session.teacherId || session.student?.teacherId || '';
      return String(sessTeacherId) === String(teacherFilter);
    }
    return true;
  });

  // دوال للتنقل بين الأسابيع
  const goToPreviousWeek = () => {
    const newWeekStart = new Date(currentWeekStart);
    newWeekStart.setDate(newWeekStart.getDate() - 7);
    setCurrentWeekStart(newWeekStart);
  };

  const goToNextWeek = () => {
    const newWeekStart = new Date(currentWeekStart);
    newWeekStart.setDate(newWeekStart.getDate() + 7);
    setCurrentWeekStart(newWeekStart);
  };

  const goToCurrentWeek = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek;
    const weekStart = new Date(today);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    setCurrentWeekStart(weekStart);
  };

  // إنشاء مصفوفة أيام الأسبوع
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(currentWeekStart);
    day.setDate(day.getDate() + i);
    return day;
  });

  // تنظيم الجلسات حسب اليوم
  const sessionsByDay = weekDays.map(day => {
    const dayStart = new Date(day);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    return filteredSessions.filter(session => {
      const sessionDate = new Date(session.date);
      return sessionDate >= dayStart && sessionDate <= dayEnd;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
  });

  // أسماء أيام الأسبوع بالعربية
  const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  // Sort sessions by date (newest first) - للعرض القديم
  const sortedSessions = [...filteredSessions].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h2>{t('nav.schedule')}</h2>
          <Button variant="primary" onClick={handleShowAddModal}>
            <i className="bi bi-plus-circle me-2"></i>
            {t('schedule.addSession')}
          </Button>
        </div>

        <Card className="mb-4">
          <Card.Body>
            <Form onSubmit={(e) => e.preventDefault()}>
              <Row className="g-3">
                <Col md={effectiveRole === 'admin' ? 6 : 12}>
                  <Form.Group>
                    <Form.Label>{t('common.filter')}</Form.Label>
                    <Form.Select
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">{t('common.all')}</option>
                      <option value="upcoming">{t('schedule.upcoming')}</option>
                      <option value="completed">{t('schedule.completed')}</option>
                      <option value="cancelled">{t('schedule.cancelled')}</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                {effectiveRole === 'admin' && (
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label>تصفية حسب المحفظ</Form.Label>
                      <Form.Select
                        value={teacherFilter}
                        onChange={(e) => setTeacherFilter(e.target.value)}
                      >
                        <option value="all">جميع المحفظين</option>
                        {teachers.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.name}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                )}
              </Row>
            </Form>
          </Card.Body>
        </Card>

        {/* أزرار التنقل بين الأسابيع */}
        <Card className="mb-4">
          <Card.Body>
            <div className="d-flex justify-content-between align-items-center">
              <Button variant="outline-primary" onClick={goToPreviousWeek}>
                <i className="bi bi-chevron-right me-1"></i>
                الأسبوع السابق
              </Button>

              <div className="text-center">
                <h5 className="mb-0 fw-bold">
                  <span className="text-primary">
                    {currentWeekStart.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                  <span className="mx-2">إلى</span>
                  <span className="text-primary">
                    {new Date(currentWeekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('ar-SA', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                </h5>
                <Button variant="link" onClick={goToCurrentWeek} className="mt-1">
                  <i className="bi bi-calendar-check me-1"></i>
                  الأسبوع الحالي
                </Button>
              </div>

              <Button variant="outline-primary" onClick={goToNextWeek}>
                الأسبوع التالي
                <i className="bi bi-chevron-left ms-1"></i>
              </Button>
            </div>
          </Card.Body>
        </Card>

        {/* عرض التقويم الأسبوعي */}
        <Card>
          <Card.Body>
            <div className="weekly-calendar">
              <Row className="g-3">
                {weekDays.map((day, dayIndex) => (
                  <Col key={dayIndex} md={12} lg={12 / 7}>
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: dayIndex * 0.05 }}
                    >
                      <Card
                        className={`h-100 ${day.toDateString() === new Date().toDateString() ? 'border-primary' : ''}`}
                        style={{ minHeight: '400px' }}
                      >
                        <Card.Header
                          className={`text-center ${day.toDateString() === new Date().toDateString() ? 'bg-primary text-white' : 'bg-body-tertiary'}`}
                        >
                          <h5 className="mb-0">{dayNames[day.getDay()]}</h5>
                          <small>{day.toLocaleDateString('ar-SA', { day: 'numeric', month: 'long' })}</small>
                        </Card.Header>
                        <Card.Body className="p-2">
                          {sessionsByDay[dayIndex].length > 0 ? (
                            <div className="day-sessions">
                              {sessionsByDay[dayIndex].map(session => (
                                <motion.div
                                  key={session.id}
                                  className={`session-card mb-2 p-2 rounded border ${
                                    session.status === 'upcoming' ? 'border-primary bg-primary-subtle' :
                                    session.status === 'completed' ? 'border-success bg-success-subtle' : 'border-danger bg-danger-subtle'
                                  }`}
                                  whileHover={{ scale: 1.02 }}
                                  whileTap={{ scale: 0.98 }}
                                >
                                  <div className="d-flex justify-content-between align-items-start mb-1">
                                    <div className="fw-bold text-truncate" style={{ maxWidth: '70%' }}>
                                      {session.student.name}
                                    </div>
                                    <Badge
                                      bg={
                                        session.status === 'upcoming' ? 'primary' :
                                        session.status === 'completed' ? 'success' : 'danger'
                                      }
                                      pill
                                    >
                                      {t(`schedule.${session.status}`)}
                                    </Badge>
                                  </div>

                                  <div className="d-flex align-items-center mb-1 small">
                                    <i className="bi bi-clock me-1 text-primary"></i>
                                    <span className="fw-bold">{new Date(session.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</span>
                                    <span className="mx-1">•</span>
                                    <span>{session.duration} {t('minutes')}</span>
                                    {session.isWeekly && (
                                      <>
                                        <span className="mx-1">•</span>
                                        <span className="text-info">
                                          <i className="bi bi-calendar-week me-1"></i>
                                          أسبوعية
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  {session.notes && (
                                    <div className="small text-truncate">
                                      <i className="bi bi-chat-square-text me-1"></i>
                                      {session.notes}
                                    </div>
                                  )}

                                  <div className="d-flex justify-content-end mt-2">
                                    <Button
                                      variant="outline-primary"
                                      size="sm"
                                      className="me-1 py-0 px-1"
                                      onClick={() => handleShowEditModal(session)}
                                    >
                                      <i className="bi bi-pencil"></i>
                                    </Button>
                                    <Button
                                      variant="outline-danger"
                                      size="sm"
                                      className="py-0 px-1"
                                      onClick={() => handleDelete(session.id)}
                                    >
                                      <i className="bi bi-trash"></i>
                                    </Button>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          ) : (
                            <div className="d-flex flex-column justify-content-center align-items-center h-100 text-muted">
                              <i className="bi bi-calendar-x fs-3"></i>
                              <p className="mt-2 mb-0 small">لا توجد جلسات</p>
                            </div>
                          )}
                        </Card.Body>
                        <Card.Footer className="p-1 text-center">
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0"
                            onClick={() => {
                              // تعيين التاريخ في النموذج إلى هذا اليوم
                              const dateString = day.toISOString().split('T')[0];
                              setFormData({
                                ...formData,
                                date: dateString,
                                time: '10:00',
                              });
                              setModalMode('add');
                              setShowModal(true);
                            }}
                          >
                            <i className="bi bi-plus-circle me-1"></i>
                            إضافة جلسة
                          </Button>
                        </Card.Footer>
                      </Card>
                    </motion.div>
                  </Col>
                ))}
              </Row>
            </div>
          </Card.Body>
        </Card>

        {/* العرض القديم للجلسات (يمكن إزالته) */}
        <Card className="mt-4 d-none">
          <Card.Body>
            <Table responsive hover>
              <thead>
                <tr>
                  <th>{t('schedule.student')}</th>
                  <th>{t('schedule.date')}</th>
                  <th>{t('schedule.time')}</th>
                  <th>{t('schedule.duration')}</th>
                  <th>{t('schedule.status')}</th>
                  <th>{t('schedule.notes')}</th>
                  <th>{t('common.edit')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedSessions.length > 0 ? (
                  sortedSessions.map(session => (
                    <tr key={session.id}>
                      <td>{session.student.name}</td>
                      <td>{new Date(session.date).toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</td>
                      <td>{new Date(session.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}</td>
                      <td>{session.duration} {t('minutes')}</td>
                      <td>
                        <span className={`badge bg-${
                          session.status === 'upcoming' ? 'primary' :
                          session.status === 'completed' ? 'success' : 'danger'
                        }`}>
                          {t(`schedule.${session.status}`)}
                        </span>
                      </td>
                      <td>{session.notes}</td>
                      <td>
                        <Button
                          variant="outline-primary"
                          size="sm"
                          className="me-2"
                          onClick={() => handleShowEditModal(session)}
                        >
                          <i className="bi bi-pencil"></i>
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleDelete(session.id)}
                        >
                          <i className="bi bi-trash"></i>
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      <i className="bi bi-calendar-x fs-1 text-muted"></i>
                      <p className="mt-3">{t('common.noData')}</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </Card.Body>
        </Card>

        {/* Add/Edit Session Modal */}
        <Modal show={showModal} onHide={handleCloseModal}>
          <Modal.Header closeButton>
            <Modal.Title>
              {modalMode === 'add' ? t('schedule.addSession') : t('schedule.editSession')}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3">
                <Form.Label>{t('schedule.student')}</Form.Label>
                <Form.Select
                  name="studentId"
                  value={formData.studentId}
                  onChange={handleChange}
                  required
                >
                  <option value="">{t('common.select')}</option>
                  {selectableStudents.map(student => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>{t('schedule.date')}</Form.Label>
                    <Form.Control
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleChange}
                      required
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>{t('schedule.time')}</Form.Label>
                    <Form.Control
                      type="time"
                      name="time"
                      value={formData.time}
                      onChange={handleChange}
                      required
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Form.Group className="mb-3">
                <Form.Label>{t('schedule.duration')} ({t('minutes')})</Form.Label>
                <Form.Control
                  type="number"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  min="15"
                  max="180"
                  required
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>{t('schedule.status')}</Form.Label>
                <Form.Select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                >
                  <option value="upcoming">{t('schedule.upcoming')}</option>
                  <option value="completed">{t('schedule.completed')}</option>
                  <option value="cancelled">{t('schedule.cancelled')}</option>
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>{t('schedule.notes')}</Form.Label>
                <Form.Control
                  as="textarea"
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder="أدخل ملاحظات حول الجلسة..."
                />
              </Form.Group>

              {/* خيار الجلسة الأسبوعية */}
              {modalMode === 'add' && (
                <Form.Group className="mb-3">
                  <div className="d-flex align-items-center">
                    <Form.Check
                      type="checkbox"
                      id="isWeekly"
                      name="isWeekly"
                      checked={formData.isWeekly}
                      onChange={handleChange}
                      className="me-2"
                    />
                    <Form.Label htmlFor="isWeekly" className="mb-0">
                      <i className="bi bi-calendar-week me-1 text-primary"></i>
                      جلسة أسبوعية ثابتة
                    </Form.Label>
                  </div>
                  {formData.isWeekly && formData.status === 'upcoming' && (
                    <div className="mt-2 p-2 bg-body-tertiary rounded border">
                      <div className="d-flex align-items-center text-primary mb-1">
                        <i className="bi bi-info-circle me-2"></i>
                        <strong>معلومات عن الجلسات الأسبوعية</strong>
                      </div>
                      <p className="mb-1 small">
                        سيتم إنشاء 8 جلسات أسبوعية بنفس الوقت والمدة.
                      </p>
                      <p className="mb-0 small">
                        يمكنك تعديل أو حذف أي جلسة لاحقًا من التقويم.
                      </p>
                    </div>
                  )}
                </Form.Group>
              )}

              <div className="d-flex justify-content-between align-items-center mt-4">
                <div>
                  {modalMode === 'edit' && (
                    <Button
                      variant="outline-danger"
                      type="button"
                      onClick={() => {
                        if (window.confirm(t('common.confirm'))) {
                          handleDelete(selectedSession.id);
                          handleCloseModal();
                        }
                      }}
                    >
                      <i className="bi bi-trash me-1"></i>
                      {t('common.delete')}
                    </Button>
                  )}
                </div>
                <div>
                  <Button variant="secondary" className="me-2" onClick={handleCloseModal}>
                    {t('common.cancel')}
                  </Button>
                  <Button variant="primary" type="submit">
                    <i className="bi bi-check-circle me-1"></i>
                    {t('common.save')}
                  </Button>
                </div>
              </div>
            </Form>
          </Modal.Body>
        </Modal>
      </motion.div>
    </Container>
  );
};

export default Schedule;
