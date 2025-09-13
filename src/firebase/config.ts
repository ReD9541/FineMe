import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FB_API_KEY!,
  authDomain: process.env.EXPO_PUBLIC_FB_AUTH_DOMAIN!,
  projectId: process.env.EXPO_PUBLIC_FB_PROJECT_ID!,
  storageBucket: process.env.EXPO_PUBLIC_FB_STORAGE_BUCKET!,
  messagingSenderId: process.env.EXPO_PUBLIC_FB_MESSAGING_SENDER_ID!,
  appId: process.env.EXPO_PUBLIC_FB_APP_ID!,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Always initialize Auth with AsyncStorage persistence exactly once
let auth: Auth;
if (getApps().length === 0) {
  // First time → initialize with persistence
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} else {
  // App already initialized → reuse the existing Auth instance
  auth = getAuth(app);
}

export const db = getFirestore(app);
export { app, auth };
