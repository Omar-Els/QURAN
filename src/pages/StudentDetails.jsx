import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Badge, Tabs, Tab, Form, Modal } from 'react-bootstrap';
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

const StudentDetails = ({ isEditMode = false }) => {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(isEditMode ? 'edit' : 'overview');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    age: '',
    level: '',
    memorizedParts: 0,
    joinDate: '',
    lastSession: '',
    nextSession: '',
    profileImage: null,
  });

  const [imagePreview, setImagePreview] = useState(null);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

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
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // Handle image upload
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

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();

    // Update the student data
    const updatedStudent = {
      ...student,
      name: formData.name,
      phone: formData.phone,
      age: formData.age ? parseInt(formData.age) : '',
      level: formData.level,
      memorizedParts: formData.memorizedParts ? parseInt(formData.memorizedParts) : 0,
      joinDate: formData.joinDate || new Date().toISOString().split('T')[0],
      lastSession: formData.lastSession || '-',
      nextSession: formData.nextSession || '-',
      profileImage: formData.profileImage,
    };

    // Update local state
    setStudent(updatedStudent);

    // Save to localStorage for this student
    const storageKey = `student_${id}`;
    localStorage.setItem(storageKey, JSON.stringify(updatedStudent));

    // Update the student in the students list
    const savedStudents = localStorage.getItem('students');
    if (savedStudents) {
      const students = JSON.parse(savedStudents);
      const updatedStudents = students.map(s => {
        if (s.id === id) {
          return {
            ...s,
            name: formData.name,
            phone: formData.phone,
            age: formData.age ? parseInt(formData.age) : '',
            level: formData.level,
            memorizedParts: formData.memorizedParts ? parseInt(formData.memorizedParts) : 0,
            joinDate: formData.joinDate || s.joinDate,
            lastSession: formData.lastSession || s.lastSession,
            nextSession: formData.nextSession || s.nextSession,
            profileImage: formData.profileImage,
          };
        }
        return s;
      });

      // Save updated students list
      localStorage.setItem('students', JSON.stringify(updatedStudents));
    }

    // Show success message
    setShowSaveSuccess(true);

    // Hide success message after 3 seconds
    setTimeout(() => {
      setShowSaveSuccess(false);

      // Navigate back to details view
      if (isEditMode) {
        navigate(`/students/${id}`);
      } else {
        setActiveTab('overview');
      }
    }, 2000);
  };

  // Handle updating strengths and weaknesses
  const handleUpdateStrengthsWeaknesses = (updatedData) => {
    // Update local state
    setStrengthsWeaknesses(updatedData);

    // Save to localStorage
    const storageKey = `student_${id}_strengths_weaknesses`;
    localStorage.setItem(storageKey, JSON.stringify(updatedData));
  };

  // Handle updating progress
  const handleUpdateProgress = (progress) => {
    // Update local state
    setStudent({
      ...student,
      progress: progress
    });

    // Save to localStorage for this student
    const storageKey = `student_${id}`;
    localStorage.setItem(storageKey, JSON.stringify({
      ...student,
      progress: progress
    }));

    // Update the student in the students list
    const savedStudents = localStorage.getItem('students');
    if (savedStudents) {
      const students = JSON.parse(savedStudents);
      const updatedStudents = students.map(s => {
        if (s.id === id) {
          return {
            ...s,
            progress: progress
          };
        }
        return s;
      });

      // Save updated students list
      localStorage.setItem('students', JSON.stringify(updatedStudents));
    }
  };

  // Handle updating attendance
  const handleUpdateAttendance = (type) => {
    // Create a copy of the current attendance data
    const updatedAttendance = [...attendanceData];

    // Find the index of the attendance type (حضور or غياب)
    const index = updatedAttendance.findIndex(item => item.name === type);

    if (index !== -1) {
      // Increment the value
      updatedAttendance[index].value += 1;

      // Update local state
      setAttendanceData(updatedAttendance);

      // Save to localStorage
      const attendanceKey = `student_${id}_attendance`;
      localStorage.setItem(attendanceKey, JSON.stringify(updatedAttendance));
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
    isWeekly: true, // جلسة أسبوعية ثابتة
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
  const handleAddSession = (e) => {
    e.preventDefault();

    // Create session date time
    const sessionDateTime = new Date(`${sessionFormData.date}T${sessionFormData.time}`);

    // إنشاء مصفوفة لتخزين الجلسات الجديدة
    const newSessions = [];

    // إنشاء الجلسة الأولى
    const firstSession = {
      id: Date.now().toString(),
      date: sessionDateTime.toISOString(),
      duration: parseInt(sessionFormData.duration),
      verses: parseInt(sessionFormData.verses),
      rating: parseInt(sessionFormData.rating),
      status: sessionFormData.status,
      notes: sessionFormData.notes,
      isWeekly: sessionFormData.isWeekly,
    };

    // إضافة الجلسة الأولى إلى المصفوفة
    newSessions.push(firstSession);

    // إذا كانت الجلسة أسبوعية، أضف جلسات للأسابيع القادمة (8 أسابيع)
    if (sessionFormData.isWeekly && sessionFormData.status === 'upcoming') {
      for (let i = 1; i <= 8; i++) {
        // إنشاء تاريخ الجلسة القادمة (أسبوع بعد الجلسة السابقة)
        const nextSessionDate = new Date(sessionDateTime);
        nextSessionDate.setDate(nextSessionDate.getDate() + (i * 7));

        // إنشاء جلسة جديدة
        const nextSession = {
          id: Date.now().toString() + i,
          date: nextSessionDate.toISOString(),
          duration: parseInt(sessionFormData.duration),
          verses: parseInt(sessionFormData.verses),
          rating: parseInt(sessionFormData.rating),
          status: 'upcoming',
          notes: sessionFormData.notes,
          isWeekly: sessionFormData.isWeekly,
        };

        // إضافة الجلسة إلى المصفوفة
        newSessions.push(nextSession);
      }
    }

    // دمج الجلسات الجديدة مع الجلسات الحالية
    const updatedSessions = [...sessions, ...newSessions];
    setSessions(updatedSessions);

    // حفظ الجلسات في localStorage
    const sessionsKey = `student_${id}_sessions`;
    localStorage.setItem(sessionsKey, JSON.stringify(updatedSessions));

    // تحديث آخر جلسة أو الجلسة القادمة للطالب بناءً على الحالة
    let updatedStudent = { ...student };

    if (sessionFormData.status === 'completed') {
      updatedStudent.lastSession = sessionFormData.date;
    } else {
      updatedStudent.nextSession = sessionFormData.date;
    }

    // تحديث بيانات الطالب
    setStudent(updatedStudent);

    // حفظ بيانات الطالب في localStorage
    const storageKey = `student_${id}`;
    localStorage.setItem(storageKey, JSON.stringify(updatedStudent));

    // تحديث الطالب في قائمة الطلاب
    const savedStudents = localStorage.getItem('students');
    if (savedStudents) {
      const students = JSON.parse(savedStudents);
      const updatedStudents = students.map(s => {
        if (s.id === id) {
          return {
            ...s,
            lastSession: sessionFormData.status === 'completed' ? sessionFormData.date : s.lastSession,
            nextSession: sessionFormData.status === 'upcoming' ? sessionFormData.date : s.nextSession,
          };
        }
        return s;
      });

      // حفظ قائمة الطلاب المحدثة
      localStorage.setItem('students', JSON.stringify(updatedStudents));
    }

    // إغلاق النافذة المنبثقة وإعادة تعيين النموذج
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
    console.log("StudentDetails useEffect called with id:", id);

    // Fetch student data
    // In a real app, this would be an API call
    const fetchData = async () => {
      setLoading(true);

      // استرجاع بيانات الطلاب من localStorage
      const savedStudents = localStorage.getItem('students');
      const students = savedStudents ? JSON.parse(savedStudents) : [];

      console.log("Requested student ID:", id);
      console.log("Available student IDs:", students.map(s => s.id));

      // البحث عن الطالب باستخدام المعرف
      let foundStudent = null;

      // محاولة العثور على الطالب باستخدام المعرف كما هو
      foundStudent = students.find(s => s.id === id);

      if (!foundStudent) {
        // إذا لم يتم العثور على الطالب، حاول استخدام المعرف كرقم
        foundStudent = students.find(s => s.id === String(id));
      }

      console.log("Found student:", foundStudent);

      // إذا لم يتم العثور على الطالب، انتقل إلى صفحة الطلاب
      if (!foundStudent && students.length > 0) {
        navigate('/students');
        return;
      } else if (!foundStudent && students.length === 0) {
        // إذا لم يكن هناك طلاب، أنشئ طالب افتراضي
        foundStudent = {
          id: '1',
          name: 'طالب جديد',
          email: 'student@example.com',
          phone: '0123456789',
          progress: 0,
          lastSession: '-',
          nextSession: '-',
          joinDate: new Date().toISOString().split('T')[0]
        };
      }

      // استخدم الطالب الذي تم العثور عليه
      let studentToUse = foundStudent;

      // Check if we have saved data in localStorage
      const storageKey = `student_${id}`;
      const savedStudentData = localStorage.getItem(storageKey);

      if (savedStudentData) {
        try {
          const parsedData = JSON.parse(savedStudentData);
          console.log("Found saved student data:", parsedData);
          studentToUse = { ...studentToUse, ...parsedData };
        } catch (error) {
          console.error("Error parsing saved student data:", error);
        }
      }

      console.log("Student to use:", studentToUse);
      setStudent(studentToUse);

      // Set form data for edit mode
      setFormData({
        name: studentToUse.name,
        phone: studentToUse.phone,
        age: studentToUse.age || '',
        level: studentToUse.level || '',
        memorizedParts: studentToUse.memorizedParts || 0,
        joinDate: studentToUse.joinDate || new Date().toISOString().split('T')[0],
        lastSession: studentToUse.lastSession || '-',
        nextSession: studentToUse.nextSession || '-',
        profileImage: studentToUse.profileImage || null,
      });

      // Set image preview
      setImagePreview(studentToUse.profileImage || null);

      // استرجاع الجلسات من localStorage
      const sessionsKey = `student_${id}_sessions`;
      const savedSessions = localStorage.getItem(sessionsKey);
      const sessions = savedSessions ? JSON.parse(savedSessions) : [];

      setSessions(sessions);

      // استرجاع بيانات التقدم من localStorage
      const progressKey = `student_${id}_progress`;
      const savedProgress = localStorage.getItem(progressKey);
      const progressData = savedProgress ? JSON.parse(savedProgress) : [];

      setProgressData(progressData);

      // استرجاع بيانات السور من localStorage
      const surahKey = `student_${id}_surah`;
      const savedSurah = localStorage.getItem(surahKey);

      if (savedSurah) {
        setSurahData(JSON.parse(savedSurah));
      } else {
        // إذا لم تكن هناك بيانات محفوظة، استخدم بيانات افتراضية
        const surahs = [
          { name: 'الفاتحة', verses: 7 },
          { name: 'البقرة', verses: 286 },
          { name: 'آل عمران', verses: 200 },
          { name: 'النساء', verses: 176 },
          { name: 'المائدة', verses: 120 },
          { name: 'الأنعام', verses: 165 }
        ];

        const surahProgress = surahs.map(surah => {
          return {
            name: surah.name,
            memorized: 0,
            remaining: surah.verses,
            percentage: 0
          };
        });

        setSurahData(surahProgress);
        localStorage.setItem(surahKey, JSON.stringify(surahProgress));
      }

      // استرجاع بيانات الحضور من localStorage
      const attendanceKey = `student_${id}_attendance`;
      const savedAttendance = localStorage.getItem(attendanceKey);

      if (savedAttendance) {
        setAttendanceData(JSON.parse(savedAttendance));
      } else {
        // إذا لم تكن هناك بيانات محفوظة، استخدم بيانات افتراضية
        const defaultAttendance = [
          { name: 'حضور', value: 0 },
          { name: 'غياب', value: 0 }
        ];

        setAttendanceData(defaultAttendance);
        localStorage.setItem(attendanceKey, JSON.stringify(defaultAttendance));
      }

      // Generate strengths and weaknesses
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

      // Check if we have saved strengths and weaknesses in localStorage
      const strengthsWeaknessesKey = `student_${id}_strengths_weaknesses`;
      const savedStrengthsWeaknesses = localStorage.getItem(strengthsWeaknessesKey);

      if (savedStrengthsWeaknesses) {
        try {
          const parsedData = JSON.parse(savedStrengthsWeaknesses);
          console.log("Found saved strengths and weaknesses:", parsedData);
          setStrengthsWeaknesses(parsedData);
        } catch (error) {
          console.error("Error parsing saved strengths and weaknesses:", error);
          setStrengthsWeaknesses(defaultStrengthsWeaknesses);
        }
      } else {
        setStrengthsWeaknesses(defaultStrengthsWeaknesses);
      }

      // استرجاع الملاحظات من localStorage
      const notesKey = `student_${id}_notes`;
      const savedNotes = localStorage.getItem(notesKey);

      if (savedNotes) {
        setNotes(JSON.parse(savedNotes));
      } else {
        // إذا لم تكن هناك ملاحظات محفوظة، استخدم قائمة فارغة
        setNotes([]);
        localStorage.setItem(notesKey, JSON.stringify([]));
      }

      setLoading(false);
    };

    fetchData();
  }, [id]);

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
              imagePreview={imagePreview}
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                  <Form.Label className="text-dark fw-medium">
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
                    <Form.Label htmlFor="isWeekly" className="text-dark fw-medium mb-0">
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
const StudentOverview = ({ student, progressData, attendanceData, strengthsWeaknesses, onEditStrengthsWeaknesses, onUpdateAttendance }) => {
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
                  <div className="info-value ms-2 text-dark fw-bold">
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
                  <div className="info-value ms-2 text-dark fw-bold">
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
                  <div className="info-value ms-2 text-dark fw-bold">{student.phone}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-check me-2"></i>
                    تاريخ الانضمام:
                  </div>
                  <div className="info-value ms-2 text-dark fw-bold">{student.joinDate}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-event me-2"></i>
                    آخر جلسة:
                  </div>
                  <div className="info-value ms-2 text-dark fw-bold">{student.lastSession}</div>
                </div>
                <div className="d-flex mb-3 align-items-center">
                  <div className="info-label text-primary fw-bold" style={{ minWidth: '120px' }}>
                    <i className="bi bi-calendar-date me-2"></i>
                    الجلسة القادمة:
                  </div>
                  <div className="info-value ms-2 text-dark fw-bold">{student.nextSession}</div>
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
                    <span className="ms-2 text-dark fw-bold">{student.progress}%</span>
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
                        <span className="text-dark fw-medium">{strength}</span>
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
                        <span className="text-dark fw-medium">{weakness}</span>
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
                        <span className="text-dark fw-medium">حضور ({attendanceData[0].value})</span>
                      </div>
                      <div className="d-flex align-items-center">
                        <div className="color-box bg-danger me-2" style={{ width: 15, height: 15 }}></div>
                        <span className="text-dark fw-medium">غياب ({attendanceData[1].value})</span>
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
const StudentEditForm = ({ formData, handleChange, handleSubmit, handleImageChange, imagePreview }) => {
  return (
    <FadeInUp>
      <Card className="shadow">
        <Card.Body>
          <Card.Title className="border-bottom pb-3 mb-4">تعديل بيانات الطالب</Card.Title>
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
                    variant="outline-danger"
                    size="sm"
                    className="ms-2"
                    onClick={() => {
                      // Reset profile image
                      const event = { target: { name: 'profileImage', value: null } };
                      handleChange(event);
                      // This will be handled in the parent component
                    }}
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
                    <Form.Label className="text-dark fw-medium">الاسم</Form.Label>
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
                    <Form.Label className="text-dark fw-medium">العمر</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="number"
                        name="age"
                        value={formData.age}
                        onChange={handleChange}
                        min="5"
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
                    <Form.Label className="text-dark fw-medium">رقم الهاتف</Form.Label>
                    <motion.div whileHover={{ boxShadow: "0 0 8px rgba(76, 175, 80, 0.5)" }}>
                      <Form.Control
                        type="text"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        required
                        placeholder="أدخل رقم هاتف الطالب"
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
                  transition={{ duration: 0.3, delay: 0.6 }}
                >
                  <Form.Group className="mb-4">
                    <Form.Label className="text-dark fw-medium">المستوى</Form.Label>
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
                    <Form.Label className="text-dark fw-medium">عدد الأجزاء المحفوظة</Form.Label>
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
                    <Form.Label className="text-dark fw-medium">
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
                    <Form.Label className="text-dark fw-medium">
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
                    <Form.Label className="text-dark fw-medium">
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
