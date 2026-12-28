import assert from 'node:assert/strict';
import test from 'node:test';
import { catchUp, dueDate, nextAfter, type Recurring, type Subscription } from './schedule.ts';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 9, 30);
const make = (date: Date, recurring: Recurring, more: Partial<Subscription> = {}): Subscription =>
  ({ id: 's', date: date.toISOString(), amount: -10, isRecurring: true, pending: true, recurring, ...more });

/** Saves the result the way subscriptions.ts does, and returns how many payments were counted. */
function run(sub: Subscription, now: Date, added: string[] = []) {
  const due = catchUp(sub, now);
  if (!due) return 0;
  sub.pending = due.pending;
  sub.recurring = { ...sub.recurring!, next: due.next ?? undefined };
  added.push(...due.dates);
  return due.dates.length + (due.chargeFirst ? 1 : 0);
}

test('adds each later payment once, however often the app opens', () => {
  const sub = make(day(2026, 1, 15), { frequency: 'monthly', dayOfMonth: 15 });
  const added: string[] = [];
  let charged = 0;
  for (let d = day(2026, 1, 1); d < day(2026, 7, 1); d = new Date(+d + 6 * 3600000)) {
    charged += run(sub, d, added);
    charged += run(sub, d, added); // opened again straight away
  }
  assert.equal(charged, 6);
  assert.deepEqual(added, [2, 3, 4, 5, 6].map((m) => day(2026, m, 15).toISOString()));
  assert.equal(new Set(added).size, added.length);
});

test('catches up after a long time away', () => {
  const sub = make(day(2026, 1, 5), { frequency: 'weekly' });
  assert.equal(run(sub, day(2026, 2, 2)), 5);
  assert.equal(run(sub, day(2026, 2, 2)), 0);
});

test('a very long gap is finished over several passes, with none lost', () => {
  const sub = make(day(2020, 1, 1), { frequency: 'weekly' });
  const added: string[] = [];
  let charged = 0, n: number;
  while ((n = run(sub, day(2026, 1, 1), added))) charged += n;
  assert.equal(charged, 314);
  assert.equal(new Set(added).size, 313);
});

test('a first payment in the future waits until it is due', () => {
  const sub = make(day(2026, 3, 10), { frequency: 'yearly', dayOfMonth: 10 });
  assert.equal(run(sub, day(2026, 3, 9)), 0);
  assert.deepEqual(dueDate(sub), day(2026, 3, 10));
  assert.equal(run(sub, day(2026, 3, 10)), 1);
  assert.deepEqual(dueDate(sub), day(2027, 3, 10));
});

test('short months and leap years keep the chosen day', () => {
  const monthly: Recurring = { frequency: 'monthly', dayOfMonth: 31 };
  assert.deepEqual(nextAfter(day(2026, 1, 31), monthly), day(2026, 2, 28));
  assert.deepEqual(nextAfter(day(2026, 2, 28), monthly), day(2026, 3, 31));
  assert.deepEqual(nextAfter(day(2026, 12, 31), monthly), day(2027, 1, 31));
  const yearly: Recurring = { frequency: 'yearly', dayOfMonth: 29 };
  assert.deepEqual(nextAfter(day(2024, 2, 29), yearly), day(2025, 2, 28));
  assert.deepEqual(nextAfter(day(2027, 2, 28), yearly), day(2028, 2, 29));
});

test('a subscription from an older version starts from now, not from the past', () => {
  const sub = make(day(2025, 1, 15), { frequency: 'monthly', dayOfMonth: 15 }, { pending: undefined });
  assert.equal(run(sub, day(2026, 6, 1)), 0);
  assert.deepEqual(dueDate(sub), day(2026, 6, 15));
  assert.equal(run(sub, day(2026, 6, 16)), 1);
});

test('a stopped subscription adds nothing', () => {
  const sub = make(day(2026, 1, 1), { frequency: 'weekly', next: day(2026, 1, 8).toISOString() }, { pending: false, isRecurring: false });
  assert.equal(catchUp(sub, day(2026, 6, 1)), null);
});
