import { LinearGradient } from 'expo-linear-gradient';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useMemo, useState } from 'react';
import { ImageBackground, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../../src/components/GlassCard';
import { useAuth } from '../../src/context/AuthContext';
import { useAccounts } from '../../src/features/accounts/accounts';
import { useCategories } from '../../src/features/categories/useCategories';
import { useUserProfile } from '../../src/features/user/profile';
import { db } from '../../src/firebase/config';
import { theme } from '../../src/theme';

const BG = require('../../assets/images/backgroud.jpg') as any;

type Tx = {
  id: string;
  amount: number;
  category?: string;
  note?: string;
  date?: any;
  createdAt?: any;
  accountId?: string;
  kind?: 'expense' | 'income' | 'savings';
  description?: string;
};

type DatePreset = 'thisMonth' | '7d' | '30d' | '90d' | 'custom';

function formatMoney(n: number, currency?: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'AUD', maximumFractionDigits: 2 }).format(n); }
  catch { return n.toLocaleString(undefined, { maximumFractionDigits: 2 }); }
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
function startOfMonth(d = new Date()) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function daysArray(from: Date, to: Date) {
  const out: { key: string; date: Date }[] = [];
  const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  while (cur <= end) {
    const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    out.push({ key, date: new Date(cur) });
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export default function ReportsScreen() {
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

  const [preset, setPreset] = useState<DatePreset>('thisMonth');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [accountId, setAccountId] = useState<'all' | string>('all');

  const { rangeFrom, rangeTo, rangeLabel } = useMemo(() => {
    const now = new Date();
    let from: Date, to: Date, label: string;
    if (preset === 'thisMonth') { from = startOfMonth(now); to = now; label = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); }
    else if (preset === '7d') { to = now; from = new Date(now.getTime() - 6 * 86400000); label = 'Last 7 days'; }
    else if (preset === '30d') { to = now; from = new Date(now.getTime() - 29 * 86400000); label = 'Last 30 days'; }
    else if (preset === '90d') { to = now; from = new Date(now.getTime() - 89 * 86400000); label = 'Last 90 days'; }
    else {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : startOfMonth(now);
      const t = customTo ? new Date(`${customTo}T23:59:59`) : now;
      from = f; to = t; label = 'Custom range';
    }
    return { rangeFrom: from, rangeTo: to, rangeLabel: label };
  }, [preset, customFrom, customTo]);

  const filtered = useMemo(() => {
    return items.filter(tx => {
      const d = coerceDate(tx.date);
      if (!d) return false;
      if (d < rangeFrom || d > rangeTo) return false;
      if (accountId !== 'all' && tx.accountId !== accountId) return false;
      return true;
    });
  }, [items, rangeFrom, rangeTo, accountId]);

  const sums = useMemo(() => {
    let income = 0, expense = 0;
    for (const tx of filtered) {
      const amt = Number(tx.amount || 0);
      if (amt > 0) income += amt;
      else expense += -amt;
    }
    const net = income - expense;
    const days = Math.max(1, Math.round((rangeTo.getTime() - rangeFrom.getTime()) / 86400000) + 1);
    const avgDailySpend = expense / days;
    return { income, expense, net, days, avgDailySpend };
  }, [filtered, rangeFrom, rangeTo]);

  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const tx of filtered) {
      const amt = Number(tx.amount || 0);
      if (amt < 0) {
        const key = tx.category || 'Uncategorized';
        m.set(key, (m.get(key) || 0) + Math.abs(amt));
      }
    }
    const rows = Array.from(m.entries()).map(([name, total]) => ({ name, total }));
    rows.sort((a, b) => b.total - a.total);
    const totalSpend = rows.reduce((s, r) => s + r.total, 0);
    return { rows, totalSpend };
  }, [filtered]);

  const trend = useMemo(() => {
    const days = daysArray(rangeFrom, rangeTo);
    const map = new Map(days.map(d => [d.key, 0]));
    for (const tx of filtered) {
      const d = coerceDate(tx.date);
      if (!d) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const amt = Number(tx.amount || 0);
      if (amt < 0) map.set(key, (map.get(key) || 0) + Math.abs(amt));
    }
    const series = days.map(d => ({ key: d.key, value: map.get(d.key) || 0 }));
    const max = Math.max(1, ...series.map(s => s.value));
    return { series, max };
  }, [filtered, rangeFrom, rangeTo]);

  const accountOpts = useMemo(() => [{ label: 'All accounts', value: 'all' as const }, ...accounts.map(a => ({ label: a.name, value: a.id }))], [accounts]);

  const [pickAccountOpen, setPickAccountOpen] = useState(false);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000' }}>
      <ImageBackground source={BG} resizeMode="cover" style={{ flex: 1 }}>
        <LinearGradient colors={['rgba(0,0,0,0.60)', 'rgba(0,0,0,0.85)']} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: theme.spacing(2), paddingBottom: theme.spacing(6), gap: theme.spacing(1.25) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing(0.5) }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: 'white', flex: 1 }}>Reports</Text>
              <Pressable
                onPress={() => setPickAccountOpen(true)}
                style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
              >
                <Text style={{ color: theme.colors.text }}>{accountOpts.find(o => o.value === accountId)?.label}</Text>
              </Pressable>
            </View>

            <GlassCard>
              <Text style={{ color: theme.colors.subtext, marginBottom: 8 }}>Date range</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(['thisMonth', '7d', '30d', '90d', 'custom'] as DatePreset[]).map(p => {
                  const active = preset === p;
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setPreset(p)}
                      style={{
                        paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1,
                        borderColor: active ? theme.colors.accent : 'rgba(255,255,255,0.25)',
                        backgroundColor: active ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.25)',
                      }}
                    >
                      <Text style={{ color: theme.colors.text, fontWeight: active ? '700' : '500' }}>
                        {p === 'thisMonth' ? 'This month' : p === '7d' ? 'Last 7d' : p === '30d' ? 'Last 30d' : p === '90d' ? 'Last 90d' : 'Custom'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {preset === 'custom' && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TextInput
                    value={customFrom}
                    onChangeText={setCustomFrom}
                    placeholder="From YYYY-MM-DD"
                    placeholderTextColor={theme.colors.subtext}
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', color: theme.colors.text, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
                  />
                  <TextInput
                    value={customTo}
                    onChangeText={setCustomTo}
                    placeholder="To YYYY-MM-DD"
                    placeholderTextColor={theme.colors.subtext}
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', color: theme.colors.text, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
                  />
                </View>
              )}
              <Text style={{ color: theme.colors.subtext, marginTop: 8 }}>{rangeLabel}</Text>
            </GlassCard>

            <GlassCard>
              <Text style={{ color: theme.colors.subtext }}>Summary</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
                <Text style={{ color: sums.net >= 0 ? theme.colors.primary : '#ff6b6b', fontSize: 32, fontWeight: '900' }}>
                  {formatMoney(sums.net, profile?.currency)}
                </Text>
                <Text style={{ color: theme.colors.subtext, marginLeft: 8 }}>= income − expenses</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.subtext }}>Income</Text>
                  <Text style={{ color: theme.colors.text, fontWeight: '800', fontSize: 18 }}>{formatMoney(sums.income, profile?.currency)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.subtext }}>Expenses</Text>
                  <Text style={{ color: theme.colors.text, fontWeight: '800', fontSize: 18 }}>{formatMoney(sums.expense, profile?.currency)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.subtext }}>Avg daily spend</Text>
                  <Text style={{ color: theme.colors.text, fontWeight: '800', fontSize: 18 }}>{formatMoney(sums.avgDailySpend, profile?.currency)}</Text>
                </View>
              </View>
            </GlassCard>

            <GlassCard>
              <Text style={{ color: theme.colors.subtext }}>Daily spending trend</Text>
              <View style={{ height: 80, marginTop: 10, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                {trend.series.map((d, idx) => {
                  const h = Math.round((d.value / trend.max) * 76);
                  return (
                    <View key={idx} style={{ width: 6, height: Math.max(2, h), backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 3 }} />
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ color: theme.colors.subtext, fontSize: 12 }}>{rangeFrom.toLocaleDateString()}</Text>
                <Text style={{ color: theme.colors.subtext, fontSize: 12 }}>{rangeTo.toLocaleDateString()}</Text>
              </View>
            </GlassCard>

            <GlassCard>
              <Text style={{ color: theme.colors.subtext }}>Spending by category</Text>
              {byCategory.rows.length === 0 ? (
                <Text style={{ color: theme.colors.subtext, marginTop: 8 }}>No expenses in this range</Text>
              ) : (
                <View style={{ marginTop: 8, gap: 10 }}>
                  {byCategory.rows.map((row) => {
                    const pct = byCategory.totalSpend > 0 ? row.total / byCategory.totalSpend : 0;
                    return (
                      <View key={row.name} style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ color: theme.colors.text }}>{row.name}</Text>
                          <Text style={{ color: theme.colors.text, fontWeight: '700' }}>{formatMoney(row.total, profile?.currency)}</Text>
                        </View>
                        <View style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, overflow: 'hidden' }}>
                          <View style={{ width: `${Math.round(pct * 100)}%`, height: '100%', backgroundColor: theme.colors.accent }} />
                        </View>
                      </View>
                    );
                  })}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                    <Text style={{ color: theme.colors.subtext }}>Total</Text>
                    <Text style={{ color: theme.colors.subtext }}>{formatMoney(byCategory.totalSpend, profile?.currency)}</Text>
                  </View>
                </View>
              )}
            </GlassCard>
          </ScrollView>
        </LinearGradient>
      </ImageBackground>

      <Modal visible={pickAccountOpen} animationType="fade" transparent onRequestClose={() => setPickAccountOpen(false)}>
        <Pressable onPress={() => setPickAccountOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
          <Pressable onPress={(e) => e.stopPropagation()} style={{ backgroundColor: 'rgba(18,18,18,0.95)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
            {accountOpts.map((opt, idx) => (
              <Pressable
                key={opt.value}
                onPress={() => { setAccountId(opt.value); setPickAccountOpen(false); }}
                style={{ paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: idx === 0 ? 0 : 1, borderColor: 'rgba(255,255,255,0.12)' }}
              >
                <Text style={{ color: theme.colors.text, fontWeight: opt.value === accountId ? '800' : '500' }}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
