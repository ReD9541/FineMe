import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FB_API_KEY!,
  authDomain: process.env.EXPO_PUBLIC_FB_AUTH_DOMAIN!,
  projectId: process.env.EXPO_PUBLIC_FB_PROJECT_ID!,
  storageBucket: process.env.EXPO_PUBLIC_FB_STORAGE_BUCKET!,
  messagingSenderId: process.env.EXPO_PUBLIC_FB_MESSAGING_SENDER_ID!,
  appId: process.env.EXPO_PUBLIC_FB_APP_ID!,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// React Native persistence (works in Expo)

let auth = getApps().length
  ? getAuth()
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage) as unknown as any,
    });
export { app, auth };
