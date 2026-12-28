import { File, Directory, Paths } from 'expo-file-system';
import { collection, doc, getDocsFromServer, increment, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Platform, Share } from 'react-native';
import { db } from '../../firebase/config';
import type { Row } from './csv';

/** Every paid transaction, straight from the server so the duplicate check misses nothing. */
export async function loadRows(uid: string): Promise<Row[]> {
  const snap = await getDocsFromServer(collection(db, 'users', uid, 'transactions'));
  const rows: Row[] = [];
  snap.forEach((d) => {
    const t = d.data();
    if (t.pending) return; // a subscription that has not started
    const when = t.date?.toDate?.() ?? new Date(t.date ?? t.createdAt?.toDate?.() ?? NaN);
    if (isNaN(+when)) return;
    const amount = Number(t.amount || 0);
    rows.push({
      id: d.id,
      date: when.toISOString(),
      kind: t.kind ?? (amount < 0 ? 'expense' : 'income'),
      category: t.category || 'Uncategorized',
      accountId: t.accountId ?? null,
      note: t.note ?? t.description ?? null,
      amount,
    });
  });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/** Adds the rows and moves the account balances with them, like adding each by hand. */
export async function importRows(uid: string, rows: Row[]) {
  const col = collection(db, 'users', uid, 'transactions');
  // Firestore takes 500 writes at a time. If a later part fails, importing the file again adds only the rest.
  for (let i = 0; i < rows.length; i += 200) {
    const batch = writeBatch(db);
    const change = new Map<string, number>();
    for (const { id, ...row } of rows.slice(i, i + 200)) {
      batch.set(id ? doc(col, id) : doc(col), { ...row, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      if (row.accountId) change.set(row.accountId, (change.get(row.accountId) || 0) + row.amount);
    }
    change.forEach((amount, accountId) => {
      batch.update(doc(db, 'users', uid, 'accounts', accountId), { balance: increment(amount), updatedAt: serverTimestamp() });
    });
    await batch.commit();
  }
}

/** Closing a file picker arrives as an error; this tells it from a real one. */
export const isCancel = (e: any) => /cancel/i.test(`${e?.code} ${e?.message}`);

/** False when the person closed the share sheet. */
export async function saveCsv(text: string): Promise<boolean> {
  const now = new Date();
  const name = `finme-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.csv`;
  const content = '\uFEFF' + text; // so Excel reads accents correctly
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }
  if (Platform.OS === 'ios') {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    file.write(content);
    const result = await Share.share({ url: file.uri });
    return result.action !== Share.dismissedAction;
  }
  const folder = await Directory.pickDirectoryAsync();
  folder.createFile(name, 'text/csv').write(content);
  return true;
}

export async function pickCsv(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv,text/csv';
      input.onchange = () => { input.files?.[0]?.text().then(resolve, reject); };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }
  const picked = await File.pickFileAsync();
  const file = Array.isArray(picked) ? picked[0] : picked;
  return file ? file.text() : null;
}
