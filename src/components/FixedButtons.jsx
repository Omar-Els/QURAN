import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ThemeToggle from './ThemeToggle';

const FixedButtons = () => {
  const [isVisible, setIsVisible] = useState(false);

  // تحديد متى تظهر الأزرار
  useEffect(() => {
    const toggleVisibility = () => {
      if (window.pageYOffset > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', toggleVisibility);

    return () => window.removeEventListener('scroll', toggleVisibility);
  }, []);

  // التمرير إلى أعلى الصفحة
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  // تم إزالة دالة تغيير اللغة

  return (
    <div className="fixed-buttons-container">
      {/* زر تبديل الثيم */}
      <ThemeToggle fixed={true} />

      {/* تم إزالة زر تبديل اللغة */}

      {/* زر التمرير لأعلى */}
      <AnimatePresence>
        {isVisible && (
          <motion.button
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            whileHover={{
              scale: 1.1,
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.4)"
            }}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.3 }}
            onClick={scrollToTop}
            className="scroll-to-top-btn"
            aria-label="التمرير إلى أعلى الصفحة"
            title="التمرير إلى أعلى الصفحة"
          >
            <motion.i
              className="bi bi-arrow-up"
              animate={{ y: [0, -3, 0] }}
              transition={{
                repeat: Infinity,
                duration: 1.5,
                ease: "easeInOut"
              }}
            ></motion.i>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FixedButtons;
