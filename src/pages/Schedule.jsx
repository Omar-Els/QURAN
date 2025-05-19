import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Form, Modal, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';

const Schedule = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  // استرجاع بيانات الطلاب من localStorage
  const [students, setStudents] = useState(() => {
    const savedStudents = localStorage.getItem('students');
    return savedStudents ? JSON.parse(savedStudents) : [];
  });

  // استرجاع بيانات الجلسات من localStorage
  const [sessions, setSessions] = useState(() => {
    const savedSessions = localStorage.getItem('sessions');
    const savedStudents = localStorage.getItem('students');
    const studentsData = savedStudents ? JSON.parse(savedStudents) : [];

    if (savedSessions) {
      const sessionsData = JSON.parse(savedSessions);

      // تنقية الجلسات للتأكد من أن جميع الطلاب موجودين
      const validSessions = sessionsData.filter(session => {
        // التحقق من وجود الطالب
        if (session.student && session.student.id) {
          const studentExists = studentsData.some(student => student.id === session.student.id);
          return studentExists;
        }
        return false;
      });

      // تحديث بيانات الطلاب في الجلسات
      const updatedSessions = validSessions.map(session => {
        const currentStudent = studentsData.find(student => student.id === session.student.id);
        return {
          ...session,
          student: currentStudent
        };
      });

      // حفظ الجلسات المنقحة في localStorage
      if (updatedSessions.length !== sessionsData.length) {
        localStorage.setItem('sessions', JSON.stringify(updatedSessions));
      }

      return updatedSessions;
    } else {
      // إذا لم تكن هناك بيانات محفوظة، استخدم قائمة فارغة
      return [];
    }
  });

  // حفظ بيانات الجلسات في localStorage عند تغييرها
  useEffect(() => {
    localStorage.setItem('sessions', JSON.stringify(sessions));
  }, [sessions]);

  // تحديث الجلسات عندما تتغير بيانات الطلاب
  useEffect(() => {
    // تنقية الجلسات للتأكد من أن جميع الطلاب موجودين
    const validSessions = sessions.filter(session => {
      // التحقق من وجود الطالب
      if (session.student && session.student.id) {
        const studentExists = students.some(student => student.id === session.student.id);
        return studentExists;
      }
      return false;
    });

    // تحديث بيانات الطلاب في الجلسات
    const updatedSessions = validSessions.map(session => {
      const currentStudent = students.find(student => student.id === session.student.id);
      return {
        ...session,
        student: currentStudent
      };
    });

    // تحديث الجلسات إذا كان هناك تغيير
    if (updatedSessions.length !== sessions.length) {
      setSessions(updatedSessions);
    }
  }, [students]);

  // تحديث حالة الجلسات تلقائيًا بناءً على التاريخ الحالي
  useEffect(() => {
    // تحديث حالة الجلسات كل دقيقة
    const updateSessionsStatus = () => {
      const now = new Date();

      // تحديث حالة الجلسات
      const updatedSessions = sessions.map(session => {
        const sessionDate = new Date(session.date);

        // إذا كانت الجلسة قادمة وتاريخها قد مر، قم بتحديث حالتها إلى مكتملة
        if (session.status === 'upcoming' && sessionDate < now) {
          return {
            ...session,
            status: 'completed'
          };
        }

        return session;
      });

      // تحديث الجلسات إذا كان هناك تغيير
      const hasChanges = updatedSessions.some((session, index) =>
        session.status !== sessions[index].status
      );

      if (hasChanges) {
        setSessions(updatedSessions);
        localStorage.setItem('sessions', JSON.stringify(updatedSessions));

        // تحديث بيانات الطلاب
        const studentUpdates = {};

        updatedSessions.forEach(session => {
          if (session.status === 'completed' && sessions.find(s => s.id === session.id)?.status === 'upcoming') {
            const studentId = session.student.id;
            const sessionDate = new Date(session.date).toISOString().split('T')[0];

            if (!studentUpdates[studentId]) {
              studentUpdates[studentId] = { lastSession: sessionDate };
            } else {
              const lastSessionDate = new Date(studentUpdates[studentId].lastSession);
              const currentSessionDate = new Date(sessionDate);

              if (currentSessionDate > lastSessionDate) {
                studentUpdates[studentId].lastSession = sessionDate;
              }
            }
          }
        });

        // تحديث بيانات الطلاب في localStorage
        Object.keys(studentUpdates).forEach(studentId => {
          const studentKey = `student_${studentId}`;
          const savedStudent = localStorage.getItem(studentKey);

          if (savedStudent) {
            const studentData = JSON.parse(savedStudent);
            studentData.lastSession = studentUpdates[studentId].lastSession;
            localStorage.setItem(studentKey, JSON.stringify(studentData));
          }
        });

        // تحديث قائمة الطلاب
        const savedStudents = localStorage.getItem('students');
        if (savedStudents) {
          const studentsData = JSON.parse(savedStudents);
          let hasStudentChanges = false;

          const updatedStudents = studentsData.map(student => {
            if (studentUpdates[student.id]) {
              hasStudentChanges = true;
              return {
                ...student,
                lastSession: studentUpdates[student.id].lastSession
              };
            }
            return student;
          });

          if (hasStudentChanges) {
            localStorage.setItem('students', JSON.stringify(updatedStudents));
          }
        }
      }
    };

    // تحديث حالة الجلسات عند تحميل الصفحة
    updateSessionsStatus();

    // تحديث حالة الجلسات كل دقيقة
    const intervalId = setInterval(updateSessionsStatus, 60000);

    // تنظيف الفاصل الزمني عند إلغاء تحميل المكون
    return () => clearInterval(intervalId);
  }, [sessions]);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedSession, setSelectedSession] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all', 'upcoming', 'completed', 'cancelled'

  // إضافة حالة لتتبع الأسبوع الحالي
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = الأحد، 1 = الاثنين، ...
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
    isWeekly: true, // إضافة خيار الجلسة الأسبوعية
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

  const handleSubmit = (e) => {
    e.preventDefault();

    // تحديث بيانات الطلاب من localStorage للتأكد من أنها محدثة
    const savedStudents = localStorage.getItem('students');
    const currentStudents = savedStudents ? JSON.parse(savedStudents) : [];

    const selectedStudent = currentStudents.find(student => student.id === formData.studentId);

    if (!selectedStudent) {
      alert('الرجاء اختيار طالب صالح');
      return;
    }

    const sessionDateTime = new Date(`${formData.date}T${formData.time}`);

    if (modalMode === 'add') {
      // إنشاء مصفوفة لتخزين الجلسات الجديدة
      const newSessions = [];

      // إنشاء الجلسة الأولى
      const firstSession = {
        id: Date.now().toString(),
        student: selectedStudent,
        date: sessionDateTime.toISOString(),
        duration: parseInt(formData.duration),
        status: formData.status,
        notes: formData.notes,
        isWeekly: formData.isWeekly,
      };

      // إضافة الجلسة الأولى إلى المصفوفة
      newSessions.push(firstSession);

      // إذا كانت الجلسة أسبوعية، أضف جلسات للأسابيع القادمة (8 أسابيع)
      if (formData.isWeekly && formData.status === 'upcoming') {
        for (let i = 1; i <= 8; i++) {
          // إنشاء تاريخ الجلسة القادمة (أسبوع بعد الجلسة السابقة)
          const nextSessionDate = new Date(sessionDateTime);
          nextSessionDate.setDate(nextSessionDate.getDate() + (i * 7));

          // إنشاء جلسة جديدة
          const nextSession = {
            id: Date.now().toString() + i,
            student: selectedStudent,
            date: nextSessionDate.toISOString(),
            duration: parseInt(formData.duration),
            status: 'upcoming',
            notes: formData.notes,
            isWeekly: formData.isWeekly,
          };

          // إضافة الجلسة إلى المصفوفة
          newSessions.push(nextSession);
        }
      }

      // إضافة الجلسات الجديدة إلى قائمة الجلسات
      setSessions([...sessions, ...newSessions]);

      // تحديث بيانات الطالب
      if (formData.status === 'upcoming') {
        // تحديث الجلسة القادمة للطالب
        const studentKey = `student_${selectedStudent.id}`;
        const savedStudent = localStorage.getItem(studentKey);
        if (savedStudent) {
          const studentData = JSON.parse(savedStudent);
          studentData.nextSession = formData.date;
          localStorage.setItem(studentKey, JSON.stringify(studentData));
        }

        // تحديث الطالب في قائمة الطلاب
        const updatedStudents = currentStudents.map(s => {
          if (s.id === selectedStudent.id) {
            return {
              ...s,
              nextSession: formData.date
            };
          }
          return s;
        });
        localStorage.setItem('students', JSON.stringify(updatedStudents));
      }
    } else {
      // تحرير جلسة موجودة
      const updatedSessions = sessions.map(session => {
        if (session.id === selectedSession.id) {
          return {
            ...session,
            student: selectedStudent,
            date: sessionDateTime.toISOString(),
            duration: parseInt(formData.duration),
            status: formData.status,
            notes: formData.notes,
            isWeekly: formData.isWeekly,
          };
        }
        return session;
      });

      setSessions(updatedSessions);

      // تحديث بيانات الطالب
      if (formData.status === 'completed' && selectedSession.status !== 'completed') {
        // تحديث آخر جلسة للطالب
        const studentKey = `student_${selectedStudent.id}`;
        const savedStudent = localStorage.getItem(studentKey);
        if (savedStudent) {
          const studentData = JSON.parse(savedStudent);
          studentData.lastSession = formData.date;
          localStorage.setItem(studentKey, JSON.stringify(studentData));
        }

        // تحديث الطالب في قائمة الطلاب
        const updatedStudents = currentStudents.map(s => {
          if (s.id === selectedStudent.id) {
            return {
              ...s,
              lastSession: formData.date
            };
          }
          return s;
        });
        localStorage.setItem('students', JSON.stringify(updatedStudents));
      }
    }

    handleCloseModal();
  };

  const handleDelete = (id) => {
    if (window.confirm(t('common.confirm'))) {
      setSessions(sessions.filter(session => session.id !== id));
    }
  };

  const filteredSessions = filter === 'all'
    ? sessions
    : sessions.filter(session => session.status === filter);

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
            <Form>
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
                          className={`text-center ${day.toDateString() === new Date().toDateString() ? 'bg-primary text-white' : 'bg-light'}`}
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
                  {students.map(student => (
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
                    <div className="mt-2 p-2 bg-light rounded border">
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
