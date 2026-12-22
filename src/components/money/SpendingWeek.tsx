import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Repeat2, Trash2 } from 'lucide-react';
import { addDaysToKey, formatShortDate, parseKey, todayKey } from '../../lib/date';
import { dateFormat } from '../../lib/locale';
import { L } from '../../lib/lang';
import { dailyLimit, moneyName } from '../../lib/money';
import { spendingWeek } from '../../lib/spendingWeek';
import type { Expense } from '../../lib/types';
import { Icon } from '../Icon';
import { useMoney } from './ui';

export function SpendingWeek({ onRepeat }: { onRepeat: (entry: Expense) => void }) {
  const { money, fmt, undoable } = useMoney();
  const [offset, setOffset] = useState(0);
  const [index, setIndex] = useState(6);
  const today = todayKey();
  const end = addDaysToKey(today, -7 * offset);
  const { days, previous, total, earlier } = useMemo(() => spendingWeek(money.expenses, end), [money.expenses, end]);
  const selected = days[index];
  const limit = dailyLimit(money.categories);
  const peak = Math.max(1, ...days.map(day => day.amount));
  const isToday = selected.date === today;
  const weekday = dateFormat({ weekday: 'short' });
  const title = offset === 0 ? L('Last 7 days', 'Paskutinės 7 dienos')
    : `${formatShortDate(days[0].date)} – ${formatShortDate(end)}${end.slice(0, 4) === today.slice(0, 4) ? '' : ' · ' + end.slice(0, 4)}`;
  const emptyLabel = L('No expenses logged', 'Nėra įrašytų išlaidų');
  const repeat = L('Repeat today', 'Pakartoti šiandien');
  const remove = L('Delete', 'Ištrinti');

  return (
    <section className="money-week" aria-label={title}>
      <div className="money-week-heading">
        <div>
          <h2>{title}</h2>
          <strong>{fmt(total)}</strong>
          {previous !== null && <p>{L('Previous 7 days', 'Ankstesnės 7 dienos')} · {fmt(previous)}</p>}
        </div>
        {(earlier || offset > 0) && (
          <div className="money-week-nav">
            <button type="button" aria-label={L('Previous', 'Ankstesnis')} disabled={!earlier} onClick={() => setOffset(offset + 1)}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label={L('Next', 'Kitas')} disabled={!offset} onClick={() => setOffset(offset - 1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      {(money.expenses.length > 0 || offset > 0) && (
        <div className="money-days">
          {days.map((day, i) => {
            const amount = day.entries.length ? fmt(day.amount) : emptyLabel;
            return (
              <button
                type="button"
                key={day.date}
                aria-label={`${formatShortDate(day.date)}, ${amount}`}
                title={amount}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
              >
                <span className="money-track">
                  <span className="money-bar" style={{ height: `${100 * day.amount / peak}%` }} />
                </span>
                {weekday.format(parseKey(day.date))}
              </button>
            );
          })}
        </div>
      )}
      <div className="money-day-heading" aria-live="polite" aria-atomic="true">
        <h3>{isToday ? L('Today', 'Šiandien') : formatShortDate(selected.date)}</h3>
        <span>
          {fmt(selected.amount)}
          {isToday && limit > 0 && <span className="money-day-cap"> / {fmt(limit, true)}</span>}
        </span>
      </div>
      {selected.entries.length === 0 ? <p className="money-no-expenses">{emptyLabel}</p> : (
        <ul className="money-entries">
          {selected.entries.map(entry => {
            const category = money.categories.find(c => c.id === entry.categoryId);
            const account = money.accounts.find(a => a.id === entry.accountId);
            const name = category ? moneyName(category.name) : L('Other', 'Kita');
            const title = entry.note || name;
            const detail = [entry.note && name, account && moneyName(account.name)].filter(Boolean).join(' · ');
            return (
              <li key={entry.id}>
                <span className="money-receipt-icon"><Icon name={category?.icon ?? '💸'} size={17} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{title}</span>
                  {detail && <span className="block truncate">{detail}</span>}
                </span>
                <strong>−{fmt(entry.amount)}</strong>
                <button type="button" title={repeat} aria-label={`${repeat}, ${title}`} onClick={() => onRepeat(entry)}>
                  <Repeat2 size={18} />
                </button>
                <button
                  type="button"
                  title={remove}
                  aria-label={`${remove}, ${title}`}
                  onClick={() => undoable({ type: 'MONEY_DELETE_EXPENSE', expenseId: entry.id }, L('Expense removed', 'Išlaida pašalinta'))}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
