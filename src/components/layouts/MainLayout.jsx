import { useState, useEffect } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { motion, AnimatePresence } from 'framer-motion';

import Navbar from '../Navbar';
import FixedButtons from '../FixedButtons';
import { ParticleEffect } from '../animations/AnimationUtils';

const MainLayout = () => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  const location = useLocation();
  const [isMobile, setIsMobile] = useState(false);
  const [pageLoaded, setPageLoaded] = useState(false);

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

  // Set page as loaded immediately
  useEffect(() => {
    setPageLoaded(true);
  }, []);

  // Page transition variants
  const pageVariants = {
    initial: {
      opacity: 0,
    },
    in: {
      opacity: 1,
      transition: {
        duration: 0.15,
        ease: "easeOut"
      }
    },
    out: {
      opacity: 0,
      transition: {
        duration: 0.1,
        ease: "easeIn"
      }
    }
  };

  return (
    <div className="app-container">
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

      <div className="main-content no-sidebar">
        <Navbar />
        <main className="content-area pt-4">
          <AnimatePresence mode="wait">
            {pageLoaded && (
              <motion.div
                key={location.pathname}
                initial="initial"
                animate="in"
                exit="out"
                variants={pageVariants}
                className="page-transition-wrapper"
              >
                {/* تم تعطيل تأثير الجزيئات لتحسين الأداء */}
                <Outlet />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="main-footer">
          <div className="container">
            <div className="row">
              <div className="col-md-4 mb-4 mb-md-0">
                <h5 className="footer-heading">نظام متكامل لتحفيظ القرآن الكريم</h5>
                <p className="footer-description">
                  نظام شامل لإدارة حلقات تحفيظ القرآن الكريم مع ميزات متعددة لتسهيل عملية الحفظ والمراجعة وإدارة الطلاب.
                </p>
              </div>

              <div className="col-md-2 mb-4 mb-md-0">
                <h5 className="footer-heading">روابط سريعة</h5>
                <ul className="footer-links">
                  <li><Link to="/">الرئيسية</Link></li>
                  <li><Link to="/dashboard">لوحة التحكم</Link></li>
                  <li><Link to="/students">الطلاب</Link></li>
                  <li><Link to="/schedule">الجدول</Link></li>
                </ul>
              </div>

              <div className="col-md-2 mb-4 mb-md-0">
                <h5 className="footer-heading">الخدمات</h5>
                <ul className="footer-links">
                  <li><Link to="/review">المراجعة</Link></li>
                  <li><Link to="/competitions">المسابقات</Link></li>
                  <li><Link to="/notifications">الإشعارات</Link></li>
                  <li><Link to="/settings">الإعدادات</Link></li>
                </ul>
              </div>

              <div className="col-md-4">
                <h5 className="footer-heading">تواصل معنا</h5>
                <ul className="footer-contact">
                  <li><i className="bi bi-envelope me-2"></i> info@quran-system.com</li>
                  <li><i className="bi bi-telephone me-2"></i> +966 123 456 789</li>
                  <li><i className="bi bi-geo-alt me-2"></i> المملكة العربية السعودية، الرياض</li>
                </ul>
                <div className="social-icons mt-3">
                  <a href="#" className="social-icon"><i className="bi bi-facebook"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-twitter"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-instagram"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-youtube"></i></a>
                </div>
              </div>
            </div>

            <div className="footer-bottom">
              <hr />
              <div className="d-flex justify-content-between align-items-center flex-wrap">
                <p className="mb-0">
                  &copy; {new Date().getFullYear()} نظام متكامل لتحفيظ القرآن الكريم - جميع الحقوق محفوظة
                </p>
                <div className="footer-bottom-links">
                  <Link to="/privacy" className="me-3">سياسة الخصوصية</Link>
                  <Link to="/terms" className="me-3">الشروط والأحكام</Link>
                </div>
              </div>
            </div>
          </div>
        </footer>

        <FixedButtons />
      </div>
    </div>
  );
};

export default MainLayout;
