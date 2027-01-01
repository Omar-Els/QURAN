import { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Navbar as BootstrapNavbar, Container, Nav, NavDropdown, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';

import { logout, setViewMode, getEffectiveRole } from '../features/auth/authSlice';
import { subscribeNotifications } from '../services/firestoreService';
import { logoutFromFirebase } from '../services/authService';
import {
  getPwaInstallState,
  subscribePwaInstall,
  triggerPwaInstall,
  openIosInstallGuide,
} from '../utils/pwaInstall';
import siteLogo from '../assets/logo.png';

// مكون شارة الإشعارات
const NotificationBadge = () => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeNotifications(
      (notifications) => {
        setUnreadCount(notifications.filter(notification => !notification.read).length);
      },
      () => {
        // Ignore transient subscription errors in badge listener
      }
    );

    return () => unsubscribe();
  }, []);

  // إذا لم تكن هناك إشعارات غير مقروءة، لا تعرض الشارة
  if (unreadCount === 0) {
    return null;
  }

  return (
    <Badge
      bg="danger"
      pill
      className="ms-1"
      style={{
        fontSize: '0.6rem',
        position: 'relative',
        top: '-8px',
        right: '2px'
      }}
    >
      {unreadCount}
    </Badge>
  );
};

const ROLE_LABELS = {
  admin: 'مدير',
  teacher: 'محفظ',
  student: 'طالب',
};

const ROLE_BADGE_BG = {
  admin: 'danger',
  teacher: 'success',
  student: 'info',
};

const Navbar = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const authState = useSelector((state) => state.auth);
  const { isAuthenticated, user } = authState;
  const effectiveRole = getEffectiveRole(authState);
  const isRealAdmin = isAuthenticated && user?.role === 'admin';
  const [expanded, setExpanded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  const [pwaState, setPwaState] = useState(getPwaInstallState);
  const lastScrollY = useRef(0);

  useEffect(() => {
    return subscribePwaInstall(setPwaState);
  }, []);

  const handleInstallApp = async () => {
    setExpanded(false);
    if (pwaState.canInstall) {
      await triggerPwaInstall();
    } else if (pwaState.isIos) {
      openIosInstallGuide();
    }
  };

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      // Determine if scrolled down from top
      if (currentScrollY > 20) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }

      // Determine scroll direction
      if (currentScrollY < 10) {
        // Always show navbar at the top of the page
        setVisible(true);
      } else if (currentScrollY > lastScrollY.current) {
        // Scrolling down
        setVisible(false);
      } else {
        // Scrolling up
        setVisible(true);
      }

      // Update last scroll position
      lastScrollY.current = currentScrollY;
    };

    // Add throttling to avoid performance issues
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          handleScroll();
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleLogout = async () => {
    await logoutFromFirebase();
    dispatch(logout());
    setExpanded(false);
    navigate('/', { replace: true });
  };

  const handleModeSwitch = (mode) => {
    dispatch(setViewMode(mode === 'admin' ? null : mode));
    setExpanded(false);
    navigate('/dashboard');
  };

  // Handle protected link clicks
  const handleProtectedLink = (e, path) => {
    if (!isAuthenticated) {
      e.preventDefault();
      navigate('/login');
      setExpanded(false);
      return false;
    }

    navigate(path);
    setExpanded(false);
    return true;
  };

  // Close navbar when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (expanded && !event.target.closest('.navbar')) {
        setExpanded(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [expanded]);

  // Close navbar when route changes
  useEffect(() => {
    setExpanded(false);
  }, [location.pathname]);

  // CSS للنافبار
  const navbarStyles = `
    .navbar-main {
      padding: 0.5rem 1rem;
      transition: all 0.3s ease;
    }

    .navbar-scrolled {
      padding: 0.3rem 1rem;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
    }

    .brand-text {
      font-size: 1.15rem;
      background: linear-gradient(45deg, #FCF9EF, #E8CF84, #C6A147);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      font-weight: 700;
      transition: all 0.3s ease;
      letter-spacing: 0.3px;
    }

    .brand-subtitle {
      font-size: 0.72rem;
      color: rgba(252, 249, 239, 0.78);
      display: block;
      line-height: 1.1;
    }

    .navbar-brand-container {
      position: relative;
      padding-right: 12px;
    }

    .quran-icon-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .quran-icon-wrapper::after {
      content: '';
      position: absolute;
      top: -4px;
      left: -4px;
      right: -4px;
      bottom: -4px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(216, 185, 99, 0.28) 0%, rgba(216, 185, 99, 0) 70%);
      animation: pulse 2.5s infinite;
      z-index: -1;
    }

    @keyframes pulse {
      0% {
        transform: scale(0.95);
        opacity: 0.5;
      }
      50% {
        transform: scale(1.06);
        opacity: 0.85;
      }
      100% {
        transform: scale(0.95);
        opacity: 0.5;
      }
    }

    .navbar-separator {
      height: 32px;
      width: 1px;
      background: linear-gradient(to bottom, rgba(198, 161, 71, 0), rgba(216, 185, 99, 0.65), rgba(198, 161, 71, 0));
      margin: 0 14px;
    }

    .navbar-links-wrapper {
      overflow-y: auto;
      max-height: calc(100vh - 60px);
      -ms-overflow-style: none;
      scrollbar-width: none;
    }

    .navbar-links-wrapper::-webkit-scrollbar {
      display: none;
    }

    @media (min-width: 992px) {
      .navbar-links-wrapper {
        max-height: none;
        overflow: visible;
      }
    }

    .nav-links-container {
      display: flex;
      flex-direction: column;
      width: 100%;
      margin: 0;
    }

    @media (min-width: 992px) {
      .nav-links-container {
        flex-direction: row;
        justify-content: flex-start;
        align-items: center;
      }
    }

    .nav-link-item {
      text-align: right;
      padding: 5px 12px;
      position: relative;
    }

    @media (min-width: 992px) {
      .nav-link-item {
        text-align: center;
        padding: 0 8px;
      }
    }

    .nav-link-item .nav-link {
      padding: 8px 14px;
      transition: all 0.3s ease;
      font-weight: 500;
      border-radius: 6px;
      display: block;
      width: 100%;
      text-align: right;
      color: rgba(252, 249, 239, 0.88) !important;
    }

    @media (min-width: 992px) {
      .nav-link-item .nav-link {
        text-align: center;
        padding: 8px 12px;
        margin: 0 4px;
        width: auto;
      }
    }

    .nav-link-item .nav-link:hover {
      color: #E8CF84 !important;
      background-color: rgba(198, 161, 71, 0.16);
      padding-right: 18px;
      box-shadow: inset 0 0 5px rgba(0, 0, 0, 0.12);
    }

    @media (min-width: 992px) {
      .nav-link-item .nav-link:hover {
        padding-right: 12px;
        transform: translateY(-2px);
      }
    }

    .nav-link-item .nav-link i {
      color: #D8B963;
      transition: all 0.3s ease;
    }

    .nav-link-item .nav-link:hover i {
      color: #FCF9EF;
    }

    .nav-link-item:not(:last-child)::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: 15%;
      width: 70%;
      height: 1px;
      background: linear-gradient(to right, rgba(198, 161, 71, 0), rgba(198, 161, 71, 0.32), rgba(198, 161, 71, 0));
    }

    @media (min-width: 992px) {
      .nav-link-item:not(:last-child)::after {
        content: '';
        position: absolute;
        top: 25%;
        right: 0;
        height: 50%;
        width: 1px;
        bottom: auto;
        left: auto;
        background: linear-gradient(to bottom, rgba(198, 161, 71, 0), rgba(198, 161, 71, 0.35), rgba(198, 161, 71, 0));
      }
    }

    .nav-item-active {
      color: #E8CF84 !important;
      font-weight: bold;
      position: relative;
      background-color: rgba(198, 161, 71, 0.2);
      box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.14);
    }

    .nav-item-active::after {
      content: '';
      display: block;
      position: absolute;
      right: 0;
      top: 15%;
      width: 4px;
      height: 70%;
      background: linear-gradient(to bottom, rgba(216, 185, 99, 0), #D8B963, rgba(216, 185, 99, 0));
      border-radius: 3px;
    }

    @media (min-width: 992px) {
      .nav-item-active::after {
        content: '';
        display: block;
        position: absolute;
        right: auto;
        top: auto;
        bottom: -3px;
        left: 15%;
        width: 70%;
        height: 3px;
        background: linear-gradient(to right, rgba(216, 185, 99, 0), #D8B963, rgba(216, 185, 99, 0));
        border-radius: 3px;
      }
    }

    .nav-item-active i {
      color: #E8CF84 !important;
    }

    .dashboard-btn {
      position: relative;
      transition: all 0.3s ease;
      font-weight: 500;
    }

    .dashboard-btn:hover {
      color: #E8CF84 !important;
    }

    .dashboard-btn i {
      transition: all 0.3s ease;
    }

    .dashboard-btn:hover i {
      transform: rotate(90deg);
    }

    .navbar-main .dropdown-menu {
      width: auto !important;
      min-width: 205px !important;
      max-width: 90vw !important;
      margin-top: 0.5rem !important;
      border-radius: 10px !important;
      border: 1px solid rgba(216, 185, 99, 0.32) !important;
      background-color: #102B19 !important;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.38) !important;
      overflow: hidden !important;
      padding: 0.5rem !important;
      z-index: 1050 !important;
    }

    html[dir="ltr"] .navbar-main .dropdown-menu {
      left: 0 !important;
      right: auto !important;
    }

    html[dir="rtl"] .navbar-main .dropdown-menu {
      right: 0 !important;
      left: auto !important;
    }

    .dropdown-item-custom {
      border-radius: 6px;
      margin: 0.2rem 0;
      padding: 0.5rem 1rem;
      transition: all 0.25s ease;
      width: 100% !important;
      white-space: normal !important;
    }

    .dropdown-item-custom:hover {
      background-color: rgba(198, 161, 71, 0.16);
    }

    .dropdown-item-custom.active {
      background-color: rgba(198, 161, 71, 0.24);
    }

    .dropdown-item-custom.active .dropdown-item-text {
      color: #E8CF84;
      font-weight: bold;
    }

    .logout-item:hover {
      background-color: rgba(220, 53, 69, 0.14);
    }

    .language-switcher button {
      transition: all 0.3s ease;
    }
  `;

  return (
    <>
      <style>{navbarStyles}</style>
      <BootstrapNavbar
        bg="dark"
        variant="dark"
        expand="lg"
        expanded={expanded}
        onToggle={setExpanded}
        className={`navbar-main ${scrolled ? 'navbar-scrolled' : ''} ${visible ? 'navbar-visible' : 'navbar-hidden'}`}
        fixed="top"
        style={{
          boxShadow: '0 4px 18px rgba(10, 32, 17, 0.42)',
          background: 'linear-gradient(135deg, #0E2F18 0%, #143E20 55%, #194825 100%)',
          borderBottom: '2px solid rgba(198, 161, 71, 0.55)'
        }}
      >
        <Container fluid="lg" className="d-flex align-items-center">
          <div className="navbar-brand-container">
            <BootstrapNavbar.Brand as={Link} to="/" className="d-flex align-items-center py-1 gap-2">
              <motion.div
                whileHover={{ scale: 1.08 }}
                transition={{ type: "spring", stiffness: 360, damping: 14 }}
                className="quran-icon-wrapper"
              >
                <img
                  src={siteLogo}
                  alt="شعار دار الصديق أبي بكر"
                  style={{
                    width: '44px',
                    height: '44px',
                    objectFit: 'contain',
                    filter: 'drop-shadow(0 2px 5px rgba(0, 0, 0, 0.35))'
                  }}
                />
              </motion.div>
              <div className="d-flex flex-column">
                <motion.span
                  className="brand-text fw-bold"
                  whileHover={{ scale: 1.02 }}
                >
                  {t('app.title')}
                </motion.span>
                <span className="brand-subtitle d-none d-xl-block">
                  جمعية دعوة الحق — فرع الزرقا
                </span>
              </div>
            </BootstrapNavbar.Brand>
          </div>

          <div className="d-none d-lg-block navbar-separator"></div>

          <div className="d-flex align-items-center">
            <BootstrapNavbar.Toggle aria-controls="navbar-nav" className="border-0">
              <i className="bi bi-list fs-4"></i>
            </BootstrapNavbar.Toggle>
          </div>

          <BootstrapNavbar.Collapse id="navbar-nav">
            <Nav className="me-auto py-1 navbar-links-wrapper">
              <div className="nav-links-container">
                <div className="nav-link-item">
                  <motion.div
                    whileHover={{ y: -2 }}
                    whileTap={{ y: 1 }}
                  >
                    <Nav.Link
                      as={Link}
                      to="/"
                      className={`${location.pathname === '/' ? 'nav-item-active' : ''}`}
                    >
                      <i className="bi bi-house-door me-2"></i>
                      {t('nav.home')}
                    </Nav.Link>
                  </motion.div>
                </div>

                {/* Role-aware Dashboard link */}
                <div className="nav-link-item">
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Nav.Link
                      as={Link}
                      to="/dashboard"
                      className={`dashboard-btn ${location.pathname === '/dashboard' ? 'nav-item-active' : ''}`}
                      onClick={(e) => handleProtectedLink(e, '/dashboard')}
                    >
                      <i className="bi bi-speedometer2 me-2"></i>
                      {!isAuthenticated
                        ? t('nav.dashboard')
                        : effectiveRole === 'admin'
                          ? 'لوحة المدير'
                          : effectiveRole === 'teacher'
                            ? 'لوحة المحفظ'
                            : 'بوابة الطالب'}
                    </Nav.Link>
                  </motion.div>
                </div>

                {/* Teachers link - Admin only */}
                {isAuthenticated && effectiveRole === 'admin' && (
                  <div className="nav-link-item">
                    <motion.div
                      whileHover={{ y: -2 }}
                      whileTap={{ y: 1 }}
                    >
                      <Nav.Link
                        as={Link}
                        to="/teachers"
                        className={`${location.pathname === '/teachers' ? 'nav-item-active' : ''}`}
                        onClick={(e) => handleProtectedLink(e, '/teachers')}
                      >
                        <i className="bi bi-person-badge me-2"></i>
                        {t('nav.teachers')}
                      </Nav.Link>
                    </motion.div>
                  </div>
                )}

                {/* Students link - Admin & Teacher (and guests redirected to login) */}
                {(!isAuthenticated || effectiveRole === 'admin' || effectiveRole === 'teacher') && (
                  <div className="nav-link-item">
                    <motion.div
                      whileHover={{ y: -2 }}
                      whileTap={{ y: 1 }}
                    >
                      <Nav.Link
                        as={Link}
                        to="/students"
                        className={`${location.pathname === '/students' ? 'nav-item-active' : ''}`}
                        onClick={(e) => handleProtectedLink(e, '/students')}
                      >
                        <i className="bi bi-people me-2"></i>
                        {t('nav.students')}
                      </Nav.Link>
                    </motion.div>
                  </div>
                )}

                {/* Review link directly in main bar for Students */}
                {isAuthenticated && effectiveRole === 'student' && (
                  <div className="nav-link-item">
                    <motion.div
                      whileHover={{ y: -2 }}
                      whileTap={{ y: 1 }}
                    >
                      <Nav.Link
                        as={Link}
                        to="/review"
                        className={`${location.pathname === '/review' ? 'nav-item-active' : ''}`}
                        onClick={(e) => handleProtectedLink(e, '/review')}
                      >
                        <i className="bi bi-journal-check me-2"></i>
                        {t('nav.review')}
                      </Nav.Link>
                    </motion.div>
                  </div>
                )}

                {/* More dropdown for additional links */}
                <div className="nav-link-item">
                  <motion.div
                    whileHover={{ y: -2 }}
                    whileTap={{ y: 1 }}
                  >
                    <NavDropdown
                      title={<><i className="bi bi-three-dots me-2"></i>{t('more')}</>}
                      id="more-dropdown"
                      className={`${['/schedule', '/review', '/competitions', '/sard-projects', '/settings', '/notifications', '/contact'].includes(location.pathname) ? 'nav-item-active' : ''}`}
                      menuVariant="dark"
                    >
                {(!isAuthenticated || effectiveRole !== 'student') && (
                  <NavDropdown.Item
                    as={Link}
                    to="/schedule"
                    active={location.pathname === '/schedule'}
                    onClick={(e) => handleProtectedLink(e, '/schedule')}
                    className="dropdown-item-custom"
                  >
                    <div className="d-flex align-items-center">
                      <i className="bi bi-calendar-week me-2 text-success"></i>
                      <span className="dropdown-item-text">{t('nav.schedule')}</span>
                    </div>
                  </NavDropdown.Item>
                )}

                {(!isAuthenticated || effectiveRole !== 'student') && (
                  <NavDropdown.Item
                    as={Link}
                    to="/review"
                    active={location.pathname === '/review'}
                    onClick={(e) => handleProtectedLink(e, '/review')}
                    className="dropdown-item-custom"
                  >
                    <div className="d-flex align-items-center">
                      <i className="bi bi-journal-check me-2 text-success"></i>
                      <span className="dropdown-item-text">{t('nav.review')}</span>
                    </div>
                  </NavDropdown.Item>
                )}

                {isAuthenticated && (effectiveRole === 'admin' || effectiveRole === 'teacher') && (
                  <NavDropdown.Item
                    as={Link}
                    to="/sard-projects"
                    active={location.pathname === '/sard-projects'}
                    onClick={(e) => handleProtectedLink(e, '/sard-projects')}
                    className="dropdown-item-custom"
                  >
                    <div className="d-flex align-items-center">
                      <i className="bi bi-book-half me-2 text-warning"></i>
                      <span className="dropdown-item-text">مشاريع السرد</span>
                    </div>
                  </NavDropdown.Item>
                )}

                <NavDropdown.Item
                  as={Link}
                  to="/competitions"
                  active={location.pathname === '/competitions'}
                  onClick={(e) => handleProtectedLink(e, '/competitions')}
                  className="dropdown-item-custom"
                >
                  <div className="d-flex align-items-center">
                    <i className="bi bi-trophy me-2 text-success"></i>
                    <span className="dropdown-item-text">{t('nav.competitions')}</span>
                  </div>
                </NavDropdown.Item>

                <NavDropdown.Item
                  as={Link}
                  to="/notifications"
                  active={location.pathname === '/notifications'}
                  onClick={(e) => handleProtectedLink(e, '/notifications')}
                  className="dropdown-item-custom"
                >
                  <div className="d-flex align-items-center">
                    <i className="bi bi-bell me-2 text-success"></i>
                    <span className="dropdown-item-text">{t('nav.notifications')}</span>
                    {isAuthenticated && <NotificationBadge />}
                  </div>
                </NavDropdown.Item>

                <NavDropdown.Item
                  as={Link}
                  to="/settings"
                  active={location.pathname === '/settings'}
                  onClick={(e) => handleProtectedLink(e, '/settings')}
                  className="dropdown-item-custom"
                >
                  <div className="d-flex align-items-center">
                    <i className="bi bi-gear me-2 text-success"></i>
                    <span className="dropdown-item-text">{t('nav.settings')}</span>
                  </div>
                </NavDropdown.Item>

                <NavDropdown.Item
                  as={Link}
                  to="/contact"
                  active={location.pathname === '/contact'}
                  onClick={() => setExpanded(false)}
                  className="dropdown-item-custom"
                >
                  <div className="d-flex align-items-center">
                    <i className="bi bi-chat-dots me-2 text-success"></i>
                    <span className="dropdown-item-text">{t('nav.contact')}</span>
                  </div>
                </NavDropdown.Item>

                {isAuthenticated && (
                  <>
                    <NavDropdown.Divider className="my-2" />
                    <NavDropdown.Item
                      as={Link}
                      to="/profile"
                      active={location.pathname === '/profile'}
                      onClick={() => setExpanded(false)}
                      className="dropdown-item-custom"
                    >
                      <div className="d-flex align-items-center">
                        <i className="bi bi-person-circle me-2 text-success"></i>
                        <span className="dropdown-item-text">{t('nav.profile')}</span>
                      </div>
                    </NavDropdown.Item>
                    <NavDropdown.Item
                      onClick={handleLogout}
                      className="dropdown-item-custom logout-item"
                    >
                      <div className="d-flex align-items-center text-danger">
                        <i className="bi bi-box-arrow-right me-2"></i>
                        <span className="dropdown-item-text">{t('auth.logout')}</span>
                      </div>
                    </NavDropdown.Item>
                  </>
                )}
              </NavDropdown>
                  </motion.div>
                </div>
              </div>
            </Nav>

            <Nav className="py-1 align-items-lg-center gap-2">
              {!pwaState.isStandalone && (pwaState.canInstall || pwaState.isIos) && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="btn btn-sm d-inline-flex align-items-center gap-1"
                  style={{
                    color: '#E8CF84',
                    borderColor: 'rgba(232, 207, 132, 0.75)',
                    backgroundColor: 'rgba(198, 161, 71, 0.1)',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <i className="bi bi-download"></i>
                  <span>تثبيت التطبيق</span>
                </button>
              )}

              {isRealAdmin && (
                <NavDropdown
                  title={
                    <span className="d-inline-flex align-items-center gap-1 small">
                      <i className="bi bi-eye text-warning"></i>
                      <span>الوضع: {ROLE_LABELS[effectiveRole]}</span>
                    </span>
                  }
                  id="mode-switcher-dropdown"
                  menuVariant="dark"
                  align="end"
                >
                  <NavDropdown.Header className="small text-warning">تبديل وضع العرض</NavDropdown.Header>
                  <NavDropdown.Item
                    active={effectiveRole === 'admin'}
                    onClick={() => handleModeSwitch('admin')}
                    className="dropdown-item-custom"
                  >
                    <i className="bi bi-shield-lock me-2 text-danger"></i>
                    وضع المدير
                  </NavDropdown.Item>
                  <NavDropdown.Item
                    active={effectiveRole === 'teacher'}
                    onClick={() => handleModeSwitch('teacher')}
                    className="dropdown-item-custom"
                  >
                    <i className="bi bi-person-badge me-2 text-success"></i>
                    وضع المحفظ
                  </NavDropdown.Item>
                  <NavDropdown.Item
                    active={effectiveRole === 'student'}
                    onClick={() => handleModeSwitch('student')}
                    className="dropdown-item-custom"
                  >
                    <i className="bi bi-mortarboard me-2 text-info"></i>
                    وضع الطالب
                  </NavDropdown.Item>
                </NavDropdown>
              )}

              {isAuthenticated ? (
                <div className="d-flex align-items-center">
                  <Nav.Link
                    as={Link}
                    to="/profile"
                    className="d-flex align-items-center text-light gap-2"
                  >
                    {user?.profileImage ? (
                      <div className="navbar-profile-image">
                        <img src={user.profileImage} alt={user.name} />
                      </div>
                    ) : (
                      <i className="bi bi-person-circle"></i>
                    )}
                    <span>{user?.name || t('auth.user')}</span>
                    <Badge bg={ROLE_BADGE_BG[effectiveRole] || 'secondary'} className="small">
                      {ROLE_LABELS[effectiveRole] || 'طالب'}
                    </Badge>
                  </Nav.Link>
                </div>
              ) : (
                <div className="d-flex align-items-center">
                  <Nav.Link as={Link} to="/login" className="btn-nav py-2">
                    {t('auth.login')}
                  </Nav.Link>
                  <Nav.Link as={Link} to="/register" className="btn btn-light btn-sm ms-3 d-none d-md-block">
                    {t('auth.register')}
                  </Nav.Link>
                </div>
              )}
            </Nav>
          </BootstrapNavbar.Collapse>
        </Container>
      </BootstrapNavbar>
    </>
  );
};

export default Navbar;

