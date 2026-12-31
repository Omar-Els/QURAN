import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

const ThemeToggle = ({ fixed = false }) => {
  const { t } = useTranslation();
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const syncTheme = () => {
      const savedTheme = localStorage.getItem('theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const resolvedTheme = savedTheme || (prefersDark ? 'dark' : 'light');

      setIsDarkMode(resolvedTheme === 'dark');
      document.documentElement.setAttribute('data-bs-theme', resolvedTheme);
    };

    syncTheme();
    window.addEventListener('themechange', syncTheme);
    return () => window.removeEventListener('themechange', syncTheme);
  }, []);

  const toggleTheme = () => {
    const newTheme = isDarkMode ? 'light' : 'dark';
    setIsDarkMode(!isDarkMode);
    document.documentElement.setAttribute('data-bs-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    window.dispatchEvent(new Event('themechange'));
  };

  if (fixed) {
    const toggleLabel = isDarkMode ? t('theme.lightMode') : t('theme.darkMode');
    return (
      <motion.button
        className="theme-toggle-btn"
        onClick={toggleTheme}
        whileHover={{
          scale: 1.1,
          rotate: [0, 15, 0],
          transition: { duration: 0.5 }
        }}
        whileTap={{ scale: 0.9 }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        title={toggleLabel}
        aria-label={toggleLabel}
      >
        <motion.i
          className={isDarkMode ? "bi bi-sun-fill" : "bi bi-moon-fill"}
          animate={{ rotate: isDarkMode ? [0, 360] : [0, -360] }}
          transition={{ duration: 0.5 }}
          key={isDarkMode ? "sun" : "moon"}
        />
      </motion.button>
    );
  }

  return (
    <div className="theme-toggle d-flex align-items-center mx-3">
      <motion.i
        className="bi bi-sun-fill me-2"
        whileHover={{ scale: 1.2, rotate: 180 }}
        style={{ color: !isDarkMode ? '#ffc107' : 'inherit', cursor: 'pointer' }}
        onClick={() => !isDarkMode && toggleTheme()}
      />
      <div
        className={`theme-switch ${isDarkMode ? 'active' : ''}`}
        onClick={toggleTheme}
      >
        <motion.div
          className="switch-handle"
          layout
          transition={{ type: "spring", stiffness: 700, damping: 30 }}
        />
      </div>
      <motion.i
        className="bi bi-moon-fill ms-2"
        whileHover={{ scale: 1.2, rotate: 180 }}
        style={{ color: isDarkMode ? '#6c757d' : 'inherit', cursor: 'pointer' }}
        onClick={() => isDarkMode && toggleTheme()}
      />
    </div>
  );
};

export default ThemeToggle;
