import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import GlassCard from '../../src/components/GlassCard';
import { useAuth } from '../../src/context/AuthContext';
import { useAccounts } from '../../src/features/accounts/accounts';
import { dueDate, type Subscription } from '../../src/features/subscriptions/schedule';
import { stopSubscription, useSubscriptions } from '../../src/features/subscriptions/subscriptions';
import { useUserProfile } from '../../src/features/user/profile';
import Page from '../../src/components/Page';
import { useTheme } from '../../src/theme';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../src/firebase/config';


type Tx = {
  id: string;
  amount: number;
  category?: string;
  note?: string;
  date?: string;
  createdAt?: any;
  accountId?: string;
  kind?: 'expense' | 'income' | 'savings';
  description?: string;
};

function formatMoney(n: number, currency?: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'AUD' }).format(n); }
  catch { return String(n); }
}
function coerceDate(v: any): Date | null {
  if (!v) return null;
  if (v instanceof Date && !isNaN(+v)) return v;
  if (typeof v === 'object' && typeof v.toDate === 'function') { const d = v.toDate(); return isNaN(+d) ? null : d; }
  if (typeof v === 'object' && typeof v.seconds === 'number') { const d = new Date(v.seconds * 1000); return isNaN(+d) ? null : d; }
  if (typeof v === 'number') { const d = new Date(v); return isNaN(+d) ? null : d; }
  if (typeof v === 'string') { const d = new Date(v); return isNaN(+d) ? null : d; }
  return null;
}
function safeISO(d: Date | null | undefined) {
  if (!d || isNaN(+d)) return null;
  try { return d.toISOString(); } catch { return null; }
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const uid = user?.uid!;
  const { profile } = useUserProfile(uid);
  const { accounts, total } = useAccounts(uid);
  const primary = accounts.find((a) => a.isPrimarySavings) || accounts[0];

  const [hideTotal, setHideTotal] = useState(true);

  const [transactions, setTransactions] = useState<Tx[]>([]);
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, 'users', uid, 'transactions'), orderBy('date', 'desc'), limit(20));
    const unsub = onSnapshot(q, (snap) => {
      const list: Tx[] = [];
      snap.forEach((docu) => {
        const raw = docu.data() as any;
        if (raw.pending) return; // not paid yet, shown under Coming up
        const d = coerceDate(raw.date) || coerceDate(raw.createdAt) || null;
        list.push({ id: docu.id, ...raw, date: safeISO(d) || undefined });
      });
      setTransactions(list.slice(0, 5));
    });
    return () => unsub();
  }, [uid]);

  const accountNameById = useMemo(() => {
    const map = new Map<string, string>();
    accounts.forEach((a) => map.set(a.id, a.name));
    return map;
  }, [accounts]);

  const subs = useSubscriptions(uid);
  const comingUp = useMemo(() => subs
    .map((sub) => ({ sub, due: dueDate(sub) }))
    .filter((x): x is { sub: Subscription; due: Date } => !!x.due)
    .sort((a, b) => +a.due - +b.due)
    .slice(0, 5), [subs]);

  function confirmStop(sub: Subscription) {
    Alert.alert(`Stop ${sub.note || 'this subscription'}?`, 'No more payments will be added. Payments already made stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: () => stopSubscription(uid, sub.id).catch((e) => Alert.alert('Error', e?.message ?? 'Could not stop it')),
      },
    ]);
  }

  return (
    <Page>

          <ScrollView contentContainerStyle={{ padding: theme.spacing(2), gap: theme.spacing(3), paddingBottom: theme.spacing(6) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: theme.colors.text, fontSize: 26, fontFamily: theme.font.bold }}>
                Hi {profile?.name?.split(' ')[0] ?? 'there'}
              </Text>
              <Pressable
                onPress={() => router.push('/settings')}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track }}
              >
                <Ionicons name="settings-outline" size={22} color={theme.colors.text} />
              </Pressable>
            </View>

            <GlassCard>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.colors.subtext, fontSize: 16 }}>Total Balance</Text>
                <Pressable
                  onPress={() => setHideTotal((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={hideTotal ? 'Show total balance' : 'Hide total balance'}
                  hitSlop={8}
                  style={{ paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: theme.colors.card, borderWidth: 1, borderColor: theme.colors.track }}
                >
                  <Ionicons name={hideTotal ? 'eye' : 'eye-off'} size={18} color={theme.colors.text} />
                </Pressable>
              </View>
              <Text style={{ color: theme.colors.text, fontSize: 36, fontFamily: theme.font.bold, marginTop: 8 }}>
                {hideTotal ? '••••••' : formatMoney(total, profile?.currency)}
              </Text>
            </GlassCard>

            {primary && (
              <GlassCard>
                <Text style={{ color: theme.colors.subtext, fontSize: 16 }}>Primary Account</Text>
                <Text style={{ color: theme.colors.text, fontSize: 22, fontFamily: theme.font.bold, marginTop: 6 }}>{primary.name}</Text>
                <Text style={{ color: theme.colors.text, fontSize: 20, fontFamily: theme.font.bold, marginTop: 4 }}>
                  {hideTotal ? '••••••' : formatMoney(primary.balance || 0, profile?.currency)}
                </Text>
              </GlassCard>
            )}

            {comingUp.length > 0 && (
              <GlassCard>
                <Text style={{ color: theme.colors.text, fontSize: 20, fontFamily: theme.font.bold }}>Coming up</Text>
                {comingUp.map(({ sub, due }, i) => {
                  const name = sub.note || sub.category || 'Subscription';
                  return (
                    <View
                      key={sub.id}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing(1.5), borderTopWidth: i === 0 ? 0 : 1, borderColor: theme.colors.track }}
                    >
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ color: theme.colors.text, fontSize: 16 }} numberOfLines={1}>{name}</Text>
                        <Text style={{ color: theme.colors.subtext, fontSize: 12, marginTop: 2 }}>
                          {due.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                        </Text>
                      </View>
                      <Text style={{ color: theme.colors.text, fontWeight: '700', fontSize: 16 }}>
                        {hideTotal ? '•••' : formatMoney(Math.abs(Number(sub.amount || 0)), profile?.currency)}
                      </Text>
                      <Pressable
                        onPress={() => confirmStop(sub)}
                        accessibilityRole="button"
                        accessibilityLabel={`Stop ${name}`}
                        hitSlop={10}
                        style={{ paddingLeft: 12 }}
                      >
                        <Ionicons name="close-circle-outline" size={22} color={theme.colors.subtext} />
                      </Pressable>
                    </View>
                  );
                })}
              </GlassCard>
            )}

            <GlassCard intensity={25} style={{ padding: 0 }}>
              <View style={{ padding: theme.spacing(3), paddingBottom: theme.spacing(2) }}>
                <Text style={{ color: theme.colors.text, fontSize: 20, fontFamily: theme.font.bold }}>Recent Transactions</Text>
              </View>

              {transactions.length === 0 ? (
                <View style={{ paddingHorizontal: theme.spacing(3), paddingBottom: theme.spacing(3) }}>
                  <Text style={{ color: theme.colors.subtext }}>No transactions yet</Text>
                </View>
              ) : (
                transactions.map((tx, i) => {
                  const label = tx.note || tx.description || tx.category || 'Transaction';
                  const amt = Number(tx.amount || 0);
                  const accName = tx.accountId ? accountNameById.get(tx.accountId) : undefined;
                  const time = tx.date ? new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
                  return (
                    <View
                      key={tx.id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingHorizontal: theme.spacing(3),
                        paddingVertical: theme.spacing(1.75),
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderColor: theme.colors.track,
                      }}
                    >
                      <View style={{ flexShrink: 1, paddingRight: 10 }}>
                        <Text style={{ color: theme.colors.text, fontSize: 16 }} numberOfLines={1}>{label}</Text>
                        <Text style={{ color: theme.colors.subtext, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                          {accName ?? '—'} {time ? `• ${time}` : ''}
                        </Text>
                      </View>
                      <Text style={{ color: amt < 0 ? theme.colors.danger : theme.colors.primary, fontWeight: '700', fontSize: 16 }}>
                        {hideTotal ? (amt < 0 ? '−•••' : '•••') : formatMoney(amt, profile?.currency)}
                      </Text>
                    </View>
                  );
                })
              )}

              <Pressable
                onPress={() => router.push('/(tabs)/transactions')}
                style={{ paddingHorizontal: theme.spacing(3), paddingVertical: theme.spacing(2.25), borderTopWidth: 1, borderColor: theme.colors.track }}
              >
                <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>View all transactions →</Text>
              </Pressable>
            </GlassCard>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => router.push('/add')}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Add</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/accounts')}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Accounts</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/reports')}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: theme.colors.cardHigh, borderWidth: 1, borderColor: theme.colors.track }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Reports</Text>
              </Pressable>
            </View>
          </ScrollView>
        </Page>
  );
}
