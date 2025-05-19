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
import './i18n';

function App() {
  useEffect(() => {
    // Set the document direction based on the language
    const handleLanguageChange = () => {
      const lang = localStorage.getItem('i18nextLng') || 'ar';
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    };

    // Initial setup
    handleLanguageChange();

    // Listen for language changes
    window.addEventListener('languagechange', handleLanguageChange);

    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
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
