import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Button } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import quranIllustration from '../assets/quran-illustration.js';

const Home = () => {
  const { t } = useTranslation();
  const { isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  const features = [
    {
      icon: 'bi bi-people-fill',
      title: t('students.addStudent'),
      description: 'إدارة كاملة للطلاب مع إمكانية إضافة وتعديل وحذف الطلاب ومتابعة تقدمهم',
      path: '/students'
    },
    {
      icon: 'bi bi-calendar-check',
      title: t('schedule.addSession'),
      description: 'جدولة مواعيد الحصص لكل طالب مع إمكانية تلقي إشعارات قبل الموعد',
      path: '/schedule'
    },
    {
      icon: 'bi bi-journal-text',
      title: t('review.personalReview'),
      description: 'نظام مراجعة يومية شخصية للمعلم لمتابعة حفظه الخاص',
      path: '/review'
    },
    {
      icon: 'bi bi-trophy',
      title: t('competitions.createCompetition'),
      description: 'إنشاء وإدارة المسابقات بين الطلاب مع تقييم الأداء وعرض النتائج',
      path: '/competitions'
    },
  ];

  // Animation variants
  const quranAnimationVariants = {
    hidden: { opacity: 0, scale: 0.8, y: 20 },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: "easeOut"
      }
    }
  };

  const floatingAnimation = {
    y: [0, -15, 0],
    transition: {
      duration: 3,
      repeat: Infinity,
      repeatType: "reverse",
      ease: "easeInOut"
    }
  };

  const glowAnimation = {
    boxShadow: [
      "0 0 10px rgba(76, 175, 80, 0.3)",
      "0 0 20px rgba(76, 175, 80, 0.5)",
      "0 0 10px rgba(76, 175, 80, 0.3)"
    ],
    transition: {
      duration: 2,
      repeat: Infinity,
      repeatType: "reverse"
    }
  };

  return (
    <Container className="py-5">
      <Row className="align-items-center mb-5">
        <Col lg={6}>
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <motion.h1
              className="display-4 fw-bold"
              initial={{ backgroundPosition: "0% 50%" }}
              animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
              transition={{ duration: 5, repeat: Infinity, repeatType: "reverse" }}
              style={{
                backgroundImage: "linear-gradient(45deg, #1e7b3a, #4caf50, #1e7b3a)",
                backgroundSize: "200% auto",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                textFillColor: "transparent"
              }}
            >
              {t('app.title')}
            </motion.h1>
            <motion.p
              className="lead"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {t('app.description')}
            </motion.p>
            <motion.div
              className="d-flex gap-3 mt-4 position-relative"
              style={{ zIndex: 3 }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    // التحقق من حالة تسجيل الدخول
                    if (!isAuthenticated) {
                      // توجيه المستخدم إلى صفحة تسجيل الدخول إذا لم يكن مسجلاً
                      navigate('/login');
                    } else {
                      // توجيه المستخدم إلى لوحة التحكم إذا كان مسجلاً
                      navigate('/dashboard');
                    }
                  }}
                >
                  <i className="bi bi-speedometer2 me-2"></i>
                  {t('nav.dashboard')}
                </Button>
              </motion.div>
            </motion.div>
          </motion.div>
        </Col>
        <Col lg={6}>
          <div className="text-center">
            <motion.div
              initial="hidden"
              animate="visible"
              variants={quranAnimationVariants}
              className="quran-animation-container position-relative"
            >
              <motion.div
                animate={floatingAnimation}
                className="position-relative d-inline-block p-4 rounded-circle"
                style={{
                  background: 'radial-gradient(circle, rgba(76, 175, 80, 0.2) 0%, rgba(30, 123, 58, 0.08) 65%, transparent 100%)'
                }}
              >
                <motion.img
                  src={quranIllustration}
                  alt="Quran Illustration"
                  width={260}
                  height={260}
                  className="img-fluid rounded quran-hero-illustration"
                  style={{ width: '260px', height: '260px', objectFit: 'contain', zIndex: 2, position: 'relative' }}
                  animate={glowAnimation}
                  whileHover={{ scale: 1.05, transition: { duration: 0.3 } }}
                />
                <motion.div
                  className="quran-light-effect"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: [0.2, 0.5, 0.2],
                    scale: [1, 1.1, 1],
                    transition: {
                      duration: 3,
                      repeat: Infinity,
                      repeatType: "reverse"
                    }
                  }}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '80%',
                    height: '80%',
                    background: 'radial-gradient(circle, rgba(76, 175, 80, 0.3) 0%, rgba(76, 175, 80, 0) 70%)',
                    borderRadius: '50%',
                    pointerEvents: 'none',
                    zIndex: 1
                  }}
                />
              </motion.div>
              <motion.div
                className="quran-particles"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  overflow: 'hidden',
                  pointerEvents: 'none',
                  zIndex: 0
                }}
              >
                {[...Array(5)].map((_, index) => (
                  <motion.div
                    key={index}
                    style={{
                      position: 'absolute',
                      width: Math.random() * 10 + 5,
                      height: Math.random() * 10 + 5,
                      borderRadius: '50%',
                      backgroundColor: 'rgba(76, 175, 80, 0.5)',
                      top: `${Math.random() * 100}%`,
                      left: `${Math.random() * 100}%`
                    }}
                    animate={{
                      y: [0, -100],
                      x: [0, Math.random() * 50 - 25],
                      opacity: [0, 1, 0],
                      scale: [0, 1, 0]
                    }}
                    transition={{
                      duration: Math.random() * 3 + 2,
                      repeat: Infinity,
                      delay: Math.random() * 5
                    }}
                  />
                ))}
              </motion.div>
            </motion.div>
          </div>
        </Col>
      </Row>

      <motion.div
        className="text-center my-5 position-relative"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.3 }}
      >
        <motion.div
          className="section-background"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1 }}
          style={{
            position: 'absolute',
            top: '-50px',
            left: 0,
            right: 0,
            bottom: '-50px',
            zIndex: -1,
            overflow: 'hidden'
          }}
        >
          <motion.div
            animate={{
              backgroundPosition: ['0% 0%', '100% 100%'],
              transition: { duration: 20, repeat: Infinity, repeatType: "reverse" }
            }}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'radial-gradient(circle at center, rgba(76, 175, 80, 0.1) 0%, rgba(76, 175, 80, 0) 70%)',
              backgroundSize: '200% 200%'
            }}
          />
          {[...Array(10)].map((_, i) => (
            <motion.div
              key={i}
              style={{
                position: 'absolute',
                width: Math.random() * 8 + 4,
                height: Math.random() * 8 + 4,
                borderRadius: '50%',
                backgroundColor: 'rgba(76, 175, 80, 0.3)',
                top: `${Math.random() * 100}%`,
                left: `${Math.random() * 100}%`
              }}
              animate={{
                y: [0, Math.random() * -100],
                x: [0, Math.random() * 50 - 25],
                opacity: [0, 0.7, 0],
                scale: [0, 1, 0]
              }}
              transition={{
                duration: Math.random() * 3 + 2,
                repeat: Infinity,
                delay: Math.random() * 5
              }}
            />
          ))}
        </motion.div>

        <motion.h2
          className="display-5 fw-bold"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8 }}
          whileInView={{
            scale: [1, 1.05, 1],
            transition: { duration: 1.5 }
          }}
          viewport={{ once: false, amount: 0.8 }}
          style={{
            backgroundImage: "linear-gradient(45deg, #1e7b3a, #4caf50, #1e7b3a)",
            backgroundSize: "200% auto",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            textFillColor: "transparent"
          }}
          whileHover={{
            letterSpacing: "1px",
            transition: { duration: 0.3 }
          }}
        >
          <motion.span
            animate={{
              backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
              transition: { duration: 5, repeat: Infinity, repeatType: "reverse" }
            }}
            style={{
              display: 'inline-block',
              backgroundImage: "linear-gradient(45deg, #1e7b3a, #4caf50, #1e7b3a)",
              backgroundSize: "200% auto",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              textFillColor: "transparent"
            }}
          >
            {t('dashboard.welcome')}
          </motion.span>
        </motion.h2>

        <motion.p
          className="lead text-body-secondary"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          whileHover={{
            scale: 1.05,
            transition: { duration: 0.2 }
          }}
        >
          <span>
            {t('app.description')}
          </span>
        </motion.p>
      </motion.div>

      <div className="features">
        <Row className="g-4">
          {features.map((feature, index) => (
            <Col md={6} lg={3} key={index}>
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 + 0.5 }}
                whileHover={{
                  y: -10,
                  transition: { duration: 0.3 },
                  boxShadow: "0 10px 25px rgba(76, 175, 80, 0.2)"
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  // التحقق من حالة تسجيل الدخول
                  if (!isAuthenticated) {
                    // توجيه المستخدم إلى صفحة تسجيل الدخول إذا لم يكن مسجلاً
                    navigate('/login');
                  } else {
                    // توجيه المستخدم إلى الصفحة المطلوبة إذا كان مسجلاً
                    navigate(feature.path);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <Card className="h-100 shadow-sm border-0 overflow-hidden" style={{ height: '300px' }}>
                  <motion.div
                    className="feature-card-background"
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: [0.05, 0.1, 0.05],
                      transition: {
                        duration: 3,
                        repeat: Infinity,
                        repeatType: "reverse",
                        delay: index * 0.5
                      }
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      background: `radial-gradient(circle at ${index % 2 === 0 ? 'top right' : 'bottom left'}, rgba(76, 175, 80, 0.2) 0%, rgba(76, 175, 80, 0) 70%)`,
                      zIndex: 0
                    }}
                  />
                  <Card.Body className="p-4 position-relative d-flex flex-column justify-content-between" style={{ zIndex: 1, height: '300px' }}>
                    <div>
                      <motion.div
                        className="feature-icon mb-3 text-center"
                        whileHover={{
                          scale: 1.2,
                          rotate: 5,
                          color: "#1e7b3a"
                        }}
                        animate={{
                          y: [0, -5, 0],
                          transition: {
                            duration: 2,
                            repeat: Infinity,
                            repeatType: "reverse",
                            delay: index * 0.3
                          }
                        }}
                        transition={{ type: "spring", stiffness: 300 }}
                      >
                        <i className={`${feature.icon} fs-1 text-primary`}></i>
                      </motion.div>
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 + index * 0.1, duration: 0.5 }}
                      >
                        <motion.div
                          whileHover={{
                            scale: 1.03,
                            color: "#1e7b3a",
                            transition: { duration: 0.2 }
                          }}
                          className="text-center"
                        >
                          <Card.Title className="fw-bold">{feature.title}</Card.Title>
                        </motion.div>
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.5 + index * 0.1, duration: 0.5 }}
                          whileHover={{
                            backgroundColor: "rgba(76, 175, 80, 0.05)",
                            borderRadius: "4px",
                            padding: "4px",
                            margin: "-4px",
                            transition: { duration: 0.2 }
                          }}
                        >
                          <Card.Text className="text-center">{feature.description}</Card.Text>
                        </motion.div>
                      </motion.div>
                    </div>

                    <div className="text-center mt-3">
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                      >
                        <Button variant="outline-primary" className="w-100">
                          <i className="bi bi-arrow-right-circle me-2"></i>
                          استخدم الآن
                        </Button>
                      </motion.div>
                    </div>

                    <motion.div
                      className="feature-card-particles"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        overflow: 'hidden',
                        pointerEvents: 'none',
                        zIndex: 0
                      }}
                    >
                      {[...Array(3)].map((_, i) => (
                        <motion.div
                          key={i}
                          style={{
                            position: 'absolute',
                            width: Math.random() * 6 + 3,
                            height: Math.random() * 6 + 3,
                            borderRadius: '50%',
                            backgroundColor: 'rgba(76, 175, 80, 0.3)',
                            top: `${Math.random() * 100}%`,
                            left: `${Math.random() * 100}%`
                          }}
                          animate={{
                            y: [0, -50],
                            x: [0, Math.random() * 30 - 15],
                            opacity: [0, 0.7, 0],
                            scale: [0, 1, 0]
                          }}
                          transition={{
                            duration: Math.random() * 2 + 2,
                            repeat: Infinity,
                            delay: Math.random() * 5 + index
                          }}
                        />
                      ))}
                    </motion.div>
                  </Card.Body>
                </Card>
              </motion.div>
            </Col>
          ))}
        </Row>
      </div>
    </Container>
  );
};

export default Home;
