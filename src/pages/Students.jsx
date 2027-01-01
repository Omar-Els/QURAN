import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Table, Form, Modal, Badge, Alert, Spinner } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  FadeInUp,
  GradientText,
  HoverElement
} from '../components/animations/AnimationUtils';
import {
  subscribeStudents,
  subscribeTeachers,
  saveStudent,
  deleteStudentCascade,
} from '../services/firestoreService';
import { createStudentAccount } from '../services/authService';
import { getEffectiveRole } from '../features/auth/authSlice';
import {
  pickPhoneFromContacts,
  cleanPhoneNumber,
  compressImageFile,
} from '../utils/mobileHelpers';
import AccessRequestsPanel from '../components/AccessRequestsPanel';

const Students = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const isRealAdmin = user?.role === 'admin';

  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState('all');

  useEffect(() => {
    const ready = { students: false, teachers: false };
    const markReady = (key) => {
      ready[key] = true;
      if (ready.students && ready.teachers) {
        setLoading(false);
      }
    };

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

    return () => {
      unsubStudents();
      unsubTeachers();
    };
  }, []);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    age: '',
    level: '',
    memorizedParts: 0,
    teacherId: '',
    profileImage: null,
    grantLoginAccess: false,
    loginEmail: '',
    loginPassword: '',
  });

  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formFeedback, setFormFeedback] = useState({ type: '', message: '' });

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedStudent(null);
    setFormFeedback({ type: '', message: '' });
    setSaving(false);
    setFormData({
      name: '',
      phone: '',
      age: '',
      level: '',
      memorizedParts: 0,
      teacherId: effectiveRole === 'teacher' && !isRealAdmin ? user?.id || '' : '',
      profileImage: null,
      grantLoginAccess: false,
      loginEmail: '',
      loginPassword: '',
    });
    setImagePreview(null);
  };

  const handleShowAddModal = () => {
    setModalMode('add');
    setFormFeedback({ type: '', message: '' });
    setFormData({
      name: '',
      phone: '',
      age: '',
      level: '',
      memorizedParts: 0,
      teacherId: effectiveRole === 'teacher' && !isRealAdmin ? user?.id || '' : '',
      profileImage: null,
      grantLoginAccess: false,
      loginEmail: '',
      loginPassword: '',
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handlePickContact = async () => {
    setFormFeedback({ type: '', message: '' });
    const result = await pickPhoneFromContacts();
    if (result.cancelled) return;
    if (result.phone) {
      setFormData((prev) => ({
        ...prev,
        phone: result.phone,
        name: !prev.name.trim() && result.name ? result.name : prev.name,
      }));
      setFormFeedback({
        type: 'success',
        message: `تم استيراد رقم الهاتف (${result.phone}) من جهات اتصال الموبايل.`,
      });
    } else if (result.message) {
      setFormFeedback({
        type: result.supported ? 'warning' : 'info',
        message: result.message,
      });
    }
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormFeedback({ type: '', message: '' });
    try {
      const compressed = await compressImageFile(file, { maxDimension: 480, quality: 0.78 });
      setFormData((prev) => ({
        ...prev,
        profileImage: compressed,
      }));
      setImagePreview(compressed);
    } catch (error) {
      console.error('Error compressing student image:', error);
      setFormFeedback({
        type: 'warning',
        message: 'تعذر معالجة الصورة المختارة. يرجى اختيار صورة أخرى.',
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormFeedback({ type: '', message: '' });

    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormFeedback({ type: 'warning', message: 'يرجى إدخال اسم الطالب.' });
      return;
    }

    const cleanedPhone = cleanPhoneNumber(formData.phone);
    const now = new Date().toISOString();
    const memorizedParts = formData.memorizedParts
      ? Math.min(30, Math.max(0, parseInt(formData.memorizedParts, 10) || 0))
      : 0;
    const calculatedProgress = Math.round((memorizedParts / 30) * 100);

    let resolvedTeacherId = formData.teacherId || '';
    let resolvedTeacherName = '';
    if (effectiveRole === 'teacher' && !isRealAdmin) {
      resolvedTeacherId = user?.id || '';
      resolvedTeacherName = user?.name || '';
    } else if (resolvedTeacherId) {
      const matchedTeacher = teachers.find((tr) => String(tr.id) === String(resolvedTeacherId));
      resolvedTeacherName = matchedTeacher?.name || '';
    }

    setSaving(true);
    try {
      if (modalMode === 'add') {
        if (formData.grantLoginAccess) {
          if (!formData.loginEmail.trim() || !formData.loginPassword.trim() || formData.loginPassword.length < 6) {
            setFormFeedback({
              type: 'warning',
              message: 'يرجى إدخال بريد إلكتروني صالح وكلمة مرور من 6 أحرف على الأقل لمنح الطالب صلاحية الدخول.',
            });
            setSaving(false);
            return;
          }
          await createStudentAccount({
            name: trimmedName,
            email: formData.loginEmail,
            password: formData.loginPassword,
            phone: cleanedPhone,
            age: formData.age,
            level: formData.level || 'مبتدئ',
            memorizedParts,
            teacherId: resolvedTeacherId,
            teacherName: resolvedTeacherName,
            profileImage: formData.profileImage,
            approver: user,
          });
        } else {
          const newStudent = {
            id: Date.now().toString(),
            name: trimmedName,
            phone: cleanedPhone,
            age: formData.age ? parseInt(formData.age, 10) : '',
            level: formData.level || 'مبتدئ',
            memorizedParts,
            progress: calculatedProgress,
            teacherId: resolvedTeacherId,
            teacherName: resolvedTeacherName,
            lastSession: '-',
            nextSession: '-',
            joinDate: new Date().toISOString().split('T')[0],
            profileImage: formData.profileImage,
            createdAt: now,
            updatedAt: now,
          };

          await saveStudent(newStudent);
        }
      } else {
        const updatedStudent = {
          ...selectedStudent,
          name: trimmedName,
          phone: cleanedPhone,
          age: formData.age ? parseInt(formData.age, 10) : '',
          level: formData.level || 'مبتدئ',
          memorizedParts,
          progress: calculatedProgress,
          teacherId: resolvedTeacherId,
          teacherName: resolvedTeacherName,
          profileImage: formData.profileImage,
          updatedAt: now,
        };

        await saveStudent(updatedStudent);
      }
      handleCloseModal();
    } catch (error) {
      console.error('Error saving student to Firestore:', error);
      if (error?.message === 'EMAIL_IN_USE') {
        setFormFeedback({ type: 'danger', message: 'البريد الإلكتروني مستخدم بالفعل لحساب آخر.' });
      } else {
        setFormFeedback({
          type: 'danger',
          message: 'حدث خطأ أثناء حفظ بيانات الطالب في قاعدة البيانات. يرجى المحاولة مرة أخرى.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm(t('common.confirm'))) {
      try {
        await deleteStudentCascade(id);

        // تحديث Redux store
        try {
          dispatch({ type: 'students/deleteStudentSuccess', payload: id });
          dispatch({ type: 'schedule/deleteSessionsByStudentId', payload: id });
          dispatch({ type: 'review/deleteReviewsByStudentId', payload: id });
          dispatch({ type: 'competitions/removeStudentFromCompetitions', payload: id });
        } catch (error) {
          console.error('Error updating Redux store:', error);
        }

        alert('تم حذف الطالب وجميع بياناته بنجاح');
      } catch (error) {
        console.error('Error deleting student from Firestore:', error);
        alert('حدث خطأ أثناء حذف الطالب من قاعدة البيانات');
      }
    }
  };

  const isTeacherPreviewFallback =
    effectiveRole === 'teacher' &&
    isRealAdmin &&
    !students.some((s) => String(s.teacherId) === String(user?.id));

  const roleScopedStudents =
    effectiveRole === 'teacher' && !isTeacherPreviewFallback
      ? students.filter((s) => String(s.teacherId) === String(user?.id))
      : students;

  const filteredStudents = roleScopedStudents.filter(student => {
    const matchesSearch =
      (student.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (student.phone || '').includes(searchTerm) ||
      (student.level && student.level.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (student.teacherName && student.teacherName.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;

    if (effectiveRole === 'admin' && teacherFilter !== 'all') {
      if (teacherFilter === 'unassigned') return !student.teacherId;
      return String(student.teacherId) === String(teacherFilter);
    }

    return true;
  });

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <GradientText element="h2" className="mb-0">
              {effectiveRole === 'teacher' ? 'طلابي' : t('nav.students')}
            </GradientText>
            {effectiveRole === 'teacher' && !isTeacherPreviewFallback && (
              <small className="text-muted">يُعرض هنا الطلاب المسجلون تحت إشرافك فقط</small>
            )}
          </div>
          <HoverElement>
            <motion.div whileTap={{ scale: 0.95 }}>
              <Button variant="primary" onClick={handleShowAddModal}>
                <motion.i
                  className="bi bi-plus-circle me-2"
                  animate={{ rotate: [0, 180, 360] }}
                  transition={{ duration: 2, repeat: Infinity, repeatType: "loop", ease: "linear" }}
                ></motion.i>
                {t('students.addStudent')}
              </Button>
            </motion.div>
          </HoverElement>
        </div>

        {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
          <AccessRequestsPanel
            mode={effectiveRole === 'admin' ? 'admin' : 'teacher'}
            currentUser={user}
            teachers={teachers}
          />
        )}

        <FadeInUp delay={0.2}>
          <Card className="mb-4 shadow-sm">
            <Card.Body>
              <Form onSubmit={(e) => e.preventDefault()}>
                <Row className="g-3">
                  <Col md={effectiveRole === 'admin' ? 8 : 12}>
                    <Form.Control
                      type="text"
                      placeholder={t('students.search')}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="border-primary"
                    />
                  </Col>
                  {effectiveRole === 'admin' && (
                    <Col md={4}>
                      <Form.Select
                        value={teacherFilter}
                        onChange={(e) => setTeacherFilter(e.target.value)}
                        className="border-success"
                      >
                        <option value="all">جميع المحفظين ({students.length})</option>
                        <option value="unassigned">
                          بدون محفظ ({students.filter((s) => !s.teacherId).length})
                        </option>
                        {teachers.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            المحفظ: {tr.name}
                          </option>
                        ))}
                      </Form.Select>
                    </Col>
                  )}
                </Row>
              </Form>
            </Card.Body>
          </Card>
        </FadeInUp>

        <FadeInUp delay={0.3}>
          <Card className="shadow-sm">
            <Card.Body>
              <Table responsive hover>
                <thead>
                  <tr>
                    <th className="fw-bold">{t('students.name')}</th>
                    <th className="fw-bold">المحفظ المسؤول</th>
                    <th className="fw-bold">{t('students.phone')}</th>
                    <th className="fw-bold">العمر</th>
                    <th className="fw-bold">المستوى</th>
                    <th className="fw-bold">الأجزاء المحفوظة</th>
                    <th className="fw-bold">{t('students.progress')}</th>
                    <th className="fw-bold">{t('students.lastSession')}</th>
                    <th className="fw-bold">{t('students.nextSession')}</th>
                    <th className="fw-bold">{t('common.edit')}</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="10" className="text-center py-5">
                      <div className="spinner-border text-success" role="status">
                        <span className="visually-hidden">{t('common.loading')}</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredStudents.length > 0 ? (
                  filteredStudents.map(student => {
                    const studentProgress = student.progress > 0
                      ? student.progress
                      : Math.round(((student.memorizedParts || 0) / 30) * 100);
                    return (
                    <motion.tr
                      key={student.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: 0.1 * filteredStudents.indexOf(student) }}
                      whileHover={{
                        backgroundColor: "rgba(76, 175, 80, 0.05)",
                        transition: { duration: 0.2 }
                      }}
                    >
                      <td className="fw-medium">
                        <motion.div
                          whileHover={{ scale: 1.05 }}
                          className="position-relative custom-tooltip d-flex align-items-center"
                          data-tooltip="انقر لعرض تفاصيل الطالب"
                        >
                          {student.profileImage ? (
                            <div className="student-table-image me-2">
                              <img src={student.profileImage} alt={student.name} />
                            </div>
                          ) : (
                            <div className="student-table-image-placeholder me-2">
                              <i className="bi bi-person-circle"></i>
                            </div>
                          )}
                          <Link
                            to={`/students/${student.id}`}
                            className="text-decoration-none text-primary"
                          >
                            {student.name}
                          </Link>
                        </motion.div>
                      </td>
                      <td className="fw-medium">
                        {student.teacherName ? (
                          <Badge bg="success">{student.teacherName}</Badge>
                        ) : (
                          <Badge bg="warning" text="dark">غير معيّن</Badge>
                        )}
                      </td>
                      <td className="fw-medium" dir="ltr">{student.phone || '-'}</td>
                      <td className="fw-medium">
                        {student.age ? (
                          <span className="badge bg-secondary">
                            <i className="bi bi-person-badge me-1"></i>
                            {student.age} سنة
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="fw-medium">
                        {student.level ? (
                          <span className="badge bg-info text-dark">
                            {student.level}
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="fw-medium">
                        {student.memorizedParts !== undefined ? (
                          <div className="d-flex align-items-center">
                            <span className="badge bg-success me-2">
                              {student.memorizedParts} {student.memorizedParts === 1 ? 'جزء' : 'أجزاء'}
                            </span>
                            <div className="progress flex-grow-1" style={{ height: '8px', width: '60px' }}>
                              <div
                                className="progress-bar bg-success"
                                role="progressbar"
                                style={{ width: `${(student.memorizedParts / 30) * 100}%` }}
                                aria-valuenow={student.memorizedParts}
                                aria-valuemin="0"
                                aria-valuemax="30"
                              ></div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: "100%" }}
                          transition={{ duration: 0.5, delay: 0.2 * filteredStudents.indexOf(student) }}
                        >
                          <div className="progress" style={{ height: '10px' }}>
                            <motion.div
                              className="progress-bar bg-success"
                              role="progressbar"
                              style={{ width: `${studentProgress}%` }}
                              aria-valuenow={studentProgress}
                              aria-valuemin="0"
                              aria-valuemax="100"
                              initial={{ width: 0 }}
                              animate={{ width: `${studentProgress}%` }}
                              transition={{ duration: 1, delay: 0.3 * filteredStudents.indexOf(student) }}
                            ></motion.div>
                          </div>
                          <motion.small
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.5, delay: 0.4 * filteredStudents.indexOf(student) }}
                            className="fw-medium"
                          >
                            {studentProgress}%
                          </motion.small>
                        </motion.div>
                      </td>
                      <td className="fw-medium">{student.lastSession}</td>
                      <td className="fw-medium">{student.nextSession}</td>
                      <td>
                        <div className="d-flex">
                          <motion.div
                            whileHover={{ scale: 1.2, rotate: 5 }}
                            whileTap={{ scale: 0.9 }}
                            className="me-2 custom-tooltip"
                            data-tooltip="عرض تفاصيل الطالب"
                          >
                            <Button
                              variant="outline-info"
                              size="sm"
                              as={Link}
                              to={`/students/${student.id}`}
                              className="rounded-circle"
                            >
                              <i className="bi bi-eye"></i>
                            </Button>
                          </motion.div>
                          <motion.div
                            whileHover={{ scale: 1.2, rotate: 5 }}
                            whileTap={{ scale: 0.9 }}
                            className="me-2 custom-tooltip"
                            data-tooltip="تعديل بيانات الطالب"
                          >
                            <Button
                              variant="outline-primary"
                              size="sm"
                              as={Link}
                              to={`/students/edit/${student.id}`}
                              className="rounded-circle"
                            >
                              <i className="bi bi-pencil"></i>
                            </Button>
                          </motion.div>
                          <motion.div
                            whileHover={{ scale: 1.2, rotate: 5 }}
                            whileTap={{ scale: 0.9 }}
                            className="custom-tooltip"
                            data-tooltip="حذف الطالب"
                          >
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleDelete(student.id)}
                              className="rounded-circle"
                            >
                              <i className="bi bi-trash"></i>
                            </Button>
                          </motion.div>
                        </div>
                      </td>
                    </motion.tr>
                    );
                  })
                ) : (
                  <motion.tr
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <td colSpan="10" className="text-center py-5">
                      <motion.div
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                      >
                        <motion.i
                          className="bi bi-search fs-1 text-muted"
                          animate={{
                            rotate: [0, -10, 10, -10, 0],
                            scale: [1, 1.1, 1]
                          }}
                          transition={{
                            duration: 3,
                            repeat: Infinity,
                            repeatType: "reverse"
                          }}
                        ></motion.i>
                      </motion.div>
                      <motion.p
                        className="mt-3 fw-medium"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.4 }}
                      >
                        {t('common.noData')}
                      </motion.p>
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.6 }}
                      >
                        <Button
                          variant="outline-primary"
                          size="sm"
                          className="mt-2"
                          onClick={handleShowAddModal}
                        >
                          <i className="bi bi-plus-circle me-2"></i>
                          {t('students.addStudent')}
                        </Button>
                      </motion.div>
                    </td>
                  </motion.tr>
                )}
              </tbody>
            </Table>
          </Card.Body>
        </Card>
        </FadeInUp>

        {/* Add/Edit Student Modal */}
        <Modal show={showModal} onHide={handleCloseModal} centered backdrop="static">
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Modal.Header className="border-bottom-0 position-relative">
              <div className="w-100 text-center">
                <GradientText element="h5" className="mb-0">
                  {modalMode === 'add' ? t('students.addStudent') : t('students.editStudent')}
                </GradientText>
              </div>
              <Button
                variant="link"
                className="position-absolute top-0 end-0 text-secondary border-0 fs-4 p-2"
                onClick={handleCloseModal}
                style={{ backgroundColor: 'transparent', boxShadow: 'none' }}
              >
                <i className="bi bi-x"></i>
              </Button>
            </Modal.Header>
            <Modal.Body>
              {formFeedback.message && (
                <Alert
                  variant={formFeedback.type || 'info'}
                  dismissible
                  onClose={() => setFormFeedback({ type: '', message: '' })}
                  className="mb-3"
                >
                  {formFeedback.message}
                </Alert>
              )}

              {effectiveRole === 'teacher' && !isRealAdmin && (
                <Alert variant="success" className="py-2 small mb-3">
                  <i className="bi bi-person-badge-fill me-2"></i>
                  سيتم تسجيل الطالب تلقائياً تحت إشراف المحفظ: <strong>{user?.name}</strong>
                </Alert>
              )}

              <Form onSubmit={handleSubmit}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                >
                  <div className="text-center mb-4">
                    <div className="student-image-container mx-auto mb-3">
                      {imagePreview ? (
                        <img
                          src={imagePreview}
                          alt="صورة الطالب"
                          className="student-image-preview"
                        />
                      ) : (
                        <div className="student-image-placeholder">
                          <i className="bi bi-person-circle"></i>
                        </div>
                      )}
                    </div>
                    <Form.Group controlId="profileImage">
                      <Form.Label className="btn btn-outline-success btn-sm">
                        <i className="bi bi-camera me-2"></i>
                        {imagePreview ? 'تغيير الصورة' : 'إضافة صورة'}
                        <Form.Control
                          type="file"
                          accept="image/*"
                          onChange={handleImageChange}
                          style={{ display: 'none' }}
                        />
                      </Form.Label>
                      {imagePreview && (
                        <Button
                          variant="outline-danger"
                          size="sm"
                          className="ms-2"
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              profileImage: null
                            }));
                            setImagePreview(null);
                          }}
                        >
                          <i className="bi bi-trash me-1"></i>
                          حذف
                        </Button>
                      )}
                    </Form.Group>
                  </div>

                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium">
                      <i className="bi bi-person-fill me-1 text-success"></i>
                      اسم الطالب *
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-person"></i>
                        </span>
                        <Form.Control
                          type="text"
                          name="name"
                          value={formData.name}
                          onChange={handleChange}
                          required
                          className="border-success"
                          placeholder="أدخل اسم الطالب"
                        />
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      أدخل الاسم الكامل للطالب
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium d-flex align-items-center justify-content-between">
                      <span>
                        <i className="bi bi-telephone-fill me-1 text-success"></i>
                        رقم الهاتف <span className="text-muted small">(اختياري)</span>
                      </span>
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-telephone"></i>
                        </span>
                        <Form.Control
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          className="border-success"
                          placeholder="01xxxxxxxxx (أو اختر من الموبايل)"
                          dir="ltr"
                        />
                        <Button
                          type="button"
                          variant="outline-success"
                          onClick={handlePickContact}
                          title="اختيار رقم الهاتف من جهات اتصال الموبايل"
                        >
                          <i className="bi bi-person-lines-fill me-1"></i>
                          من الموبايل
                        </Button>
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      اختياري — يمكنك اختيار رقم الطالب أو ولي الأمر من جهات اتصال الموبايل أو كتابته مباشرةً
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.4 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium">
                      <i className="bi bi-calendar-date me-1 text-success"></i>
                      عمر الطالب
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-calendar-date"></i>
                        </span>
                        <Form.Control
                          type="number"
                          name="age"
                          value={formData.age}
                          onChange={handleChange}
                          min="3"
                          max="100"
                          className="border-success"
                          placeholder="أدخل عمر الطالب"
                        />
                        <span className="input-group-text bg-dark text-white">سنة</span>
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      أدخل عمر الطالب بالسنوات (من 3 إلى 100)
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.5 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium">
                      <i className="bi bi-bar-chart-fill me-1 text-success"></i>
                      مستوى الطالب
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-bar-chart"></i>
                        </span>
                        <Form.Select
                          name="level"
                          value={formData.level}
                          onChange={handleChange}
                          className="border-success"
                        >
                          <option value="">اختر المستوى</option>
                          <option value="مبتدئ">مبتدئ</option>
                          <option value="متوسط">متوسط</option>
                          <option value="متقدم">متقدم</option>
                        </Form.Select>
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      حدد مستوى الطالب في الحفظ والتجويد
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.6 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium">
                      <i className="bi bi-book-fill me-1 text-success"></i>
                      عدد الأجزاء المحفوظة
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-book"></i>
                        </span>
                        <Form.Control
                          type="number"
                          name="memorizedParts"
                          value={formData.memorizedParts}
                          onChange={handleChange}
                          min="0"
                          max="30"
                          className="border-success"
                          placeholder="أدخل عدد الأجزاء المحفوظة"
                        />
                        <span className="input-group-text bg-dark text-white">من 30 جزء</span>
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted mb-2">
                      <i className="bi bi-info-circle me-1"></i>
                      أدخل عدد أجزاء القرآن التي حفظها الطالب (من 0 إلى 30)
                    </Form.Text>
                    <div className="mt-2 p-2 border rounded bg-dark text-white">
                      <div className="d-flex align-items-center mb-1">
                        <span className="badge bg-success me-2">
                          {formData.memorizedParts} {formData.memorizedParts === 1 ? 'جزء' : 'أجزاء'}
                        </span>
                        <span className="text-white small ms-auto">
                          {((formData.memorizedParts / 30) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="progress" style={{ height: '10px' }}>
                        <div
                          className="progress-bar bg-success"
                          role="progressbar"
                          style={{ width: `${(formData.memorizedParts / 30) * 100}%` }}
                          aria-valuenow={formData.memorizedParts}
                          aria-valuemin="0"
                          aria-valuemax="30"
                        ></div>
                      </div>
                    </div>
                  </Form.Group>
                </motion.div>

                {isRealAdmin && (
                  <Form.Group className="mb-3">
                    <Form.Label className="fw-medium">
                      <i className="bi bi-person-badge-fill me-1 text-success"></i>
                      المحفظ المسؤول
                    </Form.Label>
                    <div className="input-group">
                      <span className="input-group-text bg-success text-white">
                        <i className="bi bi-person-badge"></i>
                      </span>
                      <Form.Select
                        name="teacherId"
                        value={formData.teacherId}
                        onChange={handleChange}
                        className="border-success"
                      >
                        <option value="">-- بدون محفظ (تعيين لاحقاً) --</option>
                        {teachers.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.name}
                          </option>
                        ))}
                      </Form.Select>
                    </div>
                  </Form.Group>
                )}

                {modalMode === 'add' && (
                  <div className="mb-3 p-3 rounded border bg-body-tertiary">
                    <Form.Check
                      type="switch"
                      id="grantLoginAccess"
                      name="grantLoginAccess"
                      checked={formData.grantLoginAccess}
                      onChange={handleChange}
                      label="منح الطالب صلاحية دخول مباشرة للموقع (إنشاء حساب طالب مفعّل)"
                      className="fw-semibold"
                    />
                    {formData.grantLoginAccess && (
                      <Row className="g-2 mt-2">
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label className="small">البريد الإلكتروني للطالب *</Form.Label>
                            <Form.Control
                              type="email"
                              name="loginEmail"
                              value={formData.loginEmail}
                              onChange={handleChange}
                              required
                              placeholder="student@example.com"
                            />
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label className="small">كلمة المرور *</Form.Label>
                            <Form.Control
                              type="password"
                              name="loginPassword"
                              value={formData.loginPassword}
                              onChange={handleChange}
                              required
                              minLength={6}
                              placeholder="6 أحرف على الأقل"
                            />
                          </Form.Group>
                        </Col>
                      </Row>
                    )}
                  </div>
                )}

                <motion.div
                  className="d-flex justify-content-end"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.7 }}
                >
                  <HoverElement>
                    <Button variant="secondary" className="me-2" onClick={handleCloseModal} disabled={saving}>
                      {t('common.cancel')}
                    </Button>
                  </HoverElement>
                  <HoverElement>
                    <Button variant="primary" type="submit" disabled={saving}>
                      {saving ? (
                        <>
                          <Spinner animation="border" size="sm" className="me-2" />
                          جاري الحفظ...
                        </>
                      ) : (
                        <>
                          <motion.i
                            className="bi bi-check-circle me-2"
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          ></motion.i>
                          {t('common.save')}
                        </>
                      )}
                    </Button>
                  </HoverElement>
                </motion.div>
              </Form>
            </Modal.Body>
          </motion.div>
        </Modal>
      </motion.div>
    </Container>
  );
};

export default Students;
