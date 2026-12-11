import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';

/**
 * Firebase settings come from the .env file (see .env.example).
 * They are safe to be public: access is controlled by the Firestore/Storage security rules,
 * not by hiding these values.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** True only when the Firebase settings exist. Otherwise the app runs in local demo mode. */
export const backendReady = Boolean(config.apiKey && config.projectId && config.appId);

export function firebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(config);
}
