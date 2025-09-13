import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  addDoc,
  collection,
  doc,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../../src/context/AuthContext';
import {
  transferBetweenAccounts,
  useAccounts,
} from '../../src/features/accounts/accounts';
import { useCategories } from '../../src/features/categories/useCategories';
import { useUserProfile } from '../../src/features/user/profile';
import { db } from '../../src/firebase/config';
import { theme } from '../../src/theme';

type TxKind = 'expense' | 'income' | 'savings';
type Mode = 'add' | 'transfer' | 'recurring';

const BG = require('../../assets/images/backgroud.jpg') as any;

function parseNum(s: string) { return Number(String(s).replace(/[^0-9.-]/g, '') || 0); }
function formatMoney(n: number, currency?: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'AUD' }).format(n); }
  catch { return n.toLocaleString(undefined, { maximumFractionDigits: 2 }); }
}

function omitUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}
function safeISO(d: Date): string {
  try { return d.toISOString(); } catch { return new Date().toISOString(); }
}

async function addTransactionDoc(uid: string, data: any) {
  const payload = omitUndefined({
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return addDoc(collection(db, 'users', uid, 'transactions'), payload);
}

async function addOneOffTransactionAndUpdateBalance(
  uid: string,
  data: {
    accountId: string;
    kind: TxKind;
    amount: number;
    category: string;
    note?: string;
    date: string;
  }
) {
  const batch = writeBatch(db);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const accRef = doc(db, 'users', uid, 'accounts', data.accountId);

  batch.update(accRef, { balance: increment(data.amount), updatedAt: serverTimestamp() });
  batch.set(txRef, {
    accountId: data.accountId,
    kind: data.kind,
    amount: data.amount,
    category: data.category ?? 'Uncategorized',
    note: data.note ?? null,
    date: data.date,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

async function addRecurringTransaction(uid: string, data: any) {
  return addTransactionDoc(uid, omitUndefined({ ...data, isRecurring: true }));
}

const Card: React.FC<{ style?: any; children: React.ReactNode }> = ({ style, children }) => (
  <View
    style={[
      {
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: theme.radius.xl,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        padding: theme.spacing(2),
      },
      style,
    ]}
  >
    {children}
  </View>
);
const Label: React.FC<{ children: React.ReactNode; style?: any }> = ({ children, style }) => (
  <Text style={[{ color: theme.colors.subtext, marginTop: 6 }, style]}>{children}</Text>
);
const PrimaryButton: React.FC<{ title: string; onPress?: () => void; disabled?: boolean }> = ({ title, onPress, disabled }) => (
  <Pressable
    onPress={disabled ? undefined : onPress}
    style={{
      backgroundColor: 'rgba(255,255,255,0.10)',
      borderRadius: theme.radius.xl,
      paddingVertical: theme.spacing(1.5),
      borderWidth: 1,
      borderColor: disabled ? 'rgba(255,255,255,0.18)' : theme.colors.accent,
      opacity: disabled ? 0.7 : 1,
      marginTop: 6,
    }}
  >
    <Text style={{ color: theme.colors.primary, textAlign: 'center', fontWeight: '700' }}>{title}</Text>
  </Pressable>
);
const TextField: React.FC<{
  value: string; onChangeText: (t: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'numeric'; style?: any;
}> = ({ value, onChangeText, placeholder, keyboardType = 'default', style }) => (
  <TextInput
    value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType={keyboardType}
    placeholderTextColor={theme.colors.subtext}
    style={[
      {
        backgroundColor: 'rgba(0,0,0,0.35)',
        borderColor: 'rgba(255,255,255,0.22)',
        borderWidth: 1,
        borderRadius: theme.radius.lg,
        padding: theme.spacing(2),
        color: theme.colors.text,
      },
      style,
    ]}
  />
);
const Chip: React.FC<{ active?: boolean; label: string; onPress?: () => void }> = ({ active, label, onPress }) => (
  <Pressable
    onPress={onPress}
    style={{
      paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1,
      borderColor: active ? theme.colors.accent : 'rgba(255,255,255,0.25)',
      backgroundColor: active ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)', marginRight: 8,
    }}
  >
    <Text style={{ color: theme.colors.text, fontWeight: active ? '700' : '500' }}>{label}</Text>
  </Pressable>
);
const AccountPills: React.FC<{ value: string | null; onChange: (id: string) => void; accounts: any[] }>
  = ({ value, onChange, accounts }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
    {accounts.map((a) => (
      <Pressable key={a.id} onPress={() => onChange(a.id)} style={{
        paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1,
        borderColor: value === a.id ? theme.colors.accent : 'rgba(255,255,255,0.25)',
        backgroundColor: value === a.id ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
      }}>
        <Text style={{ color: theme.colors.text }}>{a.name}</Text>
      </Pressable>
    ))}
  </ScrollView>
);
const Segmented: React.FC<{ mode: Mode; onChange: (m: Mode) => void; }> = ({ mode, onChange }) => {
  const items: { key: Mode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'add', label: 'Add', icon: 'add' },
    { key: 'transfer', label: 'Transfer', icon: 'swap-horizontal' },
    { key: 'recurring', label: 'repeat' as any, icon: 'repeat' as any },
  ];
  return (
    <View style={{
      flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 999,
      padding: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
    }}>
      {items.map((it) => {
        const active = it.key === mode;
        return (
          <Pressable key={it.key} onPress={() => onChange(it.key)} style={{
            flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
            paddingVertical: 10, borderRadius: 999, backgroundColor: active ? 'rgba(255,255,255,0.10)' : 'transparent',
            borderWidth: active ? 1 : 0, borderColor: active ? theme.colors.accent : 'transparent',
          }}>
            <Ionicons name={it.icon} size={16} color={theme.colors.text} />
            <Text style={{ color: theme.colors.text, fontWeight: active ? '800' : '600' }}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

function CategoryDropdown({
  kind, categories, value, onChange,
}: {
  kind: TxKind;
  categories: ReturnType<typeof useCategories>;
  value: string;
  onChange: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const filtered = categories.filter(c => c.type === kind);
  const label = value || 'Select category';

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={{
          flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 12,
          borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
        }}
      >
        <Text style={{ color: theme.colors.text }}>{label}</Text>
        <Ionicons name="chevron-down" size={16} color={theme.colors.subtext} />
      </Pressable>

      <Modal visible={open} animationType="fade" transparent onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{ backgroundColor: 'rgba(18,18,18,0.95)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}
          >
            {filtered.map((c, idx) => (
              <Pressable
                key={c.id}
                onPress={() => { onChange(c.name); setOpen(false); }}
                style={{
                  paddingVertical: 14, paddingHorizontal: 16,
                  borderTopWidth: idx === 0 ? 0 : 1, borderColor: 'rgba(255,255,255,0.12)',
                }}
              >
                <Text style={{ color: theme.colors.text }}>{c.name}</Text>
              </Pressable>
            ))}
            {filtered.length === 0 && (
              <View style={{ padding: 16 }}>
                <Text style={{ color: theme.colors.subtext }}>No categories for this type yet</Text>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function DateField({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setShow(true)}
        style={{
          backgroundColor: 'rgba(0,0,0,0.35)', borderColor: 'rgba(255,255,255,0.22)',
          borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.spacing(2),
        }}
      >
        <Text style={{ color: theme.colors.text }}>
          {value.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}{' '}
          {value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </Pressable>
      {show && (
        <DateTimePicker
          value={value}
          mode="datetime"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(_, d) => {
            if (Platform.OS !== 'ios') setShow(false);
            if (d) onChange(d);
          }}
        />
      )}
    </>
  );
}

export default function AddScreen() {
  const { user } = useAuth();
  const uid = user?.uid!;
  const { accounts = [] } = useAccounts(uid) as any;
  const { profile } = useUserProfile(uid) as any;
  const categories = useCategories(uid);
  const currency = profile?.currency || 'AUD';

  const [mode, setMode] = useState<Mode>('add');

  const [fromId, setFromId] = useState<string | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [transferAmount, setTransferAmount] = useState('');
  const canTransfer = useMemo(() => {
    const amt = parseNum(transferAmount);
    return !!fromId && !!toId && fromId !== toId && amt > 0;
  }, [fromId, toId, transferAmount]);

  async function handleTransfer() {
    const amt = parseNum(transferAmount);
    if (!fromId || !toId) return Alert.alert('Pick accounts', 'Select From and To.');
    if (fromId === toId) return Alert.alert('Invalid selection', 'Accounts must differ.');
    if (!(amt > 0)) return Alert.alert('Invalid amount', 'Enter a positive number.');
    try {
      await transferBetweenAccounts(uid, fromId, toId, amt);
      setFromId(null); setToId(null); setTransferAmount('');
      Alert.alert('Done', 'Transfer completed');
    } catch (e: any) {
      Alert.alert('Transfer failed', e?.message ?? 'Please try again.');
    }
  }

  const [txKind, setTxKind] = useState<TxKind>('expense');
  const [txAccountId, setTxAccountId] = useState<string | null>(null);
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txDate, setTxDate] = useState<Date>(new Date());

  const canAddTx = useMemo(() => parseNum(txAmount) > 0 && !!txAccountId && !!txCategory, [txAmount, txAccountId, txCategory]);

  async function handleAddTransaction() {
    const amt = parseNum(txAmount);
    if (!txAccountId) return Alert.alert('Choose account', 'Pick an account.');
    if (!txCategory) return Alert.alert('Choose category', 'Pick a category.');
    if (!(amt > 0)) return Alert.alert('Invalid amount', 'Enter a positive number.');
    const signed = txKind === 'expense' ? -Math.abs(amt) : Math.abs(amt);

    try {
      await addOneOffTransactionAndUpdateBalance(uid, {
        accountId: txAccountId,
        kind: txKind,
        amount: signed,
        category: txCategory,
        note: txNote.trim() || undefined,
        date: safeISO(txDate),
      });
      setTxAccountId(null);
      setTxAmount('');
      setTxCategory('');
      setTxNote('');
      setTxKind('expense');
      setTxDate(new Date());
      Alert.alert('Saved', 'Transaction added');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not add transaction');
    }
  }

  const [subAccountId, setSubAccountId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subFreq, setSubFreq] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [subDayOfMonth, setSubDayOfMonth] = useState('1');
  const [subCategory, setSubCategory] = useState('');
  const [subStartDate, setSubStartDate] = useState<Date>(new Date());

  const canAddRecurring = useMemo(
    () => parseNum(subAmount) > 0 && !!subAccountId && !!subName.trim() && !!subCategory,
    [subAmount, subAccountId, subName, subCategory]
  );

  async function handleAddSubscription() {
    const amt = parseNum(subAmount);
    if (!subAccountId) return Alert.alert('Choose account', 'Pick an account.');
    if (!subName.trim()) return Alert.alert('Missing name', 'Give this subscription a name.');
    if (!subCategory) return Alert.alert('Choose category', 'Pick a category.');
    if (!(amt > 0)) return Alert.alert('Invalid amount', 'Enter a positive number.');

    const recurring =
      subFreq === 'monthly'
        ? { frequency: 'monthly', dayOfMonth: Math.max(1, Math.min(31, parseNum(subDayOfMonth))) }
        : { frequency: subFreq };

    try {
      await addRecurringTransaction(uid, {
        accountId: subAccountId,
        kind: 'expense',
        amount: -Math.abs(amt),
        category: subCategory,
        note: subName.trim() || undefined,
        date: safeISO(subStartDate),
        recurring,
      });
      setSubAccountId(null);
      setSubName('');
      setSubAmount('');
      setSubFreq('monthly');
      setSubDayOfMonth('1');
      setSubCategory('');
      setSubStartDate(new Date());
      Alert.alert('Saved', 'Subscription added');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not add subscription');
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000' }}>
      <ImageBackground source={BG} resizeMode="cover" style={{ flex: 1 }}>
        <LinearGradient colors={['rgba(0,0,0,0.60)', 'rgba(0,0,0,0.85)']} style={{ flex: 1 }}>
          <StatusBar style="light" translucent backgroundColor="transparent" />

          <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: theme.spacing(2), gap: theme.spacing(2), paddingBottom: theme.spacing(8) }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="add-circle-outline" size={22} color={theme.colors.text} />
                <Text style={{ color: theme.colors.text, fontSize: 22, fontWeight: '800' }}>Quick Add</Text>
              </View>

              <Segmented mode={mode} onChange={setMode} />

              {mode === 'add' && (
                <Card>
                  <Text style={{ color: theme.colors.text, fontWeight: '700', marginBottom: 6 }}>Add transaction</Text>

                  <View style={{ flexDirection: 'row', marginBottom: 6 }}>
                    <Chip label="Expense" active={txKind === 'expense'} onPress={() => { setTxKind('expense'); setTxCategory(''); }} />
                    <Chip label="Income"  active={txKind === 'income'}  onPress={() => { setTxKind('income'); setTxCategory(''); }} />
                    <Chip label="Savings" active={txKind === 'savings'} onPress={() => { setTxKind('savings'); setTxCategory(''); }} />
                  </View>

                  <Label>Account</Label>
                  <AccountPills value={txAccountId} onChange={setTxAccountId} accounts={accounts} />

                  <Label>Amount</Label>
                  <TextField value={txAmount} onChangeText={setTxAmount} keyboardType="numeric" placeholder={`Amount (${currency})`} />

                  <Label>Category</Label>
                  <CategoryDropdown kind={txKind} categories={categories} value={txCategory} onChange={setTxCategory} />

                  <Label>Note</Label>
                  <TextField value={txNote} onChangeText={setTxNote} placeholder="Note (optional)" />

                  <Label>Date & time</Label>
                  <DateField value={txDate} onChange={setTxDate} />

                  <PrimaryButton title="Add Transaction" onPress={handleAddTransaction} disabled={!canAddTx} />
                  {!canAddTx && (
                    <Text style={{ color: theme.colors.subtext, marginTop: 6 }}>
                      Choose an account, a category, and enter a positive amount.
                    </Text>
                  )}
                </Card>
              )}

              {mode === 'transfer' && (
                <Card>
                  <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Transfer between accounts</Text>

                  <Label>From</Label>
                  <AccountPills value={fromId} onChange={setFromId} accounts={accounts} />
                  <Label>To</Label>
                  <AccountPills value={toId} onChange={setToId} accounts={accounts} />

                  <TextField value={transferAmount} onChangeText={setTransferAmount} placeholder={`Amount (${currency})`} keyboardType="numeric" />

                  <PrimaryButton title="Transfer" onPress={handleTransfer} disabled={!canTransfer} />
                  {!canTransfer && (
                    <Text style={{ color: theme.colors.subtext, marginTop: 6 }}>
                      Pick two different accounts and enter a positive amount.
                    </Text>
                  )}
                </Card>
              )}

              {mode === 'recurring' && (
                <Card>
                  <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Add subscription / recurring</Text>

                  <Label>Account</Label>
                  <AccountPills value={subAccountId} onChange={setSubAccountId} accounts={accounts} />

                  <Label>Name</Label>
                  <TextField value={subName} onChangeText={setSubName} placeholder="Name (e.g., Netflix)" />

                  <Label>Amount</Label>
                  <TextField value={subAmount} onChangeText={setSubAmount} placeholder={`Amount (${currency})`} keyboardType="numeric" />

                  <Label>Category</Label>
                  <CategoryDropdown kind="expense" categories={categories} value={subCategory} onChange={setSubCategory} />

                  <View style={{ flexDirection: 'row', marginTop: 8 }}>
                    <Chip label="Weekly"  active={subFreq === 'weekly'}  onPress={() => setSubFreq('weekly')} />
                    <Chip label="Monthly" active={subFreq === 'monthly'} onPress={() => setSubFreq('monthly')} />
                    <Chip label="Yearly"  active={subFreq === 'yearly'}  onPress={() => setSubFreq('yearly')} />
                  </View>

                  {subFreq === 'monthly' && (
                    <TextField
                      value={subDayOfMonth}
                      onChangeText={setSubDayOfMonth}
                      keyboardType="numeric"
                      placeholder="Day of month (1-31)"
                      style={{ width: 180, marginTop: 8 }}
                    />
                  )}

                  <Label>First occurrence</Label>
                  <DateField value={subStartDate} onChange={setSubStartDate} />

                  <PrimaryButton title="Add Subscription" onPress={handleAddSubscription} disabled={!canAddRecurring} />
                  {!canAddRecurring && (
                    <Text style={{ color: theme.colors.subtext, marginTop: 6 }}>
                      Enter a name, pick an account, category, and a positive amount.
                    </Text>
                  )}
                </Card>
              )}

              <View style={{ alignItems: 'center', marginTop: 8 }}>
                <Text style={{ color: theme.colors.subtext }}>
                  {mode === 'add' && 'Add a one-off expense, income, or savings move'}
                  {mode === 'transfer' && 'Move money between your accounts'}
                  {mode === 'recurring' && 'Track repeating subscriptions/bills'}
                </Text>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </LinearGradient>
      </ImageBackground>
    </SafeAreaView>
  );
}
