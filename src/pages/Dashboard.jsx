import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  FadeIn,
  FadeInUp,
  GradientText,
  HoverElement,
  ParticleEffect,
  FloatingElement
} from '../components/animations/AnimationUtils';

const Dashboard = () => {
  const { t } = useTranslation();
  const { user } = useSelector((state) => state.auth);
  const { students } = useSelector((state) => state.students);
  const { sessions } = useSelector((state) => state.schedule);

  const [stats, setStats] = useState({
    totalStudents: 0,
    todaySessions: 0,
    upcomingSessions: 0,
    completedSessions: 0,
    totalQuranParts: 0,
    averageAge: 0,
    studentsProgress: 0,
    activeStudents: 0,
  });

  const [recentActivity, setRecentActivity] = useState([]);

  const [todaySessions, setTodaySessions] = useState([]);

  // دالة لتحديث الوقت الحي
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    // تحديث الوقت كل ثانية
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // تنظيف المؤقت عند إزالة المكون
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // استرجاع بيانات الطلاب من localStorage
    const savedStudents = localStorage.getItem('students');
    const students = savedStudents ? JSON.parse(savedStudents) : [];

    // إنشاء جلسات افتراضية بناءً على بيانات الطلاب الحقيقية
    const sessions = [];
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    // إنشاء جلسات لليوم الحالي والأيام القادمة
    students.forEach((student, index) => {
      // جلسة اليوم
      if (index % 2 === 0) { // نصف الطلاب لديهم جلسات اليوم
        const sessionHour = 9 + index; // جلسات من الساعة 9 صباحاً
        sessions.push({
          id: `today-${student.id}`,
          student: student,
          date: `${todayStr}T${sessionHour.toString().padStart(2, '0')}:00:00`,
          status: 'upcoming',
          time: `${sessionHour}:00 ${sessionHour < 12 ? 'AM' : 'PM'}`
        });
      }

      // جلسة الأسبوع القادم
      const nextWeek = new Date();
      nextWeek.setDate(today.getDate() + 7);
      const nextWeekStr = nextWeek.toISOString().split('T')[0];

      sessions.push({
        id: `next-${student.id}`,
        student: student,
        date: `${nextWeekStr}T${(10 + index % 8).toString().padStart(2, '0')}:00:00`,
        status: 'upcoming',
        time: `${10 + index % 8}:00 ${(10 + index % 8) < 12 ? 'AM' : 'PM'}`
      });
    });

    // حفظ جلسات اليوم
    const todaySessionsList = sessions.filter(s => s.date.startsWith(todayStr));
    setTodaySessions(todaySessionsList);

    // إنشاء أنشطة حديثة بناءً على بيانات الطلاب الحقيقية
    const activities = [];

    // أنشطة الجلسات المكتملة
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    students.slice(0, 3).forEach((student, index) => {
      activities.push({
        id: `session-${index}`,
        type: 'session',
        date: `${yesterdayStr}T${(13 + index).toString().padStart(2, '0')}:00:00`,
        description: `اكتملت جلسة مع ${student.name}`
      });
    });

    // أنشطة إضافة طلاب جدد
    students.slice(0, 2).forEach((student, index) => {
      const daysAgo = new Date();
      daysAgo.setDate(today.getDate() - (index + 2));
      const daysAgoStr = daysAgo.toISOString().split('T')[0];

      activities.push({
        id: `student-${index}`,
        type: 'student',
        date: `${daysAgoStr}T${(10 + index).toString().padStart(2, '0')}:00:00`,
        description: `تمت إضافة طالب جديد: ${student.name}`
      });
    });

    // أنشطة المراجعة
    activities.push({
      id: 'review-1',
      type: 'review',
      date: `${yesterdayStr}T08:45:00`,
      description: 'تمت مراجعة سورة البقرة (الآيات 1-20)'
    });

    // ترتيب الأنشطة حسب التاريخ (الأحدث أولاً)
    activities.sort((a, b) => new Date(b.date) - new Date(a.date));

    // حساب الإحصائيات
    const todaySessionsCount = sessions.filter(s =>
      s.date.startsWith(todayStr) && s.status === 'upcoming'
    ).length;

    const upcomingSessions = sessions.filter(s =>
      !s.date.startsWith(todayStr) && s.status === 'upcoming'
    ).length;

    // حساب إجمالي أجزاء القرآن المحفوظة
    const totalQuranParts = students.reduce((total, student) => {
      return total + (student.memorizedParts || 0);
    }, 0);

    // حساب متوسط العمر
    let totalAge = 0;
    let studentsWithAge = 0;
    students.forEach(student => {
      if (student.age) {
        totalAge += parseInt(student.age);
        studentsWithAge++;
      }
    });
    const averageAge = studentsWithAge > 0 ? Math.round(totalAge / studentsWithAge) : 0;

    // حساب نسبة تقدم الطلاب (افتراضي: 30 جزء في القرآن)
    const totalPossibleParts = students.length * 30;
    const studentsProgress = totalPossibleParts > 0
      ? Math.round((totalQuranParts / totalPossibleParts) * 100)
      : 0;

    // حساب الطلاب النشطين (الذين لديهم جلسات في الأسبوع الحالي)
    const activeStudentIds = new Set();
    sessions.forEach(session => {
      const sessionDate = new Date(session.date);
      const now = new Date();
      const oneWeekFromNow = new Date();
      oneWeekFromNow.setDate(now.getDate() + 7);

      if (sessionDate >= now && sessionDate <= oneWeekFromNow) {
        activeStudentIds.add(session.student.id);
      }
    });

    setStats({
      totalStudents: students.length,
      todaySessions: todaySessionsCount,
      upcomingSessions: upcomingSessions,
      completedSessions: Math.min(3, students.length), // افتراضي، لكن لا يتجاوز عدد الطلاب
      totalQuranParts,
      averageAge,
      studentsProgress,
      activeStudents: activeStudentIds.size,
    });

    setRecentActivity(activities);
  }, []);

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <ParticleEffect
          count={8}
          color="rgba(76, 175, 80, 0.2)"
          style={{ position: 'absolute', pointerEvents: 'none' }}
        />

        <FadeIn>
          <Row className="mb-4 align-items-center">
            <Col md={8}>
              <GradientText element="h2" className="mb-2 display-5">
                {t('dashboard.welcome')} {user?.name || ''}
              </GradientText>
              <p className="text-muted">
                <i className="bi bi-calendar-check me-2 text-success"></i>
                {currentTime.toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                <span className="mx-3">|</span>
                <i className="bi bi-clock me-2 text-success"></i>
                <motion.span
                  id="live-time"
                  animate={{
                    color: ['#6c757d', '#4caf50', '#6c757d'],
                    transition: { duration: 2, repeat: Infinity }
                  }}
                >
                  {currentTime.toLocaleTimeString('ar-SA')}
                </motion.span>
              </p>
            </Col>
            <Col md={4} className="text-md-end">
              {user && (
                <motion.div
                  className="d-inline-flex align-items-center p-2 rounded-3"
                  style={{
                    background: 'linear-gradient(145deg, rgba(76, 175, 80, 0.1), rgba(33, 37, 41, 0.2))',
                    backdropFilter: 'blur(5px)',
                    border: '1px solid rgba(76, 175, 80, 0.2)'
                  }}
                  whileHover={{
                    scale: 1.05,
                    boxShadow: "0 5px 15px rgba(76, 175, 80, 0.3)",
                    background: 'linear-gradient(145deg, rgba(76, 175, 80, 0.2), rgba(33, 37, 41, 0.3))'
                  }}
                  whileTap={{ scale: 0.98 }}
                  animate={{
                    boxShadow: [
                      "0 0 0 rgba(76, 175, 80, 0)",
                      "0 0 10px rgba(76, 175, 80, 0.3)",
                      "0 0 0 rgba(76, 175, 80, 0)"
                    ],
                    transition: { duration: 2, repeat: Infinity }
                  }}
                >
                  <motion.div
                    className="me-3"
                    whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                  >
                    {user.profileImage ? (
                      <motion.img
                        src={user.profileImage}
                        alt={user.name}
                        className="rounded-circle"
                        style={{
                          width: '50px',
                          height: '50px',
                          objectFit: 'cover',
                          border: '2px solid rgba(76, 175, 80, 0.5)'
                        }}
                        whileHover={{
                          border: '2px solid rgba(76, 175, 80, 1)',
                          boxShadow: "0 0 10px rgba(76, 175, 80, 0.5)"
                        }}
                      />
                    ) : (
                      <motion.div
                        className="rounded-circle d-flex align-items-center justify-content-center text-white"
                        style={{
                          width: '50px',
                          height: '50px',
                          background: 'linear-gradient(145deg, #4caf50, #1e7b3a)'
                        }}
                        whileHover={{
                          boxShadow: "0 0 10px rgba(76, 175, 80, 0.5)"
                        }}
                      >
                        <motion.i
                          className="bi bi-person-fill fs-3"
                          animate={{
                            scale: [1, 1.1, 1],
                            transition: { duration: 2, repeat: Infinity }
                          }}
                        ></motion.i>
                      </motion.div>
                    )}
                  </motion.div>
                  <motion.div
                    className="text-start"
                    whileHover={{ y: -2 }}
                  >
                    <motion.h6
                      className="mb-0 fw-bold"
                      animate={{
                        color: ['#ffffff', '#ffeb3b', '#ffffff'],
                        transition: { duration: 3, repeat: Infinity }
                      }}
                    >
                      {user.name}
                    </motion.h6>
                    <motion.small
                      className="text-success"
                      whileHover={{ fontWeight: 'bold' }}
                    >
                      {user.role === 'admin' ? 'مدير النظام' : 'مستخدم'}
                    </motion.small>
                  </motion.div>
                </motion.div>
              )}
            </Col>
          </Row>
        </FadeIn>

        <Row className="g-4 mb-5">
          <Col md={6} lg={3}>
            <FadeInUp delay={0.1}>
              <HoverElement>
                <Card className="dashboard-card h-100 bg-primary text-white shadow">
                  <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                    <FloatingElement>
                      <motion.i
                        className="bi bi-people-fill fs-1 mb-2"
                        whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                      ></motion.i>
                    </FloatingElement>
                    <Card.Title className="fs-5 text-center">{t('dashboard.totalStudents')}</Card.Title>
                    <Card.Text className="fs-1 fw-bold">{stats.totalStudents}</Card.Text>
                    <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                      <Button as={Link} to="/students" variant="outline-light" size="sm">
                        {t('nav.students')}
                      </Button>
                    </motion.div>
                  </Card.Body>
                </Card>
              </HoverElement>
            </FadeInUp>
          </Col>

          <Col md={6} lg={3}>
            <FadeInUp delay={0.2}>
              <HoverElement>
                <Card className="dashboard-card h-100 bg-success text-white shadow">
                  <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                    <FloatingElement>
                      <motion.i
                        className="bi bi-calendar-check fs-1 mb-2"
                        whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                      ></motion.i>
                    </FloatingElement>
                    <Card.Title className="fs-5 text-center">{t('dashboard.todaySessions')}</Card.Title>
                    <Card.Text className="fs-1 fw-bold">{stats.todaySessions}</Card.Text>
                    <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                      <Button as={Link} to="/schedule" variant="outline-light" size="sm">
                        {t('nav.schedule')}
                      </Button>
                    </motion.div>
                  </Card.Body>
                </Card>
              </HoverElement>
            </FadeInUp>
          </Col>

          <Col md={6} lg={3}>
            <FadeInUp delay={0.3}>
              <HoverElement>
                <Card className="dashboard-card h-100 bg-warning text-dark shadow">
                  <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                    <FloatingElement>
                      <motion.i
                        className="bi bi-calendar-week fs-1 mb-2"
                        whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                      ></motion.i>
                    </FloatingElement>
                    <Card.Title className="fs-5 text-center">{t('dashboard.upcomingSessions')}</Card.Title>
                    <Card.Text className="fs-1 fw-bold">{stats.upcomingSessions}</Card.Text>
                    <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                      <Button as={Link} to="/schedule" variant="outline-dark" size="sm">
                        {t('nav.schedule')}
                      </Button>
                    </motion.div>
                  </Card.Body>
                </Card>
              </HoverElement>
            </FadeInUp>
          </Col>

          <Col md={6} lg={3}>
            <FadeInUp delay={0.4}>
              <HoverElement>
                <Card className="dashboard-card h-100 bg-info text-white shadow">
                  <Card.Body className="d-flex flex-column align-items-center justify-content-center p-4">
                    <FloatingElement>
                      <motion.i
                        className="bi bi-journal-check fs-1 mb-2"
                        whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                      ></motion.i>
                    </FloatingElement>
                    <Card.Title className="fs-5 text-center">{t('review.personalReview')}</Card.Title>
                    <Card.Text className="fs-1 fw-bold">
                      <i className="bi bi-book"></i>
                    </Card.Text>
                    <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                      <Button as={Link} to="/review" variant="outline-light" size="sm">
                        {t('nav.review')}
                      </Button>
                    </motion.div>
                  </Card.Body>
                </Card>
              </HoverElement>
            </FadeInUp>
          </Col>
        </Row>

        {/* Advanced Stats Section */}
        <FadeInUp delay={0.5}>
          <Card className="dashboard-card shadow mb-5">
            <Card.Header className="bg-white">
              <GradientText element="h5" className="mb-0">
                <i className="bi bi-graph-up me-2"></i>
                إحصائيات متقدمة
              </GradientText>
            </Card.Header>
            <Card.Body>
              <Row className="g-4">
                <Col md={6} lg={3}>
                  <motion.div
                    className="text-center p-3 rounded-3"
                    whileHover={{
                      backgroundColor: "rgba(76, 175, 80, 0.1)",
                      scale: 1.03,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-center mb-2">
                      <motion.div
                        className="rounded-circle bg-success bg-opacity-10 p-3 d-inline-flex"
                        animate={{
                          boxShadow: [
                            "0 0 0 rgba(76, 175, 80, 0)",
                            "0 0 10px rgba(76, 175, 80, 0.5)",
                            "0 0 0 rgba(76, 175, 80, 0)"
                          ],
                          transition: { duration: 2, repeat: Infinity }
                        }}
                      >
                        <i className="bi bi-book fs-2 text-success"></i>
                      </motion.div>
                    </div>
                    <h3 className="fs-2 fw-bold text-success">{stats.totalQuranParts}</h3>
                    <p className="text-muted mb-0">إجمالي أجزاء القرآن المحفوظة</p>
                  </motion.div>
                </Col>

                <Col md={6} lg={3}>
                  <motion.div
                    className="text-center p-3 rounded-3"
                    whileHover={{
                      backgroundColor: "rgba(76, 175, 80, 0.1)",
                      scale: 1.03,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-center mb-2">
                      <motion.div
                        className="rounded-circle bg-primary bg-opacity-10 p-3 d-inline-flex"
                        animate={{
                          boxShadow: [
                            "0 0 0 rgba(13, 110, 253, 0)",
                            "0 0 10px rgba(13, 110, 253, 0.5)",
                            "0 0 0 rgba(13, 110, 253, 0)"
                          ],
                          transition: { duration: 2, repeat: Infinity, delay: 0.5 }
                        }}
                      >
                        <i className="bi bi-person-badge fs-2 text-primary"></i>
                      </motion.div>
                    </div>
                    <h3 className="fs-2 fw-bold text-primary">{stats.averageAge}</h3>
                    <p className="text-muted mb-0">متوسط عمر الطلاب</p>
                  </motion.div>
                </Col>

                <Col md={6} lg={3}>
                  <motion.div
                    className="text-center p-3 rounded-3"
                    whileHover={{
                      backgroundColor: "rgba(76, 175, 80, 0.1)",
                      scale: 1.03,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-center mb-2">
                      <motion.div
                        className="rounded-circle bg-warning bg-opacity-10 p-3 d-inline-flex"
                        animate={{
                          boxShadow: [
                            "0 0 0 rgba(255, 193, 7, 0)",
                            "0 0 10px rgba(255, 193, 7, 0.5)",
                            "0 0 0 rgba(255, 193, 7, 0)"
                          ],
                          transition: { duration: 2, repeat: Infinity, delay: 1 }
                        }}
                      >
                        <i className="bi bi-bar-chart-fill fs-2 text-warning"></i>
                      </motion.div>
                    </div>
                    <h3 className="fs-2 fw-bold text-warning">{stats.studentsProgress}%</h3>
                    <p className="text-muted mb-0">نسبة تقدم الطلاب</p>
                  </motion.div>
                </Col>

                <Col md={6} lg={3}>
                  <motion.div
                    className="text-center p-3 rounded-3"
                    whileHover={{
                      backgroundColor: "rgba(76, 175, 80, 0.1)",
                      scale: 1.03,
                      transition: { duration: 0.3 }
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-center mb-2">
                      <motion.div
                        className="rounded-circle bg-info bg-opacity-10 p-3 d-inline-flex"
                        animate={{
                          boxShadow: [
                            "0 0 0 rgba(13, 202, 240, 0)",
                            "0 0 10px rgba(13, 202, 240, 0.5)",
                            "0 0 0 rgba(13, 202, 240, 0)"
                          ],
                          transition: { duration: 2, repeat: Infinity, delay: 1.5 }
                        }}
                      >
                        <i className="bi bi-people fs-2 text-info"></i>
                      </motion.div>
                    </div>
                    <h3 className="fs-2 fw-bold text-info">{stats.activeStudents}</h3>
                    <p className="text-muted mb-0">الطلاب النشطين هذا الأسبوع</p>
                  </motion.div>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </FadeInUp>

        {/* Quick Links Section */}
        <FadeInUp delay={0.6}>
          <Card className="dashboard-card shadow mb-5">
            <Card.Header className="bg-white">
              <GradientText element="h5" className="mb-0">
                <i className="bi bi-link-45deg me-2"></i>
                روابط سريعة
              </GradientText>
            </Card.Header>
            <Card.Body>
              <Row className="g-3">
                <Col xs={6} md={3}>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Link to="/students" className="text-decoration-none">
                      <Card className="text-center h-100 border-0 shadow-sm">
                        <Card.Body className="p-3">
                          <motion.div
                            className="rounded-circle bg-primary bg-opacity-10 p-3 d-inline-flex mb-3"
                            animate={{
                              scale: [1, 1.1, 1],
                              transition: { duration: 2, repeat: Infinity }
                            }}
                          >
                            <i className="bi bi-person-plus fs-3 text-primary"></i>
                          </motion.div>
                          <Card.Title className="fs-6">إضافة طالب</Card.Title>
                        </Card.Body>
                      </Card>
                    </Link>
                  </motion.div>
                </Col>

                <Col xs={6} md={3}>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Link to="/schedule" className="text-decoration-none">
                      <Card className="text-center h-100 border-0 shadow-sm">
                        <Card.Body className="p-3">
                          <motion.div
                            className="rounded-circle bg-success bg-opacity-10 p-3 d-inline-flex mb-3"
                            animate={{
                              scale: [1, 1.1, 1],
                              transition: { duration: 2, repeat: Infinity, delay: 0.3 }
                            }}
                          >
                            <i className="bi bi-calendar-plus fs-3 text-success"></i>
                          </motion.div>
                          <Card.Title className="fs-6">إضافة جلسة</Card.Title>
                        </Card.Body>
                      </Card>
                    </Link>
                  </motion.div>
                </Col>

                <Col xs={6} md={3}>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Link to="/review" className="text-decoration-none">
                      <Card className="text-center h-100 border-0 shadow-sm">
                        <Card.Body className="p-3">
                          <motion.div
                            className="rounded-circle bg-warning bg-opacity-10 p-3 d-inline-flex mb-3"
                            animate={{
                              scale: [1, 1.1, 1],
                              transition: { duration: 2, repeat: Infinity, delay: 0.6 }
                            }}
                          >
                            <i className="bi bi-journal-text fs-3 text-warning"></i>
                          </motion.div>
                          <Card.Title className="fs-6">إضافة مراجعة</Card.Title>
                        </Card.Body>
                      </Card>
                    </Link>
                  </motion.div>
                </Col>

                <Col xs={6} md={3}>
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Link to="/competitions" className="text-decoration-none">
                      <Card className="text-center h-100 border-0 shadow-sm">
                        <Card.Body className="p-3">
                          <motion.div
                            className="rounded-circle bg-info bg-opacity-10 p-3 d-inline-flex mb-3"
                            animate={{
                              scale: [1, 1.1, 1],
                              transition: { duration: 2, repeat: Infinity, delay: 0.9 }
                            }}
                          >
                            <i className="bi bi-trophy fs-3 text-info"></i>
                          </motion.div>
                          <Card.Title className="fs-6">إضافة مسابقة</Card.Title>
                        </Card.Body>
                      </Card>
                    </Link>
                  </motion.div>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </FadeInUp>

        <Row className="g-4">
          <Col lg={7}>
            <FadeInUp delay={0.7}>
              <Card className="dashboard-card shadow">
                <Card.Header className="bg-white">
                  <GradientText element="h5" className="mb-0">
                    {t('dashboard.recentActivity')}
                  </GradientText>
                </Card.Header>
                <Card.Body style={{ height: '350px', overflowY: 'auto' }}>
                  <Table responsive hover>
                    <tbody>
                      {recentActivity.map((activity, index) => (
                        <motion.tr
                          key={activity.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 * index, duration: 0.3 }}
                          whileHover={{
                            backgroundColor: "rgba(76, 175, 80, 0.1)",
                            scale: 1.01,
                            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                            transition: { duration: 0.2 }
                          }}
                          whileTap={{ scale: 0.99 }}
                          style={{ cursor: 'pointer', borderRadius: '4px' }}
                        >
                          <td>
                            <motion.div
                              initial={{ backgroundColor: "transparent" }}
                              whileHover={{
                                backgroundColor: "rgba(76, 175, 80, 0.2)",
                                borderRadius: "50%",
                                padding: "8px",
                                margin: "-8px"
                              }}
                            >
                              <motion.i
                                className={`bi ${
                                  activity.type === 'session' ? 'bi-calendar-check' :
                                  activity.type === 'student' ? 'bi-person-plus' :
                                  activity.type === 'review' ? 'bi-journal-text' :
                                  'bi-trophy'
                                } text-primary me-2`}
                                whileHover={{ scale: 1.2, rotate: 10 }}
                                animate={{
                                  scale: [1, 1.1, 1],
                                  transition: {
                                    duration: 1.5,
                                    repeat: Infinity,
                                    repeatType: "reverse",
                                    delay: index * 0.2
                                  }
                                }}
                              ></motion.i>
                            </motion.div>
                          </td>
                          <motion.td
                            whileHover={{ fontWeight: 'bold', color: '#1e7b3a' }}
                          >
                            {activity.description}
                          </motion.td>
                          <td className="text-end text-muted">
                            <motion.span
                              whileHover={{ color: '#4caf50' }}
                            >
                              {new Date(activity.date).toLocaleString()}
                            </motion.span>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </Table>
                </Card.Body>
              </Card>
            </FadeInUp>
          </Col>

          <Col lg={5}>
            <FadeInUp delay={0.6}>
              <Card className="dashboard-card shadow">
                <Card.Header className="bg-white">
                  <GradientText element="h5" className="mb-0">
                    {t('dashboard.todaySessions')}
                  </GradientText>
                </Card.Header>
                <Card.Body style={{ height: '350px', overflowY: 'auto' }}>
                  {todaySessions.length > 0 ? (
                    <Table responsive hover>
                      <thead>
                        <motion.tr
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <motion.th
                            whileHover={{
                              color: '#1e7b3a',
                              backgroundColor: 'rgba(76, 175, 80, 0.1)',
                              transition: { duration: 0.2 }
                            }}
                          >
                            {t('students.name')}
                          </motion.th>
                          <motion.th
                            whileHover={{
                              color: '#1e7b3a',
                              backgroundColor: 'rgba(76, 175, 80, 0.1)',
                              transition: { duration: 0.2 }
                            }}
                          >
                            {t('schedule.time')}
                          </motion.th>
                          <motion.th
                            whileHover={{
                              color: '#1e7b3a',
                              backgroundColor: 'rgba(76, 175, 80, 0.1)',
                              transition: { duration: 0.2 }
                            }}
                          >
                            {t('common.edit')}
                          </motion.th>
                        </motion.tr>
                      </thead>
                      <tbody>
                        {todaySessions.map((session, index) => (
                          <motion.tr
                            key={session.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 * index, duration: 0.3 }}
                            whileHover={{
                              backgroundColor: "rgba(76, 175, 80, 0.1)",
                              scale: 1.01,
                              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                              transition: { duration: 0.2 }
                            }}
                            whileTap={{ scale: 0.99 }}
                            style={{ cursor: 'pointer', borderRadius: '4px' }}
                          >
                            <motion.td whileHover={{ fontWeight: 'bold', color: '#1e7b3a' }}>
                              <motion.span
                                animate={{
                                  color: ['#333', '#1e7b3a', '#333'],
                                  transition: {
                                    duration: 3,
                                    repeat: Infinity,
                                    repeatType: "reverse",
                                    delay: index * 0.5
                                  }
                                }}
                              >
                                <Link to={`/students/${session.student.id}`} className="text-decoration-none text-dark">
                                  {session.student.name}
                                </Link>
                              </motion.span>
                            </motion.td>
                            <motion.td whileHover={{ fontWeight: 'bold' }}>
                              <motion.div
                                initial={{ backgroundColor: "transparent" }}
                                whileHover={{
                                  backgroundColor: "rgba(76, 175, 80, 0.2)",
                                  borderRadius: "4px",
                                  padding: "2px 8px",
                                  margin: "-2px -8px"
                                }}
                              >
                                {session.time}
                              </motion.div>
                            </motion.td>
                            <td>
                              <motion.div
                                whileHover={{ scale: 1.2, rotate: 15 }}
                                whileTap={{ scale: 0.9 }}
                                animate={{
                                  boxShadow: [
                                    "0 0 0 rgba(76, 175, 80, 0)",
                                    "0 0 8px rgba(76, 175, 80, 0.5)",
                                    "0 0 0 rgba(76, 175, 80, 0)"
                                  ],
                                  transition: {
                                    duration: 2,
                                    repeat: Infinity,
                                    delay: index * 0.3
                                  }
                                }}
                              >
                                <Button
                                  as={Link}
                                  to={`/students/${session.student.id}`}
                                  variant="outline-primary"
                                  size="sm"
                                  className="rounded-circle"
                                >
                                  <i className="bi bi-pencil"></i>
                                </Button>
                              </motion.div>
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </Table>
                  ) : (
                    <motion.div
                      className="text-center d-flex flex-column align-items-center justify-content-center"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5 }}
                      style={{ height: '100%', minHeight: '250px' }}
                    >
                      <motion.div
                        initial={{ backgroundColor: "transparent" }}
                        animate={{
                          backgroundColor: ["rgba(76, 175, 80, 0)", "rgba(76, 175, 80, 0.1)", "rgba(76, 175, 80, 0)"],
                          borderRadius: "50%",
                          width: "100px",
                          height: "100px",
                          transition: {
                            duration: 3,
                            repeat: Infinity,
                            repeatType: "reverse"
                          }
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                        whileHover={{ scale: 1.1 }}
                      >
                        <motion.i
                          className="bi bi-calendar-x fs-1 text-muted"
                          animate={{
                            rotate: [0, 10, -10, 10, 0],
                            scale: [1, 1.1, 1],
                            color: ["#6c757d", "#1e7b3a", "#6c757d"],
                            transition: {
                              duration: 3,
                              repeat: Infinity,
                              repeatType: "reverse"
                            }
                          }}
                          whileHover={{
                            scale: 1.2,
                            color: "#1e7b3a",
                            transition: { duration: 0.2 }
                          }}
                        ></motion.i>
                      </motion.div>
                      <motion.p
                        className="mt-3 mb-0"
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.3, duration: 0.5 }}
                        whileHover={{
                          scale: 1.05,
                          color: "#1e7b3a",
                          fontWeight: "bold"
                        }}
                      >
                        {t('common.noData')}
                      </motion.p>
                      <motion.p
                        className="text-muted small mb-3"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.7 }}
                        transition={{ delay: 0.4, duration: 0.5 }}
                      >
                        لا توجد جلسات مجدولة لهذا اليوم
                      </motion.p>
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5, duration: 0.5 }}
                      >
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                        >
                          <Button
                            variant="outline-primary"
                            size="sm"
                            as={Link}
                            to="/schedule"
                          >
                            <i className="bi bi-plus-circle me-2"></i>
                            {t('schedule.addSession')}
                          </Button>
                        </motion.div>
                      </motion.div>
                    </motion.div>
                  )}
                </Card.Body>
              </Card>
            </FadeInUp>
          </Col>
        </Row>
      </motion.div>
    </Container>
  );
};

export default Dashboard;
