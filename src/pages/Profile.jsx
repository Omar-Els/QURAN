import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Container, Row, Col, Card, Badge, ListGroup, Button } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { getUserProfile } from '../services/firestoreService';

const Profile = () => {
  const { user } = useSelector((state) => state.auth);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchUserData = async () => {
      setLoading(true);
      try {
        if (user?.id) {
          const remoteProfile = await getUserProfile(user.id);
          if (active) {
            setUserData(remoteProfile || user);
          }
        }
      } catch (error) {
        console.error('Error fetching profile from Firestore:', error);
        if (active && user) {
          setUserData(user);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchUserData();
    return () => { active = false; };
  }, [user]);

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">جاري التحميل...</span>
        </div>
      </Container>
    );
  }

  if (!userData) {
    return (
      <Container className="py-5 text-center">
        <h3>لم يتم العثور على بيانات المستخدم</h3>
        <p>يرجى تسجيل الدخول لعرض الملف الشخصي</p>
        <Button as={Link} to="/login" variant="primary">
          تسجيل الدخول
        </Button>
      </Container>
    );
  }

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="mb-4">الملف الشخصي</h2>

        <Row>
          <Col lg={4} className="mb-4">
            <Card className="profile-card">
              <Card.Body className="text-center">
                <div className="profile-avatar mb-3">
                  {userData.profileImage ? (
                    <img
                      src={userData.profileImage}
                      alt={userData.name}
                      className="profile-image"
                    />
                  ) : (
                    <i className="bi bi-person-circle" style={{ fontSize: '5rem', color: '#194825' }}></i>
                  )}
                </div>
                <h3 className="mb-2">{userData.name}</h3>
                <p className="text-muted mb-3">{userData.position || 'لا يوجد منصب'}</p>

                {/* Social Media Links */}
                <div className="social-links justify-content-center mt-3">
                  {userData.whatsapp && (
                    <motion.a
                      href={`https://wa.me/${userData.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link whatsapp"
                      whileHover={{
                        scale: 1.2,
                        boxShadow: "0 0 15px rgba(37, 211, 102, 0.7)",
                        y: -5
                      }}
                      whileTap={{ scale: 0.9 }}
                      initial={{ scale: 0 }}
                      animate={{
                        scale: 1,
                        transition: { type: "spring", stiffness: 400, damping: 10 }
                      }}
                    >
                      <motion.i
                        className="bi bi-whatsapp"
                        animate={{
                          rotate: [0, 10, -10, 10, 0],
                          transition: { duration: 2, repeat: Infinity, repeatDelay: 1 }
                        }}
                      ></motion.i>
                    </motion.a>
                  )}
                  {userData.telegram && (
                    <motion.a
                      href={`https://t.me/${userData.telegram}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link telegram"
                      whileHover={{
                        scale: 1.2,
                        boxShadow: "0 0 15px rgba(0, 136, 204, 0.7)",
                        y: -5
                      }}
                      whileTap={{ scale: 0.9 }}
                      initial={{ scale: 0 }}
                      animate={{
                        scale: 1,
                        transition: { type: "spring", stiffness: 400, damping: 10, delay: 0.1 }
                      }}
                    >
                      <motion.i
                        className="bi bi-telegram"
                        animate={{
                          rotate: [0, 10, -10, 10, 0],
                          transition: { duration: 2, repeat: Infinity, repeatDelay: 1.2 }
                        }}
                      ></motion.i>
                    </motion.a>
                  )}
                  {userData.twitter && (
                    <motion.a
                      href={`https://twitter.com/${userData.twitter}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link twitter"
                      whileHover={{
                        scale: 1.2,
                        boxShadow: "0 0 15px rgba(29, 161, 242, 0.7)",
                        y: -5
                      }}
                      whileTap={{ scale: 0.9 }}
                      initial={{ scale: 0 }}
                      animate={{
                        scale: 1,
                        transition: { type: "spring", stiffness: 400, damping: 10, delay: 0.2 }
                      }}
                    >
                      <motion.i
                        className="bi bi-twitter-x"
                        animate={{
                          rotate: [0, 10, -10, 10, 0],
                          transition: { duration: 2, repeat: Infinity, repeatDelay: 1.4 }
                        }}
                      ></motion.i>
                    </motion.a>
                  )}
                  {userData.facebook && (
                    <motion.a
                      href={userData.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link facebook"
                      whileHover={{
                        scale: 1.2,
                        boxShadow: "0 0 15px rgba(24, 119, 242, 0.7)",
                        y: -5
                      }}
                      whileTap={{ scale: 0.9 }}
                      initial={{ scale: 0 }}
                      animate={{
                        scale: 1,
                        transition: { type: "spring", stiffness: 400, damping: 10, delay: 0.3 }
                      }}
                    >
                      <motion.i
                        className="bi bi-facebook"
                        animate={{
                          rotate: [0, 10, -10, 10, 0],
                          transition: { duration: 2, repeat: Infinity, repeatDelay: 1.6 }
                        }}
                      ></motion.i>
                    </motion.a>
                  )}
                  {userData.instagram && (
                    <motion.a
                      href={`https://instagram.com/${userData.instagram}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link instagram"
                      whileHover={{
                        scale: 1.2,
                        boxShadow: "0 0 15px rgba(225, 48, 108, 0.7)",
                        y: -5
                      }}
                      whileTap={{ scale: 0.9 }}
                      initial={{ scale: 0 }}
                      animate={{
                        scale: 1,
                        transition: { type: "spring", stiffness: 400, damping: 10, delay: 0.4 }
                      }}
                    >
                      <motion.i
                        className="bi bi-instagram"
                        animate={{
                          rotate: [0, 10, -10, 10, 0],
                          transition: { duration: 2, repeat: Infinity, repeatDelay: 1.8 }
                        }}
                      ></motion.i>
                    </motion.a>
                  )}

                  {!userData.whatsapp && !userData.telegram && !userData.twitter && !userData.facebook && !userData.instagram && (
                    <motion.p
                      className="text-muted small mt-2"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.5 }
                      }}
                      whileHover={{ color: "#194825" }}
                    >
                      <motion.i
                        className="bi bi-info-circle me-1"
                        animate={{
                          scale: [1, 1.2, 1],
                          transition: { duration: 2, repeat: Infinity }
                        }}
                      ></motion.i>
                      لم يتم إضافة روابط التواصل الاجتماعي. يمكنك إضافتها من صفحة <motion.span
                        whileHover={{
                          color: "#194825",
                          fontWeight: "bold",
                          textDecoration: "underline"
                        }}
                      ><Link to="/contact">تواصل معنا</Link></motion.span>
                    </motion.p>
                  )}
                </div>

                <Badge
                  bg={userData.role === 'admin' ? 'danger' : userData.role === 'teacher' ? 'success' : 'primary'}
                  className="me-2 mb-3"
                >
                  {userData.role === 'admin'
                    ? 'مدير النظام'
                    : userData.role === 'teacher'
                      ? 'محفظ قرآن كريم'
                      : 'طالب تحفيظ'}
                </Badge>

                {userData.age && (
                  <Badge bg="secondary" className="me-2 mb-3">
                    العمر: {userData.age} سنة
                  </Badge>
                )}

                <div className="mt-3">
                  <Button as={Link} to="/settings" variant="outline-primary" size="sm" className="me-2">
                    <i className="bi bi-pencil-square me-1"></i>
                    تعديل الملف الشخصي
                  </Button>
                </div>
              </Card.Body>
            </Card>

            <Card className="mt-4">
              <Card.Header>معلومات الاتصال</Card.Header>
              <ListGroup variant="flush">
                <ListGroup.Item>
                  <i className="bi bi-envelope me-2 text-primary"></i>
                  {userData.email}
                </ListGroup.Item>
                {userData.phone && (
                  <ListGroup.Item>
                    <i className="bi bi-telephone me-2 text-primary"></i>
                    {userData.phone}
                  </ListGroup.Item>
                )}
                {userData.role === 'student' && userData.teacherName && (
                  <ListGroup.Item>
                    <i className="bi bi-person-badge me-2 text-success"></i>
                    المحفظ المسؤول: {userData.teacherName}
                  </ListGroup.Item>
                )}
              </ListGroup>
            </Card>
          </Col>

          <Col lg={8}>
            <Card className="mb-4">
              <Card.Header>نبذة شخصية</Card.Header>
              <Card.Body>
                <p>{userData.bio || 'لا توجد نبذة شخصية'}</p>
              </Card.Body>
            </Card>

            <Card className="mb-4">
              <Card.Header>معلومات الحساب</Card.Header>
              <ListGroup variant="flush">
                <ListGroup.Item>
                  <span className="text-muted me-2">تاريخ الإنشاء:</span>
                  {userData.createdAt && !Number.isNaN(new Date(userData.createdAt).getTime())
                    ? new Date(userData.createdAt).toLocaleString()
                    : (userData.lastLogin && !Number.isNaN(new Date(userData.lastLogin).getTime())
                      ? new Date(userData.lastLogin).toLocaleString()
                      : 'غير محدد')}
                </ListGroup.Item>
                <ListGroup.Item>
                  <span className="text-muted me-2">آخر تحديث:</span>
                  {userData.updatedAt && !Number.isNaN(new Date(userData.updatedAt).getTime())
                    ? new Date(userData.updatedAt).toLocaleString()
                    : 'لا يوجد'}
                </ListGroup.Item>
                <ListGroup.Item>
                  <span className="text-muted me-2">آخر تسجيل دخول:</span>
                  {userData.lastLogin && !Number.isNaN(new Date(userData.lastLogin).getTime())
                    ? new Date(userData.lastLogin).toLocaleString()
                    : 'لا يوجد'}
                </ListGroup.Item>
              </ListGroup>
            </Card>
          </Col>
        </Row>
      </motion.div>
    </Container>
  );
};

export default Profile;
