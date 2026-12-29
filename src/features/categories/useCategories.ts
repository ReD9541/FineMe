import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { db } from '../../firebase/config'; // ← ensure this path is the SAME everywhere

export type Category = {
  id: string;
  name: string;
  type: 'expense' | 'income' | 'savings';
  icon?: string;   // Ionicons name
  color?: string;  // hex
  archived?: boolean;
  monthlyLimit?: number | null;
  createdAt?: any;
  updatedAt?: any;
};

// ---------- Defaults (7 expense + income/savings) ----------
export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  // Expense (7)
  // Expense (now 8)
{ name: 'Food & Beverage',  type: 'expense', icon: 'restaurant-outline', color: '#FF9E80' },
{ name: 'Groceries',        type: 'expense', icon: 'cart-outline',       color: '#FFB74D' },
{ name: 'Transport',        type: 'expense', icon: 'car-outline',        color: '#64B5F6' },
{ name: 'Entertainment',    type: 'expense', icon: 'film-outline',       color: '#BA68C8' },
{ name: 'Bills & Utilities',type: 'expense', icon: 'flash-outline',      color: '#FFD54F' },
{ name: 'Rent',             type: 'expense', icon: 'home-outline',       color: '#A1887F' },
{ name: 'Health',           type: 'expense', icon: 'medkit-outline',     color: '#4DB6AC' },
{ name: 'Other',            type: 'expense', icon: 'ellipsis-horizontal-circle-outline', color: '#B0BEC5' },


  // Income
  { name: 'Salary',        type: 'income',  icon: 'card-outline',            color: '#66BB6A' },
  { name: 'Bonus',         type: 'income',  icon: 'trophy-outline',          color: '#29B6F6' },
  { name: 'Freelance',     type: 'income',  icon: 'briefcase-outline',       color: '#26C6DA' },
  { name: 'Investments',   type: 'income',  icon: 'trending-up-outline',     color: '#AB47BC' },
  { name: 'Refunds',       type: 'income',  icon: 'swap-vertical-outline',   color: '#8D6E63' },

  // Savings
  { name: 'Emergency Fund', type: 'savings', icon: 'alert-circle-outline',   color: '#FF8A65' },
  { name: 'Investments',    type: 'savings', icon: 'pie-chart-outline',      color: '#26A69A' },
  { name: 'Retirement',     type: 'savings', icon: 'hourglass-outline',      color: '#5C6BC0' },
  { name: 'Goal',           type: 'savings', icon: 'flag-outline',           color: '#EC407A' },
];

// ---------- Helpers to make seeding idempotent ----------
function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
function catDocId(c: Omit<Category, 'id'>) {
  return `${c.type}_${slugify(c.name)}`; // e.g. "expense_groceries"
}

// ---------- Seeding (idempotent) ----------
export async function seedCategoriesIfEmpty(uid: string) {
  const colRef = collection(db, 'users', uid, 'categories');
  const snap = await getDocs(colRef);
  if (!snap.empty) return;

  const batch = writeBatch(db);
  DEFAULT_CATEGORIES.forEach((cat) => {
    const ref = doc(colRef, catDocId(cat));
    batch.set(
      ref,
      { ...cat, archived: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  });
  await batch.commit();
}

// Only adds missing defaults (by deterministic ID)
export async function upsertMissingDefaultCategories(uid: string) {
  const colRef = collection(db, 'users', uid, 'categories');
  const snap = await getDocs(colRef);
  const existingIds = new Set(snap.docs.map((d) => d.id));

  const toAdd = DEFAULT_CATEGORIES.filter((c) => !existingIds.has(catDocId(c)));
  if (!toAdd.length) return;

  const batch = writeBatch(db);
  toAdd.forEach((cat) => {
    const ref = doc(colRef, catDocId(cat));
    batch.set(
      ref,
      { ...cat, archived: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true }
    );
  });
  await batch.commit();
}

// ----- CLEANUP OPTIONS -----
// (A) Reset completely to defaults (deletes ALL categories, then seeds)
export async function resetCategoriesToDefaults(uid: string) {
  const colRef = collection(db, 'users', uid, 'categories');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    const batch = writeBatch(db);
    snap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await seedCategoriesIfEmpty(uid);
}

// (B) Archive any non-default categories (keeps user-added ones hidden)
export async function archiveNonDefaultCategories(uid: string) {
  const colRef = collection(db, 'users', uid, 'categories');
  const snap = await getDocs(colRef);
  const defaultIds = new Set(DEFAULT_CATEGORIES.map(catDocId));
  if (!snap.empty) {
    const batch = writeBatch(db);
    snap.forEach((d) => {
      if (!defaultIds.has(d.id)) {
        batch.set(
          d.ref,
          { archived: true, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
    });
    await batch.commit();
  }
  await upsertMissingDefaultCategories(uid);
}

// (Optional) Remove exact duplicates (same type+name)
export async function dedupeCategories(uid: string) {
  const colRef = collection(db, 'users', uid, 'categories');
  const snap = await getDocs(colRef);
  const seen = new Map<string, string>();
  const toDelete: string[] = [];

  snap.forEach((d) => {
    const data = d.data() as any;
    const key = `${data.type}:${String(data.name || '').trim().toLowerCase()}`;
    if (seen.has(key)) toDelete.push(d.id);
    else seen.set(key, d.id);
  });

  if (toDelete.length) {
    const batch = writeBatch(db);
    toDelete.forEach((id) => batch.delete(doc(colRef, id)));
    await batch.commit();
  }
}

export async function setMonthlyLimit(uid: string, id: string, monthlyLimit: number | null) {
  await updateDoc(doc(db, 'users', uid, 'categories', id), { monthlyLimit, updatedAt: serverTimestamp() });
}

// ---------- Hook ----------
export function useCategories(uid?: string, opts?: { autoSeed?: boolean }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const seededOnce = useRef(false);
  const autoSeed = opts?.autoSeed !== false;

  useEffect(() => {
    if (!uid) return;

    const ref = query(collection(db, 'users', uid, 'categories'), orderBy('name', 'asc'));
    const unsub = onSnapshot(ref, async (snap) => {
      const all: Category[] = [];
      snap.forEach((d) => all.push({ id: d.id, ...(d.data() as any) }));

      // Hide archived in the hook by default
      const visible = all.filter(c => !c.archived);
      if (visible.length === 0 && autoSeed && !seededOnce.current) {
        seededOnce.current = true;
        try {
          await seedCategoriesIfEmpty(uid);
          return; // next snapshot will have data
        } catch {}
      }

      setCategories(visible);
    });

    return () => unsub();
  }, [uid, autoSeed]);

  return categories;
}
