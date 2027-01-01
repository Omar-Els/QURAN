import { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Badge, Tabs, Tab, Form, Modal, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  PieChart, Pie, Cell, Tooltip,
  ResponsiveContainer
} from 'recharts';
import {
  FadeIn,
  FadeInUp,
  GradientText,
  HoverElement,
  FloatingElement
} from '../components/animations/AnimationUtils';
import { StudentSessions, StudentProgress, StudentNotes } from '../components/student/StudentComponents';
import StrengthsWeaknessesEditor from '../components/student/StrengthsWeaknessesEditor';
import {
  subscribeStudentById,
  subscribeTeachers,
  saveStudent,
  subscribeStudentDetails,
  saveStudentDetails,
  saveSession,
} from '../services/firestoreService';
import {
  pickPhoneFromContacts,
  cleanPhoneNumber,
  compressImageFile,
} from '../utils/mobileHelpers';

const StudentDetails = ({ isEditMode = false }) => {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const isRealAdmin = user?.role === 'admin';

  const [student, setStudent] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(isEditMode ? 'edit' : 'overview');
  const [editFeedback, setEditFeedback] = useState({ type: '', message: '' });
  const [editAutoSaveStatus, setEditAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    age: '',
    level: '',
    memorizedParts: 0,
    teacherId: '',
    joinDate: '',
    lastSession: '',
    nextSession: '',
    profileImage: null,
  });

  const [imagePreview, setImagePreview] = useState(null);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  const editDirtyRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const savedBadgeTimerRef = useRef(null);
  const currentStudentRef = useRef(null);

  useEffect(() => {
    currentStudentRef.current = student;
  }, [student]);

  useEffect(() => {
    return () => {
      clearTimeout(autoSaveTimerRef.current);
      clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  // Mock data for sessions
  const [sessions, setSessions] = useState([]);

  // Mock data for progress over time
  const [progressData, setProgressData] = useState([]);

  // Mock data for memorization by surah
  const [surahData, setSurahData] = useState([]);

  // Mock data for attendance
  const [attendanceData, setAttendanceData] = useState([]);

  // Mock data for strengths and weaknesses
  const [strengthsWeaknesses, setStrengthsWeaknesses] = useState({
    strengths: [],
    weaknesses: []
  });

  // Mock data for recent notes
  const [notes, setNotes] = useState([]);

  // COLORS for charts
  const COLORS = ['#4caf50', '#2196f3', '#ff9800', '#f44336', '#9c27b0', '#3f51b5'];

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    editDirtyRef.current = true;
    setEditAutoSaveStatus('idle');
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Pick phone number from mobile contacts
  const handlePickContact = async () => {
    setEditFeedback({ type: '', message: '' });
    const result = await pickPhoneFromContacts();
    if (result.cancelled) return;
    if (result.phone) {
      editDirtyRef.current = true;
      setEditAutoSaveStatus('idle');
      setFormData((prev) => ({
        ...prev,
        phone: result.phone,
      }));
      setEditFeedback({
        type: 'success',
        message: `تم استيراد رقم الهاتف (${result.phone}) من جهات اتصال الموبايل.`,
      });
    } else if (result.message) {
      setEditFeedback({
        type: result.supported ? 'warning' : 'info',
        message: result.message,
      });
    }
  };

  // Handle image upload with automatic compression
  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditFeedback({ type: '', message: '' });
    try {
      const compressed = await compressImageFile(file, { maxDimension: 480, quality: 0.78 });
      editDirtyRef.current = true;
      setEditAutoSaveStatus('idle');
      setFormData((prev) => ({
        ...prev,
        profileImage: compressed,
      }));
      setImagePreview(compressed);
    } catch (error) {
      console.error('Error compressing student image:', error);
      setEditFeedback({
        type: 'warning',
        message: 'تعذر معالجة الصورة المختارة. يرجى اختيار صورة أخرى.',
      });
    }
  };

  const handleClearImage = () => {
    editDirtyRef.current = true;
    setEditAutoSaveStatus('idle');
    setFormData((prev) => ({ ...prev, profileImage: null }));
    setImagePreview(null);
  };

  const persistStudentEdit = useCallback(async ({ silent = false } = {}) => {
    const baseStudent = currentStudentRef.current;
    if (!baseStudent || !formData.name.trim()) return;

    const memorizedParts = formData.memorizedParts ? Math.min(30, Math.max(0, parseInt(formData.memorizedParts, 10) || 0)) : 0;
    const calculatedProgress = Math.round((memorizedParts / 30) * 100);

    let resolvedTeacherId = baseStudent.teacherId || '';
    let resolvedTeacherName = baseStudent.teacherName || '';
    if (isRealAdmin) {
      resolvedTeacherId = formData.teacherId || '';
      const matched = teachers.find((tr) => String(tr.id) === String(resolvedTeacherId));
      resolvedTeacherName = matched?.name || '';
    }

    const updatedStudent = {
      ...baseStudent,
      id: String(id),
      name: formData.name.trim(),
      phone: cleanPhoneNumber(formData.phone),
      age: formData.age ? parseInt(formData.age, 10) : '',
      level: formData.level,
      memorizedParts,
      progress: calculatedProgress,
      teacherId: resolvedTeacherId,
      teacherName: resolvedTeacherName,
      joinDate: formData.joinDate || new Date().toISOString().split('T')[0],
      lastSession: formData.lastSession || '-',
      nextSession: formData.nextSession || '-',
      profileImage: formData.profileImage,
      updatedAt: new Date().toISOString(),
    };

    editDirtyRef.current = false;
    setEditAutoSaveStatus('saving');
    try {
      await saveStudent(updatedStudent);
      setEditAutoSaveStatus('saved');
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => setEditAutoSaveStatus('idle'), 2500);

      if (!silent) {
        setShowSaveSuccess(true);
        setTimeout(() => {
          setShowSaveSuccess(false);
        }, 2000);
      }
    } catch (error) {
      console.error('Error saving student details to Firestore:', error);
      editDirtyRef.current = true;
      setEditAutoSaveStatus('error');
      if (!silent) {
        setEditFeedback({
          type: 'danger',
          message: 'حدث خطأ أثناء حفظ بيانات الطالب في قاعدة البيانات.',
        });
      }
    }
  }, [formData, id, isRealAdmin, teachers]);

  useEffect(() => {
    if (!editDirtyRef.current || !student) return undefined;
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      if (editDirtyRef.current) {
        persistStudentEdit({ silent: true });
      }
    }, 850);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [formData, student, persistStudentEdit]);

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setEditFeedback({ type: '', message: '' });
    clearTimeout(autoSaveTimerRef.current);
    await persistStudentEdit({ silent: false });
  };

  // Handle updating strengths and weaknesses
  const handleUpdateStrengthsWeaknesses = async (updatedData) => {
    setStrengthsWeaknesses(updatedData);
    try {
      await saveStudentDetails(id, { strengthsWeaknesses: updatedData });
    } catch (error) {
      console.error('Error saving strengths/weaknesses to Firestore:', error);
    }
  };

  // Handle updating progress
  const handleUpdateProgress = async (progress) => {
    const updatedStudent = {
      ...student,
      id: String(id),
      progress,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveStudent(updatedStudent);
    } catch (error) {
      console.error('Error saving progress to Firestore:', error);
    }
  };

  // Handle updating attendance
  const handleUpdateAttendance = async (type) => {
    const updatedAttendance = attendanceData.map((item) =>
      item.name === type ? { ...item, value: item.value + 1 } : item
    );
    setAttendanceData(updatedAttendance);
    try {
      await saveStudentDetails(id, { attendanceData: updatedAttendance });
    } catch (error) {
      console.error('Error saving attendance to Firestore:', error);
    }
  };

  // State for session modal
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [sessionFormData, setSessionFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    time: '10:00',
    duration: 30,
    verses: 5,
    rating: 5,
    status: 'upcoming',
    notes: '',
    isWeekly: true,
  });

  // Handle session form change
  const handleSessionFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSessionFormData({
      ...sessionFormData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  // Handle adding a new session
  const handleAddSession = async (e) => {
    e.preventDefault();

    const sessionDateTime = new Date(`${sessionFormData.date}T${sessionFormData.time}`);
    const baseId = Date.now();
    const newSessions = [];

    const firstSession = {
      id: String(baseId),
      studentId: String(id),
      student: { id: String(id), name: student?.name || '' },
      date: sessionDateTime.toISOString(),
      duration: parseInt(sessionFormData.duration, 10),
      verses: parseInt(sessionFormData.verses, 10),
      rating: parseInt(sessionFormData.rating, 10),
      status: sessionFormData.status,
      notes: sessionFormData.notes,
      isWeekly: sessionFormData.isWeekly,
    };
    newSessions.push(firstSession);

    if (sessionFormData.isWeekly && sessionFormData.status === 'upcoming') {
      for (let i = 1; i <= 8; i++) {
        const nextSessionDate = new Date(sessionDateTime);
        nextSessionDate.setDate(nextSessionDate.getDate() + (i * 7));
        newSessions.push({
          id: `${baseId}_${i}`,
          studentId: String(id),
          student: { id: String(id), name: student?.name || '' },
          date: nextSessionDate.toISOString(),
          duration: parseInt(sessionFormData.duration, 10),
          verses: parseInt(sessionFormData.verses, 10),
          rating: parseInt(sessionFormData.rating, 10),
          status: 'upcoming',
          notes: sessionFormData.notes,
          isWeekly: sessionFormData.isWeekly,
        });
      }
    }

    const updatedSessions = [...sessions, ...newSessions];
    setSessions(updatedSessions);

    const updatedStudent = {
      ...student,
      id: String(id),
      lastSession: sessionFormData.status === 'completed' ? sessionFormData.date : student.lastSession,
      nextSession: sessionFormData.status === 'upcoming' ? sessionFormData.date : student.nextSession,
      updatedAt: new Date().toISOString(),
    };
    setStudent(updatedStudent);

    try {
      await Promise.all([
        saveStudentDetails(id, { sessions: updatedSessions }),
        saveStudent(updatedStudent),
        ...newSessions.map((s) => saveSession(s)),
      ]);
    } catch (error) {
      console.error('Error saving student sessions to Firestore:', error);
    }

    setShowSessionModal(false);
    setSessionFormData({
      date: new Date().toISOString().split('T')[0],
      time: '10:00',
      duration: 30,
      verses: 5,
      rating: 5,
      status: 'upcoming',
      notes: '',
      isWeekly: true,
    });
  };

  useEffect(() => {
    editDirtyRef.current = false;
    setEditAutoSaveStatus('idle');
    setLoading(true);

    const defaultSurahProgress = [
      { name: 'الفاتحة', verses: 7 },
      { name: 'البقرة', verses: 286 },
      { name: 'آل عمران', verses: 200 },
      { name: 'النساء', verses: 176 },
      { name: 'المائدة', verses: 120 },
      { name: 'الأنعام', verses: 165 }
    ].map(surah => ({
      name: surah.name,
      memorized: 0,
      remaining: surah.verses,
      percentage: 0
    }));

    const defaultAttendance = [
      { name: 'حضور', value: 0 },
      { name: 'غياب', value: 0 }
    ];

    const defaultStrengthsWeaknesses = {
      strengths: [
        'حفظ سريع للآيات الجديدة',
        'تجويد ممتاز',
        'التزام بمواعيد الجلسات'
      ],
      weaknesses: [
        'صعوبة في مراجعة السور الطويلة',
        'بحاجة إلى تحسين في مخارج الحروف'
      ]
    };

    const unsubStudent = subscribeStudentById(
      id,
      (foundStudent) => {
        if (!foundStudent) {
          setStudent(null);
          setLoading(false);
          navigate('/students');
          return;
        }
        setStudent(foundStudent);
        if (!editDirtyRef.current) {
          setFormData({
            name: foundStudent.name || '',
            phone: foundStudent.phone || '',
            age: foundStudent.age || '',
            level: foundStudent.level || '',
            memorizedParts: foundStudent.memorizedParts || 0,
            teacherId: foundStudent.teacherId || '',
            joinDate: foundStudent.joinDate || new Date().toISOString().split('T')[0],
            lastSession: foundStudent.lastSession || '-',
            nextSession: foundStudent.nextSession || '-',
            profileImage: foundStudent.profileImage || null,
          });
          setImagePreview(foundStudent.profileImage || null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error subscribing to student in Firestore:', error);
        setLoading(false);
      }
    );

    const unsubDetails = subscribeStudentDetails(
      id,
      (details) => {
        setSessions(details?.sessions || []);
        setProgressData(details?.progressData || []);
        setSurahData(details?.surahData || defaultSurahProgress);
        setAttendanceData(details?.attendanceData || defaultAttendance);
        setStrengthsWeaknesses(details?.strengthsWeaknesses || defaultStrengthsWeaknesses);
        setNotes(details?.notes || []);
      },
      (error) => {
        console.error('Error subscribing to student details in Firestore:', error);
      }
    );

    const unsubTeachers = subscribeTeachers(
      (teachersList) => {
        setTeachers(teachersList || []);
      },
      (error) => {
        console.error('Error subscribing to teachers in StudentDetails:', error);
      }
    );

    return () => {
      unsubStudent();
      unsubDetails();
      unsubTeachers();
    };
  }, [id, navigate]);

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        >
          <i className="bi bi-arrow-repeat fs-1"></i>
        </motion.div>
        <p className="mt-3">{t('common.loading')}</p>
      </Container>
    );
  }

  if (!student) {
    return (
      <Container className="py-5 text-center">
        <i className="bi bi-exclamation-triangle fs-1 text-warning"></i>
        <p className="mt-3">الطالب غير موجود</p>
        <Button as={Link} to="/students" variant="primary">
          العودة إلى قائمة الطلاب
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
        <div className="d-flex justify-content-between align-items-center mb-4">
          <div className="d-flex align-items-center">
            <Button
              variant="outline-primary"
              className="me-3"
              onClick={() => isEditMode ? navigate(`/students/${id}`) : navigate(-1)}
            >
              <i className="bi bi-arrow-right"></i>
            </Button>
            <GradientText element="h2" className="mb-0">
              {isEditMode ? `تعديل بيانات ${student.name}` : student.name}
            </GradientText>
          </div>
          {!isEditMode && (
            <Button as={Link} to={`/students/edit/${student.id}`} variant="primary">
              <i className="bi bi-pencil me-2"></i>
              {t('common.edit')}
            </Button>
          )}
        </div>

        {showSaveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="alert alert-success mb-4"
          >
            <i className="bi bi-check-circle me-2"></i>
            تم حفظ التغييرات بنجاح
          </motion.div>
        )}

        <Tabs
          activeKey={activeTab}
          onSelect={(k) => setActiveTab(k)}
          className="mb-4"
        >
          <Tab eventKey="overview" title="نظرة عامة">
            <StudentOverview
              student={student}
              progressData={progressData}
              attendanceData={attendanceData}
              strengthsWeaknesses={strengthsWeaknesses}
              onEditStrengthsWeaknesses={(tab) => setActiveTab(tab || 'strengths-weaknesses')}
              onUpdateAttendance={handleUpdateAttendance}
            />
          </Tab>
          <Tab eventKey="sessions" title="الجلسات">
            <StudentSessions
              sessions={sessions}
              onAddSession={() => setShowSessionModal(true)}
            />
          </Tab>
          <Tab eventKey="progress" title="التقدم">
            <StudentProgress
              progressData={progressData}
              surahData={surahData}
              student={student}
              onUpdateProgress={handleUpdateProgress}
            />
          </Tab>
          <Tab eventKey="notes" title="الملاحظات">
            <StudentNotes notes={notes} />
          </Tab>
          <Tab eventKey="edit" title="تعديل البيانات">
            <StudentEditForm
              formData={formData}
              handleChange={handleChange}
              handleSubmit={handleSubmit}
              handleImageChange={handleImageChange}
              handleClearImage={handleClearImage}
              handlePickContact={handlePickContact}
              imagePreview={imagePreview}
              teachers={teachers}
              isRealAdmin={isRealAdmin}
              editFeedback={editFeedback}
              onClearFeedback={() => setEditFeedback({ type: '', message: '' })}
              autoSaveStatus={editAutoSaveStatus}
            />
          </Tab>
          <Tab eventKey="strengths-weaknesses" title="نقاط القوة والضعف">
            <StrengthsWeaknessesEditor
              strengthsWeaknesses={strengthsWeaknesses}
              onSave={handleUpdateStrengthsWeaknesses}
            />
          </Tab>
        </Tabs>
      </motion.div>

      {/* Add Session Modal */}
      <Modal show={showSessionModal} onHide={() => setShowSessionModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <i className="bi bi-calendar-plus me-2 text-primary"></i>
            إضافة جلسة جديدة
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleAddSession}>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-calendar-date me-1 text-primary"></i>
                    التاريخ
                  </Form.Label>
                  <Form.Control
                    type="date"
                    name="date"
                    value={sessionFormData.date}
                    onChange={handleSessionFormChange}
                    required
                    className="border-primary"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-clock me-1 text-primary"></i>
                    الوقت
                  </Form.Label>
                  <Form.Control
                    type="time"
                    name="time"
                    value={sessionFormData.time}
                    onChange={handleSessionFormChange}
                    required
                    className="border-primary"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-hourglass-split me-1 text-primary"></i>
                    المدة (دقيقة)
                  </Form.Label>
                  <Form.Control
                    type="number"
                    name="duration"
                    value={sessionFormData.duration}
                    onChange={handleSessionFormChange}
                    min="5"
                    max="180"
                    required
                    className="border-primary"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-book me-1 text-primary"></i>
                    عدد الآيات
                  </Form.Label>
                  <Form.Control
                    type="number"
                    name="verses"
                    value={sessionFormData.verses}
                    onChange={handleSessionFormChange}
                    min="1"
                    required
                    className="border-primary"
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-star me-1 text-warning"></i>
                    التقييم
                  </Form.Label>
                  <Form.Select
                    name="rating"
                    value={sessionFormData.rating}
                    onChange={handleSessionFormChange}
                    required
                    className="border-primary"
                  >
                    <option value="1">1 - ضعيف جداً</option>
                    <option value="2">2 - ضعيف</option>
                    <option value="3">3 - متوسط</option>
                    <option value="4">4 - جيد</option>
                    <option value="5">5 - ممتاز</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-check-circle me-1 text-success"></i>
                    الحالة
                  </Form.Label>
                  <Form.Select
                    name="status"
                    value={sessionFormData.status}
                    onChange={handleSessionFormChange}
                    required
                    className="border-primary"
                  >
                    <option value="upcoming">قادمة</option>
                    <option value="completed">مكتملة</option>
                    <option value="cancelled">ملغية</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group className="mb-3">
                  <Form.Label className="text-body fw-medium">
                    <i className="bi bi-chat-square-text me-1 text-primary"></i>
                    ملاحظات
                  </Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="notes"
                    value={sessionFormData.notes}
                    onChange={handleSessionFormChange}
                    placeholder="أدخل ملاحظات حول الجلسة..."
                    className="border-primary"
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group className="mb-3">
                  <div className="d-flex align-items-center">
                    <Form.Check
                      type="checkbox"
                      id="isWeekly"
                      name="isWeekly"
                      checked={sessionFormData.isWeekly}
                      onChange={handleSessionFormChange}
                      className="me-2"
                    />
                    <Form.Label htmlFor="isWeekly" className="text-body fw-medium mb-0">
                      <i className="bi bi-calendar-week me-1 text-primary"></i>
                      جلسة أسبوعية ثابتة
                    </Form.Label>
                  </div>
                  {sessionFormData.isWeekly && (
                    <small className="text-muted d-block mt-1">
                      <i className="bi bi-info-circle me-1"></i>
                      سيتم إنشاء جلسات أسبوعية ثابتة لمدة 8 أسابيع قادمة
                    </small>
                  )}
                </Form.Group>
              </Col>
            </Row>
            <div className="d-flex justify-content-end mt-3">
              <Button variant="secondary" className="me-2" onClick={() => setShowSessionModal(false)}>
                إلغاء
              </Button>
              <Button variant="primary" type="submit">
                <i className="bi bi-plus-circle me-1"></i>
                إضافة الجلسة
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

// Student Overview Component
const StudentOverview = ({ student, attendanceData, strengthsWeaknesses, onEditStrengthsWeaknesses, onUpdateAttendance }) => {
  return (
    <Row className="g-4">
      <Col lg={4}>
        <FadeInUp delay={0.1}>
          <Card className="shadow h-100">
            <Card.Body>
              <Card.Title className="border-bottom pb-3 mb-3">معلومات الطالب</Card.Title>
              <div className="text-center mb-4">
                {student.profileImage ? (
                  <div className="student-profile-image mx-auto mb-3">
                    <img src={student.profileImage} alt={student.name} />
                  </div>
                ) : (
                  <div className="student-profile-placeholder mx-auto mb-3">
                    <i className="bi bi-person-circle"></i>
                  </div>
                )}
                <h5 className="fw-bold">{student.name}</h5>
              </div>
              <div className="student-info">
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-person-badge me-2"></i>
                    العمر:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">
                    {student.age ? (
                      <span className="badge bg-secondary">
                        {student.age} سنة
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-mortarboard me-2"></i>
                    المستوى:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">
                    {student.level ? (
                      <span className="badge bg-info text-dark">
                        {student.level}
                      </span>
                    ) : (
                      <span className="text-muted">-</span>
                    )}
                  </div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-book me-2"></i>
                    الأجزاء المحفوظة:
                  </div>
                  <div className="info-value ms-2">
                    {student.memorizedParts !== undefined ? (
                      <div className="d-flex align-items-center">
                        <span className="badge bg-success me-2">
                          {student.memorizedParts} {student.memorizedParts === 1 ? 'جزء' : 'أجزاء'}
                        </span>
                        <div className="progress" style={{ height: '8px', width: '60px' }}>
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
                  </div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-telephone me-2"></i>
                    رقم الهاتف:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">{student.phone}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-check me-2"></i>
                    تاريخ الانضمام:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">{student.joinDate}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-event me-2"></i>
                    آخر جلسة:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">{student.lastSession}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-date me-2"></i>
                    الجلسة القادمة:
                  </div>
                  <div className="info-value ms-2 text-body fw-bold">{student.nextSession}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-bar-chart me-2"></i>
                    نسبة الحفظ:
                  </div>
                  <div className="info-value ms-2">
                    <div className="progress" style={{ height: '12px', width: '150px' }}>
                      <div
                        className="progress-bar bg-success"
                        role="progressbar"
                        style={{ width: `${student.progress}%` }}
                        aria-valuenow={student.progress}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      ></div>
                    </div>
                    <span className="ms-2 text-body fw-bold">{student.progress}%</span>
                    <span
                      className="ms-2 text-primary custom-tooltip"
                      data-tooltip="عرض تفاصيل التقدم"
                      style={{ cursor: 'pointer' }}
                      onClick={() => onEditStrengthsWeaknesses('progress')}
                    >
                      <i className="bi bi-info-circle"></i>
                    </span>
                  </div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-muted small" colSpan="2" style={{ fontSize: '0.85rem' }}>
                    <i className="bi bi-info-circle me-1"></i>
                    نسبة الحفظ تمثل عدد الآيات المحفوظة من إجمالي آيات القرآن الكريم
                  </div>
                </div>
              </div>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>

      <Col lg={4}>
        <FadeInUp delay={0.2}>
          <Card className="shadow h-100">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
                <Card.Title className="mb-0">نقاط القوة والضعف</Card.Title>
                <HoverElement>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={onEditStrengthsWeaknesses}
                  >
                    <i className="bi bi-pencil-square me-1"></i>
                    تعديل
                  </Button>
                </HoverElement>
              </div>
              <div className="strengths-weaknesses">
                <div className="mb-4">
                  <h6 className="text-success mb-3">
                    <i className="bi bi-check-circle me-2"></i>
                    نقاط القوة
                  </h6>
                  <ul className="list-unstyled">
                    {strengthsWeaknesses.strengths.map((strength, index) => (
                      <motion.li
                        key={index}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 * index }}
                        whileHover={{
                          backgroundColor: "rgba(76, 175, 80, 0.1)",
                          scale: 1.02,
                          transition: { duration: 0.2 }
                        }}
                        className="mb-2 d-flex align-items-center p-2 rounded"
                      >
                        <motion.span
                          className="badge bg-success-subtle text-success me-2"
                          whileHover={{ scale: 1.2 }}
                          transition={{ duration: 0.2 }}
                        >
                          <i className="bi bi-plus"></i>
                        </motion.span>
                        <span className="text-body fw-medium">{strength}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h6 className="text-danger mb-3">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    نقاط الضعف
                  </h6>
                  <ul className="list-unstyled">
                    {strengthsWeaknesses.weaknesses.map((weakness, index) => (
                      <motion.li
                        key={index}
                        className="mb-2 d-flex align-items-center p-2 rounded"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 * index + 0.3 }}
                        whileHover={{
                          backgroundColor: "rgba(220, 53, 69, 0.1)",
                          scale: 1.02,
                          transition: { duration: 0.2 }
                        }}
                      >
                        <motion.span
                          className="badge bg-danger-subtle text-danger me-2"
                          whileHover={{ scale: 1.2 }}
                          transition={{ duration: 0.2 }}
                        >
                          <i className="bi bi-dash"></i>
                        </motion.span>
                        <span className="text-body fw-medium">{weakness}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>

      <Col lg={4}>
        <FadeInUp delay={0.3}>
          <Card className="shadow h-100">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
                <Card.Title className="mb-0">الحضور</Card.Title>
                <HoverElement>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => onUpdateAttendance('حضور')}
                    title="تسجيل حضور"
                  >
                    <i className="bi bi-plus-circle me-1"></i>
                    تسجيل حضور
                  </Button>
                </HoverElement>
              </div>
              <div className="attendance-chart text-center">
                {attendanceData[0].value === 0 && attendanceData[1].value === 0 ? (
                  <div className="text-center py-4">
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5 }}
                    >
                      <i className="bi bi-calendar-x fs-1 text-muted"></i>
                    </motion.div>
                    <p className="mt-3 text-muted">لا توجد بيانات حضور بعد</p>
                    <div className="d-flex justify-content-center gap-2 mt-3">
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => onUpdateAttendance('حضور')}
                      >
                        <i className="bi bi-check-circle me-1"></i>
                        تسجيل حضور
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => onUpdateAttendance('غياب')}
                      >
                        <i className="bi bi-x-circle me-1"></i>
                        تسجيل غياب
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={attendanceData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {attendanceData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? '#4caf50' : '#f44336'} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="d-flex justify-content-center mt-3">
                      <div className="me-4 d-flex align-items-center">
                        <div className="color-box bg-success me-2" style={{ width: 15, height: 15 }}></div>
                        <span className="text-body fw-medium">حضور ({attendanceData[0].value})</span>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="color-box bg-danger me-2" style={{ width: 15, height: 15 }}></div>
                        <span className="text-body fw-medium">غياب ({attendanceData[1].value})</span>
                      </div>
                    </div>

                    <div className="d-flex justify-content-center gap-2 mt-3">
                      <Button
                        variant="outline-success"
                        size="sm"
                        onClick={() => onUpdateAttendance('حضور')}
                      >
                        <i className="bi bi-check-circle me-1"></i>
                        تسجيل حضور
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => onUpdateAttendance('غياب')}
                      >
                        <i className="bi bi-x-circle me-1"></i>
                        تسجيل غياب
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </Card.Body>
          </Card>
        </FadeInUp>
      </Col>
    </Row>
  );
};

// Student Edit Form Component
const StudentEditForm = ({
  formData,
  handleChange,
  handleSubmit,
  handleImageChange,
  handleClearImage,
  handlePickContact,
  imagePreview,
  teachers = [],
  isRealAdmin = false,
  editFeedback,
  onClearFeedback,
  autoSaveStatus = 'idle',
}) => {
  return (
    <FadeInUp>
      <Card className="shadow">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-4 flex-wrap gap-2">
            <Card.Title className="mb-0">تعديل بيانات الطالب</Card.Title>
            {autoSaveStatus === 'saving' && (
              <small className="text-primary fw-medium">
                <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                جاري الحفظ التلقائي...
              </small>
            )}
            {autoSaveStatus === 'saved' && (
              <small className="text-success fw-medium">
                <i className="bi bi-check2-circle me-1"></i>
                تم الحفظ تلقائياً
              </small>
            )}
            {autoSaveStatus === 'error' && (
              <small className="text-danger fw-medium">
                <i className="bi bi-exclamation-circle me-1"></i>
                تعذر الحفظ التلقائي
              </small>
            )}
          </div>
          {editFeedback?.message && (
            <Alert
              variant={editFeedback.type || 'info'}
              dismissible
              onClose={onClearFeedback}
              className="mb-3"
            >
              {editFeedback.message}
            </Alert>
          )}
          <Form onSubmit={handleSubmit}>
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
                    type="button"
                    variant="outline-danger"
                    size="sm"
                    className="ms-2"
                    onClick={handleClearImage}
                  >
                    <i className="bi bi-trash me-1"></i>
                    حذف
                  </Button>
                )}
              </Form.Group>
            </div>

            <Row>
              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">الاسم *</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        placeholder="أدخل اسم الطالب"
                        className="border-primary"
                      />
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">العمر</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="number"
                        name="age"
                        value={formData.age}
                        onChange={handleChange}
                        min="3"
                        max="100"
                        className="border-primary"
                        placeholder="أدخل عمر الطالب"
                      />
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">
                      رقم الهاتف <span className="text-muted small">(اختياري)</span>
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <div className="input-group">
                        <Form.Control
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="01xxxxxxxxx (أو اختر من الموبايل)"
                          className="border-primary"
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
                  </Form.Group>
                </motion.div>
              </Col>

              {isRealAdmin && (
                <Col md={6}>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.35 }}
                  >
                    <Form.Group className="mb-4">
                      <Form.Label className="text-body fw-medium">
                        <i className="bi bi-person-badge-fill me-1 text-success"></i>
                        المحفظ المسؤول
                      </Form.Label>
                      <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                        <Form.Select
                          name="teacherId"
                          value={formData.teacherId || ''}
                          onChange={handleChange}
                          className="border-primary"
                        >
                          <option value="">-- بدون محفظ (غير معيّن) --</option>
                          {teachers.map((tr) => (
                            <option key={tr.id} value={tr.id}>
                              {tr.name}
                            </option>
                          ))}
                        </Form.Select>
                      </motion.div>
                    </Form.Group>
                  </motion.div>
                </Col>
              )}

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.6 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">المستوى</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Select
                        name="level"
                        value={formData.level}
                        onChange={handleChange}
                        className="border-primary"
                      >
                        <option value="">اختر مستوى الطالب</option>
                        <option value="مبتدئ">مبتدئ</option>
                        <option value="متوسط">متوسط</option>
                        <option value="متقدم">متقدم</option>
                      </Form.Select>
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.5 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">عدد الأجزاء المحفوظة</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="number"
                        name="memorizedParts"
                        value={formData.memorizedParts}
                        onChange={handleChange}
                        min="0"
                        max="30"
                        placeholder="أدخل عدد الأجزاء المحفوظة"
                        className="border-primary"
                      />
                    </motion.div>
                    <div className="mt-2">
                      <div className="d-flex align-items-center">
                        <span className="badge bg-success me-2">
                          {formData.memorizedParts} {formData.memorizedParts === 1 ? 'جزء' : 'أجزاء'}
                        </span>
                        <div className="progress flex-grow-1" style={{ height: '10px' }}>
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
                    </div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.6 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">
                      <i className="bi bi-calendar-check me-1 text-primary"></i>
                      تاريخ الانضمام
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="date"
                        name="joinDate"
                        value={formData.joinDate}
                        onChange={handleChange}
                        placeholder="اختر تاريخ انضمام الطالب"
                        className="border-primary"
                      />
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.7 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">
                      <i className="bi bi-calendar-event me-1 text-primary"></i>
                      آخر جلسة
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="date"
                        name="lastSession"
                        value={formData.lastSession !== '-' ? formData.lastSession : ''}
                        onChange={handleChange}
                        placeholder="اختر تاريخ آخر جلسة"
                        className="border-primary"
                      />
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>

              <Col md={6}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.8 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-body fw-medium">
                      <i className="bi bi-calendar-date me-1 text-primary"></i>
                      الجلسة القادمة
                    </Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="date"
                        name="nextSession"
                        value={formData.nextSession !== '-' ? formData.nextSession : ''}
                        onChange={handleChange}
                        placeholder="اختر تاريخ الجلسة القادمة"
                        className="border-primary"
                      />
                    </motion.div>
                  </Form.Group>
                </motion.div>
              </Col>
            </Row>

            <motion.div
              className="d-flex justify-content-end mt-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.9 }}
            >
              <HoverElement>
                <motion.div whileTap={{ scale: 0.95 }}>
                  <Button variant="primary" type="submit" size="lg">
                    <motion.i
                      className="bi bi-check-circle me-2"
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    ></motion.i>
                    حفظ التغييرات
                  </Button>
                </motion.div>
              </HoverElement>
            </motion.div>
          </Form>
        </Card.Body>
      </Card>
    </FadeInUp>
  );
};



export default StudentDetails;
