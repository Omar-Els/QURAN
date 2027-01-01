import { useState, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Form, Modal, Tabs, Tab, Badge, ProgressBar } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  subscribeStudents,
  subscribeCompetitions,
  saveCompetition,
  deleteCompetition,
} from '../services/firestoreService';
import { getEffectiveRole } from '../features/auth/authSlice';
import CompetitionPdfModal from '../components/competitions/CompetitionPdfModal';
import CompetitionResultsModal from '../components/competitions/CompetitionResultsModal';
import { getRankLabel } from '../utils/competitionExport';

const Competitions = () => {
  const { t } = useTranslation();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const canManage = effectiveRole === 'admin' || effectiveRole === 'teacher';

  const [students, setStudents] = useState([]);
  const [competitions, setCompetitions] = useState([]);

  // PDF Export & Manual Results/WhatsApp Modals (stored by ID so live snapshots stay reflected)
  const [pdfCompetitionId, setPdfCompetitionId] = useState(null);
  const [pdfCompetitionFallback, setPdfCompetitionFallback] = useState(null);
  const [pdfJustCreated, setPdfJustCreated] = useState(false);
  const [resultsCompetitionId, setResultsCompetitionId] = useState(null);

  const pdfCompetition = useMemo(() => {
    if (!pdfCompetitionId) return null;
    return competitions.find((c) => String(c.id) === String(pdfCompetitionId)) || pdfCompetitionFallback;
  }, [competitions, pdfCompetitionId, pdfCompetitionFallback]);

  const resultsCompetition = useMemo(() => {
    if (!resultsCompetitionId) return null;
    return competitions.find((c) => String(c.id) === String(resultsCompetitionId)) || null;
  }, [competitions, resultsCompetitionId]);

  const setPdfCompetition = (comp) => {
    setPdfCompetitionId(comp?.id ?? null);
    setPdfCompetitionFallback(comp || null);
  };

  const setResultsCompetition = (comp) => {
    setResultsCompetitionId(comp?.id ?? null);
  };

  useEffect(() => {
    const unsubStudents = subscribeStudents(
      (data) => setStudents(data),
      (error) => console.error('Error subscribing to students in Competitions:', error)
    );
    const unsubCompetitions = subscribeCompetitions(
      (data) => setCompetitions(data),
      (error) => console.error('Error subscribing to competitions in Firestore:', error)
    );
    return () => {
      unsubStudents();
      unsubCompetitions();
    };
  }, []);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedCompetition, setSelectedCompetition] = useState(null);
  const [activeTab, setActiveTab] = useState('info');

  const [formData, setFormData] = useState({
    title: '',
    date: '',
    category: 'general',
    parts: 1,
    partsFilter: 'all',
    searchTerm: '',
    ageGroup: 'all',
    minAge: 7,
    maxAge: 18,
    participants: [],
    questions: [],
  });

  const [questionForm, setQuestionForm] = useState({
    text: '',
    answer: '',
  });

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedCompetition(null);
    setFormData({
      title: '',
      date: '',
      category: 'general',
      parts: 1,
      partsFilter: 'all',
      searchTerm: '',
      ageGroup: 'all',
      minAge: 7,
      maxAge: 18,
      participants: [],
      questions: [],
    });
    setQuestionForm({
      text: '',
      answer: '',
    });
    setActiveTab('info');
  };

  const handleShowAddModal = () => {
    setModalMode('add');
    setFormData({
      ...formData,
      date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const handleShowEditModal = (competition) => {
    setModalMode('edit');
    setSelectedCompetition(competition);
    setFormData({
      title: competition.title,
      date: competition.date,
      category: competition.category || 'general',
      parts: competition.parts || 1,
      partsFilter: 'all',
      searchTerm: '',
      ageGroup: competition.ageGroup || 'all',
      minAge: competition.minAge || 7,
      maxAge: competition.maxAge || 18,
      participants: (competition.participants || []).map(p => p.id),
      questions: [...(competition.questions || [])],
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const getPartsBadgeColor = (memorizedParts, requiredParts) => {
    if (!requiredParts) return 'bg-primary';
    if (memorizedParts === requiredParts) {
      return 'bg-success text-white';
    } else if (memorizedParts > requiredParts) {
      return 'bg-info text-dark';
    } else if (memorizedParts >= requiredParts * 0.7) {
      return 'bg-warning text-dark';
    } else {
      return 'bg-danger text-white';
    }
  };

  const getComparisonText = (memorizedParts, requiredParts) => {
    if (memorizedParts === requiredParts) {
      return 'مطابق للمطلوب';
    } else if (memorizedParts > requiredParts) {
      return `أكثر بـ ${memorizedParts - requiredParts} جزء`;
    } else {
      return `أقل بـ ${requiredParts - memorizedParts} جزء`;
    }
  };

  const getComparisonTextColor = (memorizedParts, requiredParts) => {
    if (memorizedParts === requiredParts) {
      return 'text-success';
    } else if (memorizedParts > requiredParts) {
      return 'text-info';
    } else if (memorizedParts >= requiredParts * 0.7) {
      return 'text-warning';
    } else {
      return 'text-danger';
    }
  };

  const getProgressColor = (memorizedParts, requiredParts) => {
    if (!requiredParts) return '#194825';
    if (memorizedParts === requiredParts) return '#1C522B';
    if (memorizedParts > requiredParts) return '#2B6B5A';
    if (memorizedParts >= requiredParts * 0.7) return '#C6A147';
    return '#dc3545';
  };

  const handleQuestionChange = (e) => {
    const { name, value } = e.target;
    setQuestionForm({
      ...questionForm,
      [name]: value,
    });
  };

  const handleAddQuestion = () => {
    if (questionForm.text && questionForm.answer) {
      const newQuestion = {
        id: Date.now().toString(),
        text: questionForm.text,
        answer: questionForm.answer,
      };

      setFormData({
        ...formData,
        questions: [...formData.questions, newQuestion],
      });

      setQuestionForm({
        text: '',
        answer: '',
      });
    }
  };

  const handleRemoveQuestion = (questionId) => {
    setFormData({
      ...formData,
      questions: formData.questions.filter(q => q.id !== questionId),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const selectedParticipants = students.filter(student => formData.participants.includes(student.id));

    try {
      if (modalMode === 'add') {
        const newCompetition = {
          id: Date.now().toString(),
          title: formData.title,
          date: formData.date,
          category: formData.category,
          parts: formData.parts,
          ageGroup: formData.ageGroup,
          minAge: formData.minAge,
          maxAge: formData.maxAge,
          participants: selectedParticipants,
          questions: formData.questions,
          maxScore: 100,
          results: [],
          createdBy: user?.id || '',
          createdByName: user?.name || '',
          teacherId: effectiveRole === 'teacher' ? user?.id || '' : '',
        };

        await saveCompetition(newCompetition);
        handleCloseModal();

        // Automatically offer PDF exam paper export right after creating the competition
        setPdfCompetition(newCompetition);
        setPdfJustCreated(true);
      } else {
        const updatedCompetition = {
          ...selectedCompetition,
          title: formData.title,
          date: formData.date,
          category: formData.category,
          parts: formData.parts,
          ageGroup: formData.ageGroup,
          minAge: formData.minAge,
          maxAge: formData.maxAge,
          participants: selectedParticipants,
          questions: formData.questions,
        };

        await saveCompetition(updatedCompetition);
        handleCloseModal();
      }
    } catch (error) {
      console.error('Error saving competition to Firestore:', error);
      alert('حدث خطأ أثناء حفظ المسابقة في قاعدة البيانات');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm(t('common.confirm'))) {
      try {
        await deleteCompetition(id);
      } catch (error) {
        console.error('Error deleting competition from Firestore:', error);
      }
    }
  };

  const handleCompetitionResultsSaved = (updatedCompetition) => {
    if (updatedCompetition?.id) {
      setResultsCompetitionId(updatedCompetition.id);
    }
  };

  return (
    <Container fluid>
      <motion.div>
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h2 className="mb-1">{t('nav.competitions')}</h2>
            <small className="text-muted">
              إنشاء المسابقات، تصدير أوراق الامتحان بصيغة PDF، رصد الدرجات يدوياً وإرسال النتائج عبر الواتساب
            </small>
          </div>
          {canManage && (
            <Button variant="primary" onClick={handleShowAddModal}>
              <i className="bi bi-plus-circle me-2"></i>
              {t('competitions.createCompetition')}
            </Button>
          )}
        </div>

        <Row className="g-4">
          {competitions.map((competition) => (
            <Col md={6} lg={4} key={competition.id}>
              <motion.div className="h-100">
                <Card className="h-100 competition-card">
                  <Card.Header className="bg-primary text-white position-relative py-3">
                    <h5 className="mb-0 d-flex align-items-center pe-5">
                      <i className="bi bi-trophy me-2" style={{ color: '#E8CF84' }}></i>
                      {competition.title}
                    </h5>
                    <Badge
                      bg={(competition.results || []).length > 0 ? "success" : "warning"}
                      text={(competition.results || []).length > 0 ? undefined : "dark"}
                      className="position-absolute top-0 end-0 mt-2 me-2"
                    >
                      {(competition.results || []).length > 0 ? t('completed') : t('upcoming')}
                    </Badge>
                  </Card.Header>
                  <Card.Body className="d-flex flex-column">
                    <div className="competition-info mb-4">
                      <div className="d-flex align-items-center mb-3">
                        <div className="info-icon me-2">
                          <i className="bi bi-calendar-event text-primary"></i>
                        </div>
                        <div>
                          <small className="text-muted d-block">{t('competitions.date')}</small>
                          <strong>{competition.date}</strong>
                        </div>
                      </div>

                      <div className="d-flex align-items-center mb-3">
                        <div className="info-icon me-2">
                          <i className="bi bi-people text-primary"></i>
                        </div>
                        <div>
                          <small className="text-muted d-block">{t('competitions.participants')}</small>
                          <div className="d-flex align-items-center">
                            <strong className="me-2">{(competition.participants || []).length}</strong>
                            <div className="participant-avatars">
                              {(competition.participants || []).slice(0, 3).map((participant, i) => (
                                <span
                                  key={participant.id || i}
                                  className="participant-avatar"
                                  style={{ zIndex: 3-i, backgroundColor: `hsl(${130 + i * 25}, 45%, 32%)` }}
                                  title={participant.name}
                                >
                                  {(participant.name || 'ط').charAt(0)}
                                </span>
                              ))}
                              {(competition.participants || []).length > 3 && (
                                <span className="participant-avatar more-participants">
                                  +{(competition.participants || []).length - 3}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="d-flex align-items-center mb-3">
                        <div className="info-icon me-2">
                          <i className="bi bi-tag text-primary"></i>
                        </div>
                        <div>
                          <small className="text-muted d-block">فئة المسابقة</small>
                          <strong>
                            {competition.category === 'general' && 'عامة'}
                            {competition.category === 'one_part' && 'جزء واحد'}
                            {competition.category === 'two_parts' && 'جزئين'}
                            {competition.category === 'five_parts' && 'خمسة أجزاء'}
                            {competition.category === 'ten_parts' && 'عشرة أجزاء'}
                            {competition.category === 'fifteen_parts' && 'خمسة عشر جزء'}
                            {competition.category === 'full_quran' && 'القرآن كاملاً'}
                            {!competition.category && 'عامة'}
                          </strong>
                        </div>
                      </div>

                      <div className="d-flex align-items-center mb-3">
                        <div className="info-icon me-2">
                          <i className="bi bi-book text-primary"></i>
                        </div>
                        <div>
                          <small className="text-muted d-block">عدد الأجزاء</small>
                          <strong>{competition.parts || 1} {(competition.parts || 1) === 1 ? 'جزء' : 'أجزاء'}</strong>
                        </div>
                      </div>

                      <div className="d-flex align-items-center mb-3">
                        <div className="info-icon me-2">
                          <i className="bi bi-question-circle text-primary"></i>
                        </div>
                        <div>
                          <small className="text-muted d-block">{t('competitions.questions')}</small>
                          <strong>{(competition.questions || []).length}</strong>
                        </div>
                      </div>

                      {(competition.results || []).length > 0 && (
                        <div className="mt-3">
                          <small className="text-muted d-block mb-2 fw-bold">{t('competitions.results')}</small>
                          <div className="results-summary">
                            {competition.results.map((result, i) => {
                              const student = students.find(s => String(s.id) === String(result.studentId));
                              const pct = result.percentage !== undefined ? result.percentage : result.score;
                              return (
                                <div key={result.studentId || i} className="mb-2">
                                  <div className="d-flex justify-content-between align-items-center mb-1 gap-1">
                                    <small className="fw-semibold text-truncate">
                                      {result.rank ? `${getRankLabel(result.rank)} ` : ''}
                                      {result.studentName || student?.name || `متسابق ${i+1}`}
                                    </small>
                                    <small className="text-nowrap">
                                      <strong>
                                        {result.rawScore !== undefined && result.maxScore
                                          ? `${result.rawScore}/${result.maxScore} (${pct}%)`
                                          : `${pct}%`}
                                      </strong>
                                      {canManage && result.whatsappSentAt && (
                                        <i className="bi bi-whatsapp text-success ms-1" title="تم إرسال النتيجة على الواتساب"></i>
                                      )}
                                    </small>
                                  </div>
                                  <ProgressBar
                                    now={pct}
                                    variant={pct >= 80 ? "success" : pct >= 60 ? "info" : "warning"}
                                    style={{ height: "6px" }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto">
                      {canManage && (
                        <div className="d-flex flex-column gap-2">
                          <div className="d-flex gap-2">
                            <Button
                              variant="outline-primary"
                              size="sm"
                              className="flex-fill"
                              onClick={() => {
                                setPdfJustCreated(false);
                                setPdfCompetition(competition);
                              }}
                            >
                              <i className="bi bi-file-earmark-pdf me-1"></i>
                              تصدير PDF
                            </Button>

                            <Button
                              variant="success"
                              size="sm"
                              className="flex-fill"
                              onClick={() => setResultsCompetition(competition)}
                            >
                              <i className="bi bi-whatsapp me-1"></i>
                              رصد النتائج
                            </Button>
                          </div>

                          <div className="d-flex justify-content-end gap-2">
                            <Button
                              variant="outline-secondary"
                              size="sm"
                              onClick={() => handleShowEditModal(competition)}
                              title="تعديل المسابقة"
                            >
                              <i className="bi bi-pencil me-1"></i>
                              تعديل
                            </Button>

                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => handleDelete(competition.id)}
                              title="حذف المسابقة"
                            >
                              <i className="bi bi-trash"></i>
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </Card.Body>
                </Card>
              </motion.div>
            </Col>
          ))}
        </Row>

        {competitions.length === 0 && (
          <Col xs={12}>
            <Card className="text-center py-5">
              <Card.Body>
                <i className="bi bi-trophy fs-1 text-muted"></i>
                <p className="mt-3">{t('common.noData')}</p>
                {canManage && (
                  <Button variant="primary" onClick={handleShowAddModal}>
                    {t('competitions.createCompetition')}
                  </Button>
                )}
              </Card.Body>
            </Card>
          </Col>
        )}

        {/* Add/Edit Competition Modal */}
        <Modal show={showModal} onHide={handleCloseModal} size="lg" centered>
          <Modal.Header className="border-0 pb-0">
            <Modal.Title className="w-100 text-center">
              <div className="d-flex align-items-center justify-content-center">
                <i className={`bi ${modalMode === 'add' ? 'bi-trophy-fill' : 'bi-trophy'} me-2 text-warning fs-3`}></i>
                <span>{modalMode === 'add' ? 'إنشاء مسابقة جديدة' : 'تعديل المسابقة'}</span>
              </div>
            </Modal.Title>
            <Button
              variant="link"
              className="position-absolute top-0 end-0 text-secondary border-0 fs-4"
              onClick={handleCloseModal}
              style={{ backgroundColor: 'transparent', boxShadow: 'none' }}
            >
              <i className="bi bi-x"></i>
            </Button>
          </Modal.Header>
          <Modal.Body>
            <Tabs
              activeKey={activeTab}
              onSelect={(k) => setActiveTab(k)}
              className="mb-4 nav-fill"
              variant="pills"
            >
              <Tab
                eventKey="info"
                title={
                  <div className="d-flex align-items-center justify-content-center">
                    <i className="bi bi-info-circle me-2"></i>
                    <span>معلومات المسابقة</span>
                    {activeTab === 'info' && <i className="bi bi-check-circle-fill ms-2 text-success"></i>}
                  </div>
                }
              >
                <div className="p-3 border rounded shadow-sm" style={{ background: 'linear-gradient(135deg, #f0f7f0, #e8f4f8)' }}>
                  <Form onSubmit={(e) => e.preventDefault()}>
                    <Form.Group className="mb-4">
                      <Form.Label className="text-dark fw-bold">
                        <i className="bi bi-award me-1 text-primary"></i>
                        {t('competitions.title')}
                      </Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-primary text-white">
                          <i className="bi bi-trophy"></i>
                        </span>
                        <Form.Control
                          type="text"
                          name="title"
                          value={formData.title}
                          onChange={handleChange}
                          required
                          placeholder="أدخل عنوان المسابقة..."
                          className="form-control-lg"
                          style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                        />
                      </div>
                      <div className="form-text text-dark mt-1 opacity-75">
                        <i className="bi bi-info-circle me-1"></i>
                        أدخل عنوانًا واضحًا ومميزًا للمسابقة
                      </div>
                    </Form.Group>

                    <Row>
                      <Col md={6}>
                        <Form.Group className="mb-4">
                          <Form.Label className="text-dark fw-bold">
                            <i className="bi bi-calendar-event me-1 text-success"></i>
                            {t('competitions.date')}
                          </Form.Label>
                          <div className="input-group">
                            <span className="input-group-text bg-success text-white">
                              <i className="bi bi-calendar-check"></i>
                            </span>
                            <Form.Control
                              type="date"
                              name="date"
                              value={formData.date}
                              onChange={handleChange}
                              required
                              className="form-control-lg"
                              style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                            />
                            <Button
                              variant="outline-success"
                              onClick={() => setFormData({...formData, date: new Date().toISOString().split('T')[0]})}
                              title="تعيين إلى اليوم"
                              style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                            >
                              <i className="bi bi-calendar-day"></i>
                            </Button>
                          </div>
                          <div className="form-text text-dark mt-1 opacity-75">
                            <i className="bi bi-info-circle me-1"></i>
                            حدد تاريخ إقامة المسابقة
                          </div>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group className="mb-4">
                          <Form.Label className="text-dark fw-bold">
                            <i className="bi bi-tag me-1 text-info"></i>
                            فئة المسابقة
                          </Form.Label>
                          <div className="input-group">
                            <span className="input-group-text bg-info text-white">
                              <i className="bi bi-bookmark"></i>
                            </span>
                            <Form.Select
                              name="category"
                              value={formData.category}
                              onChange={handleChange}
                              required
                              className="form-control-lg"
                              style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                            >
                              <option value="general">عامة</option>
                              <option value="one_part">جزء واحد</option>
                              <option value="two_parts">جزئين</option>
                              <option value="five_parts">خمسة أجزاء</option>
                              <option value="ten_parts">عشرة أجزاء</option>
                              <option value="fifteen_parts">خمسة عشر جزء</option>
                              <option value="full_quran">القرآن كاملاً</option>
                            </Form.Select>
                          </div>
                          <div className="form-text text-dark mt-1 opacity-75">
                            <i className="bi bi-info-circle me-1"></i>
                            اختر فئة المسابقة
                          </div>
                        </Form.Group>
                      </Col>
                    </Row>

                    <Form.Group className="mb-4">
                      <Form.Label className="text-dark fw-bold">
                        <i className="bi bi-book me-1 text-warning"></i>
                        عدد الأجزاء المطلوبة
                      </Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-warning text-dark">
                          <i className="bi bi-123"></i>
                        </span>
                        <Form.Control
                          type="number"
                          name="parts"
                          value={formData.parts}
                          onChange={handleChange}
                          min="1"
                          max="30"
                          required
                          className="form-control-lg"
                          style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                        />
                      </div>
                      <div className="form-text text-dark mt-1 opacity-75">
                        <i className="bi bi-info-circle me-1"></i>
                        حدد عدد الأجزاء المطلوبة في المسابقة
                      </div>
                      <div className="mt-2">
                        <div className="d-flex align-items-center">
                          <span className="badge bg-warning text-dark me-2">
                            <i className="bi bi-book-fill me-1"></i>
                            {formData.parts} {formData.parts === 1 ? 'جزء' : 'أجزاء'}
                          </span>
                          <div className="progress flex-grow-1" style={{ height: '10px' }}>
                            <div
                              className="progress-bar bg-warning"
                              role="progressbar"
                              style={{ width: `${(formData.parts / 30) * 100}%` }}
                              aria-valuenow={formData.parts}
                              aria-valuemin="1"
                              aria-valuemax="30"
                            ></div>
                          </div>
                        </div>
                      </div>
                    </Form.Group>

                    <Form.Group className="mb-4">
                      <Form.Label className="text-dark fw-bold">
                        <i className="bi bi-person-badge me-1 text-info"></i>
                        الفئة العمرية
                      </Form.Label>
                      <div className="input-group mb-3">
                        <span className="input-group-text bg-info text-white">
                          <i className="bi bi-people"></i>
                        </span>
                        <Form.Select
                          name="ageGroup"
                          value={formData.ageGroup}
                          onChange={(e) => {
                            const value = e.target.value;
                            let minAge = 7;
                            let maxAge = 18;

                            if (value === 'children') {
                              minAge = 7;
                              maxAge = 12;
                            } else if (value === 'youth') {
                              minAge = 13;
                              maxAge = 18;
                            } else if (value === 'adults') {
                              minAge = 19;
                              maxAge = 100;
                            }

                            setFormData({
                              ...formData,
                              ageGroup: value,
                              minAge,
                              maxAge
                            });
                          }}
                          required
                          className="form-control-lg"
                          style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                        >
                          <option value="all">جميع الأعمار</option>
                          <option value="children">الأطفال (7-12 سنة)</option>
                          <option value="youth">الشباب (13-18 سنة)</option>
                          <option value="adults">البالغين (19+ سنة)</option>
                          <option value="custom">تخصيص</option>
                        </Form.Select>
                      </div>

                      {formData.ageGroup === 'custom' && (
                        <div className="row g-2 mb-3">
                          <div className="col-md-6">
                            <div className="input-group">
                              <span className="input-group-text bg-secondary text-white">
                                <i className="bi bi-arrow-down-circle"></i>
                              </span>
                              <Form.Control
                                type="number"
                                name="minAge"
                                value={formData.minAge}
                                onChange={handleChange}
                                min="1"
                                max="100"
                                placeholder="الحد الأدنى للعمر"
                                className="form-control"
                                style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                              />
                              <span className="input-group-text">سنة</span>
                            </div>
                          </div>
                          <div className="col-md-6">
                            <div className="input-group">
                              <span className="input-group-text bg-secondary text-white">
                                <i className="bi bi-arrow-up-circle"></i>
                              </span>
                              <Form.Control
                                type="number"
                                name="maxAge"
                                value={formData.maxAge}
                                onChange={handleChange}
                                min={formData.minAge}
                                max="100"
                                placeholder="الحد الأقصى للعمر"
                                className="form-control"
                                style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                              />
                              <span className="input-group-text">سنة</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="form-text text-dark mt-1 opacity-75">
                        <i className="bi bi-info-circle me-1"></i>
                        حدد الفئة العمرية المستهدفة للمسابقة
                      </div>

                      <div className="mt-2">
                        <div className="d-flex align-items-center">
                          <span className="badge bg-info text-dark me-2">
                            <i className="bi bi-person-fill me-1"></i>
                            {formData.ageGroup === 'all' ? 'جميع الأعمار' :
                             formData.ageGroup === 'children' ? 'الأطفال' :
                             formData.ageGroup === 'youth' ? 'الشباب' :
                             formData.ageGroup === 'adults' ? 'البالغين' :
                             `${formData.minAge} - ${formData.maxAge} سنة`}
                          </span>
                          {formData.ageGroup !== 'all' && (
                            <div className="progress flex-grow-1" style={{ height: '10px' }}>
                              <div
                                className="progress-bar bg-info"
                                role="progressbar"
                                style={{
                                  width: `${((formData.maxAge - formData.minAge) / 100) * 100}%`,
                                  marginLeft: `${(formData.minAge / 100) * 100}%`
                                }}
                                aria-valuenow={formData.maxAge - formData.minAge}
                                aria-valuemin="0"
                                aria-valuemax="100"
                              ></div>
                            </div>
                          )}
                        </div>
                      </div>
                    </Form.Group>

                    <Form.Group className="mb-4">
                      <Form.Label className="text-dark fw-bold">
                        <i className="bi bi-people me-1 text-info"></i>
                        {t('competitions.participants')}
                      </Form.Label>

                      <div className="mb-3 p-3 rounded border" style={{ background: 'linear-gradient(135deg, rgba(0, 123, 255, 0.05), rgba(0, 123, 255, 0.1))' }}>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <div className="d-flex align-items-center">
                            <i className="bi bi-funnel-fill me-2 text-primary"></i>
                            <span className="text-dark fw-bold">خيارات اختيار الطلاب</span>
                          </div>
                          <div>
                            <Button
                              variant="outline-success"
                              size="sm"
                              className="me-1"
                              onClick={() => {
                                // اختيار جميع الطلاب المعروضين حاليًا بعد التصفية
                                const filteredStudents = students.filter(student => {
                                  // تطبيق البحث
                                  if (formData.searchTerm && !student.name.includes(formData.searchTerm)) {
                                    return false;
                                  }

                                  // حساب عدد الأجزاء المحفوظة للطالب
                                  const memorizedParts = student.memorizedParts || 0;

                                  // تطبيق تصفية الأجزاء
                                  let passPartsFilter = true;
                                  if (formData.partsFilter && formData.partsFilter !== 'all') {
                                    if (formData.partsFilter === 'exact') {
                                      passPartsFilter = memorizedParts === formData.parts;
                                    } else if (formData.partsFilter === 'more') {
                                      passPartsFilter = memorizedParts > formData.parts;
                                    } else if (formData.partsFilter === 'less') {
                                      passPartsFilter = memorizedParts < formData.parts;
                                    }
                                  }

                                  // تطبيق تصفية العمر
                                  let passAgeFilter = true;
                                  if (formData.ageGroup && formData.ageGroup !== 'all') {
                                    const studentAge = student.age || 0;
                                    passAgeFilter = studentAge >= formData.minAge && studentAge <= formData.maxAge;
                                  }

                                  return passPartsFilter && passAgeFilter;
                                });

                                const filteredIds = filteredStudents.map(s => s.id);
                                setFormData({
                                  ...formData,
                                  participants: [...new Set([...formData.participants, ...filteredIds])]
                                });
                              }}
                              title="اختيار جميع الطلاب المعروضين"
                            >
                              <i className="bi bi-check-all me-1"></i>
                              اختيار الكل
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => setFormData({...formData, participants: []})}
                              title="إلغاء اختيار جميع الطلاب"
                            >
                              <i className="bi bi-x-circle me-1"></i>
                              إلغاء الكل
                            </Button>
                          </div>
                        </div>

                        <div className="mb-3">
                          <div className="d-flex align-items-center mb-2">
                            <i className="bi bi-search me-2 text-primary"></i>
                            <span className="text-dark">البحث عن طالب</span>
                          </div>
                          <div className="input-group">
                            <span className="input-group-text bg-primary text-white">
                              <i className="bi bi-search"></i>
                            </span>
                            <Form.Control
                              type="text"
                              placeholder="اكتب اسم الطالب..."
                              value={formData.searchTerm || ''}
                              onChange={(e) => setFormData({...formData, searchTerm: e.target.value})}
                              style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                            />
                            {formData.searchTerm && (
                              <Button
                                variant="outline-secondary"
                                onClick={() => setFormData({...formData, searchTerm: ''})}
                              >
                                <i className="bi bi-x"></i>
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="mb-3">
                          <div className="d-flex align-items-center mb-2">
                            <i className="bi bi-filter-circle me-2 text-primary"></i>
                            <span className="text-dark">تصفية حسب الأجزاء المحفوظة</span>
                          </div>
                          <div className="d-flex flex-wrap gap-2">
                            <Button
                              variant={formData.partsFilter === 'all' ? 'primary' : 'outline-primary'}
                              size="sm"
                              onClick={() => setFormData({...formData, partsFilter: 'all'})}
                            >
                              <i className="bi bi-grid-3x3-gap me-1"></i>
                              الكل
                            </Button>
                            <Button
                              variant={formData.partsFilter === 'exact' ? 'primary' : 'outline-primary'}
                              size="sm"
                              onClick={() => setFormData({...formData, partsFilter: 'exact'})}
                            >
                              <i className="bi bi-check2-circle me-1"></i>
                              مطابق ({formData.parts})
                            </Button>
                            <Button
                              variant={formData.partsFilter === 'more' ? 'primary' : 'outline-primary'}
                              size="sm"
                              onClick={() => setFormData({...formData, partsFilter: 'more'})}
                            >
                              <i className="bi bi-arrow-up-circle me-1"></i>
                              أكثر من ({formData.parts})
                            </Button>
                            <Button
                              variant={formData.partsFilter === 'less' ? 'primary' : 'outline-primary'}
                              size="sm"
                              onClick={() => setFormData({...formData, partsFilter: 'less'})}
                            >
                              <i className="bi bi-arrow-down-circle me-1"></i>
                              أقل من ({formData.parts})
                            </Button>
                          </div>
                        </div>

                        <div>
                          <div className="d-flex align-items-center mb-2">
                            <i className="bi bi-person-badge me-2 text-info"></i>
                            <span className="text-dark">تصفية حسب العمر</span>
                          </div>
                          <div className="d-flex flex-wrap gap-2">
                            <div className="badge bg-light text-dark p-2 d-flex align-items-center">
                              <span className="me-2">الفئة العمرية:</span>
                              <span className="badge bg-info">
                                {formData.ageGroup === 'all' ? 'جميع الأعمار' :
                                 formData.ageGroup === 'children' ? 'الأطفال (7-12)' :
                                 formData.ageGroup === 'youth' ? 'الشباب (13-18)' :
                                 formData.ageGroup === 'adults' ? 'البالغين (19+)' :
                                 `${formData.minAge} - ${formData.maxAge} سنة`}
                              </span>
                            </div>

                            {formData.ageGroup !== 'all' && (
                              <Button
                                variant="outline-info"
                                size="sm"
                                onClick={() => setFormData({...formData, ageGroup: 'all'})}
                                title="إظهار جميع الأعمار"
                              >
                                <i className="bi bi-funnel me-1"></i>
                                إلغاء تصفية العمر
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="border rounded p-3 shadow-sm" style={{
                        maxHeight: '300px',
                        overflowY: 'auto',
                        background: 'linear-gradient(135deg, rgba(240, 248, 255, 0.8), rgba(230, 245, 255, 0.8))'
                      }}>
                        {students.length > 0 ? (
                          <>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <div className="text-primary fw-bold">
                                <i className="bi bi-person-lines-fill me-1"></i>
                                قائمة الطلاب المتاحين
                              </div>
                              <div className="badge bg-info text-dark">
                                {students
                                  .filter(student => {
                                    // تطبيق البحث
                                    if (formData.searchTerm && !student.name.includes(formData.searchTerm)) {
                                      return false;
                                    }

                                    // حساب عدد الأجزاء المحفوظة للطالب
                                    const memorizedParts = student.memorizedParts || 0;

                                    // تطبيق التصفية
                                    if (!formData.partsFilter || formData.partsFilter === 'all') {
                                      return true;
                                    } else if (formData.partsFilter === 'exact') {
                                      return memorizedParts === formData.parts;
                                    } else if (formData.partsFilter === 'more') {
                                      return memorizedParts > formData.parts;
                                    } else if (formData.partsFilter === 'less') {
                                      return memorizedParts < formData.parts;
                                    }
                                    return true;
                                  }).length
                                } طالب
                              </div>
                            </div>

                            <div className="row">
                              {students
                                .filter(student => {
                                  // تطبيق البحث
                                  if (formData.searchTerm && !student.name.includes(formData.searchTerm)) {
                                    return false;
                                  }

                                  // حساب عدد الأجزاء المحفوظة للطالب
                                  const memorizedParts = student.memorizedParts || 0;

                                  // تطبيق تصفية الأجزاء
                                  let passPartsFilter = true;
                                  if (formData.partsFilter && formData.partsFilter !== 'all') {
                                    if (formData.partsFilter === 'exact') {
                                      passPartsFilter = memorizedParts === formData.parts;
                                    } else if (formData.partsFilter === 'more') {
                                      passPartsFilter = memorizedParts > formData.parts;
                                    } else if (formData.partsFilter === 'less') {
                                      passPartsFilter = memorizedParts < formData.parts;
                                    }
                                  }

                                  // تطبيق تصفية العمر
                                  let passAgeFilter = true;
                                  if (formData.ageGroup && formData.ageGroup !== 'all') {
                                    const studentAge = student.age || 0;
                                    passAgeFilter = studentAge >= formData.minAge && studentAge <= formData.maxAge;
                                  }

                                  return passPartsFilter && passAgeFilter;
                                })
                                .map(student => (
                                  <div className="col-md-6 mb-2" key={student.id}>
                                    <div
                                      className={`p-3 rounded ${formData.participants.includes(student.id) ? 'border-success' : ''} border shadow-sm`}
                                      style={{
                                        background: formData.participants.includes(student.id)
                                          ? 'linear-gradient(135deg, rgba(76, 175, 80, 0.1), rgba(76, 175, 80, 0.2))'
                                          : 'rgba(255, 255, 255, 0.7)',
                                        cursor: 'pointer',
                                        transition: 'all 0.3s ease'
                                      }}
                                      onClick={() => {
                                        // تبديل حالة اختيار الطالب عند النقر على البطاقة بأكملها
                                        if (formData.participants.includes(student.id)) {
                                          setFormData({
                                            ...formData,
                                            participants: formData.participants.filter(id => id !== student.id)
                                          });
                                        } else {
                                          setFormData({
                                            ...formData,
                                            participants: [...formData.participants, student.id]
                                          });
                                        }
                                      }}
                                    >
                                      <div className="d-flex align-items-center justify-content-between">
                                        <div className="d-flex align-items-center">
                                          <Form.Check
                                            type="checkbox"
                                            id={`participant-${student.id}`}
                                            checked={formData.participants.includes(student.id)}
                                            onChange={() => {
                                              if (formData.participants.includes(student.id)) {
                                                setFormData({
                                                  ...formData,
                                                  participants: formData.participants.filter(id => id !== student.id)
                                                });
                                              } else {
                                                setFormData({
                                                  ...formData,
                                                  participants: [...formData.participants, student.id]
                                                });
                                              }
                                            }}
                                            className="me-2"
                                          />
                                          <span className="participant-avatar me-2 d-flex align-items-center justify-content-center"
                                            style={{
                                              backgroundColor: `hsl(${parseInt(student.id) * 60}, 70%, 60%)`,
                                              width: '30px',
                                              height: '30px',
                                              borderRadius: '50%',
                                              color: 'white',
                                              fontWeight: 'bold'
                                            }}>
                                            {student.name.charAt(0)}
                                          </span>
                                          <div>
                                            <div className="text-dark fw-bold">{student.name}</div>
                                            <div className="d-flex align-items-center">
                                              <small className="text-muted me-2">{student.level || 'مستوى غير محدد'}</small>
                                              {student.age && (
                                                <span className="badge bg-secondary">
                                                  <i className="bi bi-person-badge me-1"></i>
                                                  {student.age} سنة
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                        <div className="d-flex flex-column align-items-end">
                                          <div className="d-flex align-items-center">
                                            <div className="me-2 text-center">
                                              <div className="fw-bold text-dark">الأجزاء المحفوظة</div>
                                              <div className={`fs-5 fw-bold ${getComparisonTextColor(student.memorizedParts || 0, formData.parts)}`}>
                                                {student.memorizedParts || 0} <small>جزء</small>
                                              </div>
                                            </div>
                                            <div
                                              className="rounded-circle d-flex align-items-center justify-content-center"
                                              style={{
                                                width: '45px',
                                                height: '45px',
                                                background: `conic-gradient(${getProgressColor(student.memorizedParts || 0, formData.parts)} ${(student.memorizedParts || 0) / 30 * 360}deg, #e9ecef 0deg)`,
                                                position: 'relative'
                                              }}
                                            >
                                              <div
                                                className="rounded-circle d-flex align-items-center justify-content-center bg-white"
                                                style={{
                                                  width: '35px',
                                                  height: '35px',
                                                  position: 'absolute',
                                                  zIndex: 1
                                                }}
                                              >
                                                <span className="small fw-bold">{Math.round((student.memorizedParts || 0) / 30 * 100)}%</span>
                                              </div>
                                            </div>
                                          </div>

                                          {student.memorizedParts && formData.parts && (
                                            <div className="mt-2 text-center">
                                              <span className={`badge ${getPartsBadgeColor(student.memorizedParts || 0, formData.parts)}`}>
                                                {getComparisonText(student.memorizedParts || 0, formData.parts)}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                            </div>

                            {students.filter(student => {
                              // تطبيق البحث
                              if (formData.searchTerm && !student.name.includes(formData.searchTerm)) {
                                return false;
                              }

                              // حساب عدد الأجزاء المحفوظة للطالب
                              const memorizedParts = student.memorizedParts || 0;

                              // تطبيق التصفية
                              if (!formData.partsFilter || formData.partsFilter === 'all') {
                                return true;
                              } else if (formData.partsFilter === 'exact') {
                                return memorizedParts === formData.parts;
                              } else if (formData.partsFilter === 'more') {
                                return memorizedParts > formData.parts;
                              } else if (formData.partsFilter === 'less') {
                                return memorizedParts < formData.parts;
                              }
                              return true;
                            }).length === 0 && (
                              <div className="text-center py-3">
                                <i className="bi bi-search fs-1 text-muted"></i>
                                <p className="mt-2 text-dark">لا توجد نتائج مطابقة للبحث</p>
                                <Button
                                  variant="outline-primary"
                                  size="sm"
                                  onClick={() => setFormData({...formData, searchTerm: '', partsFilter: 'all'})}
                                >
                                  <i className="bi bi-arrow-repeat me-1"></i>
                                  إعادة ضبط التصفية
                                </Button>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-center py-3">
                            <i className="bi bi-people fs-1 text-info"></i>
                            <p className="mt-2 text-dark">لا يوجد طلاب متاحين</p>
                            <p className="text-primary">قم بإضافة طلاب أولاً من صفحة الطلاب</p>
                          </div>
                        )}
                      </div>
                      <div className="form-text text-dark mt-1 opacity-75">
                        <i className="bi bi-info-circle me-1"></i>
                        اختر الطلاب المشاركين في المسابقة
                      </div>

                      {/* عرض الطلاب المختارين */}
                      {formData.participants.length > 0 && (
                        <div className="mt-3 p-3 border rounded" style={{ background: 'linear-gradient(135deg, rgba(25, 135, 84, 0.05), rgba(25, 135, 84, 0.1))' }}>
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <div className="d-flex align-items-center">
                              <i className="bi bi-person-check-fill me-2 text-success fs-5"></i>
                              <span className="text-dark fw-bold">الطلاب المختارون للمسابقة</span>
                            </div>
                            <span className="badge bg-success">
                              {formData.participants.length} طالب
                            </span>
                          </div>

                          <div className="d-flex flex-wrap gap-2 mt-2">
                            {formData.participants.map(participantId => {
                              const participant = students.find(s => s.id === participantId);
                              if (!participant) return null;

                              return (
                                <div
                                  key={participant.id}
                                  className="badge bg-light text-dark border d-flex align-items-center p-2"
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    setFormData({
                                      ...formData,
                                      participants: formData.participants.filter(id => id !== participant.id)
                                    });
                                  }}
                                  title="انقر لإزالة الطالب"
                                >
                                  <span
                                    className="d-inline-block me-1 rounded-circle"
                                    style={{
                                      width: '20px',
                                      height: '20px',
                                      backgroundColor: `hsl(${parseInt(participant.id) * 60}, 70%, 60%)`,
                                      color: 'white',
                                      fontSize: '12px',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center'
                                    }}
                                  >
                                    {participant.name.charAt(0)}
                                  </span>
                                  <span>{participant.name}</span>
                                  <div className="d-flex gap-1 ms-1">
                                    <span
                                      className="badge"
                                      style={{
                                        backgroundColor: getProgressColor(participant.memorizedParts || 0, formData.parts),
                                        color: 'white',
                                        fontSize: '10px'
                                      }}
                                    >
                                      {participant.memorizedParts || 0} جزء
                                    </span>
                                    {participant.age && (
                                      <span
                                        className="badge bg-secondary"
                                        style={{
                                          fontSize: '10px'
                                        }}
                                      >
                                        {participant.age} سنة
                                      </span>
                                    )}
                                  </div>
                                  <i className="bi bi-x-circle ms-1 text-danger"></i>
                                </div>
                              );
                            })}
                          </div>

                          {/* إحصائيات الطلاب المختارين */}
                          <div className="mt-3 pt-2 border-top">
                            <div className="row g-2">
                              <div className="col-md-4">
                                <div className="p-2 rounded bg-light text-center">
                                  <div className="text-muted small">متوسط الأجزاء المحفوظة</div>
                                  <div className="fw-bold fs-5">
                                    {formData.participants.length > 0
                                      ? (formData.participants.reduce((sum, id) => {
                                          const student = students.find(s => s.id === id);
                                          return sum + (student?.memorizedParts || 0);
                                        }, 0) / formData.participants.length).toFixed(1)
                                      : 0} جزء
                                  </div>
                                </div>
                              </div>
                              <div className="col-md-4">
                                <div className="p-2 rounded bg-light text-center">
                                  <div className="text-muted small">الطلاب المؤهلون</div>
                                  <div className="fw-bold fs-5 text-success">
                                    {formData.participants.filter(id => {
                                      const student = students.find(s => s.id === id);
                                      return (student?.memorizedParts || 0) >= formData.parts;
                                    }).length} طالب
                                  </div>
                                </div>
                              </div>
                              <div className="col-md-4">
                                <div className="p-2 rounded bg-light text-center">
                                  <div className="text-muted small">الطلاب غير المؤهلين</div>
                                  <div className="fw-bold fs-5 text-danger">
                                    {formData.participants.filter(id => {
                                      const student = students.find(s => s.id === id);
                                      return (student?.memorizedParts || 0) < formData.parts;
                                    }).length} طالب
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="mt-3 d-flex flex-wrap gap-2">
                        <span className="badge bg-info text-dark">
                          <i className="bi bi-people-fill me-1"></i>
                          المشاركون: {formData.participants.length} طالب
                        </span>
                        <span className="badge bg-success text-white">
                          <i className="bi bi-book-fill me-1"></i>
                          المسابقة: {formData.parts} {formData.parts === 1 ? 'جزء' : 'أجزاء'}
                        </span>
                      </div>
                    </Form.Group>
                  </Form>
                </div>
              </Tab>

              <Tab
                eventKey="questions"
                title={
                  <div className="d-flex align-items-center justify-content-center">
                    <i className="bi bi-question-circle me-2"></i>
                    <span>أسئلة المسابقة</span>
                    {activeTab === 'questions' && <i className="bi bi-check-circle-fill ms-2 text-success"></i>}
                  </div>
                }
              >
                <div className="p-3 border rounded shadow-sm" style={{ background: 'linear-gradient(135deg, #f0f7f0, #e8f4f8)' }}>
                  <div className="mb-4 p-3 rounded shadow-sm border" style={{ background: 'linear-gradient(135deg, rgba(240, 255, 240, 0.8), rgba(230, 250, 250, 0.8))' }}>
                    <h5 className="d-flex align-items-center border-bottom pb-2 mb-3 text-dark">
                      <i className="bi bi-plus-circle-fill text-success me-2"></i>
                      {t('competitions.addQuestion')}
                    </h5>
                    <Form onSubmit={(e) => { e.preventDefault(); handleAddQuestion(); }}>
                      <Form.Group className="mb-3">
                        <Form.Label className="text-dark fw-bold">
                          <i className="bi bi-chat-left-text me-1 text-primary"></i>
                          {t('competitions.questionText')}
                        </Form.Label>
                        <div className="input-group">
                          <span className="input-group-text bg-primary text-white">
                            <i className="bi bi-question-circle"></i>
                          </span>
                          <Form.Control
                            type="text"
                            name="text"
                            value={questionForm.text}
                            onChange={handleQuestionChange}
                            placeholder="أدخل نص السؤال..."
                            className="form-control-lg"
                            style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                          />
                        </div>
                        <div className="form-text text-dark mt-1 opacity-75">
                          <i className="bi bi-info-circle me-1"></i>
                          أدخل سؤالًا واضحًا ومحددًا
                        </div>
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label className="text-dark fw-bold">
                          <i className="bi bi-check-circle me-1 text-success"></i>
                          {t('competitions.correctAnswer')}
                        </Form.Label>
                        <div className="input-group">
                          <span className="input-group-text bg-success text-white">
                            <i className="bi bi-check-lg"></i>
                          </span>
                          <Form.Control
                            type="text"
                            name="answer"
                            value={questionForm.answer}
                            onChange={handleQuestionChange}
                            placeholder="أدخل الإجابة الصحيحة..."
                            className="form-control-lg"
                            style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                          />
                        </div>
                        <div className="form-text text-dark mt-1 opacity-75">
                          <i className="bi bi-info-circle me-1"></i>
                          أدخل الإجابة الصحيحة للسؤال
                        </div>
                      </Form.Group>

                      <div className="d-grid">
                        <Button
                          variant="success"
                          onClick={handleAddQuestion}
                          disabled={!questionForm.text || !questionForm.answer}
                          className="py-2"
                          style={{ background: 'linear-gradient(to right, #4caf50, #45a049)' }}
                        >
                          <i className="bi bi-plus-circle me-2"></i>
                          {t('competitions.addQuestion')}
                        </Button>
                      </div>
                    </Form>
                  </div>

                  <div className="mt-4">
                    <h5 className="d-flex align-items-center border-bottom pb-2 mb-3 text-dark">
                      <i className="bi bi-list-check text-primary me-2"></i>
                      {t('competitions.questions')}
                      <span className="badge bg-primary ms-2">{formData.questions.length}</span>
                    </h5>
                    {formData.questions.length > 0 ? (
                      <div className="table-responsive">
                        <Table hover className="border" style={{ background: 'rgba(255, 255, 255, 0.7)' }}>
                          <thead style={{ background: 'linear-gradient(135deg, rgba(33, 150, 243, 0.1), rgba(33, 150, 243, 0.2))' }}>
                            <tr>
                              <th className="text-center" width="50">#</th>
                              <th>{t('competitions.questionText')}</th>
                              <th>{t('competitions.correctAnswer')}</th>
                              <th className="text-center" width="80">{t('common.edit')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {formData.questions.map((question, index) => (
                              <tr key={question.id} className="align-middle" style={{
                                background: index % 2 === 0
                                  ? 'rgba(255, 255, 255, 0.5)'
                                  : 'rgba(240, 248, 255, 0.5)'
                              }}>
                                <td className="text-center fw-bold">{index + 1}</td>
                                <td className="text-dark">{question.text}</td>
                                <td className="text-success fw-bold">{question.answer}</td>
                                <td className="text-center">
                                  <Button
                                    variant="outline-danger"
                                    size="sm"
                                    onClick={() => handleRemoveQuestion(question.id)}
                                    className="rounded-circle"
                                    title="حذف السؤال"
                                    style={{ background: 'rgba(255, 255, 255, 0.7)' }}
                                  >
                                    <i className="bi bi-trash"></i>
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    ) : (
                      <div className="text-center py-5 rounded border" style={{
                        background: 'linear-gradient(135deg, rgba(240, 248, 255, 0.8), rgba(230, 245, 255, 0.8))'
                      }}>
                        <i className="bi bi-question-circle fs-1 text-primary opacity-75"></i>
                        <p className="mt-3 text-dark">لم تتم إضافة أسئلة بعد</p>
                        <p className="text-primary fw-bold">أضف أسئلة للمسابقة باستخدام النموذج أعلاه</p>
                      </div>
                    )}
                  </div>
                </div>
              </Tab>
            </Tabs>

            <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
              <Button
                variant="outline-secondary"
                onClick={handleCloseModal}
                className="d-flex align-items-center"
              >
                <i className="bi bi-x-circle me-1"></i>
                {t('common.cancel')}
              </Button>

              {activeTab === 'info' ? (
                <div className="d-flex align-items-center">
                  <div className="me-3 text-muted d-none d-md-block">
                    <small>الخطوة 1 من 2</small>
                    <div className="progress" style={{ height: '5px', width: '100px' }}>
                      <div className="progress-bar bg-success" style={{ width: '50%' }}></div>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => setActiveTab('questions')}
                    className="d-flex align-items-center"
                    disabled={!formData.title || !formData.date || formData.participants.length === 0}
                  >
                    <span>الخطوة التالية</span>
                    <i className="bi bi-arrow-left ms-2"></i>
                  </Button>
                </div>
              ) : (
                <div className="d-flex align-items-center">
                  <div className="me-3 text-muted d-none d-md-block">
                    <small>الخطوة 2 من 2</small>
                    <div className="progress" style={{ height: '5px', width: '100px' }}>
                      <div className="progress-bar bg-success" style={{ width: '100%' }}></div>
                    </div>
                  </div>
                  <div>
                    <Button
                      variant="outline-primary"
                      className="me-2 d-flex align-items-center"
                      onClick={() => setActiveTab('info')}
                    >
                      <i className="bi bi-arrow-right me-1"></i>
                      <span>السابق</span>
                    </Button>
                    <Button
                      variant="success"
                      onClick={handleSubmit}
                      disabled={!formData.title || !formData.date || formData.participants.length === 0}
                      className="d-flex align-items-center"
                    >
                      <i className="bi bi-check-circle me-1"></i>
                      <span>{modalMode === 'add' ? 'إنشاء المسابقة' : 'حفظ التغييرات'}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {activeTab === 'info' && formData.title && formData.date && formData.participants.length > 0 && (
              <div className="alert mt-3 border" style={{
                background: 'linear-gradient(135deg, rgba(76, 175, 80, 0.1), rgba(76, 175, 80, 0.2))',
                borderColor: '#4caf50'
              }}>
                <div className="d-flex">
                  <i className="bi bi-check-circle-fill me-2 fs-5 text-success"></i>
                  <div>
                    <strong className="text-success">معلومات المسابقة مكتملة!</strong>
                    <p className="mb-0 text-dark">يمكنك الانتقال إلى الخطوة التالية لإضافة أسئلة المسابقة.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'questions' && formData.questions.length === 0 && (
              <div className="alert mt-3 border" style={{
                background: 'linear-gradient(135deg, rgba(255, 193, 7, 0.1), rgba(255, 193, 7, 0.2))',
                borderColor: '#ffc107'
              }}>
                <div className="d-flex">
                  <i className="bi bi-exclamation-triangle-fill me-2 fs-5 text-warning"></i>
                  <div>
                    <strong className="text-warning">لم تتم إضافة أسئلة بعد!</strong>
                    <p className="mb-0 text-dark">يمكنك إنشاء المسابقة بدون أسئلة وإضافتها لاحقًا، أو إضافة أسئلة الآن.</p>
                  </div>
                </div>
              </div>
            )}
          </Modal.Body>
        </Modal>

        {/* Export Exam Paper PDF Modal */}
        <CompetitionPdfModal
          show={!!pdfCompetition}
          onHide={() => {
            setPdfCompetition(null);
            setPdfJustCreated(false);
          }}
          competition={pdfCompetition}
          justCreated={pdfJustCreated}
          onOpenResults={(comp) => setResultsCompetition(comp)}
        />

        {/* Manual Grading & WhatsApp Notifications Modal */}
        <CompetitionResultsModal
          show={!!resultsCompetition}
          onHide={() => setResultsCompetition(null)}
          competition={resultsCompetition}
          students={students}
          onSaved={handleCompetitionResultsSaved}
        />
      </motion.div>
    </Container>
  );
};

export default Competitions;


