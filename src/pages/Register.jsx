import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Form, Button, Card, Container, Alert, Row, Col } from 'react-bootstrap';

import { registerStart, registerSuccess, registerFailure } from '../features/auth/authSlice';

const Register = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { isLoading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'user', // Default role is user
    phone: '',
    age: '',
  });

  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });

    // Clear error when field is edited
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
      errors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(formData.email)) {
      errors.email = 'Invalid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }

    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    console.log('Register attempt with:', formData.email);
    dispatch(registerStart());

    // Simulate API call
    setTimeout(() => {
      try {
        // Get existing users from localStorage
        const savedUsers = localStorage.getItem('users');
        let users = [];

        if (savedUsers) {
          users = JSON.parse(savedUsers);
          console.log('Found users in localStorage:', users.length);

          // Check if email already exists
          const emailExists = users.some(user => user.email === formData.email);
          if (emailExists) {
            console.log('Registration failed: Email already exists');
            dispatch(registerFailure('البريد الإلكتروني مستخدم بالفعل'));
            return;
          }
        } else {
          console.log('No users found in localStorage');
        }

        // Create new user
        const now = new Date().toISOString();
        const newUser = {
          id: Date.now().toString(),
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          phone: formData.phone || '',
          age: formData.age ? parseInt(formData.age) : '',
          bio: '',
          position: '',
          profileImage: null, // Default profile image is null
          createdAt: now,
          updatedAt: now,
          lastLogin: now,
        };

        // Add to users array
        users.push(newUser);

        // Save to localStorage
        localStorage.setItem('users', JSON.stringify(users));

        // Create user data for Redux (without password)
        const userData = {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          lastLogin: newUser.lastLogin
        };

        console.log('Dispatching registerSuccess with:', userData);
        dispatch(registerSuccess(userData));

        // Force navigation to dashboard after successful registration
        setTimeout(() => {
          console.log('Redirecting to dashboard...');
          window.location.href = '/dashboard';
        }, 500);
      } catch (error) {
        console.error('Registration error:', error);
        dispatch(registerFailure('فشل التسجيل. يرجى المحاولة مرة أخرى.'));
      }
    }, 1000);
  };

  return (
    <Container fluid className="py-5">
      <div className="auth-container">
        <Card className="auth-card shadow border-0">
          <div className="auth-card-header">
            <div className="auth-icon">
              <i className="bi bi-person-plus"></i>
            </div>
            <h2 className="fw-bold mt-3">
              {t('auth.register')}
            </h2>
            <p className="text-muted">
              {t('app.description')}
            </p>
          </div>
          <Card.Body>
                {error && (
                  <Alert variant="danger" className="d-flex align-items-center">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {error}
                  </Alert>
                )}

                <Form onSubmit={handleSubmit}>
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
                      <Form.Group className="mb-4" controlId="role">
                        <Form.Label>{t('auth.role')}</Form.Label>
                        <div className="input-group">
                          <span className="input-group-text">
                            <i className="bi bi-person-badge"></i>
                          </span>
                          <Form.Select
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                            className="py-2"
                          >
                            <option value="admin">{t('auth.admin')}</option>
                            <option value="user">{t('auth.user')}</option>
                          </Form.Select>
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
                  </Row>

                  <Button
                    variant="primary"
                    type="submit"
                    className="w-100 mb-4 py-3 mt-4"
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
                        {t('auth.register')}
                      </>
                    )}
                  </Button>

                  <div className="text-center mt-4">
                    <p className="mb-0">
                      {t('common.noData')} {t('auth.login')}?{' '}
                      <Link to="/login" className="text-primary fw-bold">{t('auth.login')}</Link>
                    </p>
                  </div>
                </Form>
              </Card.Body>
            </Card>
          </div>
        </Container>
  );
};

export default Register;
