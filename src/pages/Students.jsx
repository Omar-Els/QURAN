import { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Table, Form, Modal, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  FadeIn,
  FadeInUp,
  GradientText,
  HoverElement
} from '../components/animations/AnimationUtils';

const Students = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  // استخدام localStorage لتخزين بيانات الطلاب
  const [students, setStudents] = useState(() => {
    const savedStudents = localStorage.getItem('students');
    return savedStudents ? JSON.parse(savedStudents) : [];
  });

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  // تهيئة tooltips عند تحميل المكون - نستخدم مكونات React Bootstrap بدلاً من JavaScript مباشرة

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    age: '',
    level: '',
    memorizedParts: 0,
    profileImage: null,
  });

  const [imagePreview, setImagePreview] = useState(null);

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedStudent(null);
    setFormData({
      name: '',
      phone: '',
      age: '',
      level: '',
      memorizedParts: 0,
      profileImage: null,
    });
    setImagePreview(null);
  };

  const handleShowAddModal = () => {
    setModalMode('add');
    setShowModal(true);
  };

  const handleShowEditModal = (student) => {
    setModalMode('edit');
    setSelectedStudent(student);
    setFormData({
      name: student.name,
      phone: student.phone,
      age: student.age || '',
      level: student.level || '',
      memorizedParts: student.memorizedParts || 0,
      profileImage: student.profileImage || null,
    });
    setImagePreview(student.profileImage || null);
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Convert image to base64 string for storage
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result;
        setFormData({
          ...formData,
          profileImage: base64String
        });
        setImagePreview(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const now = new Date().toISOString();

    if (modalMode === 'add') {
      // Add new student
      const newStudent = {
        id: Date.now().toString(),
        name: formData.name,
        phone: formData.phone,
        age: formData.age ? parseInt(formData.age) : '',
        level: formData.level,
        memorizedParts: formData.memorizedParts ? parseInt(formData.memorizedParts) : 0,
        progress: 0,
        lastSession: '-',
        nextSession: '-',
        joinDate: new Date().toISOString().split('T')[0],
        profileImage: formData.profileImage,
        createdAt: now,
        updatedAt: now,
      };

      const updatedStudents = [...students, newStudent];
      setStudents(updatedStudents);
      localStorage.setItem('students', JSON.stringify(updatedStudents));
    } else {
      // Edit existing student
      const updatedStudents = students.map(student => {
        if (student.id === selectedStudent.id) {
          return {
            ...student,
            name: formData.name,
            phone: formData.phone,
            age: formData.age ? parseInt(formData.age) : '',
            level: formData.level,
            memorizedParts: formData.memorizedParts ? parseInt(formData.memorizedParts) : 0,
            profileImage: formData.profileImage,
            updatedAt: now,
          };
        }
        return student;
      });

      setStudents(updatedStudents);
      localStorage.setItem('students', JSON.stringify(updatedStudents));
    }

    handleCloseModal();
  };

  const handleDelete = (id) => {
    if (window.confirm(t('common.confirm'))) {
      // حذف الطالب من قائمة الطلاب
      const updatedStudents = students.filter(student => student.id !== id);
      setStudents(updatedStudents);
      localStorage.setItem('students', JSON.stringify(updatedStudents));

      // حذف جميع البيانات المرتبطة بالطالب من localStorage

      // حذف بيانات الطالب الفردية
      localStorage.removeItem(`student_${id}`);

      // حذف بيانات الحضور
      localStorage.removeItem(`student_${id}_attendance`);

      // حذف بيانات الجلسات
      localStorage.removeItem(`student_${id}_sessions`);

      // حذف بيانات السور
      localStorage.removeItem(`student_${id}_surah`);

      // حذف بيانات التقدم
      localStorage.removeItem(`student_${id}_progress`);

      // حذف بيانات نقاط القوة والضعف
      localStorage.removeItem(`student_${id}_strengths_weaknesses`);

      // حذف بيانات الملاحظات
      localStorage.removeItem(`student_${id}_notes`);

      // حذف الطالب من المسابقات
      const savedCompetitions = localStorage.getItem('competitions');
      if (savedCompetitions) {
        const competitions = JSON.parse(savedCompetitions);
        const updatedCompetitions = competitions.map(competition => {
          // إزالة الطالب من قائمة المشاركين في المسابقة
          if (competition.participants && competition.participants.includes(id)) {
            return {
              ...competition,
              participants: competition.participants.filter(participantId => participantId !== id)
            };
          }
          return competition;
        });
        localStorage.setItem('competitions', JSON.stringify(updatedCompetitions));
      }

      // حذف الطالب من جدول المواعيد
      const savedSessions = localStorage.getItem('sessions');
      if (savedSessions) {
        const sessions = JSON.parse(savedSessions);
        // حذف جميع الجلسات المرتبطة بالطالب
        const updatedSessions = sessions.filter(session => session.studentId !== id);
        localStorage.setItem('sessions', JSON.stringify(updatedSessions));
      }

      // حذف الطالب من المراجعات
      const savedReviews = localStorage.getItem('reviews');
      if (savedReviews) {
        const reviews = JSON.parse(savedReviews);
        // حذف جميع المراجعات المرتبطة بالطالب
        const updatedReviews = reviews.filter(review => review.studentId !== id);
        localStorage.setItem('reviews', JSON.stringify(updatedReviews));
      }

      // حذف الطالب من الأنشطة الأخيرة في لوحة التحكم
      const savedActivities = localStorage.getItem('recentActivities');
      if (savedActivities) {
        const activities = JSON.parse(savedActivities);
        // حذف جميع الأنشطة المرتبطة بالطالب
        const updatedActivities = activities.filter(activity =>
          !(activity.type === 'student' && activity.description.includes(id)) &&
          !(activity.studentId === id)
        );
        localStorage.setItem('recentActivities', JSON.stringify(updatedActivities));
      }

      // تحديث Redux store إذا كان مستخدمًا
      try {
        // حذف الطالب من Redux store
        dispatch({ type: 'students/deleteStudentSuccess', payload: id });

        // حذف الجلسات المرتبطة بالطالب من Redux store
        dispatch({ type: 'schedule/deleteSessionsByStudentId', payload: id });

        // حذف المراجعات المرتبطة بالطالب من Redux store
        dispatch({ type: 'review/deleteReviewsByStudentId', payload: id });

        // إزالة الطالب من المسابقات في Redux store
        dispatch({ type: 'competitions/removeStudentFromCompetitions', payload: id });
      } catch (error) {
        console.error('Error updating Redux store:', error);
      }

      // عرض رسالة نجاح
      alert('تم حذف الطالب وجميع بياناته بنجاح');
    }
  };

  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    student.phone.includes(searchTerm) ||
    (student.level && student.level.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <GradientText element="h2" className="mb-0">
            {t('nav.students')}
          </GradientText>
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

        <FadeInUp delay={0.2}>
          <Card className="mb-4 shadow-sm">
            <Card.Body>
              <Form>
                <Form.Group>
                  <motion.div
                    whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}
                    transition={{ duration: 0.3 }}
                  >
                    <Form.Control
                      type="text"
                      placeholder={t('students.search')}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="border-primary"
                    />
                  </motion.div>
                </Form.Group>
              </Form>
            </Card.Body>
          </Card>
        </FadeInUp>

        <FadeInUp delay={0.3}>
          <Card className="shadow-sm">
            <Card.Body>
              <Table responsive hover>
                <thead className="bg-light">
                  <tr>
                    <th className="text-dark fw-bold">{t('students.name')}</th>
                    <th className="text-dark fw-bold">{t('students.phone')}</th>
                    <th className="text-dark fw-bold">العمر</th>
                    <th className="text-dark fw-bold">المستوى</th>
                    <th className="text-dark fw-bold">الأجزاء المحفوظة</th>
                    <th className="text-dark fw-bold">{t('students.progress')}</th>
                    <th className="text-dark fw-bold">{t('students.lastSession')}</th>
                    <th className="text-dark fw-bold">{t('students.nextSession')}</th>
                    <th className="text-dark fw-bold">{t('common.edit')}</th>
                  </tr>
                </thead>
              <tbody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map(student => (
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
                      <td className="text-dark fw-medium">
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
                      <td className="text-dark fw-medium">{student.phone}</td>
                      <td className="text-dark fw-medium">
                        {student.age ? (
                          <span className="badge bg-secondary">
                            <i className="bi bi-person-badge me-1"></i>
                            {student.age} سنة
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-dark fw-medium">
                        {student.level ? (
                          <span className="badge bg-info text-dark">
                            {student.level}
                          </span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="text-dark fw-medium">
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
                              style={{ width: `${student.progress}%` }}
                              aria-valuenow={student.progress}
                              aria-valuemin="0"
                              aria-valuemax="100"
                              initial={{ width: 0 }}
                              animate={{ width: `${student.progress}%` }}
                              transition={{ duration: 1, delay: 0.3 * filteredStudents.indexOf(student) }}
                            ></motion.div>
                          </div>
                          <motion.small
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.5, delay: 0.4 * filteredStudents.indexOf(student) }}
                            className="text-dark fw-medium"
                          >
                            {student.progress}%
                          </motion.small>
                        </motion.div>
                      </td>
                      <td className="text-dark fw-medium">{student.lastSession}</td>
                      <td className="text-dark fw-medium">{student.nextSession}</td>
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
                  ))
                ) : (
                  <motion.tr
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <td colSpan="9" className="text-center py-5">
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
                        className="mt-3 text-dark fw-medium"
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
                            setFormData({
                              ...formData,
                              profileImage: null
                            });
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
                    <Form.Label className="text-dark fw-medium">
                      <i className="bi bi-person-fill me-1 text-success"></i>
                      اسم الطالب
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
                    <Form.Label className="text-dark fw-medium">
                      <i className="bi bi-telephone-fill me-1 text-success"></i>
                      رقم الهاتف
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <span className="input-group-text bg-success text-white">
                          <i className="bi bi-telephone"></i>
                        </span>
                        <Form.Control
                          type="text"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          required
                          className="border-success"
                          placeholder="أدخل رقم هاتف الطالب"
                          dir="ltr"
                        />
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      أدخل رقم هاتف الطالب أو ولي الأمر
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.4 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="text-dark fw-medium">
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
                          min="5"
                          max="100"
                          className="border-success"
                          placeholder="أدخل عمر الطالب"
                        />
                        <span className="input-group-text bg-dark text-white">سنة</span>
                      </div>
                    </motion.div>
                    <Form.Text className="text-muted">
                      <i className="bi bi-info-circle me-1"></i>
                      أدخل عمر الطالب بالسنوات (من 5 إلى 100)
                    </Form.Text>
                  </Form.Group>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.5 }}
                >
                  <Form.Group className="mb-3">
                    <Form.Label className="text-dark fw-medium">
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
                    <Form.Label className="text-dark fw-medium">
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

                <motion.div
                  className="d-flex justify-content-end"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.7 }}
                >
                  <HoverElement>
                    <Button variant="secondary" className="me-2" onClick={handleCloseModal}>
                      {t('common.cancel')}
                    </Button>
                  </HoverElement>
                  <HoverElement>
                    <Button variant="primary" type="submit">
                      <motion.i
                        className="bi bi-check-circle me-2"
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      ></motion.i>
                      {t('common.save')}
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
