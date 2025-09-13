import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../../firebase/config';

export type UserProfile = {
  email: string;
  name?: string;
  currency?: string;
  createdAt?: any;
  updatedAt?: any;
};

const userDocRef = (uid: string) => doc(db, 'users', uid);

export function useUserProfile(uid?: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(userDocRef(uid), (snap) => {
      setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { profile, loading };
}

export async function upsertUserProfile(uid: string, data: Partial<UserProfile>) {
  const ref = userDocRef(uid);
  await setDoc(
    ref,
    { ...data, updatedAt: serverTimestamp(), createdAt: serverTimestamp() },
    { merge: true }
  );
}

export async function updateUserProfile(uid: string, data: Partial<UserProfile>) {
  const ref = userDocRef(uid);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}
