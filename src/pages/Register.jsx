import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Form, Button, Card, Container, Alert, Row, Col } from 'react-bootstrap';

import { registerFailure, clearAuthError } from '../features/auth/authSlice';
import { registerWithFirebase } from '../services/authService';
import { getTeachers } from '../services/firestoreService';
import siteLogo from '../assets/logo.png';

const ROLE_OPTIONS = [
  { id: 'student', label: 'طالب', icon: 'bi-mortarboard', desc: 'يُفعَّل من المدير أو المحفظ' },
  { id: 'teacher', label: 'محفظ', icon: 'bi-person-workspace', desc: 'يُفعَّل بموافقة المدير فقط' },
];

const Register = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { error } = useSelector((state) => state.auth);

  const [teachers, setTeachers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    phone: '',
    age: '',
    teacherId: '',
  });

  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    dispatch(clearAuthError());
    let active = true;
    getTeachers()
      .then((list) => {
        if (active) setTeachers(list);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [dispatch]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });

    if (formErrors[name]) {
      setFormErrors({
        ...formErrors,
        [name]: '',
      });
    }
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.name.trim()) {
      errors.name = 'الاسم مطلوب';
    }

    if (!formData.email.trim()) {
      errors.email = 'البريد الإلكتروني مطلوب';
    } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.email)) {
      errors.email = 'البريد الإلكتروني غير صالح';
    }

    if (!formData.password) {
      errors.password = 'كلمة المرور مطلوبة';
    } else if (formData.password.length < 6) {
      errors.password = 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل';
    }

    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'كلمات المرور غير متطابقة';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    dispatch(clearAuthError());
    setSubmitting(true);

    try {
      const selectedTeacher = teachers.find((tc) => tc.id === formData.teacherId);
      const created = await registerWithFirebase({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        phone: formData.phone,
        age: formData.age,
        teacherId: selectedTeacher?.id || '',
        teacherName: selectedTeacher?.name || '',
      });

      setSubmittedRequest({
        name: created.name,
        email: created.email,
        role: created.role,
        teacherName: selectedTeacher?.name || '',
      });
    } catch (err) {
      console.error('Registration error:', err);
      if (err?.message === 'EMAIL_IN_USE') {
        dispatch(registerFailure('البريد الإلكتروني مستخدم بالفعل'));
      } else {
        dispatch(registerFailure('فشل التسجيل. يرجى المحاولة مرة أخرى.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container fluid className="py-5">
      <div className="auth-container">
        <Card className="auth-card shadow border-0">
          <div className="auth-card-header">
            <div className="auth-icon">
              <img src={siteLogo} alt="شعار دار الصديق أبي بكر" className="auth-logo-img" />
            </div>
            <h2 className="fw-bold mt-2">
              {t('auth.register')}
            </h2>
            <p className="text-muted mb-0">
              {t('app.title')} — {t('app.description')}
            </p>
          </div>
          <Card.Body>
            {submittedRequest ? (
              <div className="text-center py-4">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                  style={{
                    width: '74px',
                    height: '74px',
                    backgroundColor: 'rgba(198, 161, 71, 0.18)',
                    border: '2px solid #C6A147',
                  }}
                >
                  <i className="bi bi-hourglass-split fs-1" style={{ color: '#194825' }}></i>
                </div>
                <h4 className="fw-bold mb-2">تم إرسال طلب التسجيل بنجاح!</h4>
                <p className="text-muted mb-3">
                  مرحباً <strong>{submittedRequest.name}</strong> ({submittedRequest.email}).
                </p>
                <Alert variant="warning" className="text-start mx-auto" style={{ maxWidth: '520px' }}>
                  <i className="bi bi-shield-lock me-2"></i>
                  {submittedRequest.role === 'teacher' ? (
                    <>
                      طلبك مسجّل بصفة <strong>محفظ</strong> وهو الآن <strong>بانتظار موافقة مدير النظام</strong> لمنحك صلاحية الدخول.
                    </>
                  ) : (
                    <>
                      طلبك مسجّل بصفة <strong>طالب</strong>
                      {submittedRequest.teacherName ? ` (المحفظ المطلوب: ${submittedRequest.teacherName})` : ''} وهو الآن{' '}
                      <strong>بانتظار التفعيل من المدير أو المحفظ المسؤول</strong> لمنحك صلاحية الدخول.
                    </>
                  )}
                </Alert>
                <div className="mt-4 d-flex justify-content-center gap-2 flex-wrap">
                  <Button as={Link} to="/login" variant="primary" size="lg">
                    <i className="bi bi-box-arrow-in-right me-2"></i>
                    الانتقال لتسجيل الدخول
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {error && (
                  <Alert variant="danger" className="d-flex align-items-center">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {error}
                  </Alert>
                )}

                <Alert variant="info" className="small mb-4">
                  <i className="bi bi-info-circle me-2"></i>
                  التسجيل الافتراضي يكون بصفة <strong>طالب</strong> ويتم تفعيله من خلال <strong>المدير أو المحفظ</strong>، بينما طلب التسجيل كـ <strong>محفظ</strong> يُفعَّل من <strong>مدير النظام فقط</strong>.
                </Alert>

                <Form onSubmit={handleSubmit}>
                  <div className="mb-4">
                    <Form.Label className="fw-bold mb-2">اختر نوع الحساب المطلوب</Form.Label>
                    <Row className="g-2">
                      {ROLE_OPTIONS.map((opt) => {
                        const active = formData.role === opt.id;
                        return (
                          <Col xs={6} key={opt.id}>
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, role: opt.id })}
                              className={`btn w-100 py-2 px-2 d-flex flex-column align-items-center ${
                                active ? 'btn-success text-white shadow-sm' : 'btn-outline-success'
                              }`}
                            >
                              <i className={`bi ${opt.icon} fs-4 mb-1`}></i>
                              <span className="fw-bold">{opt.label}</span>
                              <small style={{ fontSize: '0.75rem', opacity: active ? 0.95 : 0.78 }}>
                                {opt.desc}
                              </small>
                            </button>
                          </Col>
                        );
                      })}
                    </Row>
                  </div>

                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="name">
                        <Form.Label>{t('auth.name')}</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-person"></i>
                          </span>
                          <Form.Control
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            isInvalid={!!formErrors.name}
                            required
                            className="py-2"
                            autoFocus
                          />
                        </div>
                        <Form.Control.Feedback type="invalid">
                          {formErrors.name}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="email">
                        <Form.Label>{t('auth.email')}</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-envelope"></i>
                          </span>
                          <Form.Control
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            isInvalid={!!formErrors.email}
                            required
                            className="py-2"
                          />
                        </div>
                        <Form.Control.Feedback type="invalid">
                          {formErrors.email}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                  </Row>

                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="password">
                        <Form.Label>{t('auth.password')}</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-lock"></i>
                          </span>
                          <Form.Control
                            type="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            isInvalid={!!formErrors.password}
                            required
                            className="py-2"
                          />
                        </div>
                        <Form.Control.Feedback type="invalid">
                          {formErrors.password}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="confirmPassword">
                        <Form.Label>{t('auth.confirmPassword')}</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-shield-lock"></i>
                          </span>
                          <Form.Control
                            type="password"
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            isInvalid={!!formErrors.confirmPassword}
                            required
                            className="py-2"
                          />
                        </div>
                        <Form.Control.Feedback type="invalid">
                          {formErrors.confirmPassword}
                        </Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                  </Row>

                  <Row>
                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="phone">
                        <Form.Label>رقم الهاتف</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-telephone"></i>
                          </span>
                          <Form.Control
                            type="text"
                            name="phone"
                            value={formData.phone}
                            onChange={handleChange}
                            className="py-2"
                            placeholder="أدخل رقم الهاتف"
                          />
                        </div>
                      </Form.Group>
                    </Col>

                    <Col md={6}>
                      <Form.Group className="mb-4" controlId="age">
                        <Form.Label>العمر</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-calendar3"></i>
                          </span>
                          <Form.Control
                            type="number"
                            name="age"
                            value={formData.age}
                            onChange={handleChange}
                            className="py-2"
                            placeholder="أدخل العمر"
                          />
                        </div>
                      </Form.Group>
                    </Col>
                  </Row>

                  {formData.role === 'student' && (
                    <Row>
                      <Col md={12}>
                        <Form.Group className="mb-4" controlId="teacherId">
                          <Form.Label>المحفظ المسؤول (اختياري)</Form.Label>
                          <div className="input-group">
                            <span className="input-group-text">
                              <i className="bi bi-person-workspace"></i>
                            </span>
                            <Form.Select
                              name="teacherId"
                              value={formData.teacherId}
                              onChange={handleChange}
                              className="py-2"
                            >
                              <option value="">
                                {teachers.length > 0
                                  ? 'اختر المحفظ (يمكن للمدير تحديده لاحقاً)'
                                  : 'لم يتم إضافة محفظين بعد (يمكن للمدير تعيينك لاحقاً)'}
                              </option>
                              {teachers.map((teacher) => (
                                <option key={teacher.id} value={teacher.id}>
                                  {teacher.name}
                                </option>
                              ))}
                            </Form.Select>
                          </div>
                        </Form.Group>
                      </Col>
                    </Row>
                  )}

                  <Button
                    variant="primary"
                    type="submit"
                    className="w-100 mb-4 py-3 mt-4"
                    size="lg"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        {t('common.loading')}
                      </>
                    ) : (
                      <>
                        {formData.role === 'teacher' ? 'إرسال طلب التسجيل كمحفظ' : 'إرسال طلب التسجيل كطالب'}
                      </>
                    )}
                  </Button>

                  <div className="text-center mt-4">
                    <p className="mb-0">
                      {t('auth.haveAccount')}{' '}
                      <Link to="/login" className="text-primary fw-bold">{t('auth.login')}</Link>
                    </p>
                  </div>
                </Form>
              </>
            )}
          </Card.Body>
        </Card>
      </div>
    </Container>
  );
};

export default Register;
