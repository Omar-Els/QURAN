import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Table, Form, Modal, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { getReviews, saveReview, deleteReview } from '../services/firestoreService';
import { getEffectiveRole } from '../features/auth/authSlice';

const SURAHS = [
  { id: 1, name: 'الفاتحة', verses: 7 },
  { id: 2, name: 'البقرة', verses: 286 },
  { id: 3, name: 'آل عمران', verses: 200 },
  { id: 4, name: 'النساء', verses: 176 },
  { id: 5, name: 'المائدة', verses: 120 },
  { id: 6, name: 'الأنعام', verses: 165 },
  { id: 7, name: 'الأعراف', verses: 206 },
  { id: 8, name: 'الأنفال', verses: 75 },
  { id: 9, name: 'التوبة', verses: 129 },
  { id: 10, name: 'يونس', verses: 109 },
  { id: 11, name: 'هود', verses: 123 },
  { id: 12, name: 'يوسف', verses: 111 },
  { id: 13, name: 'الرعد', verses: 43 },
  { id: 14, name: 'إبراهيم', verses: 52 },
  { id: 15, name: 'الحجر', verses: 99 },
  { id: 16, name: 'النحل', verses: 128 },
  { id: 17, name: 'الإسراء', verses: 111 },
  { id: 18, name: 'الكهف', verses: 110 },
  { id: 19, name: 'مريم', verses: 98 },
  { id: 20, name: 'طه', verses: 135 },
  { id: 21, name: 'الأنبياء', verses: 112 },
  { id: 22, name: 'الحج', verses: 78 },
  { id: 23, name: 'المؤمنون', verses: 118 },
  { id: 24, name: 'النور', verses: 64 },
  { id: 25, name: 'الفرقان', verses: 77 },
  { id: 26, name: 'الشعراء', verses: 227 },
  { id: 27, name: 'النمل', verses: 93 },
  { id: 28, name: 'القصص', verses: 88 },
  { id: 29, name: 'العنكبوت', verses: 69 },
  { id: 30, name: 'الروم', verses: 60 },
];

const Review = () => {
  const { t } = useTranslation();
  const authState = useSelector((state) => state.auth);
  const { user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const surahs = SURAHS;

  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    let active = true;
    const loadReviews = async () => {
      try {
        const list = await getReviews();
        if (active) {
          setReviews(
            list.map((review) => ({
              ...review,
              surah: SURAHS.find((s) => s.id === Number(review.surahId)) || SURAHS[0],
            }))
          );
        }
      } catch (error) {
        console.error('Error loading reviews from Firestore:', error);
      }
    };
    loadReviews();
    return () => { active = false; };
  }, []);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [selectedReview, setSelectedReview] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    date: '',
    surahId: '',
    fromVerse: 1,
    toVerse: 1,
    rating: 5,
    notes: '',
  });

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedReview(null);
    setFormData({
      date: '',
      surahId: '',
      fromVerse: 1,
      toVerse: 1,
      rating: 5,
      notes: '',
    });
  };

  const handleShowAddModal = () => {
    setModalMode('add');
    setFormData({
      date: new Date().toISOString().split('T')[0],
      surahId: '',
      fromVerse: 1,
      toVerse: 1,
      rating: 5,
      notes: '',
    });
    setShowModal(true);
  };

  const handleShowEditModal = (review) => {
    setModalMode('edit');
    setSelectedReview(review);
    setFormData({
      date: review.date,
      surahId: review.surah.id.toString(),
      fromVerse: review.fromVerse,
      toVerse: review.toVerse,
      rating: review.rating,
      notes: review.notes,
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'surahId' && value) {
      const selectedSurah = surahs.find(surah => surah.id === parseInt(value, 10));
      if (selectedSurah) {
        setFormData({
          ...formData,
          [name]: value,
          fromVerse: 1,
          toVerse: Math.min(10, selectedSurah.verses)
        });
        return;
      }
    }

    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const selectedSurah = surahs.find(surah => surah.id === parseInt(formData.surahId, 10));

    if (!selectedSurah) {
      alert('الرجاء اختيار سورة صالحة');
      return;
    }

    const fromVerse = parseInt(formData.fromVerse, 10);
    const toVerse = parseInt(formData.toVerse, 10);

    if (fromVerse > toVerse) {
      alert('يجب أن تكون الآية الأولى أقل من أو تساوي الآية الأخيرة');
      return;
    }

    if (toVerse > selectedSurah.verses) {
      alert(`سورة ${selectedSurah.name} تحتوي على ${selectedSurah.verses} آية فقط`);
      return;
    }

    try {
      if (modalMode === 'add') {
        const id = Date.now().toString();
        const docPayload = {
          id,
          date: formData.date,
          surahId: selectedSurah.id,
          surahName: selectedSurah.name,
          fromVerse,
          toVerse,
          rating: parseInt(formData.rating, 10),
          notes: formData.notes,
          userId: user?.id || '',
          userName: user?.name || '',
          userRole: effectiveRole,
          teacherId: effectiveRole === 'teacher' ? user?.id || '' : '',
        };
        await saveReview(docPayload);
        setReviews(prev => [...prev, { ...docPayload, surah: selectedSurah }]);
      } else {
        const docPayload = {
          id: selectedReview.id,
          date: formData.date,
          surahId: selectedSurah.id,
          surahName: selectedSurah.name,
          fromVerse,
          toVerse,
          rating: parseInt(formData.rating, 10),
          notes: formData.notes,
          userId: selectedReview.userId || user?.id || '',
          userName: selectedReview.userName || user?.name || '',
          userRole: selectedReview.userRole || effectiveRole,
          teacherId: selectedReview.teacherId || (effectiveRole === 'teacher' ? user?.id || '' : ''),
        };
        await saveReview(docPayload);
        setReviews(prev =>
          prev.map(r => (r.id === selectedReview.id ? { ...docPayload, surah: selectedSurah } : r))
        );
      }

      handleCloseModal();
    } catch (error) {
      console.error('Error saving review to Firestore:', error);
      alert('حدث خطأ أثناء حفظ المراجعة في قاعدة البيانات');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm(t('common.confirm'))) {
      try {
        await deleteReview(id);
        setReviews(prev => prev.filter(review => review.id !== id));
      } catch (error) {
        console.error('Error deleting review from Firestore:', error);
      }
    }
  };

  const roleScopedReviews =
    effectiveRole === 'admin'
      ? reviews
      : reviews.filter((r) => !r.userId || String(r.userId) === String(user?.id));

  const filteredReviews = roleScopedReviews.filter(review =>
    review.surah.name.includes(searchTerm) ||
    (review.notes || '').includes(searchTerm) ||
    (review.userName || '').includes(searchTerm)
  );

  // Sort reviews by date (newest first)
  const sortedReviews = [...filteredReviews].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-primary fw-bold">
              <i className="bi bi-journal-text me-2"></i>
              {t('review.personalReview')}
            </h2>
            <p className="text-muted mb-0">سجل مراجعاتك اليومية للقرآن الكريم وتتبع تقدمك</p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Button variant="primary" onClick={handleShowAddModal} className="d-flex align-items-center">
              <i className="bi bi-plus-circle me-2"></i>
              {t('review.addReview')}
            </Button>
          </motion.div>
        </div>

        {/* إحصائيات المراجعة */}
        <Row className="g-4 mb-4">
          <Col md={4}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
            >
              <Card className="h-100 border-0 shadow-sm overflow-hidden stat-card bg-success-light">
                <Card.Body className="text-center p-4">
                  <i className="bi bi-journal-check fs-1 text-success mb-3"></i>
                  <Card.Title className="text-success fw-bold">إجمالي المراجعات</Card.Title>
                  <Card.Text className="fs-1 fw-bold text-body mt-2">
                    {roleScopedReviews.length}
                  </Card.Text>
                  <small className="text-muted">إجمالي عدد المراجعات المسجلة</small>
                </Card.Body>
              </Card>
            </motion.div>
          </Col>
          <Col md={4}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
            >
              <Card className="h-100 border-0 shadow-sm overflow-hidden stat-card bg-success-light">
                <Card.Body className="text-center p-4">
                  <i className="bi bi-calendar-check fs-1 text-success mb-3"></i>
                  <Card.Title className="text-success fw-bold">مراجعات الشهر</Card.Title>
                  <Card.Text className="fs-1 fw-bold text-body mt-2">
                    {roleScopedReviews.filter(review => {
                      const reviewDate = new Date(review.date);
                      const now = new Date();
                      return reviewDate.getMonth() === now.getMonth() &&
                             reviewDate.getFullYear() === now.getFullYear();
                    }).length}
                  </Card.Text>
                  <small className="text-muted">عدد المراجعات في الشهر الحالي</small>
                </Card.Body>
              </Card>
            </motion.div>
          </Col>
          <Col md={4}>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
            >
              <Card className="h-100 border-0 shadow-sm overflow-hidden stat-card bg-success-light">
                <Card.Body className="text-center p-4">
                  <i className="bi bi-star-fill fs-1 text-success mb-3"></i>
                  <Card.Title className="text-success fw-bold">متوسط التقييم</Card.Title>
                  <Card.Text className="fs-1 fw-bold text-body mt-2">
                    {roleScopedReviews.length > 0
                      ? (roleScopedReviews.reduce((sum, review) => sum + review.rating, 0) / roleScopedReviews.length).toFixed(1)
                      : '-'}
                  </Card.Text>
                  <small className="text-muted">متوسط تقييم المراجعات</small>
                </Card.Body>
              </Card>
            </motion.div>
          </Col>
        </Row>

        {/* إضافة CSS للبطاقات */}
        <style jsx="true">{`
          .bg-success-light {
            background-color: rgba(76, 175, 80, 0.08);
          }

          .stat-card {
            transition: all 0.3s ease;
          }

          .stat-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1) !important;
          }
        `}</style>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <Card className="mb-4 border-0 shadow-sm">
            <Card.Body>
              <Form>
                <Form.Group>
                  <div className="input-group">
                    <span className="input-group-text bg-success text-white">
                      <i className="bi bi-search"></i>
                    </span>
                    <Form.Control
                      type="text"
                      placeholder="ابحث عن السورة أو الملاحظات..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="py-2"
                    />
                    {searchTerm && (
                      <Button
                        variant="outline-secondary"
                        onClick={() => setSearchTerm('')}
                        title="مسح البحث"
                      >
                        <i className="bi bi-x-lg"></i>
                      </Button>
                    )}
                  </div>
                  <div className="d-flex justify-content-between align-items-center mt-2">
                    <div className="text-muted small">
                      <i className="bi bi-info-circle me-1"></i>
                      يمكنك البحث عن اسم السورة أو الملاحظات
                    </div>
                    <div className="text-success small">
                      {filteredReviews.length} نتيجة
                    </div>
                  </div>
                </Form.Group>
              </Form>
            </Card.Body>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-body-tertiary py-3">
              <h5 className="mb-0 text-success">
                <i className="bi bi-list-check me-2"></i>
                سجل المراجعات
              </h5>
            </Card.Header>
            <Card.Body>
              <div className="table-responsive">
                <Table hover className="align-middle">
                  <thead>
                    <tr>
                      <th className="text-success">{t('review.date')}</th>
                      <th className="text-success">{t('review.surah')}</th>
                      <th className="text-success">{t('review.fromVerse')} - {t('review.toVerse')}</th>
                      <th className="text-success">{t('review.rating')}</th>
                      <th className="text-success">{t('review.notes')}</th>
                      <th className="text-success text-center">{t('common.edit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedReviews.length > 0 ? (
                      sortedReviews.map((review, index) => (
                        <motion.tr
                          key={review.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3, delay: index * 0.05 }}
                          whileHover={{ backgroundColor: 'rgba(76, 175, 80, 0.05)' }}
                        >
                          <td
                            className="review-date-cell"
                            data-day={new Date(review.date).getDate()}
                          >
                            <div className="date-text">
                              {new Date(review.date).toLocaleDateString('ar-SA', { weekday: 'long' })}
                              <br />
                              <small className="text-muted">{new Date(review.date).toLocaleDateString('ar-SA', { year: 'numeric', month: 'long', day: 'numeric' })}</small>
                            </div>
                          </td>
                          <td>
                            <span className="fw-medium">{review.surah.name}</span>
                            <div className="small text-muted">
                              سورة رقم {review.surah.id}
                              {effectiveRole === 'admin' && review.userName && (
                                <Badge bg="secondary" className="ms-2">
                                  {review.userName}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center">
                              <Badge bg="success" className="me-2">{review.fromVerse}</Badge>
                              <i className="bi bi-arrow-left mx-1 text-success"></i>
                              <Badge bg="success">{review.toVerse}</Badge>
                              <span className="ms-2 text-muted small">
                                ({review.toVerse - review.fromVerse + 1} آية)
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="rating-stars">
                              {[...Array(5)].map((_, i) => (
                                <i
                                  key={i}
                                  className={`bi bi-star${i < review.rating ? '-fill' : ''} ${i < review.rating ? 'text-success' : 'text-muted'}`}
                                ></i>
                              ))}
                            </div>
                          </td>
                          <td>
                            {review.notes ? (
                              <div className="notes-cell">
                                {review.notes}
                              </div>
                            ) : (
                              <span className="text-muted small">لا توجد ملاحظات</span>
                            )}
                          </td>
                          <td>
                            <div className="d-flex justify-content-center">
                              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                                <Button
                                  variant="outline-success"
                                  size="sm"
                                  className="me-2 rounded-circle"
                                  onClick={() => handleShowEditModal(review)}
                                >
                                  <i className="bi bi-pencil"></i>
                                </Button>
                              </motion.div>
                              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                                <Button
                                  variant="outline-danger"
                                  size="sm"
                                  className="rounded-circle"
                                  onClick={() => handleDelete(review.id)}
                                >
                                  <i className="bi bi-trash"></i>
                                </Button>
                              </motion.div>
                            </div>
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="text-center py-5">
                          <div className="empty-state">
                            <div className="empty-state-icon bg-body-secondary rounded-circle mb-3">
                              <i className="bi bi-journal-x fs-1 text-muted"></i>
                            </div>
                            <h5 className="text-muted">{t('common.noData')}</h5>
                            <p className="text-muted mb-3">لم تقم بإضافة أي مراجعات بعد</p>
                            <Button variant="success" onClick={handleShowAddModal}>
                              <i className="bi bi-plus-circle me-2"></i>
                              إضافة مراجعة جديدة
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>

          {/* إضافة CSS للعناصر */}
          <style jsx="true">{`
            .review-date-cell {
              position: relative;
              padding-right: 60px !important;
              min-width: 180px;
            }

            .review-date-cell::before {
              content: attr(data-day);
              position: absolute;
              right: 10px;
              top: 50%;
              transform: translateY(-50%);
              width: 40px;
              height: 40px;
              background-color: rgba(198, 161, 71, 0.16);
              color: #143E20;
              border: 1px solid rgba(198, 161, 71, 0.45);
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              font-weight: bold;
              font-size: 1.2rem;
            }

            .date-text {
              font-weight: 500;
            }

            .notes-cell {
              max-width: 200px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }

            .empty-state {
              padding: 2rem;
            }

            .empty-state-icon {
              width: 80px;
              height: 80px;
              display: flex;
              align-items: center;
              justify-content: center;
              margin: 0 auto;
            }

            .rating-stars {
              font-size: 1.1rem;
            }
          `}</style>
        </motion.div>

        {/* Add/Edit Review Modal */}
        <Modal show={showModal} onHide={handleCloseModal} size="lg" centered>
          <Modal.Header className="border-0 pb-0">
            <Modal.Title className="w-100 text-center">
              <div className="d-flex align-items-center justify-content-center">
                <i className={`bi ${modalMode === 'add' ? 'bi-journal-plus' : 'bi-journal-text'} me-2 text-primary fs-3`}></i>
                <span>{modalMode === 'add' ? 'إضافة مراجعة جديدة' : 'تعديل المراجعة'}</span>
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
            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3">
                <Form.Label>
                  <i className="bi bi-calendar-event me-1"></i>
                  {t('review.date')}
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
                  />
                  <Button
                    variant="outline-secondary"
                    onClick={() => setFormData({...formData, date: new Date().toISOString().split('T')[0]})}
                    title="تعيين إلى اليوم"
                  >
                    <i className="bi bi-calendar-day"></i>
                  </Button>
                </div>
                <div className="form-text text-muted mt-1">
                  <i className="bi bi-info-circle me-1"></i>
                  تاريخ المراجعة
                </div>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>{t('review.surah')}</Form.Label>
                <div className="position-relative">
                  <Form.Select
                    name="surahId"
                    value={formData.surahId}
                    onChange={handleChange}
                    required
                    className="form-select-lg"
                  >
                    <option value="">{t('common.select')}</option>
                    {surahs.map(surah => (
                      <option key={surah.id} value={surah.id}>
                        {surah.id}. {surah.name} ({surah.verses} {t('verses')})
                      </option>
                    ))}
                  </Form.Select>
                  <div className="form-text text-muted mt-1">
                    <i className="bi bi-info-circle me-1"></i>
                    اختر السورة التي قمت بمراجعتها
                  </div>
                </div>
              </Form.Group>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>{t('review.fromVerse')}</Form.Label>
                    <div className="input-group">
                      <span className="input-group-text bg-primary text-white">
                        <i className="bi bi-skip-start-fill"></i>
                      </span>
                      <Form.Control
                        type="number"
                        name="fromVerse"
                        value={formData.fromVerse}
                        onChange={handleChange}
                        min="1"
                        max={formData.surahId ? surahs.find(s => s.id === parseInt(formData.surahId)).verses : 1}
                        required
                      />
                    </div>
                    <div className="form-text text-muted mt-1">
                      <i className="bi bi-info-circle me-1"></i>
                      الآية الأولى في المراجعة
                    </div>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>{t('review.toVerse')}</Form.Label>
                    <div className="input-group">
                      <span className="input-group-text bg-success text-white">
                        <i className="bi bi-skip-end-fill"></i>
                      </span>
                      <Form.Control
                        type="number"
                        name="toVerse"
                        value={formData.toVerse}
                        onChange={handleChange}
                        min={formData.fromVerse}
                        max={formData.surahId ? surahs.find(s => s.id === parseInt(formData.surahId)).verses : 1}
                        required
                      />
                    </div>
                    <div className="form-text text-muted mt-1">
                      <i className="bi bi-info-circle me-1"></i>
                      الآية الأخيرة في المراجعة
                    </div>
                  </Form.Group>
                </Col>
              </Row>

              {formData.surahId && (
                <div className="alert alert-success mb-3">
                  <div className="d-flex align-items-center">
                    <i className="bi bi-info-circle-fill me-2 fs-5"></i>
                    <div>
                      <strong>معلومات المراجعة: </strong>
                      {formData.surahId && (
                        <span>
                          سورة {surahs.find(s => s.id === parseInt(formData.surahId)).name}،
                          من الآية {formData.fromVerse} إلى الآية {formData.toVerse}
                          {formData.fromVerse !== formData.toVerse && (
                            <span> ({formData.toVerse - formData.fromVerse + 1} آيات)</span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <Form.Group className="mb-3">
                <Form.Label>{t('review.rating')}</Form.Label>
                <div>
                  <div className="star-rating d-flex justify-content-center mb-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className="star-rating-item mx-2"
                        onClick={() => setFormData({ ...formData, rating: star })}
                        style={{ cursor: 'pointer', fontSize: '2rem' }}
                      >
                        <i
                          className={`bi ${parseInt(formData.rating) >= star ? 'bi-star-fill text-success' : 'bi-star text-muted'}`}
                        ></i>
                      </span>
                    ))}
                  </div>
                  <div className="text-center mb-2">
                    <span className="badge bg-success fs-6">
                      {formData.rating === '1' && 'ضعيف'}
                      {formData.rating === '2' && 'مقبول'}
                      {formData.rating === '3' && 'جيد'}
                      {formData.rating === '4' && 'جيد جدًا'}
                      {formData.rating === '5' && 'ممتاز'}
                    </span>
                  </div>
                  <Form.Range
                    name="rating"
                    value={formData.rating}
                    onChange={handleChange}
                    min="1"
                    max="5"
                    step="1"
                    className="form-range"
                  />
                  <div className="d-flex justify-content-between">
                    <small className="text-muted">ضعيف</small>
                    <small className="text-muted">ممتاز</small>
                  </div>
                </div>
              </Form.Group>

              <Form.Group className="mb-4">
                <Form.Label>
                  <i className="bi bi-pencil-square me-1"></i>
                  {t('review.notes')}
                </Form.Label>
                <Form.Control
                  as="textarea"
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder="أضف ملاحظاتك حول المراجعة هنا..."
                  className="shadow-sm"
                />
                <div className="form-text text-muted mt-1">
                  <i className="bi bi-info-circle me-1"></i>
                  يمكنك إضافة ملاحظات حول أدائك في المراجعة، نقاط القوة والضعف، أو أي ملاحظات أخرى
                </div>
              </Form.Group>

              <div className="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
                <Button
                  variant="outline-secondary"
                  onClick={handleCloseModal}
                  className="d-flex align-items-center"
                >
                  <i className="bi bi-x-circle me-1"></i>
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="success"
                  type="submit"
                  className="d-flex align-items-center"
                >
                  <i className="bi bi-check-circle me-1"></i>
                  {modalMode === 'add' ? 'إضافة المراجعة' : 'حفظ التغييرات'}
                </Button>
              </div>
            </Form>
          </Modal.Body>
        </Modal>
      </motion.div>
    </Container>
  );
};

export default Review;
