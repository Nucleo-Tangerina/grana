import type { Bill } from '../api/client';

/** Pendentes primeiro por vencimento (sem data vai pro fim), depois por título. */
export function byDueDate(a: Bill, b: Bill): number {
  if (!a.due_date && !b.due_date) return a.title.localeCompare(b.title);
  if (!a.due_date) return 1;
  if (!b.due_date) return -1;
  return a.due_date.localeCompare(b.due_date);
}
