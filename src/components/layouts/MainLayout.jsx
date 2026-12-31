import { useState, useEffect } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { motion, AnimatePresence } from 'framer-motion';

import Navbar from '../Navbar';
import FixedButtons from '../FixedButtons';
import siteLogo from '../../assets/logo.png';

const MainLayout = () => {
  const location = useLocation();
  const [pageLoaded, setPageLoaded] = useState(false);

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
                <Outlet />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="main-footer">
          <div className="container">
            <div className="row">
              <div className="col-md-4 mb-4 mb-md-0">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <img
                    src={siteLogo}
                    alt="شعار دار الصديق أبي بكر"
                    className="footer-logo-img"
                  />
                  <div>
                    <h5 className="footer-heading mb-1 pb-1">دار الصديق أبي بكر</h5>
                    <small className="text-muted fw-semibold">جمعية دعوة الحق — فرع الزرقا</small>
                  </div>
                </div>
                <p className="footer-description">
                  منصة شاملة لإدارة حلقات تحفيظ القرآن الكريم ومتابعة أعمال المحفظين وتقدم الطلاب والمراجعة والمسابقات.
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
                  <li><i className="bi bi-building me-2"></i> جمعية دعوة الحق — فرع الزرقا</li>
                  <li><i className="bi bi-book me-2"></i> دار الصديق أبي بكر لتحفيظ القرآن الكريم</li>
                  <li><i className="bi bi-chat-dots me-2"></i> <Link to="/contact" className="text-decoration-none">صفحة التواصل والدعم</Link></li>
                </ul>
                <div className="social-icons mt-3">
                  <a href="#" className="social-icon"><i className="bi bi-facebook"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-whatsapp"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-telegram"></i></a>
                  <a href="#" className="social-icon"><i className="bi bi-youtube"></i></a>
                </div>
              </div>
            </div>

            <div className="footer-bottom">
              <hr />
              <div className="d-flex justify-content-between align-items-center flex-wrap">
                <p className="mb-0">
                  &copy; {new Date().getFullYear()} دار الصديق أبي بكر | جمعية دعوة الحق - فرع الزرقا — جميع الحقوق محفوظة
                </p>
                <div className="footer-bottom-links">
                  <Link to="/contact" className="me-3">تواصل معنا</Link>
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
