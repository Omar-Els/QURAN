import { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Container, Row, Col, Card, Button, Form, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';

import useNotifications from '../hooks/useNotifications';
import { updateUserProfile } from '../features/auth/authSlice';
import { saveUserProfile } from '../services/firestoreService';
import { changeUserPassword } from '../services/authService';
import { compressImageFile } from '../utils/mobileHelpers';

const Settings = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { notificationsEnabled, toggleNotifications } = useNotifications();

  const [activeTab, setActiveTab] = useState('profile');
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileAutoSaveStatus, setProfileAutoSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    position: user?.position || '',
  });

  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [imagePreview, setImagePreview] = useState(user?.profileImage || null);

  const profileDirtyRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const savedBadgeTimerRef = useRef(null);
  const userId = user?.id;

  // Keep profile form synced with incoming Redux/Firestore profile updates when not actively editing
  useEffect(() => {
    if (!user || profileDirtyRef.current) return;
    setProfileForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      bio: user.bio || '',
      position: user.position || '',
    });
    setProfileImage(user.profileImage || null);
    setImagePreview(user.profileImage || null);
  }, [user]);

  useEffect(() => {
    return () => {
      clearTimeout(autoSaveTimerRef.current);
      clearTimeout(savedBadgeTimerRef.current);
    };
  }, []);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [passwordError, setPasswordError] = useState('');

  const persistProfile = useCallback(async ({ silent = false } = {}) => {
    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      return;
    }

    const updatedFields = {
      name: profileForm.name,
      email: profileForm.email,
      phone: profileForm.phone,
      bio: profileForm.bio,
      position: profileForm.position,
      profileImage: profileImage,
      updatedAt: new Date().toISOString(),
    };

    profileDirtyRef.current = false;
    setProfileAutoSaveStatus('saving');
    try {
      if (userId) {
        await saveUserProfile(userId, updatedFields);
      }
      dispatch(updateUserProfile(updatedFields));
      setProfileAutoSaveStatus('saved');
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => setProfileAutoSaveStatus('idle'), 2500);
      if (!silent) {
        setProfileSuccess(true);
        setTimeout(() => setProfileSuccess(false), 3000);
      }
    } catch (error) {
      console.error('Error updating profile in Firestore:', error);
      profileDirtyRef.current = true;
      setProfileAutoSaveStatus('error');
    }
  }, [profileForm, profileImage, userId, dispatch]);

  useEffect(() => {
    if (!profileDirtyRef.current) return undefined;
    clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      if (profileDirtyRef.current) {
        persistProfile({ silent: true });
      }
    }, 850);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [profileForm, profileImage, persistProfile]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    profileDirtyRef.current = true;
    setProfileAutoSaveStatus('idle');
    setProfileForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxDimension: 480, quality: 0.78 });
      profileDirtyRef.current = true;
      setProfileAutoSaveStatus('idle');
      setProfileImage(compressed);
      setImagePreview(compressed);
    } catch (error) {
      console.error('Error compressing avatar image:', error);
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm({
      ...passwordForm,
      [name]: value,
    });

    if (passwordError) {
      setPasswordError('');
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    clearTimeout(autoSaveTimerRef.current);
    await persistProfile({ silent: false });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    // Validate passwords
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError(t('passwordsDoNotMatch'));
      return;
    }

    try {
      await changeUserPassword(user.id, passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordSuccess(true);
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (error) {
      console.error('Error changing password:', error);
      setPasswordError('كلمة المرور الحالية غير صحيحة');
    }
  };

  const handleLanguageChange = (language) => {
    i18n.changeLanguage(language);
  };

  const handleThemeChange = (theme) => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('theme', theme);
    window.dispatchEvent(new Event('themechange'));
  };

  return (
    <Container fluid>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="mb-4">{t('nav.settings')}</h2>

        <Row>
          <Col lg={3} className="mb-4">
            <Card>
              <Card.Body>
                <div className="d-flex flex-column">
                  <Button
                    variant={activeTab === 'profile' ? 'primary' : 'outline-primary'}
                    className="text-start mb-2"
                    onClick={() => setActiveTab('profile')}
                  >
                    <i className="bi bi-person me-2"></i>
                    {t('settings.profile')}
                  </Button>

                  <Button
                    variant={activeTab === 'password' ? 'primary' : 'outline-primary'}
                    className="text-start mb-2"
                    onClick={() => setActiveTab('password')}
                  >
                    <i className="bi bi-key me-2"></i>
                    {t('settings.changePassword')}
                  </Button>

                  <Button
                    variant={activeTab === 'preferences' ? 'primary' : 'outline-primary'}
                    className="text-start mb-2"
                    onClick={() => setActiveTab('preferences')}
                  >
                    <i className="bi bi-gear me-2"></i>
                    {t('preferences')}
                  </Button>
                </div>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={9}>
            <Card>
              <Card.Body>
                {activeTab === 'profile' && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                      <h4 className="mb-0">{t('settings.profile')}</h4>
                      {profileAutoSaveStatus === 'saving' && (
                        <small className="text-muted">
                          <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                          جاري الحفظ التلقائي...
                        </small>
                      )}
                      {profileAutoSaveStatus === 'saved' && (
                        <small className="text-success fw-medium">
                          <i className="bi bi-check2-circle me-1"></i>
                          تم الحفظ تلقائياً
                        </small>
                      )}
                      {profileAutoSaveStatus === 'error' && (
                        <small className="text-danger fw-medium">
                          <i className="bi bi-exclamation-circle me-1"></i>
                          تعذر الحفظ التلقائي
                        </small>
                      )}
                    </div>

                    {profileSuccess && (
                      <Alert variant="success">
                        {t('profileUpdated')}
                      </Alert>
                    )}

                    <Form onSubmit={handleProfileSubmit}>
                      <div className="text-center mb-4">
                        <div className="profile-image-container mx-auto mb-3">
                          {imagePreview ? (
                            <img
                              src={imagePreview}
                              alt="Profile"
                              className="profile-image-preview"
                            />
                          ) : (
                            <div className="profile-image-placeholder">
                              <i className="bi bi-person-circle"></i>
                            </div>
                          )}
                        </div>
                        <Form.Group controlId="profileImage">
                          <Form.Label className="btn btn-outline-primary btn-sm">
                            <i className="bi bi-camera me-2"></i>
                            تغيير الصورة
                            <Form.Control
                              type="file"
                              accept="image/*"
                              onChange={handleImageChange}
                              style={{ display: 'none' }}
                            />
                          </Form.Label>
                          {imagePreview && (
                            <Button
                              type="button"
                              variant="outline-danger"
                              size="sm"
                              className="ms-2"
                              onClick={() => {
                                profileDirtyRef.current = true;
                                setProfileAutoSaveStatus('idle');
                                setProfileImage(null);
                                setImagePreview(null);
                              }}
                            >
                              <i className="bi bi-trash me-1"></i>
                              حذف
                            </Button>
                          )}
                        </Form.Group>
                      </div>

                      <Form.Group className="mb-3">
                        <Form.Label>{t('auth.name')}</Form.Label>
                        <Form.Control
                          type="text"
                          name="name"
                          value={profileForm.name}
                          onChange={handleProfileChange}
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>{t('auth.email')}</Form.Label>
                        <Form.Control
                          type="email"
                          name="email"
                          value={profileForm.email}
                          onChange={handleProfileChange}
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>{t('students.phone')}</Form.Label>
                        <Form.Control
                          type="text"
                          name="phone"
                          value={profileForm.phone}
                          onChange={handleProfileChange}
                          placeholder="رقم الهاتف"
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>المنصب</Form.Label>
                        <Form.Control
                          type="text"
                          name="position"
                          value={profileForm.position}
                          onChange={handleProfileChange}
                          placeholder="مثال: مدرس، مشرف، مدير"
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>نبذة شخصية</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          name="bio"
                          value={profileForm.bio}
                          onChange={handleProfileChange}
                          placeholder="اكتب نبذة مختصرة عنك"
                        />
                      </Form.Group>

                      {user && user.lastLogin && (
                        <div className="mb-3 text-muted">
                          <small>آخر تسجيل دخول: {new Date(user.lastLogin).toLocaleString()}</small>
                        </div>
                      )}

                      <Button variant="primary" type="submit">
                        {t('settings.updateProfile')}
                      </Button>
                    </Form>
                  </div>
                )}

                {activeTab === 'password' && (
                  <div>
                    <h4 className="mb-4">{t('settings.changePassword')}</h4>

                    {passwordSuccess && (
                      <Alert variant="success">
                        {t('passwordUpdated')}
                      </Alert>
                    )}

                    {passwordError && (
                      <Alert variant="danger">
                        {passwordError}
                      </Alert>
                    )}

                    <Form onSubmit={handlePasswordSubmit}>
                      <Form.Group className="mb-3">
                        <Form.Label>{t('currentPassword')}</Form.Label>
                        <Form.Control
                          type="password"
                          name="currentPassword"
                          value={passwordForm.currentPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>{t('newPassword')}</Form.Label>
                        <Form.Control
                          type="password"
                          name="newPassword"
                          value={passwordForm.newPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3">
                        <Form.Label>{t('auth.confirmPassword')}</Form.Label>
                        <Form.Control
                          type="password"
                          name="confirmPassword"
                          value={passwordForm.confirmPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </Form.Group>

                      <Button variant="primary" type="submit">
                        {t('settings.changePassword')}
                      </Button>
                    </Form>
                  </div>
                )}

                {activeTab === 'preferences' && (
                  <div>
                    <h4 className="mb-4">{t('preferences')}</h4>

                    <Form onSubmit={(e) => e.preventDefault()}>
                      <Form.Group className="mb-4">
                        <Form.Label>{t('settings.language')}</Form.Label>
                        <div>
                          <Button
                            variant={i18n.language === 'ar' ? 'primary' : 'outline-primary'}
                            className="me-2"
                            onClick={() => handleLanguageChange('ar')}
                          >
                            العربية
                          </Button>
                          <Button
                            variant={i18n.language === 'en' ? 'primary' : 'outline-primary'}
                            onClick={() => handleLanguageChange('en')}
                          >
                            English
                          </Button>
                        </div>
                      </Form.Group>

                      <Form.Group className="mb-4">
                        <Form.Label>{t('settings.theme')}</Form.Label>
                        <div>
                          <Button
                            variant="outline-primary"
                            className="me-2"
                            onClick={() => handleThemeChange('light')}
                          >
                            <i className="bi bi-sun-fill me-2"></i>
                            {t('settings.light')}
                          </Button>
                          <Button
                            variant="outline-primary"
                            onClick={() => handleThemeChange('dark')}
                          >
                            <i className="bi bi-moon-fill me-2"></i>
                            {t('settings.dark')}
                          </Button>
                        </div>
                      </Form.Group>

                      <Form.Group className="mb-4">
                        <Form.Label>{t('settings.notifications')}</Form.Label>
                        <div>
                          <Form.Check
                            type="switch"
                            id="notifications-switch"
                            label={notificationsEnabled ? t('settings.enable') : t('settings.disable')}
                            checked={notificationsEnabled}
                            onChange={(e) => toggleNotifications(e.target.checked)}
                          />
                          <Form.Text className="text-muted">
                            {t('notificationsDescription')}
                          </Form.Text>
                        </div>
                      </Form.Group>
                    </Form>
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </motion.div>
    </Container>
  );
};

export default Settings;
