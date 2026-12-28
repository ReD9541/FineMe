import {
  addDoc,
  collection,
  doc,
  increment,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { db } from '../../firebase/config';
import { catchUp, type Subscription } from './schedule';

const txCol = (uid: string) => collection(db, 'users', uid, 'transactions');

export async function addSubscription(uid: string, data: Omit<Subscription, 'id'>) {
  const ref = await addDoc(txCol(uid), {
    ...data,
    isRecurring: true,
    pending: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  // It is saved by now. If this part fails, it is tried again the next time the app opens.
  await postDuePayments(uid, ref.id).catch(() => {});
}

/**
 * Adds the payments that are due. The payments, the balance and the next date are saved in one
 * Firestore transaction, so two devices, or two tries, can't add the same payment twice.
 */
export async function postDuePayments(uid: string, id: string) {
  const subRef = doc(txCol(uid), id);
  await runTransaction(db, async (trx) => {
    const snap = await trx.get(subRef);
    if (!snap.exists()) return;
    const sub = { id, ...snap.data() } as Subscription;
    const due = catchUp(sub, new Date());
    if (!due) return;

    const accRef = sub.accountId ? doc(db, 'users', uid, 'accounts', sub.accountId) : null;
    const hasAccount = accRef ? (await trx.get(accRef)).exists() : false;
    const amount = Number(sub.amount || 0);
    const count = due.dates.length + (due.chargeFirst ? 1 : 0);

    if (accRef && hasAccount && count) {
      trx.update(accRef, { balance: increment(amount * count), updatedAt: serverTimestamp() });
    }
    for (const date of due.dates) {
      trx.set(doc(txCol(uid), `${id}_${date.slice(0, 10)}`), {
        accountId: sub.accountId ?? null,
        kind: sub.kind ?? 'expense',
        amount,
        category: sub.category ?? 'Uncategorized',
        note: sub.note ?? null,
        date,
        subscriptionId: id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    trx.update(subRef, { pending: due.pending, 'recurring.next': due.next, updatedAt: serverTimestamp() });
  });
}

/** No more payments. The ones already made stay. */
export async function stopSubscription(uid: string, id: string) {
  const subRef = doc(txCol(uid), id);
  await runTransaction(db, async (trx) => {
    const snap = await trx.get(subRef);
    if (!snap.exists()) return;
    if (snap.data().pending) trx.delete(subRef); // nothing was paid yet
    else trx.update(subRef, { isRecurring: false, updatedAt: serverTimestamp() });
  });
}

export function useSubscriptions(uid?: string) {
  const [subs, setSubs] = useState<Subscription[]>([]);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(query(txCol(uid), where('isRecurring', '==', true)), (snap) => {
      setSubs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Subscription));
    });
  }, [uid]);
  return subs;
}

/** Adds due payments when the app opens, comes back to the front, or a subscription changes. */
export function usePostDuePayments(uid?: string) {
  const subs = useSubscriptions(uid);
  useEffect(() => {
    if (!uid) return;
    const post = () => {
      for (const s of subs) {
        if (catchUp(s, new Date())) postDuePayments(uid, s.id).catch((e) => console.warn('Subscription not updated', e));
      }
    };
    post();
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') post(); });
    return () => listener.remove();
  }, [uid, subs]);
}
