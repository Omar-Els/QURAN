import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './features/store';
import AppRouter from './router/AppRouter';

// Import Bootstrap and custom styles
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/main.css';
import './styles/tooltips.css';

// Import i18n
import i18n from './i18n';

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
        <AppRouter />
      </PersistGate>
    </Provider>
  );
}

export default App;
