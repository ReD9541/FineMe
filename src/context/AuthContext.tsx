import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateCurrentUser,
  User,
} from 'firebase/auth';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { upsertUserProfile } from '../features/user/profile';
import { auth } from '../firebase/config';

const REMEMBER_KEY = 'finme:remember';

type AuthCtx = {
  user: User | null;
  isLoading: boolean;
  rememberMe: boolean;
  setRememberMe: (v: boolean) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [rememberMe, setRememberMeState] = useState<boolean>(true);

  // Load saved rememberMe preference
  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem(REMEMBER_KEY);
      if (stored != null) setRememberMeState(stored === '1');
    })();
  }, []);

  // Keep auth state in sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsLoading(false);
    });
    return unsub;
  }, []);

  // If user is signed in and rememberMe is OFF, sign out when app backgrounds.
  useEffect(() => {
    if (!user || rememberMe) return;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') {
        try { await fbSignOut(auth); } catch {}
      }
    });
    return () => sub.remove();
  }, [user, rememberMe]);

  const setRememberMe = async (v: boolean) => {
    setRememberMeState(v);
    await AsyncStorage.setItem(REMEMBER_KEY, v ? '1' : '0');
  };

  const value = useMemo<AuthCtx>(() => ({
    user,
    isLoading,
    rememberMe,
    setRememberMe,

    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },

    async signUp(email, password) {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await upsertUserProfile(cred.user.uid, {
        email: cred.user.email || email.trim(),
        currency: 'AUD',
      });
      if (cred.user && !cred.user.emailVerified) {
        try { await sendEmailVerification(cred.user); } catch {}
      }
    },

    async signOut() {
      await fbSignOut(auth);
    },

    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },

    async sendVerification() {
      if (!auth.currentUser) throw new Error('No signed-in user.');
      await sendEmailVerification(auth.currentUser);
    },

    async refreshUser() {
      if (!auth.currentUser) return;
      await updateCurrentUser(auth, auth.currentUser);
    },
  }), [user, isLoading, rememberMe]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used within AuthProvider');
  return v;
}
