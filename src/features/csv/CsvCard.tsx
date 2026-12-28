import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { useAccounts } from '../accounts/accounts';
import { planImport, toCsv, type ImportPlan } from './csv';
import { importRows, isCancel, loadRows, pickCsv, saveCsv } from './transfer';

/** Export and import in Settings. An import shows what it will do before it saves anything. */
export default function CsvCard({ uid }: { uid: string }) {
  const theme = useTheme();
  const { accounts, loading } = useAccounts(uid);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [plan, setPlan] = useState<ImportPlan | null>(null);

  async function run(job: () => Promise<string>) {
    setBusy(true);
    setMessage('');
    try {
      setMessage(await job());
    } catch (e: any) {
      if (!isCancel(e)) setMessage(e?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const exportAll = () => run(async () => {
    const rows = await loadRows(uid);
    if (!rows.length) return 'There are no transactions to export.';
    return (await saveCsv(toCsv(rows, accounts))) ? `Exported ${rows.length} transactions.` : '';
  });

  const choose = () => run(async () => {
    setPlan(null);
    const text = await pickCsv();
    if (text === null) return '';
    setPlan(planImport(text, await loadRows(uid), accounts));
    return '';
  });

  const confirm = () => run(async () => {
    const rows = plan!.add;
    setPlan(null); // a failed import must be checked for duplicates again
    await importRows(uid, rows);
    return `Imported ${rows.length} transactions.`;
  });

  const off = busy || loading;
  const button = (title: string, onPress: () => void, strong = false) => (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      style={{
        flexGrow: 1,
        backgroundColor: strong ? theme.colors.accent : theme.colors.inputBg,
        borderRadius: theme.radius.xl,
        padding: theme.spacing(1.5),
        borderWidth: 1,
        borderColor: strong ? theme.colors.accent : theme.colors.track,
        opacity: off ? 0.6 : 1,
      }}
    >
      <Text style={{ color: strong ? theme.colors.onAccent : theme.colors.text, textAlign: 'center', fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );

  return (
    <View style={{ backgroundColor: theme.colors.card, borderRadius: theme.radius.xl, borderWidth: 1, borderColor: theme.colors.track, padding: theme.spacing(2), gap: theme.spacing(1) }}>
      <Text style={{ color: theme.colors.text, fontWeight: '700' }}>Your transactions</Text>
      <Text style={{ color: theme.colors.subtext }}>
        Save them as a CSV file, or add them from one. A file needs the columns date (2026-05-31), account and amount. Type, category and note are optional.
      </Text>
      {plan ? (
        <>
          <Text style={{ color: theme.colors.text }}>
            {plan.add.length} new, {plan.duplicates} already here, {plan.problems.length} can&apos;t be read.
          </Text>
          {plan.problems.slice(0, 5).map((p) => <Text key={p} style={{ color: theme.colors.danger }}>{p}</Text>)}
          {plan.problems.length > 5 && <Text style={{ color: theme.colors.danger }}>and {plan.problems.length - 5} more</Text>}
          {plan.add.length > 0 && <Text style={{ color: theme.colors.subtext }}>Account balances will change by the imported amounts.</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {button(plan.add.length ? 'Cancel' : 'Close', () => setPlan(null))}
            {plan.add.length > 0 && button(`Import ${plan.add.length}`, confirm, true)}
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {button('Export CSV', exportAll)}
          {button('Import CSV', choose)}
        </View>
      )}
      {!!message && <Text accessibilityLiveRegion="polite" style={{ color: theme.colors.text }}>{message}</Text>}
    </View>
  );
}
