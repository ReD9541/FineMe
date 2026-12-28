// Turns transactions into CSV text and back. No Firebase in here, so it can be tested on its own.

export type Row = {
  id?: string;
  date: string; // ISO
  kind: 'expense' | 'income' | 'savings';
  category: string;
  accountId: string | null;
  note: string | null;
  amount: number; // below zero for expenses
};
type NamedAccount = { id: string; name: string };

const HEADER = ['id', 'date', 'type', 'category', 'account', 'note', 'amount'];

// Excel and Sheets run a cell that starts with one of these as a formula, so a ' goes in front.
const guard = (s: string) => (/^[=+\-@]/.test(s) ? `'${s}` : s);
const unguard = (s: string) => s.replace(/^'(?=[=+\-@])/, '');
const quote = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function toCsv(rows: Row[], accounts: NamedAccount[]) {
  const nameOf = new Map(accounts.map((a) => [a.id, a.name]));
  const lines = rows.map((r) => [
    guard(r.id ?? ''),
    r.date,
    r.kind,
    guard(r.category),
    guard((r.accountId && nameOf.get(r.accountId)) || ''),
    guard(r.note ?? ''),
    String(r.amount),
  ]);
  return [HEADER, ...lines].map((cells) => cells.map(quote).join(',')).join('\r\n') + '\r\n';
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((c) => c.trim())) rows.push(row);
    row = []; cell = '';
  };
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') endRow();
    else cell += c;
  }
  if (quoted) throw new Error('The file ends in the middle of a quoted cell.');
  endRow();
  return rows;
}

function readDate(s: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(T.+)?$/.exec(s);
  if (!m) return null;
  const day = new Date(+m[1], +m[2] - 1, +m[3]);
  if (day.getMonth() !== +m[2] - 1) return null; // 2026-02-31
  const d = m[4] ? new Date(s) : day;
  return isNaN(+d) ? null : d.toISOString();
}

function readAmount(s: string): number | null {
  const plain = s.replace(/[\s$]/g, '');
  if (!/^[-+]?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(plain)) return null;
  return Number(plain.replace(/,/g, '')) || null;
}

const keyOf = (r: Row) =>
  JSON.stringify([r.date.slice(0, 16), r.amount, r.accountId ?? '', r.category.toLowerCase(), (r.note ?? '').trim().toLowerCase()]);

export type ImportPlan = { add: Row[]; duplicates: number; problems: string[] };

/** Sorts the lines of a file into new ones, ones that are already here, and ones that can't be read. */
export function planImport(text: string, existing: Row[], accounts: NamedAccount[]): ImportPlan {
  const [head, ...lines] = parseCsv(text);
  const names = (head ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['date', 'account', 'amount'].filter((h) => !names.includes(h));
  if (missing.length) throw new Error(`The first line needs these columns: ${missing.join(', ')}.`);

  const problems: string[] = [];
  const rows: Row[] = [];
  lines.forEach((cells, i) => {
    const get = (name: string) => unguard((cells[names.indexOf(name)] ?? '').trim());
    const bad = (why: string) => { problems.push(`Row ${i + 2}: ${why}`); };

    const date = readDate(get('date'));
    if (!date) return bad('the date must look like 2026-05-31');
    const amount = readAmount((cells[names.indexOf('amount')] ?? '').trim());
    if (!amount) return bad('the amount is not a number, or is zero');
    const kind = get('type').toLowerCase() || (amount < 0 ? 'expense' : 'income');
    if (kind !== 'expense' && kind !== 'income' && kind !== 'savings') return bad('the type must be expense, income or savings');
    const account = get('account');
    const matches = accounts.filter((a) => a.name.trim().toLowerCase() === account.toLowerCase());
    if (account && matches.length !== 1) {
      return bad(matches.length ? `there is more than one account called ${account}` : `there is no account called ${account}`);
    }
    const id = get('id');
    rows.push({
      id: /^[A-Za-z0-9][\w-]{0,99}$/.test(id) ? id : undefined,
      date,
      kind,
      category: get('category') || 'Uncategorized',
      accountId: account ? matches[0].id : null,
      note: get('note') || null,
      amount: kind === 'expense' ? -Math.abs(amount) : Math.abs(amount),
    });
  });

  // A known id is a duplicate. Without one, a line that looks the same is, and each saved
  // transaction answers for one line only, so two equal coffees on one day both get in.
  const fileIds = new Set(rows.map((r) => r.id).filter(Boolean));
  const savedIds = new Set(existing.map((r) => r.id));
  const alike = new Map<string, number>();
  for (const r of existing) {
    if (!fileIds.has(r.id)) alike.set(keyOf(r), (alike.get(keyOf(r)) || 0) + 1);
  }
  const add: Row[] = [];
  for (const r of rows) {
    if (r.id && savedIds.has(r.id)) continue;
    const left = alike.get(keyOf(r)) || 0;
    if (left) { alike.set(keyOf(r), left - 1); continue; }
    if (r.id) savedIds.add(r.id);
    add.push(r);
  }
  return { add, duplicates: rows.length - add.length, problems };
}
