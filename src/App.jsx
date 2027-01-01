import { useEffect, useRef } from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { doc, onSnapshot } from 'firebase/firestore';
import { store, persistor } from './features/store';
import { updateUserProfile, logout } from './features/auth/authSlice';
import { db } from './firebase';
import AppRouter from './router/AppRouter';
import PwaManager from './components/PwaManager';

// Import Bootstrap and custom styles
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/main.css';
import './styles/tooltips.css';

// Import i18n
import i18n from './i18n';

/**
 * Keeps the authenticated user's Redux profile (role, position, accessStatus, etc.)
 * synchronized in real time with Cloud Firestore so role changes by an Admin
 * reflect immediately in the Navbar, routes, and Dashboard without needing re-login.
 */
const AuthLiveSync = () => {
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const userId = user?.id;
  const lastSyncedRef = useRef('');

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      lastSyncedRef.current = '';
      return undefined;
    }

    const userRef = doc(db, 'users', String(userId));
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        if (!snap.exists()) return;
        const fresh = snap.data();
        const status = fresh.accessStatus || 'approved';

        if (status === 'suspended' || status === 'rejected') {
          lastSyncedRef.current = '';
          dispatch(logout());
          return;
        }

        const sanitized = { id: snap.id, ...fresh };
        delete sanitized.password;
        delete sanitized.passwordHash;
        sanitized.role = sanitized.role === 'user' ? 'student' : sanitized.role || 'student';

        const serialized = JSON.stringify(sanitized);
        if (serialized === lastSyncedRef.current) return;
        lastSyncedRef.current = serialized;

        dispatch(updateUserProfile(sanitized));
      },
      (error) => {
        console.error('AuthLiveSync listener error:', error);
      }
    );

    return () => {
      unsubscribe();
      lastSyncedRef.current = '';
    };
  }, [isAuthenticated, userId, dispatch]);

  return null;
};

function App() {
  useEffect(() => {
    // Set the document direction, language, and title based on active i18n language
    const handleLanguageChange = (lng) => {
      const lang = (typeof lng === 'string' ? lng : i18n.resolvedLanguage || i18n.language || 'ar').split('-')[0];
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
      document.title = i18n.t('app.title');
    };

    // Initial setup
    handleLanguageChange(i18n.resolvedLanguage || i18n.language || 'ar');

    // Listen for i18next language changes
    i18n.on('languageChanged', handleLanguageChange);

    return () => {
      i18n.off('languageChanged', handleLanguageChange);
    };
  }, []);

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <AuthLiveSync />
        <PwaManager />
        <AppRouter />
      </PersistGate>
    </Provider>
  );
}

export default App;
