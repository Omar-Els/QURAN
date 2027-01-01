import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  subscribeUserProfile,
  saveUserProfile,
  saveContactMessage,
} from '../services/firestoreService';

// Animations
const FadeInUp = ({ children, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 50 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
  >
    {children}
  </motion.div>
);

const Contact = () => {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const userId = user?.id;
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    message: '',
  });
  const [socialLinks, setSocialLinks] = useState({
    whatsapp: '',
    telegram: '',
    twitter: '',
    facebook: '',
    instagram: '',
  });
  const [socialSaveStatus, setSocialSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [showAlert, setShowAlert] = useState(false);
  const [alertVariant, setAlertVariant] = useState('success');
  const [alertMessage, setAlertMessage] = useState('');

  const socialDirtyRef = useRef(false);
  const socialTimerRef = useRef(null);
  const savedBadgeTimerRef = useRef(null);

  // Sync basic sender info when auth user changes
  useEffect(() => {
    if (isAuthenticated && userId) {
      setFormData((prevState) => ({
        ...prevState,
        name: prevState.name || user?.name || '',
        email: prevState.email || user?.email || '',
        phone: prevState.phone || user?.phone || '',
      }));
    }
    // Only fill defaults on auth user ID change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, userId]);

  // Real-time subscription to user's social links in Firestore
  useEffect(() => {
    if (!isAuthenticated || !userId) return undefined;

    const unsubscribe = subscribeUserProfile(
      userId,
      (currentUser) => {
        if (currentUser && !socialDirtyRef.current) {
          setSocialLinks({
            whatsapp: currentUser.whatsapp || '',
            telegram: currentUser.telegram || '',
            twitter: currentUser.twitter || '',
            facebook: currentUser.facebook || '',
            instagram: currentUser.instagram || '',
          });
        }
      },
      (error) => {
        console.error('Error subscribing to social links in Firestore:', error);
      }
    );
    return () => unsubscribe();
  }, [isAuthenticated, userId]);

  useEffect(() => {
    return () => {
      clearTimeout(socialTimerRef.current);
      clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  const persistSocialLinks = useCallback(async ({ silent = false } = {}) => {
    if (!isAuthenticated || !userId) return;
    socialDirtyRef.current = false;
    setSocialSaveStatus('saving');
    try {
      await saveUserProfile(userId, {
        whatsapp: socialLinks.whatsapp,
        telegram: socialLinks.telegram,
        twitter: socialLinks.twitter,
        facebook: socialLinks.facebook,
        instagram: socialLinks.instagram,
        updatedAt: new Date().toISOString(),
      });

      setSocialSaveStatus('saved');
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => setSocialSaveStatus('idle'), 2500);

      if (!silent) {
        setAlertVariant('success');
        setAlertMessage('تم حفظ روابط التواصل الاجتماعي بنجاح!');
        setShowAlert(true);
        setTimeout(() => {
          setShowAlert(false);
        }, 5000);
      }
    } catch (error) {
      console.error('Error saving social links to Firestore:', error);
      socialDirtyRef.current = true;
      setSocialSaveStatus('error');
      if (!silent) {
        setAlertVariant('danger');
        setAlertMessage('حدث خطأ أثناء حفظ روابط التواصل الاجتماعي. يرجى المحاولة مرة أخرى.');
        setShowAlert(true);
      }
    }
  }, [isAuthenticated, userId, socialLinks]);

  useEffect(() => {
    if (!isAuthenticated || !userId || !socialDirtyRef.current) return undefined;
    clearTimeout(socialTimerRef.current);
    socialTimerRef.current = setTimeout(() => {
      if (socialDirtyRef.current) {
        persistSocialLinks({ silent: true });
      }
    }, 900);
    return () => clearTimeout(socialTimerRef.current);
  }, [socialLinks, isAuthenticated, userId, persistSocialLinks]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSocialChange = (e) => {
    const { name, value } = e.target;
    socialDirtyRef.current = true;
    setSocialSaveStatus('idle');
    setSocialLinks((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const newMessage = {
        id: Date.now().toString(),
        userId: user?.id || 'guest',
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        subject: formData.subject,
        message: formData.message,
        date: new Date().toISOString(),
        read: false,
      };

      await saveContactMessage(newMessage);

      // Update social links if user is authenticated
      if (isAuthenticated && user?.id) {
        await saveUserProfile(user.id, {
          whatsapp: socialLinks.whatsapp,
          telegram: socialLinks.telegram,
          twitter: socialLinks.twitter,
          facebook: socialLinks.facebook,
          instagram: socialLinks.instagram,
          updatedAt: new Date().toISOString(),
        });
        socialDirtyRef.current = false;
      }

      setAlertVariant('success');
      setAlertMessage('تم إرسال رسالتك وحفظها في قاعدة البيانات بنجاح! سنتواصل معك قريبًا.');
      setShowAlert(true);

      setFormData((prev) => ({
        ...prev,
        subject: '',
        message: '',
      }));

      setTimeout(() => {
        setShowAlert(false);
      }, 5000);
    } catch (error) {
      console.error('Error saving contact message to Firestore:', error);
      setAlertVariant('danger');
      setAlertMessage('حدث خطأ أثناء إرسال الرسالة. يرجى المحاولة مرة أخرى.');
      setShowAlert(true);
    }
  };

  const handleSaveSocialLinks = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    clearTimeout(socialTimerRef.current);
    await persistSocialLinks({ silent: false });
  };

  return (
    <Container className="py-5 mt-4">
      <Row className="justify-content-center">
        <Col lg={10}>
          {showAlert && (
            <Alert
              variant={alertVariant}
              onClose={() => setShowAlert(false)}
              dismissible
              className="animate__animated animate__fadeIn"
            >
              {alertMessage}
            </Alert>
          )}

          <FadeInUp>
            <h2 className="text-center mb-4">
              <i className="bi bi-chat-dots-fill me-2 text-success"></i>
              تواصل معنا
            </h2>
            <p className="text-center text-muted mb-5">
              نحن هنا للإجابة على استفساراتك ومساعدتك في كل ما يتعلق بنظام تحفيظ القرآن الكريم
            </p>
          </FadeInUp>

          <Row>
            <Col md={7}>
              <FadeInUp delay={0.1}>
                <Card className="shadow-sm border-0 mb-4">
                  <Card.Body className="p-4">
                    <h4 className="mb-3 border-bottom pb-2">أرسل رسالة</h4>
                    <Form onSubmit={handleSubmit}>
                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label>الاسم</Form.Label>
                            <Form.Control
                              type="text"
                              name="name"
                              value={formData.name}
                              onChange={handleChange}
                              required
                              placeholder="أدخل اسمك"
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label>البريد الإلكتروني</Form.Label>
                            <Form.Control
                              type="email"
                              name="email"
                              value={formData.email}
                              onChange={handleChange}
                              required
                              placeholder="أدخل بريدك الإلكتروني"
                            />
                          </Form.Group>
                        </Col>
                      </Row>

                      <Row>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label>رقم الهاتف</Form.Label>
                            <Form.Control
                              type="tel"
                              name="phone"
                              value={formData.phone}
                              onChange={handleChange}
                              placeholder="أدخل رقم هاتفك"
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group className="mb-3">
                            <Form.Label>الموضوع</Form.Label>
                            <Form.Control
                              type="text"
                              name="subject"
                              value={formData.subject}
                              onChange={handleChange}
                              required
                              placeholder="أدخل موضوع الرسالة"
                            />
                          </Form.Group>
                        </Col>
                      </Row>

                      <Form.Group className="mb-3">
                        <Form.Label>الرسالة</Form.Label>
                        <Form.Control
                          as="textarea"
                          name="message"
                          value={formData.message}
                          onChange={handleChange}
                          required
                          placeholder="اكتب رسالتك هنا..."
                          rows={5}
                        />
                      </Form.Group>

                      <Button
                        variant="success"
                        type="submit"
                        className="w-100 mt-3"
                      >
                        <i className="bi bi-send me-2"></i>
                        إرسال الرسالة
                      </Button>
                    </Form>
                  </Card.Body>
                </Card>
              </FadeInUp>
            </Col>

            <Col md={5}>
              <FadeInUp delay={0.2}>
                <Card className="shadow-sm border-0 mb-4">
                  <Card.Body className="p-4">
                    <h4 className="mb-3 border-bottom pb-2">معلومات التواصل</h4>

                    <div className="contact-info mb-4">
                      <motion.div
                        className="d-flex align-items-center mb-3"
                        whileHover={{
                          x: 5,
                          backgroundColor: "rgba(76, 175, 80, 0.1)",
                          borderRadius: "8px",
                          padding: "8px",
                          margin: "-8px"
                        }}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: { duration: 0.5 }
                        }}
                      >
                        <motion.div
                          className="contact-icon me-3"
                          whileHover={{
                            scale: 1.2,
                            backgroundColor: "rgba(76, 175, 80, 0.2)",
                            boxShadow: "0 0 10px rgba(76, 175, 80, 0.5)"
                          }}
                          animate={{
                            boxShadow: [
                              "0 0 0 rgba(76, 175, 80, 0)",
                              "0 0 10px rgba(76, 175, 80, 0.5)",
                              "0 0 0 rgba(76, 175, 80, 0)"
                            ],
                            transition: { duration: 3, repeat: Infinity }
                          }}
                        >
                          <motion.i
                            className="bi bi-geo-alt-fill text-success"
                            animate={{
                              scale: [1, 1.2, 1],
                              transition: { duration: 2, repeat: Infinity, repeatDelay: 1 }
                            }}
                          ></motion.i>
                        </motion.div>
                        <div>
                          <motion.h6
                            className="mb-0"
                            whileHover={{ color: "#4CAF50", fontWeight: "bold" }}
                          >
                            العنوان
                          </motion.h6>
                          <motion.p
                            className="text-muted mb-0"
                          >
                            المملكة العربية السعودية، الرياض
                          </motion.p>
                        </div>
                      </motion.div>

                      <motion.div
                        className="d-flex align-items-center mb-3"
                        whileHover={{
                          x: 5,
                          backgroundColor: "rgba(76, 175, 80, 0.1)",
                          borderRadius: "8px",
                          padding: "8px",
                          margin: "-8px"
                        }}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: { duration: 0.5, delay: 0.2 }
                        }}
                      >
                        <motion.div
                          className="contact-icon me-3"
                          whileHover={{
                            scale: 1.2,
                            backgroundColor: "rgba(76, 175, 80, 0.2)",
                            boxShadow: "0 0 10px rgba(76, 175, 80, 0.5)"
                          }}
                          animate={{
                            boxShadow: [
                              "0 0 0 rgba(76, 175, 80, 0)",
                              "0 0 10px rgba(76, 175, 80, 0.5)",
                              "0 0 0 rgba(76, 175, 80, 0)"
                            ],
                            transition: { duration: 3, repeat: Infinity, delay: 1 }
                          }}
                        >
                          <motion.i
                            className="bi bi-envelope-fill text-success"
                            animate={{
                              rotate: [0, 10, -10, 10, 0],
                              transition: { duration: 2, repeat: Infinity, repeatDelay: 1.5 }
                            }}
                          ></motion.i>
                        </motion.div>
                        <div>
                          <motion.h6
                            className="mb-0"
                            whileHover={{ color: "#4CAF50", fontWeight: "bold" }}
                          >
                            البريد الإلكتروني
                          </motion.h6>
                          <motion.a
                            href="mailto:info@quran-system.com"
                            className="text-muted mb-0 text-decoration-none"
                            whileHover={{
                              color: "#4CAF50",
                              textDecoration: "underline"
                            }}
                          >
                            info@quran-system.com
                          </motion.a>
                        </div>
                      </motion.div>

                      <motion.div
                        className="d-flex align-items-center"
                        whileHover={{
                          x: 5,
                          backgroundColor: "rgba(76, 175, 80, 0.1)",
                          borderRadius: "8px",
                          padding: "8px",
                          margin: "-8px"
                        }}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: { duration: 0.5, delay: 0.4 }
                        }}
                      >
                        <motion.div
                          className="contact-icon me-3"
                          whileHover={{
                            scale: 1.2,
                            backgroundColor: "rgba(76, 175, 80, 0.2)",
                            boxShadow: "0 0 10px rgba(76, 175, 80, 0.5)"
                          }}
                          animate={{
                            boxShadow: [
                              "0 0 0 rgba(76, 175, 80, 0)",
                              "0 0 10px rgba(76, 175, 80, 0.5)",
                              "0 0 0 rgba(76, 175, 80, 0)"
                            ],
                            transition: { duration: 3, repeat: Infinity, delay: 2 }
                          }}
                        >
                          <motion.i
                            className="bi bi-telephone-fill text-success"
                            animate={{
                              rotate: [0, 15, -15, 15, 0],
                              transition: { duration: 1, repeat: Infinity, repeatDelay: 2 }
                            }}
                          ></motion.i>
                        </motion.div>
                        <div>
                          <motion.h6
                            className="mb-0"
                            whileHover={{ color: "#4CAF50", fontWeight: "bold" }}
                          >
                            رقم الهاتف
                          </motion.h6>
                          <motion.a
                            href="tel:+966123456789"
                            className="text-muted mb-0 text-decoration-none"
                            whileHover={{
                              color: "#4CAF50",
                              textDecoration: "underline"
                            }}
                          >
                            +966 123 456 789
                          </motion.a>
                        </div>
                      </motion.div>
                    </div>

                    {isAuthenticated && (
                      <>
                        <div className="d-flex justify-content-between align-items-center mt-4 mb-3 flex-wrap gap-2">
                          <h5 className="mb-0">روابط التواصل الاجتماعي</h5>
                          {socialSaveStatus === 'saving' && (
                            <small className="text-muted">
                              <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                              جاري الحفظ التلقائي...
                            </small>
                          )}
                          {socialSaveStatus === 'saved' && (
                            <small className="text-success fw-medium">
                              <i className="bi bi-check2-circle me-1"></i>
                              تم الحفظ تلقائياً
                            </small>
                          )}
                          {socialSaveStatus === 'error' && (
                            <small className="text-danger fw-medium">
                              <i className="bi bi-exclamation-circle me-1"></i>
                              تعذر الحفظ التلقائي
                            </small>
                          )}
                        </div>
                        <p className="text-muted small mb-3">أضف روابط حساباتك على وسائل التواصل الاجتماعي ليتمكن الآخرون من التواصل معك (تُحفظ تلقائياً)</p>

                        <Form onSubmit={handleSaveSocialLinks}>
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5 }
                            }}
                          >
                            <Form.Group className="mb-2">
                              <div className="input-group">
                                <motion.span
                                  className="input-group-text"
                                  style={{
                                    background: 'linear-gradient(145deg, #25D366, #128C7E)',
                                    color: 'white'
                                  }}
                                  whileHover={{
                                    scale: 1.1,
                                    boxShadow: "0 0 10px rgba(37, 211, 102, 0.5)"
                                  }}
                                  whileTap={{ scale: 0.95 }}
                                  animate={{
                                    boxShadow: [
                                      "0 0 0 rgba(37, 211, 102, 0)",
                                      "0 0 10px rgba(37, 211, 102, 0.5)",
                                      "0 0 0 rgba(37, 211, 102, 0)"
                                    ],
                                    transition: { duration: 3, repeat: Infinity }
                                  }}
                                >
                                  <motion.i
                                    className="bi bi-whatsapp"
                                    animate={{
                                      rotate: [0, 10, -10, 10, 0],
                                      transition: { duration: 2, repeat: Infinity, repeatDelay: 1 }
                                    }}
                                  ></motion.i>
                                </motion.span>
                                <motion.div
                                  style={{ flex: 1 }}
                                  whileHover={{
                                    boxShadow: "0 0 10px rgba(37, 211, 102, 0.3)"
                                  }}
                                >
                                  <Form.Control
                                    type="text"
                                    name="whatsapp"
                                    value={socialLinks.whatsapp}
                                    onChange={handleSocialChange}
                                    placeholder="رقم الواتساب (مع رمز الدولة)"
                                    style={{ borderColor: socialLinks.whatsapp ? '#25D366' : '' }}
                                  />
                                </motion.div>
                              </div>
                            </Form.Group>
                          </motion.div>

                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5, delay: 0.1 }
                            }}
                          >
                            <Form.Group className="mb-2">
                              <div className="input-group">
                                <motion.span
                                  className="input-group-text"
                                  style={{
                                    background: 'linear-gradient(145deg, #0088cc, #0077b5)',
                                    color: 'white'
                                  }}
                                  whileHover={{
                                    scale: 1.1,
                                    boxShadow: "0 0 10px rgba(0, 136, 204, 0.5)"
                                  }}
                                  whileTap={{ scale: 0.95 }}
                                  animate={{
                                    boxShadow: [
                                      "0 0 0 rgba(0, 136, 204, 0)",
                                      "0 0 10px rgba(0, 136, 204, 0.5)",
                                      "0 0 0 rgba(0, 136, 204, 0)"
                                    ],
                                    transition: { duration: 3, repeat: Infinity, delay: 0.5 }
                                  }}
                                >
                                  <motion.i
                                    className="bi bi-telegram"
                                    animate={{
                                      rotate: [0, 10, -10, 10, 0],
                                      transition: { duration: 2, repeat: Infinity, repeatDelay: 1.2 }
                                    }}
                                  ></motion.i>
                                </motion.span>
                                <motion.div
                                  style={{ flex: 1 }}
                                  whileHover={{
                                    boxShadow: "0 0 10px rgba(0, 136, 204, 0.3)"
                                  }}
                                >
                                  <Form.Control
                                    type="text"
                                    name="telegram"
                                    value={socialLinks.telegram}
                                    onChange={handleSocialChange}
                                    placeholder="معرف تيليجرام"
                                    style={{ borderColor: socialLinks.telegram ? '#0088cc' : '' }}
                                  />
                                </motion.div>
                              </div>
                            </Form.Group>
                          </motion.div>

                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5, delay: 0.2 }
                            }}
                          >
                            <Form.Group className="mb-2">
                              <div className="input-group">
                                <motion.span
                                  className="input-group-text"
                                  style={{
                                    background: 'linear-gradient(145deg, #1DA1F2, #14171A)',
                                    color: 'white'
                                  }}
                                  whileHover={{
                                    scale: 1.1,
                                    boxShadow: "0 0 10px rgba(29, 161, 242, 0.5)"
                                  }}
                                  whileTap={{ scale: 0.95 }}
                                  animate={{
                                    boxShadow: [
                                      "0 0 0 rgba(29, 161, 242, 0)",
                                      "0 0 10px rgba(29, 161, 242, 0.5)",
                                      "0 0 0 rgba(29, 161, 242, 0)"
                                    ],
                                    transition: { duration: 3, repeat: Infinity, delay: 1 }
                                  }}
                                >
                                  <motion.i
                                    className="bi bi-twitter-x"
                                    animate={{
                                      rotate: [0, 10, -10, 10, 0],
                                      transition: { duration: 2, repeat: Infinity, repeatDelay: 1.4 }
                                    }}
                                  ></motion.i>
                                </motion.span>
                                <motion.div
                                  style={{ flex: 1 }}
                                  whileHover={{
                                    boxShadow: "0 0 10px rgba(29, 161, 242, 0.3)"
                                  }}
                                >
                                  <Form.Control
                                    type="text"
                                    name="twitter"
                                    value={socialLinks.twitter}
                                    onChange={handleSocialChange}
                                    placeholder="معرف تويتر"
                                    style={{ borderColor: socialLinks.twitter ? '#1DA1F2' : '' }}
                                  />
                                </motion.div>
                              </div>
                            </Form.Group>
                          </motion.div>

                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5, delay: 0.3 }
                            }}
                          >
                            <Form.Group className="mb-2">
                              <div className="input-group">
                                <motion.span
                                  className="input-group-text"
                                  style={{
                                    background: 'linear-gradient(145deg, #1877F2, #166FE5)',
                                    color: 'white'
                                  }}
                                  whileHover={{
                                    scale: 1.1,
                                    boxShadow: "0 0 10px rgba(24, 119, 242, 0.5)"
                                  }}
                                  whileTap={{ scale: 0.95 }}
                                  animate={{
                                    boxShadow: [
                                      "0 0 0 rgba(24, 119, 242, 0)",
                                      "0 0 10px rgba(24, 119, 242, 0.5)",
                                      "0 0 0 rgba(24, 119, 242, 0)"
                                    ],
                                    transition: { duration: 3, repeat: Infinity, delay: 1.5 }
                                  }}
                                >
                                  <motion.i
                                    className="bi bi-facebook"
                                    animate={{
                                      rotate: [0, 10, -10, 10, 0],
                                      transition: { duration: 2, repeat: Infinity, repeatDelay: 1.6 }
                                    }}
                                  ></motion.i>
                                </motion.span>
                                <motion.div
                                  style={{ flex: 1 }}
                                  whileHover={{
                                    boxShadow: "0 0 10px rgba(24, 119, 242, 0.3)"
                                  }}
                                >
                                  <Form.Control
                                    type="text"
                                    name="facebook"
                                    value={socialLinks.facebook}
                                    onChange={handleSocialChange}
                                    placeholder="رابط فيسبوك"
                                    style={{ borderColor: socialLinks.facebook ? '#1877F2' : '' }}
                                  />
                                </motion.div>
                              </div>
                            </Form.Group>
                          </motion.div>

                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5, delay: 0.4 }
                            }}
                          >
                            <Form.Group className="mb-3">
                              <div className="input-group">
                                <motion.span
                                  className="input-group-text"
                                  style={{
                                    background: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)',
                                    color: 'white'
                                  }}
                                  whileHover={{
                                    scale: 1.1,
                                    boxShadow: "0 0 10px rgba(225, 48, 108, 0.5)"
                                  }}
                                  whileTap={{ scale: 0.95 }}
                                  animate={{
                                    boxShadow: [
                                      "0 0 0 rgba(225, 48, 108, 0)",
                                      "0 0 10px rgba(225, 48, 108, 0.5)",
                                      "0 0 0 rgba(225, 48, 108, 0)"
                                    ],
                                    transition: { duration: 3, repeat: Infinity, delay: 2 }
                                  }}
                                >
                                  <motion.i
                                    className="bi bi-instagram"
                                    animate={{
                                      rotate: [0, 10, -10, 10, 0],
                                      transition: { duration: 2, repeat: Infinity, repeatDelay: 1.8 }
                                    }}
                                  ></motion.i>
                                </motion.span>
                                <motion.div
                                  style={{ flex: 1 }}
                                  whileHover={{
                                    boxShadow: "0 0 10px rgba(225, 48, 108, 0.3)"
                                  }}
                                >
                                  <Form.Control
                                    type="text"
                                    name="instagram"
                                    value={socialLinks.instagram}
                                    onChange={handleSocialChange}
                                    placeholder="معرف انستغرام"
                                    style={{ borderColor: socialLinks.instagram ? '#E1306C' : '' }}
                                  />
                                </motion.div>
                              </div>
                            </Form.Group>
                          </motion.div>

                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.5, delay: 0.5 }
                            }}
                          >
                            <motion.button
                              type="button"
                              className="btn w-100"
                              style={{
                                background: 'linear-gradient(145deg, #4CAF50, #1e7b3a)',
                                color: 'white',
                                border: 'none',
                                position: 'relative',
                                overflow: 'hidden'
                              }}
                              whileHover={{
                                scale: 1.05,
                                boxShadow: "0 5px 15px rgba(76, 175, 80, 0.4)"
                              }}
                              whileTap={{ scale: 0.95 }}
                              onClick={handleSaveSocialLinks}
                            >
                              <motion.span
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  left: 0,
                                  width: '100%',
                                  height: '100%',
                                  background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent)',
                                  transform: 'translateX(-100%)'
                                }}
                                animate={{
                                  translateX: ['100%', '-100%'],
                                  transition: { duration: 2, repeat: Infinity, repeatDelay: 1 }
                                }}
                              />
                              <motion.i
                                className="bi bi-save me-2"
                                animate={{
                                  rotate: [0, 10, -10, 10, 0],
                                  transition: { duration: 1, repeat: Infinity, repeatDelay: 2 }
                                }}
                              ></motion.i>
                              حفظ روابط التواصل
                            </motion.button>
                          </motion.div>
                        </Form>
                      </>
                    )}

                    {!isAuthenticated && (
                      <div className="text-center mt-4">
                        <p className="mb-2">قم بتسجيل الدخول لإضافة روابط التواصل الاجتماعي الخاصة بك</p>
                        <Link to="/login" className="btn btn-outline-success">
                          <i className="bi bi-box-arrow-in-right me-2"></i>
                          تسجيل الدخول
                        </Link>
                      </div>
                    )}
                  </Card.Body>
                </Card>
              </FadeInUp>
            </Col>
          </Row>
        </Col>
      </Row>
    </Container>
  );
};

export default Contact;
