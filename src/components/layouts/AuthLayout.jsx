import { Outlet, Link, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { Container, Navbar, Nav, Button } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import 'react-toastify/dist/ReactToastify.css';

import ThemeToggle from '../ThemeToggle';
import {
  ParticleEffect,
  RadialGlowEffect,
} from '../animations/AnimationUtils';
import siteLogo from '../../assets/logo.png';

const AuthLayout = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();

  // Language switcher
  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  // Card animation variants
  const cardVariants = {
    hidden: {
      opacity: 0,
      y: 50,
      scale: 0.95
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    }
  };

  return (
    <div className="auth-layout">
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={document.documentElement.dir === 'rtl'}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light'}
      />

      {/* Simple Navbar for Auth Pages */}
      <Navbar bg="transparent" expand="md" className="auth-navbar">
        <Container>
          <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
            <img
              src={siteLogo}
              alt="شعار دار الصديق أبي بكر"
              style={{ width: '40px', height: '40px', objectFit: 'contain' }}
            />
            <span className="brand-text fw-bold" style={{ color: 'var(--primary-color)' }}>
              {t('app.title')}
            </span>
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="auth-navbar-nav" />

          <Navbar.Collapse id="auth-navbar-nav">
            <Nav className="ms-auto d-flex align-items-center">
              {/* Language switcher */}
              <div className="d-flex mx-2">
                <Button
                  variant={i18n.language === 'ar' ? 'primary' : 'outline-primary'}
                  size="sm"
                  className="me-1"
                  onClick={() => changeLanguage('ar')}
                >
                  العربية
                </Button>
                <Button
                  variant={i18n.language === 'en' ? 'primary' : 'outline-primary'}
                  size="sm"
                  onClick={() => changeLanguage('en')}
                >
                  English
                </Button>
              </div>

              <ThemeToggle />

              {location.pathname === '/login' ? (
                <Nav.Link as={Link} to="/register" className="btn btn-primary btn-sm ms-2">
                  {t('auth.register')}
                </Nav.Link>
              ) : (
                <Nav.Link as={Link} to="/login" className="btn btn-primary btn-sm ms-2">
                  {t('auth.login')}
                </Nav.Link>
              )}

              <Nav.Link as={Link} to="/" className="ms-2">
                {t('nav.home')}
              </Nav.Link>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <div className="auth-container">
        <motion.div
          className="auth-background"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1 }}
        >
          <ParticleEffect
            count={15}
            color="rgba(198, 161, 71, 0.35)"
          />
          <RadialGlowEffect
            color="rgba(198, 161, 71, 0.16)"
            style={{ width: '100%', height: '100%' }}
          />
        </motion.div>

        <Container className="auth-content-container py-4">
          <motion.div
            className="auth-content"
            initial="hidden"
            animate="visible"
            variants={cardVariants}
          >
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Outlet />
            </motion.div>
          </motion.div>
        </Container>

        <footer className="auth-footer">
          <Container>
            <motion.div
              className="text-center py-3 d-flex justify-content-between align-items-center flex-wrap"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.5 }}
            >
              <div className="footer-links mb-2 mb-md-0">
                <Link to="/" className="me-3">الرئيسية</Link>
                <Link to="/about" className="me-3">من نحن</Link>
                <Link to="/contact" className="me-3">اتصل بنا</Link>
                <Link to="/privacy" className="me-3">سياسة الخصوصية</Link>
              </div>
              <p className="mb-0">
                &copy; {new Date().getFullYear()} {t('app.title')} - جميع الحقوق محفوظة
              </p>
            </motion.div>
          </Container>
        </footer>
      </div>
    </div>
  );
};

export default AuthLayout;
