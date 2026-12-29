type Spend = { amount: number; category?: string; date?: string; pending?: boolean };

/** Money spent per category name in the calendar month of `now`. */
export function spentThisMonth(items: Spend[], now: Date) {
  const spent = new Map<string, number>();
  for (const tx of items) {
    const amount = Number(tx.amount || 0);
    const d = new Date(tx.date ?? '');
    if (!(amount < 0) || tx.pending) continue;
    if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) continue;
    const name = tx.category || 'Uncategorized';
    spent.set(name, (spent.get(name) || 0) - amount);
  }
  return spent;
}
