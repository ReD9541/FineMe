import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCsv, planImport, toCsv, type Row } from './csv.ts';

const accounts = [{ id: 'a1', name: 'Everyday' }, { id: 'a2', name: 'Cash, "spare"' }, { id: 'a3', name: 'Twin' }, { id: 'a4', name: 'twin' }];
const saved: Row[] = [
  { id: 't1', date: '2026-05-01T02:00:00.000Z', kind: 'expense', category: 'Groceries', accountId: 'a1', note: 'Milk, "two"\nand bread', amount: -12.5 },
  { id: 't2', date: '2026-05-02T02:00:00.000Z', kind: 'income', category: 'Salary', accountId: 'a2', note: '=1+1', amount: 1000 },
  { id: '-t3', date: '2026-05-03T02:00:00.000Z', kind: 'savings', category: 'Goal', accountId: null, note: null, amount: 20 },
];

test('an export comes back the same, with awkward text', () => {
  const plan = planImport(toCsv(saved, accounts), [], accounts);
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.add.slice(0, 2), saved.slice(0, 2));
  assert.deepEqual(plan.add[2], { ...saved[2], id: undefined });
});

test('importing your own export again adds nothing, even after an edit', () => {
  const file = toCsv(saved, accounts);
  const edited = [{ ...saved[0], amount: -99 }, ...saved.slice(1)];
  assert.deepEqual(planImport(file, edited, accounts), { add: [], duplicates: 3, problems: [] });
});

test('formulas are made harmless in the file', () => {
  assert.match(toCsv(saved, accounts), /,'=1\+1,/);
});

test('a file without ids: equal lines both get in, once', () => {
  const file = 'Date,Account,Amount,Note\n2026-05-01,everyday,-4.50,Coffee\n2026-05-01,Everyday,-4.50,Coffee\n';
  const first = planImport(file, [], accounts);
  assert.equal(first.add.length, 2);
  assert.equal(first.add[0].kind, 'expense');
  const again = planImport(file, first.add.map((r, i) => ({ ...r, id: `new${i}` })), accounts);
  assert.deepEqual([again.add.length, again.duplicates], [0, 2]);
  const half = planImport(file, [{ ...first.add[0], id: 'x' }], accounts);
  assert.deepEqual([half.add.length, half.duplicates], [1, 1]);
});

test('the same id twice in one file is added once', () => {
  const file = 'id,date,account,amount\nz1,2026-05-01,Everyday,5\nz1,2026-05-01,Everyday,5\n';
  assert.equal(planImport(file, [], accounts).add.length, 1);
});

test('unreadable lines are reported, not guessed', () => {
  const file = 'date,account,amount,type\n31/05/2026,Everyday,5,\n2026-02-31,Everyday,5,\n2026-05-01,Nowhere,5,\n2026-05-01,Twin,5,\n2026-05-01,Everyday,"12,50",\n2026-05-01,Everyday,5,gift\n2026-05-01,Everyday,"1,250.75",\n';
  const plan = planImport(file, [], accounts);
  assert.equal(plan.problems.length, 6);
  assert.deepEqual(plan.add.map((r) => r.amount), [1250.75]);
  assert.throws(() => planImport('name,total\nx,1', [], accounts), /date, account, amount/);
  assert.throws(() => planImport('', [], accounts), /first line/);
  assert.throws(() => parseCsv('a,"b'), /quoted/);
});
