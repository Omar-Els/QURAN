/**
 * Mobile helper utilities:
 * - Native Contact Picker API (Android Chrome / supported mobile browsers)
 * - Arabic/Persian numeral normalization & phone cleanup
 * - Client-side image compression so mobile camera photos never exceed Firestore's 1 MB limit
 */

const ARABIC_DIGITS_MAP = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export const normalizeArabicDigits = (value) =>
  String(value ?? '').replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS_MAP[ch] || ch);

/**
 * Cleans a phone number picked from mobile contacts or pasted by the user.
 * Keeps an optional leading '+' and ASCII digits only.
 */
export const cleanPhoneNumber = (rawPhone) => {
  if (!rawPhone) return '';
  const ascii = normalizeArabicDigits(rawPhone)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim();
  const hasPlus = ascii.startsWith('+');
  const digits = ascii.replace(/[^\d]/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
};

/**
 * Checks whether the browser supports the Web Contact Picker API.
 * Supported natively in Chrome / Edge / Samsung Internet on Android (HTTPS).
 */
export const isContactPickerSupported = () =>
  typeof navigator !== 'undefined' &&
  'contacts' in navigator &&
  typeof navigator.contacts?.select === 'function';

/**
 * Opens the mobile device's native Contacts picker to select a phone number (and optional name).
 */
export const pickPhoneFromContacts = async () => {
  if (!isContactPickerSupported()) {
    return {
      supported: false,
      cancelled: false,
      phone: '',
      name: '',
      message:
        'ميزة اختيار رقم من جهات اتصال الموبايل تعمل تلقائياً في متصفح Chrome على هواتف Android. على هذا الجهاز يمكنك لصق الرقم أو كتابته مباشرةً.',
    };
  }

  try {
    const props = ['tel'];
    if (typeof navigator.contacts.getProperties === 'function') {
      try {
        const available = await navigator.contacts.getProperties();
        if (Array.isArray(available) && available.includes('name')) {
          props.unshift('name');
        }
      } catch {
        props.unshift('name');
      }
    } else {
      props.unshift('name');
    }

    const contacts = await navigator.contacts.select(props, { multiple: false });
    if (!contacts || contacts.length === 0) {
      return { supported: true, cancelled: true, phone: '', name: '' };
    }

    const contact = contacts[0];
    const rawTel = Array.isArray(contact.tel) ? contact.tel.find(Boolean) : contact.tel;
    const rawName = Array.isArray(contact.name) ? contact.name.find(Boolean) : contact.name;
    const phone = cleanPhoneNumber(rawTel);
    const name = typeof rawName === 'string' ? rawName.trim() : '';

    if (!phone) {
      return {
        supported: true,
        cancelled: false,
        empty: true,
        phone: '',
        name,
        message: 'جهة الاتصال المختارة لا تحتوي على رقم هاتف محفوظ.',
      };
    }

    return { supported: true, cancelled: false, phone, name };
  } catch (error) {
    if (error?.name === 'AbortError' || error?.name === 'NotAllowedError') {
      return { supported: true, cancelled: true, phone: '', name: '' };
    }
    console.error('Contact Picker error:', error);
    return {
      supported: true,
      cancelled: false,
      phone: '',
      name: '',
      message: 'تعذر الوصول إلى جهات الاتصال. يرجى كتابة الرقم أو لصقه مباشرةً.',
    };
  }
};

/**
 * Compresses and resizes an uploaded image file so mobile camera photos
 * stay compact (~30-120 KB) and never hit Firestore's 1 MB document limit.
 */
export const compressImageFile = (file, { maxDimension = 480, quality = 0.78 } = {}) =>
  new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('IMAGE_READ_FAILED'));
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch (err) {
          reject(err);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
