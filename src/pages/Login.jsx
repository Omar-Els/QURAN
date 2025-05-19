import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Form, Button, Card, Container, Alert, Row, Col } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
  FadeIn,
  FadeInUp,
  HoverElement,
  GradientText
} from '../components/animations/AnimationUtils';

import { loginStart, loginSuccess, loginFailure } from '../features/auth/authSlice';

const Login = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { isLoading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    console.log('Login attempt with:', formData.email);
    dispatch(loginStart());

    // Simulate API call
    setTimeout(() => {
      // For demo purposes, we'll use a simple validation
      if (formData.email && formData.password) {
        // Get users from localStorage or create a default admin if none exists
        const savedUsers = localStorage.getItem('users');
        let users = [];

        if (savedUsers) {
          users = JSON.parse(savedUsers);
          console.log('Found users in localStorage:', users.length);
        } else {
          console.log('No users found, creating default admin');
          // Create a default admin user if no users exist
          const defaultAdmin = {
            id: '1',
            name: 'مدير النظام',
            email: 'admin@example.com',
            password: 'admin123',
            role: 'admin',
          };
          users = [defaultAdmin];
          localStorage.setItem('users', JSON.stringify(users));
        }

        // Find user by email and password
        const user = users.find(
          (u) => u.email === formData.email && u.password === formData.password
        );

        console.log('User found?', !!user);

        if (user) {
          console.log('Logging in user:', user.name);
          // Update last login date
          const lastLogin = new Date().toISOString();

          // Update user in localStorage with last login
          const updatedUsers = users.map(u => {
            if (u.id === user.id) {
              return {
                ...u,
                lastLogin
              };
            }
            return u;
          });
          localStorage.setItem('users', JSON.stringify(updatedUsers));

          // Create a user object without the password
          const userData = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            lastLogin
          };

          console.log('Dispatching loginSuccess with:', userData);
          dispatch(loginSuccess(userData));

          // Force navigation to dashboard after successful login
          setTimeout(() => {
            console.log('Redirecting to dashboard...');
            window.location.href = '/dashboard';
          }, 500);
        } else {
          console.log('Login failed: Invalid credentials');
          dispatch(loginFailure(t('auth.invalidCredentials')));
        }
      } else {
        dispatch(loginFailure(t('auth.invalidCredentials')));
      }
    }, 1000);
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
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              whileHover={{
                rotate: [0, -10, 10, -10, 0],
                transition: { duration: 0.5 }
              }}
            >
              <i className="bi bi-book-half"></i>
            </motion.div>
            <GradientText element="h2" className="fw-bold mt-3">
              {t('auth.login')}
            </GradientText>
            <FadeIn delay={0.4}>
              <p className="text-muted">
                {t('app.description')}
              </p>
            </FadeIn>
          </motion.div>

          <Card.Body>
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
                          whileHover={{ backgroundColor: "#1e7b3a", color: "#fff" }}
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
                          whileHover={{ backgroundColor: "#1e7b3a", color: "#fff" }}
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
                        {t('common.noData')} {t('auth.register')}?{' '}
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
