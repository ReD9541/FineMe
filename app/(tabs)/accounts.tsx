import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import {
  Account,
  addAccount,
  deleteAccount,
  updateAccount,
  useAccounts,
} from '../../src/features/accounts/accounts';
import { useUserProfile } from '../../src/features/user/profile';
import { theme } from '../../src/theme';

const BG = require('../../assets/images/backgroud.jpg') as any;

type TypeUI = 'Bank' | 'Cash' | 'Card' | 'Other';
type FilterUI = TypeUI | 'All';
const toModelType = (t: TypeUI): Account['type'] => t.toLowerCase() as Account['type'];
const fromModelType = (t: Account['type']) => t.charAt(0).toUpperCase() + t.slice(1);

function formatMoney(n: number, currency?: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'AUD',
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
}
const parseNum = (s: string) => Number(String(s).replace(/[^0-9.-]/g, '') || 0);

const Glass = ({
  children,
  style,
  intensity = 50,
}: {
  children: React.ReactNode;
  style?: any;
  intensity?: number;
}) => (
  <View
    style={[
      {
        borderRadius: theme.radius.xl,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOpacity: 0.35,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 6,
      },
      style,
    ]}
  >
    <BlurView tint="dark" intensity={intensity} style={{ padding: 0 }}>
      <View
        style={{
          backgroundColor: 'rgba(255,255,255,0.08)',
          borderColor: 'rgba(255,255,255,0.22)',
          borderWidth: 1,
          padding: theme.spacing(2),
        }}
      >
        {children}
      </View>
    </BlurView>
  </View>
);

async function setPrimaryAccount(
  uid: string,
  nextPrimaryId: string | null,
  accounts: Account[],
  updater: (uid: string, id: string, data: Partial<Account>) => Promise<any>,
) {
  const jobs: Promise<any>[] = [];
  for (const a of accounts) {
    const shouldBePrimary = nextPrimaryId === a.id;
    const current = !!a.isPrimarySavings;
    if (current !== shouldBePrimary) {
      jobs.push(updater(uid, a.id, { isPrimarySavings: shouldBePrimary }));
    }
  }
  await Promise.all(jobs);
}

export default function AccountsScreen() {
  const { user } = useAuth();
  const uid = user?.uid!;
  const { accounts, total, loading } = useAccounts(uid);
  const { profile } = useUserProfile(uid);
  const currency = profile?.currency || 'AUD';

  const primaryAcc = accounts.find((a) => a.isPrimarySavings) || null;

  const [filter, setFilter] = useState<FilterUI>('All');

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<TypeUI>('Cash');
  const [balance, setBalance] = useState('');
  const [institution, setInstitution] = useState('');
  const [last4, setLast4] = useState('');
  const [notes, setNotes] = useState('');
  const [primary, setPrimary] = useState(false);

  const [editing, setEditing] = useState<Account | null>(null);
  const [editPrimary, setEditPrimary] = useState<boolean>(false);

  useEffect(() => {
    if (!editing) return;
    const current = accounts.find((a) => a.id === editing.id);
    setEditPrimary(!!current?.isPrimarySavings);
  }, [editing, accounts]);

  const [adjusting, setAdjusting] = useState<Account | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('');

  const filtered = useMemo(() => {
    const list = filter === 'All' ? accounts : accounts.filter((a) => a.type === toModelType(filter));
    return [...list].sort((a, b) => {
      if (a.isPrimarySavings && !b.isPrimarySavings) return -1;
      if (!a.isPrimarySavings && b.isPrimarySavings) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [accounts, filter]);

  async function handleAdd() {
    if (!uid) return;
    if (!name || balance === '') return Alert.alert('Missing fields', 'Please enter a name and balance');
    const balNum = parseNum(balance);
    if (!Number.isFinite(balNum)) return Alert.alert('Invalid balance', 'Please enter a valid number.');
    try {
      const res = (await addAccount(uid, {
        name: name.trim(),
        type: toModelType(type),
        balance: balNum,
        institution: institution.trim() || undefined,
        last4: last4.trim() || undefined,
        notes: notes.trim() || undefined,
      })) as any;
      const newId: string | undefined = res?.id;
      if (primary && newId) {
        await setPrimaryAccount(uid, newId, [...accounts, { ...(res as any), id: newId }], updateAccount);
      }
      setName('');
      setBalance('');
      setInstitution('');
      setLast4('');
      setNotes('');
      setPrimary(false);
      setType('Cash');
      setAddOpen(false);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not add account');
    }
  }

  async function handleDelete(acc: Account) {
    Alert.alert('Delete account?', `Remove ${acc.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => deleteAccount(uid, acc.id) },
    ]);
  }

  async function handleSaveEdit() {
    if (!editing) return;
    try {
      const { id, ...rest } = editing;
      await updateAccount(uid, id, rest);
      const wantPrimary = !!editPrimary;
      const hadPrimary = !!accounts.find((a) => a.id === id)?.isPrimarySavings;
      if (wantPrimary !== hadPrimary) {
        await setPrimaryAccount(uid, wantPrimary ? id : null, accounts, updateAccount);
      }
      setEditing(null);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not update');
    }
  }

  async function doAdjust(kind: 'deposit' | 'withdraw') {
    if (!adjusting) return;
    const amt = parseNum(adjustAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return Alert.alert('Invalid amount', 'Please enter a positive number.');
    }
    const base = Number(adjusting.balance || 0);
    const newBal = kind === 'deposit' ? base + amt : base - amt;
    try {
      await updateAccount(uid, adjusting.id, { balance: newBal });
      setAdjustAmount('');
      setAdjusting(null);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not update balance');
    }
  }

  async function quickMakePrimary(acc: Account) {
    try {
      await setPrimaryAccount(uid, acc.id, accounts, updateAccount);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not set primary');
    }
  }
  async function quickUnsetPrimary() {
    try {
      await setPrimaryAccount(uid, null, accounts, updateAccount);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not unset primary');
    }
  }

  const FilterChip = ({ label }: { label: FilterUI }) => {
    const active = filter === label;
    return (
      <Pressable
        onPress={() => setFilter(label)}
        style={{
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: active ? theme.colors.accent : 'rgba(255,255,255,0.25)',
          backgroundColor: active ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
          marginRight: 8,
        }}
      >
        <Text style={{ color: theme.colors.text, fontWeight: active ? ('700' as const) : ('500' as const) }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const ListHeader = (
    <View style={{ marginBottom: theme.spacing(1.5) }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: theme.colors.text, marginBottom: 8 }}>
        Your Accounts
      </Text>
      <Glass intensity={50} style={{ padding: theme.spacing(1.5), marginBottom: theme.spacing(1) }}>
        <Text style={{ color: theme.colors.subtext, fontSize: 12 }}>Primary Account</Text>
        {primaryAcc ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: '800', marginTop: 2 }}>
              {primaryAcc.name}
            </Text>
            <Pressable onPress={quickUnsetPrimary}>
              <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Unset</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={{ color: theme.colors.subtext, marginTop: 4 }}>No primary selected</Text>
        )}
      </Glass>
      <Glass intensity={50} style={{ padding: theme.spacing(1.5) }}>
        <Text style={{ color: theme.colors.subtext, fontSize: 12 }}>Total Balance</Text>
        <Text style={{ color: theme.colors.text, fontSize: 26, fontWeight: '900', marginTop: 2 }}>
          {formatMoney(total, currency)}
        </Text>
      </Glass>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: theme.spacing(1) }}>
        {(['All', 'Bank', 'Cash', 'Card', 'Other'] as const).map((f) => (
          <FilterChip key={f} label={f} />
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <ImageBackground source={BG} resizeMode="cover" style={{ flex: 1 }}>
        <LinearGradient colors={['rgba(0,0,0,0.60)', 'rgba(0,0,0,0.85)']} style={{ flex: 1 }}>
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: theme.spacing(2), paddingBottom: theme.spacing(8) }}
            ListHeaderComponent={ListHeader}
            ListEmptyComponent={
              loading ? (
                <Text style={{ color: theme.colors.subtext }}>Loading…</Text>
              ) : (
                <Glass>
                  <Text style={{ color: theme.colors.text, fontWeight: '700', marginBottom: 6 }}>
                    No accounts yet
                  </Text>
                  <Text style={{ color: theme.colors.subtext }}>
                    Tap the + button to add a bank, card, or cash balance.
                  </Text>
                </Glass>
              )
            }
            renderItem={({ item }) => (
              <Glass style={{ marginBottom: theme.spacing(1.25) }}>
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 16 }}>
                        {item.name}
                      </Text>
                      {item.isPrimarySavings ? (
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 999,
                            backgroundColor: 'rgba(255,255,255,0.10)',
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.28)',
                          }}
                        >
                          <Text style={{ color: theme.colors.subtext, fontSize: 11 }}>Primary</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={{ color: theme.colors.subtext, marginTop: 2 }}>
                      {fromModelType(item.type)}
                      {item.institution ? ` • ${item.institution}` : ''}
                      {item.last4 ? ` • ${item.last4}` : ''}
                    </Text>
                    {item.notes ? (
                      <Text numberOfLines={2} style={{ color: theme.colors.subtext, marginTop: 6 }}>
                        {item.notes}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                    <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: '800' }}>
                      {formatMoney(Number(item.balance) || 0, currency)}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 16, marginTop: 12, alignItems: 'center' }}>
                  <Pressable onPress={() => { setAdjusting(item); setAdjustAmount(''); }}>
                    <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>± Adjust</Text>
                  </Pressable>
                  <Pressable onPress={() => setEditing(item)}>
                    <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>✎ Edit</Text>
                  </Pressable>
                  {!item.isPrimarySavings ? (
                    <Pressable onPress={() => quickMakePrimary(item)}>
                      <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>⭐ Make Primary</Text>
                    </Pressable>
                  ) : (
                    <Pressable onPress={quickUnsetPrimary}>
                      <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>✦ Unset Primary</Text>
                    </Pressable>
                  )}
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => handleDelete(item)}>
                    <Text style={{ color: '#ff6b6b', fontWeight: '700' }}>🗑 Delete</Text>
                  </Pressable>
                </View>
              </Glass>
            )}
          />

          <Pressable
            onPress={() => setAddOpen(true)}
            style={{
              position: 'absolute',
              right: theme.spacing(2),
              bottom: theme.spacing(2) + 56,
              backgroundColor: 'rgba(255,255,255,0.12)',
              borderRadius: 28,
              height: 56,
              width: 56,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.28)',
            }}
          >
            <Ionicons name="add" size={26} color={theme.colors.primary} />
          </Pressable>

          <Modal visible={addOpen} animationType="fade" transparent>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
                <Glass intensity={65} style={{ padding: 0 }}>
                  <View style={{ padding: theme.spacing(2), maxWidth: 560, alignSelf: 'center' }}>
                    <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 18, marginBottom: 8 }}>
                      Add account
                    </Text>

                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Account name"
                      placeholderTextColor={theme.colors.subtext}
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.35)',
                        color: theme.colors.text,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.25)',
                      }}
                    />

                    <TextInput
                      value={balance}
                      onChangeText={setBalance}
                      placeholder="Starting balance"
                      keyboardType="numeric"
                      placeholderTextColor={theme.colors.subtext}
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.35)',
                        color: theme.colors.text,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.25)',
                      }}
                    />

                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      {['+10', '+50', '+100'].map((lab) => (
                        <Pressable
                          key={lab}
                          onPress={() => setBalance((v) => String(parseNum(v) + parseNum(lab)))}
                          style={{
                            paddingVertical: 8,
                            paddingHorizontal: 12,
                            borderRadius: 999,
                            backgroundColor: 'rgba(0,0,0,0.35)',
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.25)',
                          }}
                        >
                          <Text style={{ color: theme.colors.text }}>{lab}</Text>
                        </Pressable>
                      ))}
                      <Pressable
                        onPress={() => setBalance('0')}
                        style={{
                          paddingVertical: 8,
                          paddingHorizontal: 12,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: 'rgba(255,255,255,0.25)',
                        }}
                      >
                        <Text style={{ color: theme.colors.subtext }}>Clear</Text>
                      </Pressable>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      {(['Bank', 'Cash', 'Card', 'Other'] as const).map((opt) => (
                        <Pressable
                          key={opt}
                          onPress={() => setType(opt)}
                          style={{
                            flex: 1,
                            paddingVertical: 10,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: type === opt ? theme.colors.accent : 'rgba(255,255,255,0.25)',
                            backgroundColor: type === opt ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: theme.colors.text, fontWeight: '600' }}>
                            {opt}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <TextInput
                      value={institution}
                      onChangeText={setInstitution}
                      placeholder="Institution (optional)"
                      placeholderTextColor={theme.colors.subtext}
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.35)',
                        color: theme.colors.text,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.25)',
                      }}
                    />
                    <TextInput
                      value={last4}
                      onChangeText={setLast4}
                      placeholder="Last 4 (optional)"
                      placeholderTextColor={theme.colors.subtext}
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.35)',
                        color: theme.colors.text,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.25)',
                      }}
                    />
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Notes (optional)"
                      placeholderTextColor={theme.colors.subtext}
                      style={{
                        backgroundColor: 'rgba(0,0,0,0.35)',
                        color: theme.colors.text,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.25)',
                      }}
                    />

                    <TouchableOpacity
                      onPress={() => setPrimary((p) => !p)}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: primary ? theme.colors.accent : 'rgba(255,255,255,0.25)',
                        backgroundColor: primary ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
                        marginBottom: 12,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: theme.colors.text }}>
                        {primary ? '✓ Primary Savings' : 'Mark as Primary Savings'}
                      </Text>
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Pressable onPress={() => setAddOpen(false)}>
                        <Text style={{ color: theme.colors.subtext }}>Cancel</Text>
                      </Pressable>
                      <Pressable onPress={handleAdd}>
                        <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Add</Text>
                      </Pressable>
                    </View>
                  </View>
                </Glass>
              </View>
            </KeyboardAvoidingView>
          </Modal>

          <Modal visible={!!adjusting} animationType="fade" transparent>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
              <Glass intensity={60}>
                <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 18, marginBottom: 8 }}>
                  Adjust: {adjusting?.name}
                </Text>
                <TextInput
                  value={adjustAmount}
                  onChangeText={setAdjustAmount}
                  placeholder="Amount"
                  keyboardType="numeric"
                  placeholderTextColor={theme.colors.subtext}
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.35)',
                    color: theme.colors.text,
                    borderRadius: 12,
                    padding: 12,
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.25)',
                  }}
                />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Pressable onPress={() => setAdjusting(null)}>
                    <Text style={{ color: theme.colors.subtext }}>Cancel</Text>
                  </Pressable>
                  <View style={{ flexDirection: 'row', gap: 16 }}>
                    <Pressable onPress={() => doAdjust('withdraw')}>
                      <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Withdraw</Text>
                    </Pressable>
                    <Pressable onPress={() => doAdjust('deposit')}>
                      <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Deposit</Text>
                    </Pressable>
                  </View>
                </View>
              </Glass>
            </View>
          </Modal>

          <Modal visible={!!editing} animationType="fade" transparent>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
                <Glass intensity={60}>
                  <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 18, marginBottom: 8 }}>
                    Edit account
                  </Text>

                  <TextInput
                    value={editing?.name ?? ''}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, name: t } : e))}
                    placeholder="Name"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.35)',
                      color: theme.colors.text,
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.25)',
                    }}
                  />
                  <TextInput
                    value={String(editing?.balance ?? '')}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, balance: parseNum(t) } : e))}
                    placeholder="Balance"
                    keyboardType="numeric"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.35)',
                      color: theme.colors.text,
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.25)',
                    }}
                  />
                  <TextInput
                    value={editing?.institution ?? ''}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, institution: t } : e))}
                    placeholder="Institution"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.35)',
                      color: theme.colors.text,
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.25)',
                    }}
                  />
                  <TextInput
                    value={editing?.last4 ?? ''}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, last4: t } : e))}
                    placeholder="Last 4"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.35)',
                      color: theme.colors.text,
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.25)',
                    }}
                  />
                  <TextInput
                    value={editing?.notes ?? ''}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, notes: t } : e))}
                    placeholder="Notes"
                    placeholderTextColor={theme.colors.subtext}
                    style={{
                      backgroundColor: 'rgba(0,0,0,0.35)',
                      color: theme.colors.text,
                      borderRadius: 12,
                      padding: 12,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: 'rgba(255,255,255,0.25)',
                    }}
                  />

                  <TouchableOpacity
                    onPress={() => setEditPrimary((p) => !p)}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: editPrimary ? theme.colors.accent : 'rgba(255,255,255,0.25)',
                      backgroundColor: editPrimary ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
                      marginBottom: 12,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: theme.colors.text }}>
                      {editPrimary ? '✓ Primary Savings' : 'Mark as Primary Savings'}
                    </Text>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
                    <Pressable onPress={() => setEditing(null)}>
                      <Text style={{ color: theme.colors.subtext }}>Cancel</Text>
                    </Pressable>
                    <Pressable onPress={handleSaveEdit}>
                      <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Save</Text>
                    </Pressable>
                  </View>
                </Glass>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        </LinearGradient>
      </ImageBackground>
    </SafeAreaView>
  );
}
