import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

const Sidebar = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(true); // Start collapsed by default
  const [isMobile, setIsMobile] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [isHovering, setIsHovering] = useState(false);
  const { user } = useSelector((state) => state.auth);

  const isAdmin = user?.role === 'admin';

  // Check if screen is mobile
  useEffect(() => {
    const checkIfMobile = () => {
      setIsMobile(window.innerWidth < 992);
    };

    // Initial check
    checkIfMobile();

    // Add event listener for window resize
    window.addEventListener('resize', checkIfMobile);

    // Cleanup
    return () => window.removeEventListener('resize', checkIfMobile);
  }, []);

  // Auto-collapse sidebar on mobile
  useEffect(() => {
    if (isMobile) {
      setCollapsed(true);
      setShowSidebar(false);
    } else {
      setShowSidebar(true);
    }
  }, [isMobile]);

  const menuItems = [
    {
      path: '/dashboard',
      name: t('nav.dashboard'),
      icon: 'bi bi-speedometer2',
    },
    {
      path: '/students',
      name: t('nav.students'),
      icon: 'bi bi-people',
    },
    {
      path: '/schedule',
      name: t('nav.schedule'),
      icon: 'bi bi-calendar-week',
    },
    {
      path: '/review',
      name: t('nav.review'),
      icon: 'bi bi-journal-text',
    },
    {
      path: '/competitions',
      name: t('nav.competitions'),
      icon: 'bi bi-trophy',
    },
    {
      path: '/settings',
      name: t('nav.settings'),
      icon: 'bi bi-gear',
    },
  ];

  const toggleSidebar = () => {
    if (isMobile) {
      setShowSidebar(!showSidebar);
    } else {
      setCollapsed(!collapsed);
    }
  };

  const closeSidebarOnMobile = () => {
    if (isMobile) {
      setShowSidebar(false);
    }
  };

  const handleMouseEnter = () => {
    if (!isMobile) {
      setIsHovering(true);
      setCollapsed(false);
    }
  };

  const handleMouseLeave = () => {
    if (!isMobile) {
      setIsHovering(false);
      setCollapsed(true);
    }
  };

  const sidebarVariants = {
    expanded: {
      width: 'var(--sidebar-width)',
    },
    collapsed: {
      width: 'var(--sidebar-collapsed-width)',
    },
  };

  const mobileSidebarVariants = {
    open: {
      x: 0,
      opacity: 1,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 30
      }
    },
    closed: {
      x: isMobile ? (document.dir === 'rtl' ? '100%' : '-100%') : 0,
      opacity: isMobile ? 0 : 1,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 30
      }
    }
  };

  // Mobile sidebar toggle button (hamburger menu)
  const MobileToggle = () => {
    if (!isMobile) return null;

    return (
      <button
        className="mobile-sidebar-toggle"
        onClick={toggleSidebar}
        aria-label="Toggle sidebar"
      >
        <i className="bi bi-list fs-4"></i>
      </button>
    );
  };

  return (
    <>
      <MobileToggle />

      <AnimatePresence>
        {showSidebar && (
          <motion.div
            className={`sidebar ${collapsed && !isHovering ? 'collapsed' : ''} ${isMobile ? 'mobile' : ''}`}
            initial="closed"
            animate="open"
            exit="closed"
            variants={isMobile ? mobileSidebarVariants : sidebarVariants}
            transition={{ duration: 0.3 }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <div className="sidebar-header">
              {(!collapsed || isHovering || isMobile) && <h3>{t('app.title')}</h3>}
              <button className="toggle-btn" onClick={toggleSidebar}>
                <i className={`bi ${isMobile ? 'bi-x-lg' : (collapsed && !isHovering ? 'bi-chevron-right' : 'bi-chevron-left')}`}></i>
              </button>
            </div>

            <div className="sidebar-content">
              <ul className="sidebar-menu">
                {menuItems.map((item) => (
                  <li key={item.path} className={location.pathname === item.path ? 'active' : ''}>
                    <Link to={item.path} onClick={closeSidebarOnMobile}>
                      <i className={item.icon}></i>
                      {(!collapsed || isHovering || isMobile) && <span>{item.name}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sidebar-footer">
              {(!collapsed || isHovering || isMobile) && (
                <div className="user-info">
                  <span className="user-name">{user?.name}</span>
                  <span className="user-role">{isAdmin ? t('auth.admin') : t('auth.user')}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay for mobile */}
      {isMobile && showSidebar && (
        <motion.div
          className="sidebar-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={toggleSidebar}
        />
      )}
    </>
  );
};

export default Sidebar;
