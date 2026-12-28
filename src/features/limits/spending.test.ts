import assert from 'node:assert/strict';
import test from 'node:test';
import { spentThisMonth } from './spending.ts';

test('adds up only this month, only money out, and only what is paid', () => {
  const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
  const spent = spentThisMonth([
    { amount: -20, category: 'Groceries', date: iso(2026, 5, 1) },
    { amount: -5.5, category: 'Groceries', date: iso(2026, 5, 31) },
    { amount: -99, category: 'Groceries', date: iso(2026, 4, 30) },
    { amount: -99, category: 'Groceries', date: iso(2025, 5, 10) },
    { amount: -99, category: 'Groceries', date: iso(2026, 5, 30), pending: true },
    { amount: 500, category: 'Salary', date: iso(2026, 5, 2) },
    { amount: -3, date: iso(2026, 5, 2) },
    { amount: -3 },
  ], new Date(2026, 4, 15));
  assert.deepEqual([...spent], [['Groceries', 25.5], ['Uncategorized', 3]]);
});
