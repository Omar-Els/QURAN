import { useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Navbar as BootstrapNavbar, Container, Nav, NavDropdown, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';

import { logout, setViewMode, getEffectiveRole } from '../features/auth/authSlice';
import { getNotifications } from '../services/firestoreService';
import { logoutFromFirebase } from '../services/authService';

// مكون شارة الإشعارات
const NotificationBadge = () => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const updateUnreadCount = async () => {
      try {
        const notifications = await getNotifications();
        if (active) {
          setUnreadCount(notifications.filter(notification => !notification.read).length);
        }
      } catch {
        // Ignore transient network errors in badge polling
      }
    };

    updateUnreadCount();
    const intervalId = setInterval(updateUnreadCount, 30000);
    window.addEventListener('notificationschange', updateUnreadCount);

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('notificationschange', updateUnreadCount);
    };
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
  const lastScrollY = useRef(0);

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
      font-size: 1.2rem;
      background: linear-gradient(45deg, #ffeb3b, #4caf50);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      font-weight: bold;
      text-shadow: 0px 1px 2px rgba(0, 0, 0, 0.2);
      transition: all 0.3s ease;
      letter-spacing: 0.5px;
    }

    .navbar-brand-container {
      position: relative;
      padding-right: 20px;
    }

    .quran-icon-wrapper {
      position: relative;
    }

    .quran-icon-wrapper::after {
      content: '';
      position: absolute;
      top: -5px;
      left: -5px;
      right: -5px;
      bottom: -5px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 235, 59, 0.2) 0%, rgba(255, 235, 59, 0) 70%);
      animation: pulse 2s infinite;
      z-index: -1;
    }

    @keyframes pulse {
      0% {
        transform: scale(0.95);
        opacity: 0.5;
      }
      50% {
        transform: scale(1.05);
        opacity: 0.8;
      }
      100% {
        transform: scale(0.95);
        opacity: 0.5;
      }
    }

    .navbar-separator {
      height: 30px;
      width: 1px;
      background: linear-gradient(to bottom, rgba(76, 175, 80, 0), rgba(255, 235, 59, 0.6), rgba(76, 175, 80, 0));
      margin: 0 15px;
      box-shadow: 0 0 5px rgba(255, 235, 59, 0.3);
    }

    .navbar-links-wrapper {
      overflow-y: auto;
      max-height: calc(100vh - 60px);
      -ms-overflow-style: none;  /* IE and Edge */
      scrollbar-width: none;  /* Firefox */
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

    /* تنسيق حاوية الروابط */
    .nav-links-container {
      display: flex;
      flex-direction: column;
      width: 100%;
      margin: 0;
    }

    /* تنسيق حاوية الروابط للشاشات الكبيرة */
    @media (min-width: 992px) {
      .nav-links-container {
        flex-direction: row;
        justify-content: flex-start;
        align-items: center;
      }
    }

    .nav-link-item {
      text-align: right;
      padding: 5px 15px;
      position: relative;
    }

    /* تنسيق عنصر النافبار للشاشات الكبيرة */
    @media (min-width: 992px) {
      .nav-link-item {
        text-align: center;
        padding: 0 10px;
      }
    }

    .nav-link-item .nav-link {
      padding: 8px 15px;
      transition: all 0.3s ease;
      font-weight: 500;
      border-radius: 5px;
      display: block;
      width: 100%;
      text-align: right;
      color: rgba(255, 255, 255, 0.85) !important;
    }

    /* تنسيق الروابط للشاشات الكبيرة */
    @media (min-width: 992px) {
      .nav-link-item .nav-link {
        text-align: center;
        padding: 8px 12px;
        margin: 0 5px;
        width: auto;
      }
    }

    .nav-link-item .nav-link:hover {
      color: #ffeb3b !important;
      background-color: rgba(76, 175, 80, 0.15);
      padding-right: 20px;
      box-shadow: inset 0 0 5px rgba(0, 0, 0, 0.1);
    }

    /* تأثير التحويم للشاشات الكبيرة */
    @media (min-width: 992px) {
      .nav-link-item .nav-link:hover {
        padding-right: 12px;
        transform: translateY(-2px);
      }
    }

    .nav-link-item .nav-link i {
      color: #4CAF50;
      transition: all 0.3s ease;
    }

    .nav-link-item .nav-link:hover i {
      color: #ffeb3b;
    }

    /* الفاصل الأفقي للشاشات الصغيرة */
    .nav-link-item:not(:last-child)::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: 15%;
      width: 70%;
      height: 1px;
      background: linear-gradient(to right, rgba(76, 175, 80, 0), rgba(76, 175, 80, 0.3), rgba(76, 175, 80, 0));
    }

    /* الفاصل العمودي للشاشات الكبيرة */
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
        background: linear-gradient(to bottom, rgba(76, 175, 80, 0), rgba(76, 175, 80, 0.3), rgba(76, 175, 80, 0));
      }
    }

    .nav-item-active {
      color: #ffeb3b !important;
      font-weight: bold;
      position: relative;
      background-color: rgba(76, 175, 80, 0.2);
      box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.1);
    }

    /* مؤشر الرابط النشط للشاشات الصغيرة */
    .nav-item-active::after {
      content: '';
      display: block;
      position: absolute;
      right: 0;
      top: 15%;
      width: 4px;
      height: 70%;
      background: linear-gradient(to bottom, rgba(255, 235, 59, 0), rgba(255, 235, 59, 1), rgba(255, 235, 59, 0));
      border-radius: 3px;
      box-shadow: 0 0 5px rgba(255, 235, 59, 0.5);
    }

    /* مؤشر الرابط النشط للشاشات الكبيرة */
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
        background: linear-gradient(to right, rgba(255, 235, 59, 0), rgba(255, 235, 59, 1), rgba(255, 235, 59, 0));
        border-radius: 3px;
        box-shadow: 0 0 5px rgba(255, 235, 59, 0.5);
      }
    }

    .nav-item-active i {
      color: #ffeb3b !important;
    }

    /* تنسيق زر لوحة التحكم */
    .dashboard-btn {
      position: relative;
      transition: all 0.3s ease;
      font-weight: 500;
    }

    .dashboard-btn:hover {
      color: #4CAF50 !important;
    }

    .dashboard-btn i {
      transition: all 0.3s ease;
    }

    .dashboard-btn:hover i {
      transform: rotate(90deg);
    }

    /* إصلاح القائمة المنسدلة */
    .navbar-main .dropdown-menu {
      width: auto !important;
      min-width: 200px !important;
      max-width: 90vw !important;
      margin-top: 0.5rem !important;
      border-radius: 10px !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3) !important;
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
      border-radius: 5px;
      margin: 0.2rem 0;
      padding: 0.5rem 1rem;
      transition: all 0.3s ease;
      width: 100% !important;
      white-space: normal !important;
    }

    .dropdown-item-custom:hover {
      background-color: rgba(76, 175, 80, 0.1);
    }

    .dropdown-item-custom.active {
      background-color: rgba(76, 175, 80, 0.2);
    }

    .dropdown-item-custom.active .dropdown-item-text {
      color: #4CAF50;
      font-weight: bold;
    }

    .logout-item:hover {
      background-color: rgba(220, 53, 69, 0.1);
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
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)',
          background: 'linear-gradient(to bottom, #1a3a1a, #212529)'
        }}
      >
        <Container fluid="lg" className="d-flex align-items-center">
          <div className="navbar-brand-container">
            <BootstrapNavbar.Brand as={Link} to="/" className="d-flex align-items-center py-1">
              <motion.div
                whileHover={{ rotate: [0, -10, 10, -10, 0], transition: { duration: 0.5 } }}
                className="quran-icon-wrapper"
              >
                <i className="bi bi-book-half me-2 fs-4" style={{ color: '#ffeb3b' }}></i>
              </motion.div>
              <motion.span
                className="brand-text fw-bold d-none d-lg-inline"
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                {t('app.description')}
              </motion.span>
              <motion.span
                className="brand-text fw-bold d-inline d-lg-none"
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                {t('app.title')}
              </motion.span>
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
                      className={`${['/schedule', '/review', '/competitions', '/settings', '/notifications', '/contact'].includes(location.pathname) ? 'nav-item-active' : ''}`}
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

