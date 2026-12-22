import type { Expense } from './types';
import { addDaysToKey } from './date';
import { lastNDays } from './money';

/** A rolling seven local dates and the preceding seven, cent amounts throughout.
 * Empty days stay empty. A missing comparison window is not a recorded saving. */
export function spendingWeek(expenses: Expense[], end: string) {
  const keys = lastNDays(7, end);
  const start = keys[0];
  const before = addDaysToKey(start, -7);
  const days = keys.map(date => ({ date, amount: 0, entries: [] as Expense[] }));
  const byDay = new Map(days.map(day => [day.date, day]));
  let previous: number | null = null;
  let total = 0;
  let earlier = false;
  // Expenses are appended to the save. Show the most recent receipt first.
  for (let i = expenses.length - 1; i >= 0; i--) {
    const expense = expenses[i];
    const day = byDay.get(expense.date);
    if (day) {
      day.entries.push(expense);
      day.amount += expense.amount;
      total += expense.amount;
    } else if (expense.date < start) {
      earlier = true;
      if (expense.date >= before) previous = (previous ?? 0) + expense.amount;
    }
  }
  return { days, total, previous, earlier };
}
