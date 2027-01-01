import React, { useState, useEffect, useRef } from 'react';
import { Container, Row, Col, Card, Badge, Button, Form, Modal } from 'react-bootstrap';
import { motion, AnimatePresence } from 'framer-motion';
import {
  subscribeNotifications,
  subscribeStudents,
  subscribeSessions,
  subscribeCompetitions,
  saveNotification,
  saveNotificationsBatch,
  deleteNotificationDoc,
  clearAllNotifications,
} from '../services/firestoreService';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [competitions, setCompetitions] = useState([]);
  const [loadedFlags, setLoadedFlags] = useState({
    notifications: false,
    students: false,
    sessions: false,
    competitions: false,
  });
  const [filter, setFilter] = useState('all'); // 'all', 'unread', 'read'
  const [showModal, setShowModal] = useState(false);
  const [modalNotification, setModalNotification] = useState(null);
  const hasSyncedRef = useRef(false);

  // الاشتراك المباشر في Cloud Firestore
  useEffect(() => {
    const unsubNotifs = subscribeNotifications(
      (list) => {
        setNotifications(list);
        setLoadedFlags((prev) => (prev.notifications ? prev : { ...prev, notifications: true }));
      },
      (error) => console.error('Error subscribing to notifications:', error)
    );
    const unsubStudents = subscribeStudents(
      (list) => {
        setStudents(list);
        setLoadedFlags((prev) => (prev.students ? prev : { ...prev, students: true }));
      },
      (error) => console.error('Error subscribing to students in Notifications:', error)
    );
    const unsubSessions = subscribeSessions(
      (list) => {
        setSessions(list);
        setLoadedFlags((prev) => (prev.sessions ? prev : { ...prev, sessions: true }));
      },
      (error) => console.error('Error subscribing to sessions in Notifications:', error)
    );
    const unsubCompetitions = subscribeCompetitions(
      (list) => {
        setCompetitions(list);
        setLoadedFlags((prev) => (prev.competitions ? prev : { ...prev, competitions: true }));
      },
      (error) => console.error('Error subscribing to competitions in Notifications:', error)
    );

    return () => {
      unsubNotifs();
      unsubStudents();
      unsubSessions();
      unsubCompetitions();
    };
  }, []);

  // إنشاء الإشعارات الناقصة مرة واحدة فقط بعد وصول اللقطات الأولى بدون تكرار
  useEffect(() => {
    if (hasSyncedRef.current) return;
    if (
      !loadedFlags.notifications ||
      !loadedFlags.students ||
      !loadedFlags.sessions ||
      !loadedFlags.competitions
    ) {
      return;
    }
    hasSyncedRef.current = true;

    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const threeDaysLater = new Date(now);
    threeDaysLater.setDate(threeDaysLater.getDate() + 3);

    const existingMap = new Map();
    notifications.forEach((n) => {
      existingMap.set(n.id, n);
    });

    const toCreate = [];

    // إشعارات الطلاب الجدد والتحديثات
    students.forEach((student) => {
      if (student.createdAt && new Date(student.createdAt) > yesterday) {
        const id = `new_student_${student.id}`;
        if (!existingMap.has(id)) {
          const item = {
            id,
            type: 'new_student',
            studentId: student.id,
            title: 'طالب جديد',
            message: `تم إضافة طالب جديد: ${student.name}`,
            date: student.createdAt,
            read: false,
            important: false,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }

      if (
        student.updatedAt &&
        (!student.createdAt || student.updatedAt !== student.createdAt) &&
        new Date(student.updatedAt) > yesterday
      ) {
        const existsRecent = Array.from(existingMap.values()).some(
          (n) =>
            n.type === 'student_update' &&
            n.studentId === student.id &&
            new Date(n.date) > yesterday
        );
        if (!existsRecent) {
          const id = `student_update_${student.id}_${Date.parse(student.updatedAt) || Date.now()}`;
          const item = {
            id,
            type: 'student_update',
            studentId: student.id,
            title: 'تحديث بيانات طالب',
            message: `تم تحديث بيانات الطالب: ${student.name}`,
            date: student.updatedAt,
            read: false,
            important: false,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }
    });

    // إشعارات الجلسات القادمة واليوم
    sessions.forEach((session) => {
      const sessionDate = new Date(session.date);
      const student = students.find((s) => String(s.id) === String(session.studentId || session.student?.id));
      if (!student || Number.isNaN(sessionDate.getTime())) return;

      if (session.status === 'upcoming' && sessionDate > now && sessionDate < tomorrow) {
        const id = `session_upcoming_${session.id}`;
        if (!existingMap.has(id)) {
          const hoursUntilSession = Math.round((sessionDate - now) / (1000 * 60 * 60));
          const item = {
            id,
            type: 'session_upcoming',
            sessionId: session.id,
            studentId: student.id,
            title: 'جلسة قادمة',
            message: `لديك جلسة قادمة مع الطالب ${student.name} في ${sessionDate.toLocaleDateString('ar-SA')} الساعة ${sessionDate.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })} (بعد ${hoursUntilSession} ساعة)`,
            date: now.toISOString(),
            read: false,
            important: true,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }

      if (sessionDate >= startOfDay && sessionDate <= endOfDay) {
        const id = `session_today_${session.id}`;
        if (!existingMap.has(id)) {
          const isPast = sessionDate < now;
          const item = {
            id,
            type: 'session_today',
            sessionId: session.id,
            studentId: student.id,
            title: isPast ? 'جلسة اليوم (انتهت)' : 'جلسة اليوم',
            message: `لديك جلسة ${isPast ? 'انتهت' : 'اليوم'} مع الطالب ${student.name} في الساعة ${sessionDate.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`,
            date: now.toISOString(),
            read: false,
            important: true,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }
    });

    // إشعارات المسابقات القادمة واليوم
    competitions.forEach((competition) => {
      const competitionDate = new Date(competition.date);
      if (Number.isNaN(competitionDate.getTime())) return;

      if (competitionDate > now && competitionDate < threeDaysLater) {
        const id = `competition_upcoming_${competition.id}`;
        if (!existingMap.has(id)) {
          const daysUntilCompetition = Math.round((competitionDate - now) / (1000 * 60 * 60 * 24));
          const item = {
            id,
            type: 'competition_upcoming',
            competitionId: competition.id,
            title: 'مسابقة قادمة',
            message: `لديك مسابقة قادمة بعنوان "${competition.title}" في ${competitionDate.toLocaleDateString('ar-SA')} (بعد ${daysUntilCompetition} يوم)`,
            date: now.toISOString(),
            read: false,
            important: true,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }

      if (competitionDate >= startOfDay && competitionDate <= endOfDay) {
        const id = `competition_today_${competition.id}`;
        if (!existingMap.has(id)) {
          const isPast = competitionDate < now;
          const item = {
            id,
            type: 'competition_today',
            competitionId: competition.id,
            title: isPast ? 'مسابقة اليوم (انتهت)' : 'مسابقة اليوم',
            message: `لديك مسابقة ${isPast ? 'انتهت' : 'اليوم'} بعنوان "${competition.title}" في الساعة ${competitionDate.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`,
            date: now.toISOString(),
            read: false,
            important: true,
          };
          existingMap.set(id, item);
          toCreate.push(item);
        }
      }
    });

    if (toCreate.length > 0) {
      saveNotificationsBatch(toCreate).catch((error) => {
        console.error('Error syncing notifications with Firestore:', error);
      });
    }
  }, [loadedFlags, notifications, students, sessions, competitions]);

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
  const markAsRead = async (id) => {
    const target = notifications.find((n) => n.id === id);
    if (target && !target.read) {
      try {
        await saveNotification({ ...target, read: true });
      } catch (error) {
        console.error('Error marking notification as read:', error);
      }
    }
  };

  // تعليم جميع الإشعارات كمقروءة
  const markAllAsRead = async () => {
    const unread = notifications.filter((n) => !n.read).map((n) => ({ ...n, read: true }));
    if (unread.length === 0) return;
    try {
      await saveNotificationsBatch(unread);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  // حذف الإشعار
  const deleteNotification = async (id) => {
    try {
      await deleteNotificationDoc(id);
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  // حذف جميع الإشعارات
  const deleteAllNotifications = async () => {
    if (window.confirm('هل أنت متأكد من حذف جميع الإشعارات؟')) {
      try {
        await clearAllNotifications();
      } catch (error) {
        console.error('Error clearing notifications:', error);
      }
    }
  };

  // عرض تفاصيل الإشعار
  const showNotificationDetails = (notification) => {
    setModalNotification(notification);
    setShowModal(true);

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
            <Form onSubmit={(e) => e.preventDefault()}>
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
                        backgroundColor: !notification.read ? 'rgba(30, 123, 58, 0.08)' : undefined,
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
