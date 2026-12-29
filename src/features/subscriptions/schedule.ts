// Works out when a subscription is due. No Firebase in here, so it can be tested on its own.

export type Recurring = {
  frequency: 'weekly' | 'monthly' | 'yearly';
  dayOfMonth?: number;
  next?: string; // the first payment not added yet
};

/** The transaction a subscription is saved on. It is also the first payment. */
export type Subscription = {
  id: string;
  date: string;
  amount: number;
  note?: string | null;
  category?: string;
  accountId?: string | null;
  kind?: 'expense' | 'income' | 'savings';
  isRecurring?: boolean;
  recurring?: Recurring;
  pending?: boolean; // the first payment is not due yet, so it is not in the balance
};

const MAX_AT_ONCE = 100; // a Firestore transaction has a size limit; the rest follow in the next pass

export function nextAfter(prev: Date, r: Recurring): Date {
  const at = (y: number, m: number, d: number) =>
    new Date(y, m, d, prev.getHours(), prev.getMinutes(), prev.getSeconds());
  const y = prev.getFullYear();
  const m = prev.getMonth();
  if (r.frequency === 'weekly') return at(y, m, prev.getDate() + 7);
  const month = r.frequency === 'yearly' ? m + 12 : m + 1;
  const lastDay = new Date(y, month + 1, 0).getDate();
  return at(y, month, Math.min(r.dayOfMonth || prev.getDate(), lastDay));
}

/** When the next payment is due, or null if it is not known yet. */
export function dueDate(sub: Subscription): Date | null {
  const iso = sub.pending ? sub.date : sub.recurring?.next;
  return iso ? new Date(iso) : null;
}

export type CatchUp = {
  dates: string[]; // later payments to add
  chargeFirst: boolean; // the first payment is now due
  pending: boolean;
  next: string | null;
};

/** What has to be added by now. Null means nothing. */
export function catchUp(sub: Subscription, now: Date): CatchUp | null {
  const r = sub.recurring;
  const start = new Date(sub.date);
  if (!sub.isRecurring || !r || isNaN(+start)) return null;

  if (!sub.pending && !r.next) {
    // Saved by an older version, which never added later payments. People may have typed
    // those in by hand, so carry on from now instead of filling in the past.
    if (start > now) return { dates: [], chargeFirst: false, pending: true, next: null };
    let next = nextAfter(start, r);
    while (next <= now) next = nextAfter(next, r);
    return { dates: [], chargeFirst: false, pending: false, next: next.toISOString() };
  }

  if (dueDate(sub)! > now) return null;
  let next = sub.pending ? nextAfter(start, r) : new Date(r.next!);
  const dates: string[] = [];
  while (next <= now && dates.length < MAX_AT_ONCE) {
    dates.push(next.toISOString());
    next = nextAfter(next, r);
  }
  return { dates, chargeFirst: !!sub.pending, pending: false, next: next.toISOString() };
}
