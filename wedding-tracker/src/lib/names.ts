import { tr } from './i18n';

/** Lowercase, remove spaces, honorifics and punctuation so "श्री निशा गिरी ज्यू" matches "निशा गिरी". */
export function normaliseName(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/श्रीमान्|श्रीमती|श्री|सुश्री|ज्यू|mr\.?|mrs\.?|ms\.?/g, '')
    .replace(/[\s.,\-_|()]/g, '');
}
export const normalisePhone = (s: string): string => s.replace(/\D/g, '');

/** "निशा गिरी" + "श्रीमान्" -> "श्रीमान् निशा गिरीज्यू" */
export function buildSalutation(name: string, prefix: string): string {
  const n = name.trim();
  if (!n) return '';
  const body = /ज्यू\s*$/.test(n) ? n : `${n}ज्यू`;
  return [prefix.trim(), body].filter(Boolean).join(' ');
}

export function friendlyError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email') return tr('Email वा password मिलेन।');
  if (code === 'auth/too-many-requests') return tr('धेरै पटक प्रयास भयो। केही बेरपछि फेरि प्रयास गर्नुहोस्।');
  if (code === 'auth/network-request-failed' || code === 'unavailable') return tr('इन्टरनेट जोडिएन।');
  if (code === 'permission-denied') return tr('यो खातालाई अनुमति छैन।');
  return tr('केही गडबड भयो। फेरि प्रयास गर्नुहोस्।');
}
