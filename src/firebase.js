import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCbDiV8YcA_hr0aedh4pe_of2uBHqOjFFc',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'quran-16d08.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'quran-16d08',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'quran-16d08.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '569907887422',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:569907887422:web:12bcee14b232b9621d406f',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-T7R5PN27GY',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

let firestoreDb;
try {
  firestoreDb = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  firestoreDb = getFirestore(app);
}
export const db = firestoreDb;

// Initialize Analytics only in supported browser environments
if (typeof window !== 'undefined') {
  import('firebase/analytics')
    .then(({ getAnalytics, isSupported }) =>
      isSupported().then((supported) => {
        if (supported) {
          getAnalytics(app);
        }
      })
    )
    .catch(() => {
      // Analytics is optional and may be unavailable in restricted/headless browsers
    });
}

export default app;
