const listeners = new Set();
const iosGuideListeners = new Set();

let deferredPrompt = null;
let installed = false;
let initialized = false;

const checkIsStandalone = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.navigator?.standalone === true
  );
};

const checkIsIos = () => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
};

export const getPwaInstallState = () => ({
  canInstall: Boolean(deferredPrompt) && !installed && !checkIsStandalone(),
  isStandalone: installed || checkIsStandalone(),
  isIos: checkIsIos(),
});

const notifyListeners = () => {
  const snapshot = getPwaInstallState();
  listeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  });
};

const initPwaInstallCapture = () => {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    notifyListeners();
  });

  const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
  if (mediaQuery?.addEventListener) {
    mediaQuery.addEventListener('change', notifyListeners);
  }
};

initPwaInstallCapture();

export const subscribePwaInstall = (callback) => {
  if (typeof callback !== 'function') return () => {};
  listeners.add(callback);
  callback(getPwaInstallState());
  return () => {
    listeners.delete(callback);
  };
};

export const triggerPwaInstall = async () => {
  if (!deferredPrompt) return { outcome: 'unavailable' };
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyListeners();
  try {
    await promptEvent.prompt();
    const choiceResult = await promptEvent.userChoice;
    if (choiceResult?.outcome === 'accepted') {
      installed = true;
    }
    notifyListeners();
    return choiceResult || { outcome: 'dismissed' };
  } catch {
    notifyListeners();
    return { outcome: 'error' };
  }
};

export const openIosInstallGuide = () => {
  iosGuideListeners.forEach((cb) => {
    try {
      cb(true);
    } catch {
      // Ignore subscriber errors
    }
  });
};

export const subscribeIosGuide = (callback) => {
  if (typeof callback !== 'function') return () => {};
  iosGuideListeners.add(callback);
  return () => {
    iosGuideListeners.delete(callback);
  };
};
