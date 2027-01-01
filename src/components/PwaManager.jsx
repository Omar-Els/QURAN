import { useState, useEffect, useRef } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { registerSW } from 'virtual:pwa-register';
import siteLogo from '../assets/logo.png';
import {
  getPwaInstallState,
  subscribePwaInstall,
  triggerPwaInstall,
  subscribeIosGuide,
} from '../utils/pwaInstall';

const INSTALL_BANNER_DISMISSED_KEY = 'pwa_install_banner_dismissed';

const PwaManager = () => {
  const [pwaState, setPwaState] = useState(getPwaInstallState);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  const updateSwRef = useRef(null);
  const offlineReadyTimerRef = useRef(null);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    const unsubInstall = subscribePwaInstall(setPwaState);
    const unsubIosGuide = subscribeIosGuide((open) => setShowIosGuide(Boolean(open)));
    return () => {
      unsubInstall();
      unsubIosGuide();
    };
  }, []);

  useEffect(() => {
    let updateIntervalId = null;
    let handleVisibilityChange = null;

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        setOfflineReady(true);
        clearTimeout(offlineReadyTimerRef.current);
        offlineReadyTimerRef.current = setTimeout(() => {
          setOfflineReady(false);
        }, 4000);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;

        const checkForUpdates = async () => {
          try {
            if (typeof navigator !== 'undefined' && !navigator.onLine) return;
            await registration.update();
          } catch {
            // Ignore transient update check failures
          }
        };

        updateIntervalId = window.setInterval(checkForUpdates, 60 * 60 * 1000);
        handleVisibilityChange = () => {
          if (document.visibilityState === 'visible') {
            checkForUpdates();
          }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
      },
    });

    updateSwRef.current = updateSW;

    return () => {
      clearTimeout(offlineReadyTimerRef.current);
      if (updateIntervalId) clearInterval(updateIntervalId);
      if (handleVisibilityChange) {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        setJustReconnected(false);
      }, 3000);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
      clearTimeout(reconnectTimerRef.current);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearTimeout(reconnectTimerRef.current);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleDismissInstallBanner = () => {
    setBannerDismissed(true);
    try {
      sessionStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    const result = await triggerPwaInstall();
    if (result?.outcome === 'accepted') {
      setBannerDismissed(true);
    }
  };

  const handleUpdateClick = async () => {
    if (typeof updateSwRef.current === 'function') {
      await updateSwRef.current(true);
    }
  };

  const showInstallBanner = !pwaState.isStandalone && pwaState.canInstall && !bannerDismissed && !needRefresh;

  return (
    <>
      {/* Offline / Reconnect / Offline-Ready subtle pills */}
      <div
        dir="rtl"
        style={{
          position: 'fixed',
          bottom: needRefresh || showInstallBanner ? '86px' : '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1075,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'none',
          width: 'calc(100% - 24px)',
          maxWidth: '520px',
        }}
      >
        {!isOnline && (
          <div
            role="status"
            className="shadow px-3 py-2 rounded-pill d-flex align-items-center gap-2 small fw-semibold"
            style={{
              backgroundColor: '#FFF3CD',
              color: '#664D03',
              border: '1px solid #FFDA6A',
              pointerEvents: 'auto',
            }}
          >
            <i className="bi bi-wifi-off"></i>
            <span>أنت تعمل بدون إنترنت — سيتم المزامنة تلقائياً عند عودة الاتصال</span>
          </div>
        )}

        {isOnline && justReconnected && (
          <div
            role="status"
            className="shadow px-3 py-2 rounded-pill d-flex align-items-center gap-2 small fw-semibold"
            style={{
              backgroundColor: '#143E20',
              color: '#FCF9EF',
              border: '1px solid #C6A147',
              pointerEvents: 'auto',
            }}
          >
            <i className="bi bi-wifi text-warning"></i>
            <span>عاد الاتصال بالإنترنت — جاري المزامنة</span>
          </div>
        )}

        {isOnline && !justReconnected && offlineReady && (
          <div
            role="status"
            className="shadow px-3 py-2 rounded-pill d-flex align-items-center gap-2 small fw-semibold"
            style={{
              backgroundColor: '#143E20',
              color: '#FCF9EF',
              border: '1px solid rgba(232, 207, 132, 0.7)',
              pointerEvents: 'auto',
            }}
          >
            <i className="bi bi-check2-circle text-warning"></i>
            <span>التطبيق جاهز للعمل بدون إنترنت</span>
          </div>
        )}
      </div>

      {/* Update Available Prompt */}
      {needRefresh && (
        <div
          dir="rtl"
          role="alert"
          className="shadow-lg rounded-3 px-3 py-2 d-flex align-items-center justify-content-between gap-3 flex-wrap"
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1080,
            width: 'calc(100% - 24px)',
            maxWidth: '560px',
            background: 'linear-gradient(135deg, #0E2F18 0%, #143E20 65%, #194825 100%)',
            color: '#FCF9EF',
            border: '1px solid #C6A147',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-arrow-repeat fs-5" style={{ color: '#E8CF84' }}></i>
            <span className="small fw-semibold">يتوفر تحديث جديد لتطبيق دار الصديق</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleUpdateClick}
              style={{
                backgroundColor: '#C6A147',
                borderColor: '#C6A147',
                color: '#0E2F18',
                fontWeight: 700,
              }}
            >
              تحديث الآن
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline-light"
              onClick={() => setNeedRefresh(false)}
            >
              لاحقاً
            </Button>
          </div>
        </div>
      )}

      {/* Install App Banner (Android / Desktop when installable) */}
      {showInstallBanner && (
        <div
          dir="rtl"
          className="shadow-lg rounded-3 px-3 py-2 d-flex align-items-center justify-content-between gap-2 flex-wrap"
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1080,
            width: 'calc(100% - 24px)',
            maxWidth: '540px',
            background: 'linear-gradient(135deg, #0E2F18 0%, #143E20 65%, #194825 100%)',
            color: '#FCF9EF',
            border: '1px solid rgba(232, 207, 132, 0.7)',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <img
              src={siteLogo}
              alt="دار الصديق أبي بكر"
              style={{ width: '36px', height: '36px', objectFit: 'contain' }}
            />
            <div>
              <div className="small fw-bold" style={{ color: '#E8CF84' }}>
                تثبيت تطبيق دار الصديق
              </div>
              <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                وصول أسرع وعمل سلس حتى عند ضعف الإنترنت
              </div>
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleInstallClick}
              style={{
                backgroundColor: '#C6A147',
                borderColor: '#C6A147',
                color: '#0E2F18',
                fontWeight: 700,
              }}
            >
              <i className="bi bi-download me-1"></i>
              تثبيت التطبيق
            </Button>
            <Button
              type="button"
              size="sm"
              variant="link"
              className="text-light p-1"
              aria-label="إغلاق"
              onClick={handleDismissInstallBanner}
            >
              <i className="bi bi-x-lg"></i>
            </Button>
          </div>
        </div>
      )}

      {/* iOS Safari Installation Guide Modal */}
      <Modal show={showIosGuide} onHide={() => setShowIosGuide(false)} centered dir="rtl">
        <Modal.Header closeButton>
          <Modal.Title className="d-flex align-items-center gap-2 fs-5">
            <img
              src={siteLogo}
              alt="دار الصديق أبي بكر"
              style={{ width: '32px', height: '32px', objectFit: 'contain' }}
            />
            <span>تثبيت التطبيق على iPhone / iPad</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-3">
            لتثبيت منصة دار الصديق أبي بكر على الشاشة الرئيسية في متصفح Safari:
          </p>
          <ol className="mb-0 pe-3" style={{ lineHeight: 2 }}>
            <li>
              اضغط على زر <strong>المشاركة</strong>{' '}
              <i className="bi bi-box-arrow-up text-primary mx-1"></i> أسفل المتصفح.
            </li>
            <li>
              مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية</strong>{' '}
              <i className="bi bi-plus-square text-success mx-1"></i> ثم اضغط <strong>إضافة</strong>.
            </li>
          </ol>
        </Modal.Body>
        <Modal.Footer>
          <Button type="button" variant="primary" onClick={() => setShowIosGuide(false)}>
            حسناً
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default PwaManager;
