import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import GlassCard from '../../components/GlassCard';
import { useTheme } from '../../theme';
import { setMonthlyLimit, type Category } from '../categories/useCategories';
import { spentThisMonth } from './spending';

/** Each expense category with what was spent this month against its limit. Tap one to set the limit. */
export default function MonthlyLimits({ uid, categories, items, format }: {
  uid: string;
  categories: Category[];
  items: Parameters<typeof spentThisMonth>[0];
  format: (n: number) => string;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState<Category | null>(null);
  const [text, setText] = useState('');
  const spent = useMemo(() => spentThisMonth(items, new Date()), [items]);
  const rows = categories
    .filter((c) => c.type === 'expense')
    .sort((a, b) => Number(!!b.monthlyLimit) - Number(!!a.monthlyLimit));

  function open(c: Category) {
    setEditing(c);
    setText(c.monthlyLimit ? String(c.monthlyLimit) : '');
  }

  async function save() {
    if (!editing) return;
    const value = text.trim() ? Number(text.trim().replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')) : null;
    if (value !== null && !(value > 0 && Number.isFinite(value))) {
      return Alert.alert('Invalid amount', 'Enter a positive number, or leave it empty for no limit.');
    }
    try {
      await setMonthlyLimit(uid, editing.id, value);
      setEditing(null);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save the limit');
    }
  }

  const button = { flex: 1, borderRadius: theme.radius.xl, paddingVertical: theme.spacing(1.5) };
  return (
    <GlassCard>
      <Text style={{ color: theme.colors.subtext }}>Monthly limits</Text>
      <Text style={{ color: theme.colors.subtext, fontSize: 12, marginTop: 2 }}>This month, all accounts. Tap a category to set its limit.</Text>
      <View style={{ marginTop: 8, gap: 14 }}>
        {rows.map((c) => {
          const used = spent.get(c.name) || 0;
          const limit = c.monthlyLimit || 0;
          const over = limit > 0 && used > limit;
          return (
            <Pressable key={c.id} onPress={() => open(c)} accessibilityRole="button" accessibilityHint="Sets the monthly limit" style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 }}>
                <Text style={{ color: theme.colors.text }}>{c.name}</Text>
                <Text style={{ color: over ? theme.colors.danger : limit ? theme.colors.text : theme.colors.subtext, fontWeight: limit ? '700' : '400' }}>
                  {limit ? `${format(used)} of ${format(limit)}` : 'Set limit'}
                </Text>
              </View>
              {limit > 0 && (
                <View style={{ height: 8, backgroundColor: theme.colors.cardHigh, borderRadius: 999, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.min(100, Math.round((used / limit) * 100))}%`, height: '100%', backgroundColor: over ? theme.colors.danger : theme.colors.accent }} />
                </View>
              )}
              {over && <Text style={{ color: theme.colors.danger, fontSize: 12 }}>{format(used - limit)} over</Text>}
            </Pressable>
          );
        })}
      </View>

      <Modal visible={!!editing} animationType="fade" transparent onRequestClose={() => setEditing(null)}>
        <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
          <Pressable onPress={() => setEditing(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 }}>
            <Pressable onPress={(e) => e.stopPropagation()} style={{ backgroundColor: theme.colors.card, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.track, padding: 16, gap: 12 }}>
              <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Monthly limit for {editing?.name}</Text>
              <TextInput
                value={text}
                onChangeText={setText}
                autoFocus
                keyboardType="decimal-pad"
                accessibilityLabel="Monthly limit"
                placeholder="Empty for no limit"
                placeholderTextColor={theme.colors.subtext}
                style={{ backgroundColor: theme.colors.inputBg, borderColor: theme.colors.track, borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.spacing(2), color: theme.colors.text }}
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => setEditing(null)} style={[button, { backgroundColor: theme.colors.inputBg }]}>
                  <Text style={{ color: theme.colors.text, textAlign: 'center', fontWeight: '700' }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={save} style={[button, { backgroundColor: theme.colors.accent }]}>
                  <Text style={{ color: theme.colors.onAccent, textAlign: 'center', fontWeight: '700' }}>Save</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </GlassCard>
  );
}
