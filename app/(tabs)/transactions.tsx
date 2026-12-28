import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  SectionList,
  Text,
  TextInput,
  View,
} from 'react-native';

import GlassCard from '../../src/components/GlassCard';
import Page from '../../src/components/Page';
import { useTheme } from '../../src/theme';

import { useAuth } from '../../src/context/AuthContext';
import { useAccounts } from '../../src/features/accounts/accounts';
import { useCategories } from '../../src/features/categories/useCategories';
import { useUserProfile } from '../../src/features/user/profile';

import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../src/firebase/config';


type Tx = {
  id: string;
  amount: number;
  category?: string;
  note?: string;
  date?: any;
  createdAt?: any;
  accountId?: string | null;
  kind?: 'expense' | 'income' | 'savings';
  description?: string;
  isRecurring?: boolean;
  pending?: boolean;
};
type SortKey = 'newest' | 'oldest' | 'amountAsc' | 'amountDesc';
type KindFilter = 'all' | 'expense' | 'income' | 'savings';
type DatePreset = 'all' | '7d' | '30d' | '90d' | 'thisMonth' | 'custom';

function formatMoney(n: number, currency?: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'AUD' }).format(n); }
  catch { return String(n); }
}
function formatDate(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(+d)) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
function ymd(iso?: string) {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(+d)) return 'Unknown';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function coerceDate(v: any): Date | null {
  if (!v) return null;
  if (v instanceof Date) return isNaN(+v) ? null : v;
  if (typeof v === 'object' && typeof v.toDate === 'function') {
    const d = v.toDate();
    return isNaN(+d) ? null : d;
  }
  if (typeof v === 'object' && typeof v.seconds === 'number') {
    const d = new Date(v.seconds * 1000);
    return isNaN(+d) ? null : d;
  }
  if (typeof v === 'number') {
    const d = new Date(v);
    return isNaN(+d) ? null : d;
  }
  if (typeof v === 'string') {
    const d = new Date(v);
    return isNaN(+d) ? null : d;
  }
  return null;
}
function safeISO(d: Date | null | undefined): string | null {
  if (!d || isNaN(+d)) return null;
  try { return d.toISOString(); } catch { return null; }
}
function formatDateTime(d: Date | null | undefined) {
  if (!d || isNaN(+d)) return 'Unknown';
  const day = d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${day}  ${time}`;
}
type Option<T extends string> = { label: string; value: T };
function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  style,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  style?: any;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const cur = options.find(o => o.value === value)?.label ?? label;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 10,
            backgroundColor: theme.colors.inputBg,
            borderWidth: 1,
            borderColor: theme.colors.track,
          },
          style,
        ]}
      >
        <Text style={{ color: theme.colors.text }}>{cur}</Text>
        <Ionicons name="chevron-down" size={16} color={theme.colors.subtext} />
      </Pressable>

      <Modal visible={open} animationType="fade" transparent onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: theme.colors.track,
              overflow: 'hidden',
            }}
          >
            {options.map((opt, idx) => (
              <Pressable
                key={opt.value}
                onPress={() => { onChange(opt.value); setOpen(false); }}
                style={{
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: theme.colors.track,
                  backgroundColor: value === opt.value ? theme.colors.selected : 'transparent',
                }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: value === opt.value ? '700' : '500' }}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export default function TransactionsScreen() {
  const theme = useTheme();
  const { user } = useAuth();
  const uid = user?.uid!;
  const { profile } = useUserProfile(uid);
  const { accounts } = useAccounts(uid);
  const categories = useCategories(uid);

  const [items, setItems] = useState<Tx[]>([]);
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, 'users', uid, 'transactions'), orderBy('date', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Tx[] = [];
      snap.forEach((docu) => {
        const raw = docu.data() as any;
        const d = coerceDate(raw.date) || coerceDate(raw.createdAt) || null;
        list.push({ id: docu.id, ...raw, date: safeISO(d) || undefined });
      });
      setItems(list);
    });
    return () => unsub();
  }, [uid]);

  const accountNameById = useMemo(() => {
    const map = new Map<string, string>();
    accounts.forEach(a => map.set(a.id, a.name));
    return map;
  }, [accounts]);

  const [hideAmounts, setHideAmounts] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');

  const [kind, setKind] = useState<KindFilter>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [accountId, setAccountId] = useState<string | 'all'>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [categoryId, setCategoryId] = useState<string | 'all'>('all');

  const [editing, setEditing] = useState<Tx | null>(null);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editKind, setEditKind] = useState<'expense' | 'income' | 'savings'>('expense');
  const [editCategory, setEditCategory] = useState<string>('');
  const [editNote, setEditNote] = useState<string>('');
  const [editDate, setEditDate] = useState<Date>(new Date());
  const [editAccountId, setEditAccountId] = useState<string | 'none'>('none');
  const [showDatePicker, setShowDatePicker] = useState(false);

  function openEdit(tx: Tx) {
    setEditing(tx);
    setEditAmount(String(Math.abs(Number(tx.amount || 0))));
    const k = (tx.kind as any) || (tx.amount < 0 ? 'expense' : 'income');
    setEditKind(k);
    setEditCategory(tx.category ?? '');
    setEditNote(tx.note ?? tx.description ?? '');
    const d = coerceDate(tx.date) || new Date();
    setEditDate(d);
    setEditAccountId((tx.accountId as any) ?? 'none');
  }

  async function saveEdit() {
    if (!editing) return;
    const txRef = doc(db, 'users', uid, 'transactions', editing.id);
    const amtNum = Number(String(editAmount).replace(/[^0-9.-]/g, '') || 0);
    if (!(amtNum > 0)) return Alert.alert('Invalid amount', 'Enter a positive number.');
    const newAmount = editKind === 'expense' ? -Math.abs(amtNum) : Math.abs(amtNum);
    const prevAcc: string | null = (editing.accountId as any) ?? null;
    const nextAcc: string | null = editAccountId === 'none' ? null : editAccountId;

    try {
      await runTransaction(db, async (trx) => {
        // A subscription's first payment is not in the balance until it is due.
        const pending = !!(await trx.get(txRef)).data()?.pending;
        const newSigned = pending ? 0 : newAmount;
        const prevSigned = pending ? 0 : Number(editing.amount || 0);
        if (prevAcc && prevAcc !== nextAcc) {
          const fromRef = doc(db, 'users', uid, 'accounts', prevAcc);
          const snap = await trx.get(fromRef);
          if (snap.exists()) {
            const cur = Number((snap.data() as any)?.balance ?? 0) || 0;
            trx.update(fromRef, { balance: cur - prevSigned });
          }
        }
        if (nextAcc) {
          const toRef = doc(db, 'users', uid, 'accounts', nextAcc);
          const snap = await trx.get(toRef);
          if (snap.exists()) {
            const cur = Number((snap.data() as any)?.balance ?? 0) || 0;
            const delta = prevAcc === nextAcc ? newSigned - prevSigned : newSigned;
            trx.update(toRef, { balance: cur + delta });
          }
        } else if (prevAcc && !nextAcc) {
          const fromRef = doc(db, 'users', uid, 'accounts', prevAcc);
          const snap = await trx.get(fromRef);
          if (snap.exists()) {
            const cur = Number((snap.data() as any)?.balance ?? 0) || 0;
            trx.update(fromRef, { balance: cur - prevSigned });
          }
        }
        trx.update(txRef, {
          amount: newAmount,
          kind: editKind,
          category: editCategory.trim() || 'Uncategorized',
          note: editNote.trim() || null,
          date: safeISO(editDate) ?? new Date().toISOString(),
          accountId: nextAcc,
          updatedAt: serverTimestamp(),
        });
      });
      setEditing(null);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not update transaction');
    }
  }

  async function deleteTx(tx: Tx) {
    Alert.alert('Delete transaction?', tx.isRecurring ? 'This also stops the subscription. Payments already made stay. This cannot be undone.' : 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const txRef = doc(db, 'users', uid, 'transactions', tx.id);
            await runTransaction(db, async (trx) => {
              const pending = !!(await trx.get(txRef)).data()?.pending;
              const prevSigned = pending ? 0 : Number(tx.amount || 0);
              const prevAcc: string | null = (tx.accountId as any) ?? null;
              if (prevAcc) {
                const accRef = doc(db, 'users', uid, 'accounts', prevAcc);
                const snap = await trx.get(accRef);
                if (snap.exists()) {
                  const cur = Number((snap.data() as any)?.balance ?? 0) || 0;
                  trx.update(accRef, { balance: cur - prevSigned });
                }
              }
              trx.delete(txRef);
            });
            setEditing(null);
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Could not delete');
          }
        },
      },
    ]);
  }

  const dateRange = useMemo(() => {
    if (datePreset === 'all') return { from: null as Date | null, to: null as Date | null };
    const now = new Date();
    if (datePreset === 'thisMonth') return { from: startOfMonth(now), to: now };
    if (datePreset === '7d') return { from: new Date(now.getTime() - 7 * 86400000), to: now };
    if (datePreset === '30d') return { from: new Date(now.getTime() - 30 * 86400000), to: now };
    if (datePreset === '90d') return { from: new Date(now.getTime() - 90 * 86400000), to: now };
    if (datePreset === 'custom') {
      const from = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const to = customTo ? new Date(`${customTo}T23:59:59`) : null;
      return { from, to };
    }
    return { from: null, to: null };
  }, [datePreset, customFrom, customTo]);

  const filteredSorted = useMemo(() => {
    const s = search.trim().toLowerCase();
    const { from, to } = dateRange;
    const selectedCatName = categoryId === 'all' ? null : categories.find(c => c.id === categoryId)?.name;

    let arr = items.filter(tx => {
      if (kind !== 'all') {
        if (kind === 'expense' && !(tx.amount < 0)) return false;
        if ((kind === 'income' || kind === 'savings') && !(tx.amount > 0)) return false;
        if (tx.kind && tx.kind !== kind) return false;
      }
      if (accountId !== 'all' && tx.accountId !== accountId) return false;
      if (selectedCatName && tx.category !== selectedCatName) return false;

      if (s) {
        const hay = `${tx.note ?? ''} ${tx.description ?? ''} ${tx.category ?? ''}`.toLowerCase();
        if (!hay.includes(s)) return false;
      }
      if (from || to) {
        const d = coerceDate(tx.date);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
      }
      return true;
    });

    arr.sort((a, b) => {
      switch (sort) {
        case 'oldest': return (new Date(a.date || 0).getTime()) - (new Date(b.date || 0).getTime());
        case 'amountAsc': return (a.amount || 0) - (b.amount || 0);
        case 'amountDesc': return (b.amount || 0) - (a.amount || 0);
        case 'newest':
        default: return (new Date(b.date || 0).getTime()) - (new Date(a.date || 0).getTime());
      }
    });

    return arr;
  }, [items, kind, accountId, categoryId, categories, search, sort, dateRange]);

  const sections = useMemo(() => {
    const buckets = new Map<string, Tx[]>();
    for (const tx of filteredSorted) {
      const key = ymd(tx.date);
      const list = buckets.get(key) || [];
      list.push(tx);
      buckets.set(key, list);
    }
    const keys = Array.from(buckets.keys());
    keys.sort((a, b) => (sort === 'oldest' ? a.localeCompare(b) : b.localeCompare(a)));
    return keys.map(k => ({ title: k, data: buckets.get(k)! }));
  }, [filteredSorted, sort]);

  const kindOpts: Option<KindFilter>[] = [
    { label: 'All types', value: 'all' },
    { label: 'Expense', value: 'expense' },
    { label: 'Income', value: 'income' },
    { label: 'Savings', value: 'savings' },
  ];
  const sortOpts: Option<SortKey>[] = [
    { label: 'Newest', value: 'newest' },
    { label: 'Oldest', value: 'oldest' },
    { label: 'Amount ↑', value: 'amountAsc' },
    { label: 'Amount ↓', value: 'amountDesc' },
  ];
  const dateOpts: Option<DatePreset>[] = [
    { label: 'All time', value: 'all' },
    { label: 'Last 7 days', value: '7d' },
    { label: 'Last 30 days', value: '30d' },
    { label: 'Last 90 days', value: '90d' },
    { label: 'This month', value: 'thisMonth' },
    { label: 'Custom…', value: 'custom' },
  ];
  const accountOpts: Option<any>[] = [
    { label: 'All accounts', value: 'all' },
    ...accounts.map(a => ({ label: a.name, value: a.id })),
  ];
  const categoryOpts: Option<any>[] = [
    { label: 'All categories', value: 'all' },
    ...categories.map(c => ({ label: c.name, value: c.id })),
  ];

  return (
    <Page>
          <View style={{ padding: theme.spacing(2), paddingBottom: theme.spacing(6), flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing(1) }}>
              <Text style={{ fontSize: 22, fontFamily: theme.font.bold, color: theme.colors.text, flex: 1 }}>Transactions</Text>
              <Pressable
                onPress={() => setHideAmounts(v => !v)}
                style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track, marginRight: 8 }}
              >
                <Ionicons name={hideAmounts ? 'eye' : 'eye-off'} size={18} color={theme.colors.text} />
              </Pressable>
              <Pressable
                onPress={() => setShowSearch(v => !v)}
                style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track }}
              >
                <Ionicons name={showSearch ? 'close' : 'search'} size={18} color={theme.colors.text} />
              </Pressable>
            </View>

            <GlassCard intensity={25} style={{ marginBottom: theme.spacing(1.25) }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Dropdown label="Type" value={kind} options={kindOpts} onChange={setKind} style={{ flexGrow: 1 }} />
                <Dropdown label="Account" value={accountId as any} options={accountOpts} onChange={setAccountId as any} style={{ flexGrow: 1 }} />
                <Dropdown label="Category" value={categoryId as any} options={categoryOpts} onChange={setCategoryId as any} style={{ flexGrow: 1 }} />
                <Dropdown label="Date" value={datePreset} options={dateOpts} onChange={setDatePreset} style={{ flexGrow: 1 }} />
                <Dropdown label="Sort" value={sort} options={sortOpts} onChange={setSort} style={{ flexGrow: 1 }} />
              </View>

              {showSearch && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
                  <Ionicons name="search" size={16} color={theme.colors.subtext} />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search notes, category, description"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      flex: 1,
                      backgroundColor: theme.colors.inputBg,
                      color: theme.colors.text,
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 10,
                      borderWidth: 1,
                      borderColor: theme.colors.track,
                    }}
                  />
                </View>
              )}
            </GlassCard>

            <GlassCard intensity={25} style={{ padding: 0, overflow: 'hidden', flex: 1 }}>
              {sections.length === 0 ? (
                <View style={{ padding: theme.spacing(3) }}>
                  <Text style={{ color: theme.colors.subtext }}>No transactions match your filters</Text>
                </View>
              ) : (
                <SectionList
                  sections={sections}
                  keyExtractor={(item) => item.id}
                  stickySectionHeadersEnabled
                  renderSectionHeader={({ section: { title } }) => (
                    <View style={{ paddingHorizontal: theme.spacing(3), paddingVertical: theme.spacing(1.25), backgroundColor: theme.colors.card }}>
                      <Text style={{ color: theme.colors.text, fontWeight: '700' }}>{formatDate(title)}</Text>
                    </View>
                  )}
                  ItemSeparatorComponent={() => (<View style={{ height: 1, backgroundColor: theme.colors.cardHigh }} />)}
                  renderItem={({ item }) => {
                    const amt = Number(item.amount || 0);
                    const label = item.note || item.description || item.category || 'Transaction';
                    const accName = item.accountId ? accountNameById.get(item.accountId) : undefined;
                    return (
                      <Pressable onPress={() => openEdit(item)} style={{ paddingHorizontal: theme.spacing(3), paddingVertical: theme.spacing(2) }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <View style={{ flex: 1, paddingRight: 10 }}>
                            <Text style={{ color: theme.colors.text, fontSize: 16 }} numberOfLines={1}>{label}</Text>
                            <Text style={{ color: theme.colors.subtext, fontSize: 12, marginTop: 2 }} numberOfLines={2}>
                              {item.category ?? '—'} • {accName ?? '—'} • {new Date(item.date ?? '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </Text>
                          </View>
                          <Text style={{ color: amt < 0 ? theme.colors.danger : theme.colors.primary, fontWeight: '700', fontSize: 16 }}>
                            {hideAmounts ? (amt < 0 ? '−•••' : '•••') : formatMoney(amt, profile?.currency)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  }}
                  contentContainerStyle={{ paddingBottom: theme.spacing(1) }}
                />
              )}
            </GlassCard>
          </View>

      <Modal visible={!!editing} animationType="fade" transparent onRequestClose={() => setEditing(null)}>
        <Pressable onPress={() => setEditing(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: theme.colors.track,
              padding: 16,
              maxWidth: 640,
              alignSelf: 'center',
              width: '100%',
            }}
          >
            <Text style={{ color: theme.colors.text, fontSize: 18, fontFamily: theme.font.bold, marginBottom: 10 }}>Edit transaction</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TextInput
                value={editAmount}
                onChangeText={setEditAmount}
                placeholder="Amount"
                keyboardType="numeric"
                placeholderTextColor={theme.colors.subtext}
                style={{
                  flex: 1,
                  backgroundColor: theme.colors.inputBg,
                  color: theme.colors.text,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  borderWidth: 1,
                  borderColor: theme.colors.track,
                }}
              />
              <Dropdown
                label="Type"
                value={editKind}
                options={[
                  { label: 'Expense', value: 'expense' },
                  { label: 'Income', value: 'income' },
                  { label: 'Savings', value: 'savings' },
                ]}
                onChange={setEditKind}
                style={{ flexBasis: 150 }}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Dropdown
                label="Category"
                value={(categories.find(c => c.name === editCategory)?.id ?? 'none') as any}
                options={[
                  { label: 'Select…', value: 'none' as any },
                  ...categories
                    .filter(c => c.type === editKind)
                    .map(c => ({ label: c.name, value: c.id as any })),
                ]}
                onChange={(id: any) => {
                  if (id === 'none') setEditCategory('');
                  else setEditCategory(categories.find(c => c.id === id)?.name ?? '');
                }}
                style={{ flex: 1 }}
              />
              <Dropdown
                label="Account"
                value={editAccountId}
                options={[
                  { label: 'None', value: 'none' },
                  ...accounts.map(a => ({ label: a.name, value: a.id })),
                ]}
                onChange={setEditAccountId}
                style={{ flexBasis: 180 }}
              />
            </View>

            <TextInput
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Note (optional)"
              placeholderTextColor={theme.colors.subtext}
              style={{
                backgroundColor: theme.colors.inputBg,
                color: theme.colors.text,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 10,
                borderWidth: 1,
                borderColor: theme.colors.track,
                marginBottom: 10,
              }}
            />

            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={{
                backgroundColor: theme.colors.inputBg,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.colors.track,
                paddingHorizontal: 10,
                paddingVertical: 12,
                marginBottom: 12,
              }}
            >
              <Text style={{ color: theme.colors.text }}>
                {`Date: ${formatDateTime(editDate)}`}
              </Text>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={editDate ?? new Date()}
                mode="datetime"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(_, d) => {
                  if (Platform.OS !== 'ios') setShowDatePicker(false);
                  if (d) setEditDate(d);
                }}
              />
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {editing && (
                <Pressable onPress={() => deleteTx(editing)}>
                  <Text style={{ color: theme.colors.danger, fontWeight: '700' }}>Delete</Text>
                </Pressable>
              )}
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Pressable onPress={() => setEditing(null)}>
                  <Text style={{ color: theme.colors.subtext }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={saveEdit}>
                  <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Save</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </Page>
  );
}
