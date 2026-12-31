import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Badge } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import siteLogo from '../assets/logo.png';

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
    hidden: { opacity: 0, scale: 0.85, y: 20 },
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
    y: [0, -10, 0],
    transition: {
      duration: 3.5,
      repeat: Infinity,
      repeatType: "reverse",
      ease: "easeInOut"
    }
  };

  const glowAnimation = {
    filter: [
      "drop-shadow(0 8px 18px rgba(20, 62, 32, 0.25))",
      "drop-shadow(0 12px 28px rgba(198, 161, 71, 0.45))",
      "drop-shadow(0 8px 18px rgba(20, 62, 32, 0.25))"
    ],
    transition: {
      duration: 2.8,
      repeat: Infinity,
      repeatType: "reverse"
    }
  };

  return (
    <Container className="py-5">
      <Row className="align-items-center mb-5 g-4">
        <Col lg={6}>
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <Badge
              className="mb-3 px-3 py-2 fw-semibold"
              style={{
                backgroundColor: 'rgba(198, 161, 71, 0.16)',
                color: 'var(--primary-dark)',
                border: '1px solid rgba(198, 161, 71, 0.55)',
                fontSize: '0.9rem',
              }}
            >
              <i className="bi bi-stars me-2" style={{ color: '#C6A147' }}></i>
              جمعية دعوة الحق — فرع الزرقا
            </Badge>

            <motion.h1
              className="display-4 fw-bold"
              initial={{ backgroundPosition: "0% 50%" }}
              animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
              transition={{ duration: 5, repeat: Infinity, repeatType: "reverse" }}
              style={{
                backgroundImage: "linear-gradient(45deg, #143E20, #C6A147, #1C522B)",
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
              className="lead text-muted"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              {t('app.description')}
            </motion.p>
            <motion.div
              className="d-flex gap-3 mt-4 position-relative flex-wrap"
              style={{ zIndex: 3 }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    if (!isAuthenticated) {
                      navigate('/login');
                    } else {
                      navigate('/dashboard');
                    }
                  }}
                >
                  <i className="bi bi-speedometer2 me-2"></i>
                  {t('nav.dashboard')}
                </Button>
              </motion.div>
              {!isAuthenticated && (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    variant="outline-primary"
                    size="lg"
                    onClick={() => navigate('/register')}
                  >
                    <i className="bi bi-person-plus me-2"></i>
                    {t('auth.register')}
                  </Button>
                </motion.div>
              )}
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
                  background: 'radial-gradient(circle, rgba(252, 249, 239, 0.85) 0%, rgba(198, 161, 71, 0.22) 52%, rgba(20, 62, 32, 0.08) 72%, transparent 100%)',
                  border: '2px solid rgba(198, 161, 71, 0.35)'
                }}
              >
                <motion.img
                  src={siteLogo}
                  alt="شعار دار الصديق أبي بكر - جمعية دعوة الحق فرع الزرقا"
                  width={300}
                  height={300}
                  className="img-fluid brand-crest-hero"
                  style={{ width: '300px', height: '300px', objectFit: 'contain', zIndex: 2, position: 'relative' }}
                  animate={glowAnimation}
                  whileHover={{ scale: 1.04, transition: { duration: 0.3 } }}
                />
                <motion.div
                  className="quran-light-effect"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: [0.22, 0.5, 0.22],
                    scale: [1, 1.08, 1],
                    transition: {
                      duration: 3.5,
                      repeat: Infinity,
                      repeatType: "reverse"
                    }
                  }}
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '85%',
                    height: '85%',
                    background: 'radial-gradient(circle, rgba(198, 161, 71, 0.28) 0%, rgba(20, 62, 32, 0) 70%)',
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
                      width: (index % 2 === 0 ? 10 : 7),
                      height: (index % 2 === 0 ? 10 : 7),
                      borderRadius: '50%',
                      backgroundColor: index % 2 === 0 ? 'rgba(198, 161, 71, 0.65)' : 'rgba(25, 72, 37, 0.45)',
                      top: `${15 + index * 17}%`,
                      left: `${12 + index * 18}%`
                    }}
                    animate={{
                      y: [0, -80],
                      x: [0, index % 2 === 0 ? 18 : -18],
                      opacity: [0, 1, 0],
                      scale: [0, 1, 0]
                    }}
                    transition={{
                      duration: 3 + index * 0.5,
                      repeat: Infinity,
                      delay: index * 0.8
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
              background: 'radial-gradient(circle at center, rgba(198, 161, 71, 0.14) 0%, rgba(198, 161, 71, 0) 70%)',
              backgroundSize: '200% 200%'
            }}
          />
          {[...Array(8)].map((_, i) => (
            <motion.div
              key={i}
              style={{
                position: 'absolute',
                width: i % 2 === 0 ? 9 : 6,
                height: i % 2 === 0 ? 9 : 6,
                borderRadius: '50%',
                backgroundColor: i % 2 === 0 ? 'rgba(198, 161, 71, 0.35)' : 'rgba(25, 72, 37, 0.25)',
                top: `${10 + i * 11}%`,
                left: `${8 + i * 12}%`
              }}
              animate={{
                y: [0, -70],
                x: [0, i % 2 === 0 ? 15 : -15],
                opacity: [0, 0.7, 0],
                scale: [0, 1, 0]
              }}
              transition={{
                duration: 3 + i * 0.4,
                repeat: Infinity,
                delay: i * 0.6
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
            scale: [1, 1.04, 1],
            transition: { duration: 1.5 }
          }}
          viewport={{ once: false, amount: 0.8 }}
          style={{
            backgroundImage: "linear-gradient(45deg, #143E20, #C6A147, #1C522B)",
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
              backgroundImage: "linear-gradient(45deg, #143E20, #C6A147, #1C522B)",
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
            scale: 1.03,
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
                  boxShadow: "0 12px 26px rgba(198, 161, 71, 0.24)"
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (!isAuthenticated) {
                    navigate('/login');
                  } else {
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
                      opacity: [0.05, 0.12, 0.05],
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
                      background: `radial-gradient(circle at ${index % 2 === 0 ? 'top right' : 'bottom left'}, rgba(198, 161, 71, 0.22) 0%, rgba(20, 62, 32, 0) 70%)`,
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
                          color: "#C6A147"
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
                            color: "#143E20",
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
                            backgroundColor: "rgba(198, 161, 71, 0.08)",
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
                            width: 5 + i * 2,
                            height: 5 + i * 2,
                            borderRadius: '50%',
                            backgroundColor: 'rgba(198, 161, 71, 0.35)',
                            top: `${25 + i * 25}%`,
                            left: `${20 + i * 25}%`
                          }}
                          animate={{
                            y: [0, -45],
                            x: [0, i % 2 === 0 ? 12 : -12],
                            opacity: [0, 0.7, 0],
                            scale: [0, 1, 0]
                          }}
                          transition={{
                            duration: 2.4 + i * 0.6,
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
