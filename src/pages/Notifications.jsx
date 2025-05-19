import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Badge, Button, Form, Modal } from 'react-bootstrap';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const Notifications = () => {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  // حالة الإشعارات
  const [notifications, setNotifications] = useState(() => {
    const savedNotifications = localStorage.getItem('notifications');
    return savedNotifications ? JSON.parse(savedNotifications) : [];
  });

  // حالة الطلاب
  const [students, setStudents] = useState(() => {
    const savedStudents = localStorage.getItem('students');
    return savedStudents ? JSON.parse(savedStudents) : [];
  });

  // حالة الجلسات
  const [sessions, setSessions] = useState(() => {
    const savedSessions = localStorage.getItem('sessions');
    return savedSessions ? JSON.parse(savedSessions) : [];
  });

  // حالة المسابقات
  const [competitions, setCompetitions] = useState(() => {
    const savedCompetitions = localStorage.getItem('competitions');
    return savedCompetitions ? JSON.parse(savedCompetitions) : [];
  });

  // حالة الفلتر
  const [filter, setFilter] = useState('all'); // 'all', 'unread', 'read'

  // حالة النافذة المنبثقة
  const [showModal, setShowModal] = useState(false);
  const [modalNotification, setModalNotification] = useState(null);

  // حفظ الإشعارات في localStorage
  useEffect(() => {
    localStorage.setItem('notifications', JSON.stringify(notifications));
  }, [notifications]);

  // إنشاء إشعارات للطلاب الجدد وتحديثات الطلاب
  useEffect(() => {
    // الحصول على التاريخ الحالي
    const now = new Date();

    // الحصول على تاريخ قبل 24 ساعة
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    // البحث عن الطلاب الجدد (تم إضافتهم خلال 24 ساعة)
    const newStudents = students.filter(student => {
      // التحقق من وجود تاريخ الإضافة
      if (student.createdAt) {
        const createdDate = new Date(student.createdAt);
        return createdDate > yesterday;
      }
      return false;
    });

    // إنشاء إشعارات للطلاب الجدد
    newStudents.forEach(student => {
      // التحقق من وجود إشعار للطالب الجديد
      const notificationExists = notifications.some(notification =>
        notification.type === 'new_student' && notification.studentId === student.id
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const newNotification = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          type: 'new_student',
          studentId: student.id,
          title: 'طالب جديد',
          message: `تم إضافة طالب جديد: ${student.name}`,
          date: new Date().toISOString(),
          read: false,
          important: false,
        };

        setNotifications(prev => [...prev, newNotification]);
      }
    });

    // البحث عن تحديثات الطلاب (تم تحديثهم خلال 24 ساعة)
    const updatedStudents = students.filter(student => {
      // التحقق من وجود تاريخ التحديث
      if (student.updatedAt && (!student.createdAt || student.updatedAt !== student.createdAt)) {
        const updatedDate = new Date(student.updatedAt);
        return updatedDate > yesterday;
      }
      return false;
    });

    // إنشاء إشعارات لتحديثات الطلاب
    updatedStudents.forEach(student => {
      // التحقق من وجود إشعار لتحديث الطالب
      const notificationExists = notifications.some(notification =>
        notification.type === 'student_update' &&
        notification.studentId === student.id &&
        new Date(notification.date) > yesterday
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const newNotification = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          type: 'student_update',
          studentId: student.id,
          title: 'تحديث بيانات طالب',
          message: `تم تحديث بيانات الطالب: ${student.name}`,
          date: new Date().toISOString(),
          read: false,
          important: false,
        };

        setNotifications(prev => [...prev, newNotification]);
      }
    });
  }, [students, notifications]);

  // إنشاء إشعارات للجلسات القادمة والأحداث اليومية
  useEffect(() => {
    // الحصول على التاريخ الحالي
    const now = new Date();

    // الحصول على تاريخ بداية اليوم
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    // الحصول على تاريخ نهاية اليوم
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    // الحصول على تاريخ بعد 24 ساعة
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // البحث عن الجلسات القادمة خلال 24 ساعة
    const upcomingSessions = sessions.filter(session => {
      const sessionDate = new Date(session.date);
      return session.status === 'upcoming' && sessionDate > now && sessionDate < tomorrow;
    });

    // البحث عن الجلسات اليوم
    const todaySessions = sessions.filter(session => {
      const sessionDate = new Date(session.date);
      return sessionDate >= startOfDay && sessionDate <= endOfDay;
    });

    // إنشاء إشعارات للجلسات القادمة
    upcomingSessions.forEach(session => {
      // التحقق من وجود إشعار للجلسة
      const notificationExists = notifications.some(notification =>
        notification.type === 'session_upcoming' && notification.sessionId === session.id
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const student = students.find(s => s.id === session.student.id);

        if (student) {
          const sessionDate = new Date(session.date);
          const hoursUntilSession = Math.round((sessionDate - now) / (1000 * 60 * 60));

          const newNotification = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
            type: 'session_upcoming',
            sessionId: session.id,
            studentId: student.id,
            title: 'جلسة قادمة',
            message: `لديك جلسة قادمة مع الطالب ${student.name} في ${new Date(session.date).toLocaleDateString('ar-SA')} الساعة ${new Date(session.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })} (بعد ${hoursUntilSession} ساعة)`,
            date: new Date().toISOString(),
            read: false,
            important: true,
          };

          setNotifications(prev => [...prev, newNotification]);
        }
      }
    });

    // إنشاء إشعارات للجلسات اليوم
    todaySessions.forEach(session => {
      // التحقق من وجود إشعار للجلسة اليومية
      const notificationExists = notifications.some(notification =>
        notification.type === 'session_today' && notification.sessionId === session.id
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const student = students.find(s => s.id === session.student.id);

        if (student) {
          const sessionDate = new Date(session.date);
          const isPast = sessionDate < now;

          const newNotification = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
            type: 'session_today',
            sessionId: session.id,
            studentId: student.id,
            title: isPast ? 'جلسة اليوم (انتهت)' : 'جلسة اليوم',
            message: `لديك جلسة ${isPast ? 'انتهت' : 'اليوم'} مع الطالب ${student.name} في الساعة ${new Date(session.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`,
            date: new Date().toISOString(),
            read: false,
            important: true,
          };

          setNotifications(prev => [...prev, newNotification]);
        }
      }
    });
  }, [sessions, students, notifications]);

  // إنشاء إشعارات للمسابقات القادمة واليوم
  useEffect(() => {
    // الحصول على التاريخ الحالي
    const now = new Date();

    // الحصول على تاريخ بداية اليوم
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    // الحصول على تاريخ نهاية اليوم
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    // الحصول على تاريخ بعد 3 أيام
    const threeDaysLater = new Date(now);
    threeDaysLater.setDate(threeDaysLater.getDate() + 3);

    // البحث عن المسابقات القادمة خلال 3 أيام
    const upcomingCompetitions = competitions.filter(competition => {
      const competitionDate = new Date(competition.date);
      return competitionDate > now && competitionDate < threeDaysLater;
    });

    // البحث عن المسابقات اليوم
    const todayCompetitions = competitions.filter(competition => {
      const competitionDate = new Date(competition.date);
      return competitionDate >= startOfDay && competitionDate <= endOfDay;
    });

    // إنشاء إشعارات للمسابقات القادمة
    upcomingCompetitions.forEach(competition => {
      // التحقق من وجود إشعار للمسابقة
      const notificationExists = notifications.some(notification =>
        notification.type === 'competition_upcoming' && notification.competitionId === competition.id
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const competitionDate = new Date(competition.date);
        const daysUntilCompetition = Math.round((competitionDate - now) / (1000 * 60 * 60 * 24));

        const newNotification = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          type: 'competition_upcoming',
          competitionId: competition.id,
          title: 'مسابقة قادمة',
          message: `لديك مسابقة قادمة بعنوان "${competition.title}" في ${new Date(competition.date).toLocaleDateString('ar-SA')} (بعد ${daysUntilCompetition} يوم)`,
          date: new Date().toISOString(),
          read: false,
          important: true,
        };

        setNotifications(prev => [...prev, newNotification]);
      }
    });

    // إنشاء إشعارات للمسابقات اليوم
    todayCompetitions.forEach(competition => {
      // التحقق من وجود إشعار للمسابقة اليومية
      const notificationExists = notifications.some(notification =>
        notification.type === 'competition_today' && notification.competitionId === competition.id
      );

      // إذا لم يكن هناك إشعار، قم بإنشاء واحد
      if (!notificationExists) {
        const competitionDate = new Date(competition.date);
        const isPast = competitionDate < now;

        const newNotification = {
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          type: 'competition_today',
          competitionId: competition.id,
          title: isPast ? 'مسابقة اليوم (انتهت)' : 'مسابقة اليوم',
          message: `لديك مسابقة ${isPast ? 'انتهت' : 'اليوم'} بعنوان "${competition.title}" في الساعة ${new Date(competition.date).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`,
          date: new Date().toISOString(),
          read: false,
          important: true,
        };

        setNotifications(prev => [...prev, newNotification]);
      }
    });
  }, [competitions, notifications]);

  // تصفية الإشعارات حسب الفلتر
  const filteredNotifications = filter === 'all'
    ? notifications
    : filter === 'unread'
      ? notifications.filter(notification => !notification.read)
      : notifications.filter(notification => notification.read);

  // ترتيب الإشعارات حسب التاريخ (الأحدث أولاً)
  const sortedNotifications = [...filteredNotifications].sort((a, b) =>
    new Date(b.date) - new Date(a.date)
  );

  // تعليم الإشعار كمقروء
  const markAsRead = (id) => {
    setNotifications(notifications.map(notification =>
      notification.id === id ? { ...notification, read: true } : notification
    ));
  };

  // تعليم جميع الإشعارات كمقروءة
  const markAllAsRead = () => {
    setNotifications(notifications.map(notification => ({ ...notification, read: true })));
  };

  // حذف الإشعار
  const deleteNotification = (id) => {
    setNotifications(notifications.filter(notification => notification.id !== id));
  };

  // حذف جميع الإشعارات
  const deleteAllNotifications = () => {
    if (window.confirm('هل أنت متأكد من حذف جميع الإشعارات؟')) {
      setNotifications([]);
    }
  };

  // عرض تفاصيل الإشعار
  const showNotificationDetails = (notification) => {
    setModalNotification(notification);
    setShowModal(true);

    // تعليم الإشعار كمقروء
    if (!notification.read) {
      markAsRead(notification.id);
    }
  };

  // إغلاق النافذة المنبثقة
  const handleCloseModal = () => {
    setShowModal(false);
    setModalNotification(null);
  };

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h2>الإشعارات</h2>
          <div>
            {notifications.some(notification => !notification.read) && (
              <Button
                variant="outline-primary"
                className="me-2"
                onClick={markAllAsRead}
              >
                <i className="bi bi-check-all me-1"></i>
                تعليم الكل كمقروء
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                variant="outline-danger"
                onClick={deleteAllNotifications}
              >
                <i className="bi bi-trash me-1"></i>
                حذف الكل
              </Button>
            )}
          </div>
        </div>

        <Card className="mb-4">
          <Card.Body>
            <Form>
              <Form.Group>
                <Form.Label>تصفية الإشعارات</Form.Label>
                <Form.Select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">جميع الإشعارات</option>
                  <option value="unread">غير مقروءة</option>
                  <option value="read">مقروءة</option>
                </Form.Select>
              </Form.Group>
            </Form>
          </Card.Body>
        </Card>

        <Row>
          <Col>
            <AnimatePresence>
              {sortedNotifications.length > 0 ? (
                sortedNotifications.map(notification => (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3 }}
                    layout
                  >
                    <Card
                      className={`mb-3 ${!notification.read ? 'border-primary' : ''}`}
                      style={{
                        backgroundColor: !notification.read ? 'rgba(13, 110, 253, 0.05)' : 'white',
                        cursor: 'pointer'
                      }}
                      onClick={() => showNotificationDetails(notification)}
                    >
                      <Card.Body>
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div className="d-flex align-items-center mb-2">
                              <i className={`bi ${
                                notification.type === 'session' ? 'bi-calendar-check' :
                                notification.type === 'competition' ? 'bi-trophy' : 'bi-bell'
                              } me-2 fs-5 text-primary`}></i>
                              <h5 className="mb-0 me-2">{notification.title}</h5>
                              {!notification.read && (
                                <Badge bg="primary" pill>جديد</Badge>
                              )}
                              {notification.important && (
                                <Badge bg="danger" pill className="ms-1">مهم</Badge>
                              )}
                            </div>
                            <p className="mb-1">{notification.message}</p>
                            <small className="text-muted">
                              {new Date(notification.date).toLocaleDateString('ar-SA', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </small>
                          </div>
                          <div>
                            <Button
                              variant="link"
                              className="text-danger p-0 ms-2"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notification.id);
                              }}
                            >
                              <i className="bi bi-trash"></i>
                            </Button>
                            {!notification.read && (
                              <Button
                                variant="link"
                                className="text-primary p-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(notification.id);
                                }}
                              >
                                <i className="bi bi-check"></i>
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card.Body>
                    </Card>
                  </motion.div>
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <Card className="text-center py-5">
                    <Card.Body>
                      <i className="bi bi-bell-slash fs-1 text-muted mb-3 d-block"></i>
                      <h4>لا توجد إشعارات</h4>
                      <p className="text-muted">
                        ستظهر هنا الإشعارات الخاصة بالجلسات والمسابقات القادمة
                      </p>
                    </Card.Body>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </Col>
        </Row>

        {/* نافذة تفاصيل الإشعار */}
        <Modal show={showModal} onHide={handleCloseModal}>
          <Modal.Header closeButton>
            <Modal.Title>
              <i className={`bi ${
                modalNotification?.type === 'session' ? 'bi-calendar-check' :
                modalNotification?.type === 'competition' ? 'bi-trophy' : 'bi-bell'
              } me-2 text-primary`}></i>
              {modalNotification?.title}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {modalNotification && (
              <div>
                <p>{modalNotification.message}</p>
                <div className="d-flex justify-content-between align-items-center mt-4">
                  <small className="text-muted">
                    {new Date(modalNotification.date).toLocaleDateString('ar-SA', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </small>
                  <div>
                    {modalNotification.type === 'session' && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          handleCloseModal();
                          // التوجيه إلى صفحة المواعيد
                          window.location.href = '/schedule';
                        }}
                      >
                        <i className="bi bi-calendar me-1"></i>
                        عرض الجلسة
                      </Button>
                    )}
                    {modalNotification.type === 'competition' && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          handleCloseModal();
                          // التوجيه إلى صفحة المسابقات
                          window.location.href = '/competitions';
                        }}
                      >
                        <i className="bi bi-trophy me-1"></i>
                        عرض المسابقة
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Modal.Body>
        </Modal>
      </motion.div>
    </Container>
  );
};

export default Notifications;
