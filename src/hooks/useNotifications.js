import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

const useNotifications = () => {
  const { t } = useTranslation();
  const [permission, setPermission] = useState('default');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const { sessions } = useSelector((state) => state.schedule);

  useEffect(() => {
    // Check if browser supports notifications
    if (!('Notification' in window)) {
      console.log('This browser does not support notifications');
      return;
    }

    // Check if notification permission is already granted
    if (Notification.permission === 'granted') {
      setPermission('granted');
      setNotificationsEnabled(true);
    } else if (Notification.permission !== 'denied') {
      setPermission('default');
    } else {
      setPermission('denied');
    }

    // Load user preference from localStorage
    const savedPreference = localStorage.getItem('notifications-enabled');
    if (savedPreference === 'true' && Notification.permission === 'granted') {
      setNotificationsEnabled(true);
    }
  }, []);

  // Request permission for notifications
  const requestPermission = async () => {
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      
      if (result === 'granted') {
        setNotificationsEnabled(true);
        localStorage.setItem('notifications-enabled', 'true');
        toast.success(t('settings.notifications') + ' ' + t('settings.enable'));
      } else {
        toast.error(t('settings.notifications') + ' ' + t('settings.disable'));
      }
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      toast.error(t('common.error'));
    }
  };

  // Toggle notifications on/off
  const toggleNotifications = (enabled) => {
    if (enabled && permission !== 'granted') {
      requestPermission();
      return;
    }

    setNotificationsEnabled(enabled);
    localStorage.setItem('notifications-enabled', enabled.toString());
    
    if (enabled) {
      toast.success(t('settings.notifications') + ' ' + t('settings.enable'));
    } else {
      toast.info(t('settings.notifications') + ' ' + t('settings.disable'));
    }
  };

  // Send a notification
  const sendNotification = (title, body, icon = '/favicon.ico') => {
    if (!notificationsEnabled || permission !== 'granted') {
      return;
    }

    try {
      new Notification(title, {
        body,
        icon,
      });
    } catch (error) {
      console.error('Error sending notification:', error);
    }
  };

  // Check for upcoming sessions and send notifications
  useEffect(() => {
    if (!notificationsEnabled || !sessions.length) {
      return;
    }

    const checkUpcomingSessions = () => {
      const now = new Date();
      const thirtyMinutesFromNow = new Date(now.getTime() + 30 * 60 * 1000);

      sessions.forEach(session => {
        const sessionTime = new Date(session.date);
        
        // If session is within the next 30 minutes and hasn't been notified yet
        if (
          sessionTime > now && 
          sessionTime <= thirtyMinutesFromNow && 
          !session.notified
        ) {
          sendNotification(
            t('schedule.upcoming'),
            `${session.student.name} - ${new Date(session.date).toLocaleTimeString()}`,
          );
          
          // Mark as notified (this should be persisted in a real app)
          session.notified = true;
        }
      });
    };

    // Check every minute
    const intervalId = setInterval(checkUpcomingSessions, 60 * 1000);
    
    // Initial check
    checkUpcomingSessions();

    return () => clearInterval(intervalId);
  }, [notificationsEnabled, sessions, t]);

  return {
    permission,
    notificationsEnabled,
    requestPermission,
    toggleNotifications,
    sendNotification,
  };
};

export default useNotifications;
