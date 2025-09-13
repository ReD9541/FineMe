import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../firebase/config';

export type Account = {
  id: string;
  name: string;
  type: 'Bank' | 'Cash' | 'Card' | 'Other';
  balance: number;
  institution?: string;
  last4?: string;
  notes?: string;
  isPrimarySavings?: boolean; // only flag kept
  createdAt?: any;
  updatedAt?: any;
};

function accountsCol(uid: string) {
  return collection(db, 'users', uid, 'accounts');
}

function accountDoc(uid: string, id: string) {
  return doc(db, 'users', uid, 'accounts', id);
}

// Remove fields with value === undefined so Firestore doesn't throw
function stripUndefined<T extends Record<string, any>>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as T;
}

export async function addAccount(uid: string, data: Omit<Account, 'id'>) {
  const payload = stripUndefined({
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await addDoc(accountsCol(uid), payload);
}

export async function updateAccount(uid: string, id: string, data: Partial<Account>) {
  const payload = stripUndefined({
    ...data,
    updatedAt: serverTimestamp(),
  });
  await updateDoc(accountDoc(uid, id), payload);
}

export async function deleteAccount(uid: string, id: string) {
  await deleteDoc(accountDoc(uid, id));
}

/** Atomically move money from one account to another */
export async function transferBetweenAccounts(
  uid: string,
  fromId: string,
  toId: string,
  amount: number
) {
  if (amount <= 0) throw new Error('Amount must be positive.');
  if (fromId === toId) throw new Error('Pick two different accounts.');

  const fromRef = accountDoc(uid, fromId);
  const toRef = accountDoc(uid, toId);

  await runTransaction(db, async (tx) => {
    const fromSnap = await tx.get(fromRef);
    const toSnap = await tx.get(toRef);

    if (!fromSnap.exists() || !toSnap.exists()) throw new Error('Account not found.');

    const from = fromSnap.data() as Account;
    const to = toSnap.data() as Account;

    const newFromBal = Number(from.balance || 0) - amount;
    const newToBal = Number(to.balance || 0) + amount;

    if (Number.isNaN(newFromBal) || Number.isNaN(newToBal)) {
      throw new Error('Invalid balances.');
    }
    // Optional: forbid negative balances
    // if (newFromBal < 0) throw new Error('Insufficient funds.');

    tx.update(fromRef, { balance: newFromBal, updatedAt: serverTimestamp() });
    tx.update(toRef, { balance: newToBal, updatedAt: serverTimestamp() });
  });
}

export function useAccounts(uid?: string) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const q = query(accountsCol(uid), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      setAccounts(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Account, 'id'>) }))
      );
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  const total = useMemo(
    () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  return { accounts, total, loading };
}
