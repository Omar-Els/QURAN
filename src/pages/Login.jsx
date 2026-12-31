import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Button, Card, Container, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  FadeIn,
  FadeInUp,
  GradientText
} from '../components/animations/AnimationUtils';

import { loginStart, loginSuccess, loginFailure, setViewMode, clearAuthError } from '../features/auth/authSlice';
import { loginWithFirebase } from '../services/authService';
import siteLogo from '../assets/logo.png';

const ROLE_OPTIONS = [
  { id: 'student', label: 'طالب', icon: 'bi-mortarboard', desc: 'الوضع الافتراضي' },
  { id: 'teacher', label: 'محفظ', icon: 'bi-person-workspace', desc: 'بصلاحية المدير' },
  { id: 'admin', label: 'مدير', icon: 'bi-shield-check', desc: 'إدارة المركز' },
];

const Login = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state) => state.auth);

  const [selectedRole, setSelectedRole] = useState('student');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.password) {
      dispatch(loginFailure(t('auth.invalidCredentials')));
      return;
    }

    dispatch(loginStart());

    try {
      const userData = await loginWithFirebase(formData.email, formData.password, selectedRole);
      dispatch(loginSuccess(userData));
      if (userData.role === 'admin' && selectedRole !== 'admin') {
        dispatch(setViewMode(selectedRole));
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      if (err?.message?.startsWith('ACCESS_PENDING:')) {
        const pendingRole = err.message.split(':')[1];
        dispatch(
          loginFailure(
            pendingRole === 'teacher'
              ? 'حساب المحفظ قيد انتظار موافقة مدير النظام — لا يمكنك الدخول قبل منحك الصلاحية.'
              : 'حساب الطالب قيد انتظار التفعيل — يرجى انتظار موافقة المدير أو المحفظ المسؤول.'
          )
        );
      } else if (err?.message === 'ACCESS_REVOKED') {
        dispatch(loginFailure('تم إيقاف أو رفض صلاحية الدخول لهذا الحساب — يرجى التواصل مع الإدارة.'));
      } else if (err?.message?.startsWith('ROLE_MISMATCH:')) {
        const actual = err.message.split(':')[1];
        const roleName = actual === 'teacher' ? 'محفظ' : actual === 'admin' ? 'مدير' : 'طالب';
        dispatch(loginFailure(`هذا الحساب مسجل بصفة (${roleName}) — يرجى اختيار الوضع الصحيح بالأعلى`));
      } else {
        dispatch(loginFailure(t('auth.invalidCredentials')));
      }
    }
  };

  return (
    <Container fluid className="py-5">
      <div className="auth-container">
        <Card className="auth-card shadow border-0">
          <motion.div
            className="auth-card-header"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <motion.div
              className="auth-icon"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, duration: 0.45 }}
              whileHover={{ scale: 1.06 }}
            >
              <img src={siteLogo} alt="شعار دار الصديق أبي بكر" className="auth-logo-img" />
            </motion.div>
            <GradientText element="h2" className="fw-bold mt-2">
              {t('auth.login')}
            </GradientText>
            <FadeIn delay={0.3}>
              <p className="text-muted mb-0">
                {t('app.title')} — {t('app.description')}
              </p>
            </FadeIn>
          </motion.div>

          <Card.Body>
                <div className="mb-4">
                  <Form.Label className="fw-bold mb-2">اختر وضع الدخول</Form.Label>
                  <div className="row g-2">
                    {ROLE_OPTIONS.map((opt) => {
                      const active = selectedRole === opt.id;
                      return (
                        <div className="col-4" key={opt.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedRole(opt.id)}
                            className={`btn w-100 py-2 px-2 d-flex flex-column align-items-center ${
                              active ? 'btn-success text-white shadow-sm' : 'btn-outline-success'
                            }`}
                          >
                            <i className={`bi ${opt.icon} fs-4 mb-1`}></i>
                            <span className="fw-bold">{opt.label}</span>
                            <small style={{ fontSize: '0.7rem', opacity: active ? 0.95 : 0.75 }}>
                              {opt.desc}
                            </small>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <Alert variant="danger" className="d-flex align-items-center">
                      <i className="bi bi-exclamation-triangle-fill me-2"></i>
                      {error}
                    </Alert>
                  </motion.div>
                )}

                <Form onSubmit={handleSubmit}>
                  <FadeInUp delay={0.2}>
                    <Form.Group className="mb-4" controlId="email">
                      <Form.Label>{t('auth.email')}</Form.Label>
                      <div className="input-group">
                        <motion.span
                          className="input-group-text"
                          whileHover={{ backgroundColor: "#194825", color: "#D8B963" }}
                        >
                          <i className="bi bi-envelope"></i>
                        </motion.span>
                        <Form.Control
                          type="email"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="example@example.com"
                          required
                          className="py-2"
                          autoFocus
                        />
                      </div>
                    </Form.Group>
                  </FadeInUp>

                  <FadeInUp delay={0.3}>
                    <Form.Group className="mb-4" controlId="password">
                      <Form.Label>{t('auth.password')}</Form.Label>
                      <div className="input-group">
                        <motion.span
                          className="input-group-text"
                          whileHover={{ backgroundColor: "#194825", color: "#D8B963" }}
                        >
                          <i className="bi bi-lock"></i>
                        </motion.span>
                        <Form.Control
                          type="password"
                          name="password"
                          value={formData.password}
                          onChange={handleChange}
                          placeholder="••••••••"
                          required
                          className="py-2"
                        />
                      </div>
                    </Form.Group>
                  </FadeInUp>

                  <FadeInUp delay={0.4}>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <Form.Group controlId="rememberMe" className="mb-0">
                        <Form.Check
                          type="checkbox"
                          name="rememberMe"
                          checked={formData.rememberMe}
                          onChange={handleChange}
                          label={t('auth.rememberMe')}
                        />
                      </Form.Group>

                      <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                        <Link to="#" className="text-primary">
                          {t('auth.forgotPassword')}
                        </Link>
                      </motion.div>
                    </div>
                  </FadeInUp>

                  <FadeInUp delay={0.5}>
                    <motion.div
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Button
                        variant="primary"
                        type="submit"
                        className="w-100 mb-4 py-3 mt-3"
                        size="lg"
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            {t('common.loading')}
                          </>
                        ) : (
                          <>
                            {t('auth.login')}
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </FadeInUp>

                  <FadeInUp delay={0.6}>
                    <div className="text-center mt-4">
                      <p className="mb-0">
                        {t('auth.noAccount')}{' '}
                        <motion.span
                          whileHover={{ scale: 1.1 }}
                          style={{ display: 'inline-block' }}
                        >
                          <Link to="/register" className="text-primary fw-bold">
                            {t('auth.register')}
                          </Link>
                        </motion.span>
                      </p>
                    </div>
                  </FadeInUp>
                </Form>
              </Card.Body>
            </Card>
          </div>
        </Container>
  );
};

export default Login;
